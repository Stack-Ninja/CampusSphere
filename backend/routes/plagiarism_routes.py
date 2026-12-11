import json
from flask import Blueprint, request, jsonify
from backend.database import db
from backend.models.assignment import Submission, Assignment
from backend.models.plagiarism import PlagiarismReport
from backend.services.auth_service import login_required, role_required, get_current_user, log_audit
from backend.services.ai_plagiarism_engine import AIPlagiarismEngine

plagiarism_bp = Blueprint('plagiarism', __name__, url_prefix='/api/plagiarism')

@plagiarism_bp.before_request
@login_required
@role_required(['teacher', 'admin'])
def restrict_plagiarism_access():
    pass

@plagiarism_bp.route('/scan/<int:sub_id>', methods=['POST'])
def scan_submission(sub_id):
    """Executes AI plagiarism scan on a submission against peer submissions."""
    user = get_current_user()
    main_sub = Submission.query.get_or_404(sub_id)
    
    # Peer submissions in the same assignment
    peer_subs = Submission.query.filter(
        Submission.assignment_id == main_sub.assignment_id,
        Submission.id != main_sub.id
    ).all()
    
    if not peer_subs:
        return jsonify({
            'message': 'No other student submissions found in this assignment to compare against.',
            'reports': []
        })

    highest_report = None
    all_reports = []

    for peer in peer_subs:
        analysis = AIPlagiarismEngine.analyze_submissions(main_sub, peer)
        
        # Check if an existing report exists
        rep = PlagiarismReport.query.filter_by(
            submission_id=main_sub.id,
            compared_submission_id=peer.id
        ).first()
        
        if not rep:
            rep = PlagiarismReport(
                submission_id=main_sub.id,
                compared_submission_id=peer.id
            )
            db.session.add(rep)
            
        rep.overall_similarity_pct = analysis['overall_similarity_pct']
        rep.exact_hash_match = analysis['exact_hash_match']
        rep.exact_match_pct = analysis['exact_match_pct']
        rep.tfidf_cosine_pct = analysis['tfidf_cosine_pct']
        rep.ngram_overlap_pct = analysis['ngram_overlap_pct']
        rep.semantic_similarity_pct = analysis['semantic_similarity_pct']
        rep.ocr_confidence_pct = analysis['ocr_confidence_pct']
        rep.matching_segments_json = json.dumps(analysis['matching_segments'])
        rep.analysis_details_json = json.dumps(analysis['analysis_details'])
        
        db.session.commit()
        all_reports.append(rep.to_dict())

    # Sort reports by overall similarity descending
    all_reports.sort(key=lambda x: x['overall_similarity_pct'], reverse=True)
    best_rep = all_reports[0] if all_reports else None

    log_audit('PLAGIARISM_SCAN', 'Submission', sub_id, f"Scanned submission {sub_id} against {len(peer_subs)} peers", user.id)

    return jsonify({
        'message': f"Scan completed across {len(peer_subs)} peer submissions.",
        'highest_similarity': best_rep,
        'all_reports': all_reports
    })

@plagiarism_bp.route('/reports/<int:report_id>', methods=['GET'])
def get_report_detail(report_id):
    rep = PlagiarismReport.query.get_or_404(report_id)
    return jsonify({'report': rep.to_dict()})

@plagiarism_bp.route('/reports/<int:report_id>/review', methods=['POST'])
def review_report(report_id):
    """Allows teacher to make the final determination on plagiarism."""
    user = get_current_user()
    rep = PlagiarismReport.query.get_or_404(report_id)
    data = request.get_json() or {}
    
    status = data.get('status', 'cleared').lower()  # cleared, flagged_plagiarized
    notes = data.get('notes', '').strip()
    
    rep.teacher_review_status = status
    rep.teacher_notes = notes
    db.session.commit()
    
    log_audit('REVIEW_PLAGIARISM', 'PlagiarismReport', report_id, f"Teacher marked report {report_id} as {status}", user.id)
    
    return jsonify({
        'message': f"Plagiarism review saved. Status: {status}",
        'report': rep.to_dict()
    })

@plagiarism_bp.route('/compare', methods=['POST'])
def compare_direct():
    """Directly compares two specific submissions."""
    data = request.get_json() or {}
    sub1_id = data.get('sub1_id')
    sub2_id = data.get('sub2_id')
    
    if not sub1_id or not sub2_id:
        return jsonify({'error': 'Two submission IDs required'}), 400
        
    s1 = Submission.query.get_or_404(sub1_id)
    s2 = Submission.query.get_or_404(sub2_id)
    
    result = AIPlagiarismEngine.analyze_submissions(s1, s2)
    return jsonify({
        'sub1': s1.to_dict(),
        'sub2': s2.to_dict(),
        'analysis': result
    })
