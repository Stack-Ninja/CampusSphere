import os
from datetime import datetime, date
from flask import Blueprint, request, jsonify, send_file, current_app
from werkzeug.utils import secure_filename

from backend.database import db
from backend.models.user import StudentProfile
from backend.models.academic import Subject, Enrollment
from backend.models.assignment import Assignment, Submission, GradeFeedback
from backend.models.material import StudyMaterial
from backend.models.announcement import Announcement, Notification
from backend.services.auth_service import login_required, role_required, get_current_user, log_audit
from backend.services.attendance_service import AttendanceService
from backend.services.file_service import allowed_file, calculate_sha256, extract_text_from_file, clean_extracted_text
from backend.services.ai_plagiarism_engine import AIPlagiarismEngine
from backend.services.notification_service import NotificationService
from backend.services.academic_service import AcademicService
from backend.config import Config

student_bp = Blueprint('student', __name__, url_prefix='/api/student')

@student_bp.before_request
@login_required
@role_required(['student'])
def restrict_to_student():
    pass

@student_bp.route('/dashboard', methods=['GET'])
def get_dashboard():
    user = get_current_user()
    student = user.student_profile
    if not student:
        return jsonify({'error': 'Student profile not found'}), 404

    # 1. Attendance Summary
    att_summary = AttendanceService.get_student_attendance_summary(student.id)
    
    # 2. Filtered Assignments (Branch, Semester, Section, and Subject Enrolled)
    all_asgs = Assignment.query.order_by(Assignment.due_date.asc()).all()
    accessible_asgs = [a for a in all_asgs if AcademicService.can_student_access_assignment(student, a)[0]]
    
    my_subs = Submission.query.filter_by(student_id=student.id).all()
    submitted_asg_ids = {s.assignment_id for s in my_subs}
    
    pending_count = sum(1 for a in accessible_asgs if a.id not in submitted_asg_ids)
    submitted_count = len(submitted_asg_ids)
    
    # Upcoming deadlines (unsubmitted assignments due today or in the future)
    today = date.today()
    upcoming_deadlines = [
        a.to_dict(student_id=student.id) for a in accessible_asgs 
        if a.id not in submitted_asg_ids and a.due_date >= today
    ][:5]

    # 3. Recent Announcements (target ALL or STUDENT)
    announcements = Announcement.query.filter(
        Announcement.target_role.in_(['ALL', 'STUDENT'])
    ).order_by(Announcement.is_pinned.desc(), Announcement.created_at.desc()).limit(5).all()

    # 4. Latest Study Materials (Restricted to student's branch, semester, section)
    all_materials = StudyMaterial.query.order_by(StudyMaterial.uploaded_at.desc()).all()
    materials = [m for m in all_materials if AcademicService.can_student_access_material(student, m)[0]][:5]

    # 5. Unread notifications
    unread_notifs = Notification.query.filter_by(user_id=user.id, is_read=False).count()

    return jsonify({
        'student': student.to_dict(),
        'user': user.to_dict(),
        'metrics': {
            'enrolled_subjects': len(att_summary.get('subject_summaries', [])),
            'attendance_percentage': att_summary.get('overall', {}).get('attendance_percentage', 100.0),
            'has_attendance_shortage': att_summary.get('overall', {}).get('has_shortage_warning', False),
            'pending_assignments': pending_count,
            'submitted_assignments': submitted_count,
            'unread_notifications': unread_notifs
        },
        'upcoming_deadlines': upcoming_deadlines,
        'recent_announcements': [a.to_dict() for a in announcements],
        'latest_materials': [m.to_dict() for m in materials]
    })

@student_bp.route('/attendance', methods=['GET'])
def get_attendance():
    user = get_current_user()
    student = user.student_profile
    if not student:
        return jsonify({'error': 'Student profile not found'}), 404
        
    summary = AttendanceService.get_student_attendance_summary(student.id)
    history = AttendanceService.get_student_datewise_history(student.id)
    
    return jsonify({
        'summary': summary,
        'datewise_history': history
    })

@student_bp.route('/assignments', methods=['GET'])
def get_assignments():
    user = get_current_user()
    student = user.student_profile
    if not student:
        return jsonify({'error': 'Student profile not found'}), 404

    asgs = Assignment.query.order_by(Assignment.due_date.asc()).all()
    accessible_asgs = [a for a in asgs if AcademicService.can_student_access_assignment(student, a)[0]]
    
    grouped = {}
    for a in accessible_asgs:
        d = a.to_dict(student_id=student.id)
        # Check if hidden by this student
        if d.get('is_hidden_by_me'):
            continue
        subj = d['subject_name']
        if subj not in grouped:
            grouped[subj] = []
        grouped[subj].append(d)
        
    return jsonify({
        'grouped_by_subject': grouped,
        'all_assignments': [a.to_dict(student_id=student.id) for a in accessible_asgs]
    })

@student_bp.route('/assignments/<int:asg_id>/submit', methods=['POST'])
def submit_assignment(asg_id):
    user = get_current_user()
    student = user.student_profile
    asg = Assignment.query.get_or_404(asg_id)

    # Enforce strict branch, semester, section authorization
    can_access, reason = AcademicService.can_student_access_assignment(student, asg)
    if not can_access:
        return jsonify({'error': f'Unauthorized: {reason}'}), 403
    
    if 'file' not in request.files:
        return jsonify({'error': 'No file uploaded'}), 400
        
    file = request.files['file']
    if not file or file.filename == '':
        return jsonify({'error': 'No selected file'}), 400
        
    if not allowed_file(file.filename):
        return jsonify({'error': f"File extension not permitted. Allowed: {', '.join(Config.ALLOWED_EXTENSIONS)}"}), 400

    hide_after = request.form.get('hide_after', 'false').lower() in ['true', '1', 'yes']

    # Generate unique stored filename
    original_filename = secure_filename(file.filename)
    timestamp = datetime.utcnow().strftime('%Y%m%d_%H%M%S')
    saved_filename = f"sub_{asg_id}_{student.roll_no}_{timestamp}_{original_filename}"
    file_path = os.path.join(Config.SUBMISSION_UPLOADS, saved_filename)
    
    os.makedirs(Config.SUBMISSION_UPLOADS, exist_ok=True)
    file.save(file_path)
    
    file_size = os.path.getsize(file_path)
    sha256 = calculate_sha256(file_path)
    extracted_text = extract_text_from_file(file_path, original_filename)

    # Check if student already submitted this assignment
    existing_sub = Submission.query.filter_by(assignment_id=asg_id, student_id=student.id).first()
    if existing_sub:
        existing_sub.file_name = original_filename
        existing_sub.file_path = file_path
        existing_sub.file_size = file_size
        existing_sub.sha256_hash = sha256
        existing_sub.extracted_text = extracted_text
        existing_sub.submitted_at = datetime.utcnow()
        existing_sub.is_hidden_by_student = hide_after
        submission = existing_sub
    else:
        submission = Submission(
            assignment_id=asg_id,
            student_id=student.id,
            file_name=original_filename,
            file_path=file_path,
            file_type=file.content_type,
            file_size=file_size,
            sha256_hash=sha256,
            extracted_text=extracted_text,
            is_hidden_by_student=hide_after
        )
        db.session.add(submission)
        
    db.session.commit()
    log_audit('SUBMIT_ASSIGNMENT', 'Submission', submission.id, f"Student {student.roll_no} submitted for assignment {asg_id}", user.id)

    # 1. Notify Teacher of new submission
    teacher_user = asg.teacher_profile.user if (asg.teacher_profile and asg.teacher_profile.user) else None
    if teacher_user:
        NotificationService.send(
            user_id=teacher_user.id,
            title=f"📥 New Submission: {asg.title}",
            message=f"{user.full_name} ({student.roll_no}) submitted coursework for '{asg.title}'. Ready for grading.",
            category='Important Notifications',
            priority='medium',
            link_url="/#teacher/submissions",
            notif_type='info'
        )

    # 2. Notify Student of successful submission
    NotificationService.send(
        user_id=user.id,
        title=f"✅ Submission Received: {asg.title}",
        message=f"Your solution file '{original_filename}' has been successfully uploaded and queued for evaluation.",
        category='Important Notifications',
        priority='medium',
        link_url="/#student/assignments",
        notif_type='success'
    )

    # Automatically check duplicates against other students in this assignment and alert teacher
    other_subs = Submission.query.filter(
        Submission.assignment_id == asg_id,
        Submission.student_id != student.id
    ).all()
    
    for other in other_subs:
        if other.sha256_hash and other.sha256_hash == sha256:
            # Create high-priority critical notification for teacher
            if teacher_user:
                NotificationService.send(
                    user_id=teacher_user.id,
                    title="🚨 Duplicate Submission Detected",
                    message=f"Exact duplicate detected in '{asg.title}': {user.full_name} ({student.roll_no}) & {other.student_profile.user.full_name} ({other.student_profile.roll_no}) uploaded identical files.",
                    category='Critical Alerts',
                    priority='critical',
                    link_url="/#teacher/plagiarism",
                    notif_type="danger"
                )
            break

    return jsonify({
        'message': 'Assignment submitted successfully',
        'submission': submission.to_dict()
    }), 201

@student_bp.route('/assignments/<int:asg_id>/toggle-hide', methods=['POST'])
def toggle_hide(asg_id):
    user = get_current_user()
    student = user.student_profile
    if not student:
        return jsonify({'error': 'Student profile not found'}), 404
        
    sub = Submission.query.filter_by(assignment_id=asg_id, student_id=student.id).first()
    if not sub:
        sub = Submission(
            assignment_id=asg_id,
            student_id=student.id,
            file_name='N/A',
            file_path='',
            status='pending',
            is_hidden_by_student=True
        )
        db.session.add(sub)
        db.session.commit()
        return jsonify({'message': 'Assignment hidden from active view', 'is_hidden': True})
        
    sub.is_hidden_by_student = not sub.is_hidden_by_student
    db.session.commit()
    
    state = "hidden from" if sub.is_hidden_by_student else "restored to"
    return jsonify({'message': f'Assignment is now {state} your dashboard', 'is_hidden': sub.is_hidden_by_student})

@student_bp.route('/grades', methods=['GET'])
def get_grades():
    user = get_current_user()
    student = user.student_profile
    if not student:
        return jsonify({'error': 'Student profile not found'}), 404

    subs = Submission.query.filter_by(student_id=student.id).order_by(Submission.submitted_at.desc()).all()
    results = []
    for s in subs:
        d = s.to_dict()
        asg = s.assignment
        d['due_date'] = str(asg.due_date) if asg else None
        d['max_marks'] = asg.max_marks if asg else 100
        d['teacher_name'] = asg.teacher_profile.display_name if (asg and asg.teacher_profile) else 'Faculty'
        d['subject_code'] = asg.subject.code if (asg and asg.subject) else 'SUB'
        if asg and asg.subject and not d.get('subject_name'):
            d['subject_name'] = asg.subject.name
        results.append(d)
    return jsonify({'grades': results})

@student_bp.route('/submissions/completed', methods=['GET'])
def get_completed_submissions():
    user = get_current_user()
    student = user.student_profile
    subs = Submission.query.filter_by(student_id=student.id).order_by(Submission.submitted_at.desc()).all()
    results = []
    for s in subs:
        d = s.to_dict()
        asg = s.assignment
        d['due_date'] = str(asg.due_date) if asg else None
        d['max_marks'] = asg.max_marks if asg else 100
        results.append(d)
    return jsonify({'submissions': results})

@student_bp.route('/submissions/<int:sub_id>/download', methods=['GET'])
def download_my_submission(sub_id):
    user = get_current_user()
    student = user.student_profile
    sub = Submission.query.filter_by(id=sub_id, student_id=student.id).first_or_404()
    if not os.path.exists(sub.file_path):
        return jsonify({'error': 'Physical file not found on server'}), 404
    return send_file(sub.file_path, as_attachment=True, download_name=sub.file_name)

@student_bp.route('/assignments/<int:asg_id>/download-ref', methods=['GET'])
def download_assignment_reference(asg_id):
    user = get_current_user()
    student = user.student_profile
    asg = Assignment.query.get_or_404(asg_id)

    # Enforce strict branch, semester, section authorization
    can_access, reason = AcademicService.can_student_access_assignment(student, asg)
    if not can_access:
        return jsonify({'error': f'Unauthorized: {reason}'}), 403

    if not asg.attachment_path or not os.path.exists(asg.attachment_path):
        return jsonify({'error': 'Reference file not available'}), 404
    return send_file(asg.attachment_path, as_attachment=True, download_name=asg.attachment_filename or 'assignment_reference.pdf')

@student_bp.route('/materials', methods=['GET'])
def get_materials():
    user = get_current_user()
    student = user.student_profile
    if not student:
        return jsonify({'error': 'Student profile not found'}), 404

    query_subj = request.args.get('subject_id')
    query_search = request.args.get('search', '').strip()
    
    # Restrict to authorized subjects in student's current semester & branch
    auth_subjects = AcademicService.get_student_authorized_subjects(student)
    auth_subj_ids = {s.id for s in auth_subjects}
    if not auth_subj_ids:
        return jsonify({'materials': []})

    q = StudyMaterial.query.filter(StudyMaterial.subject_id.in_(auth_subj_ids))
    sec = (student.section or 'A').strip().upper()
    q = q.filter(db.or_(StudyMaterial.section.in_(['ALL', 'all', sec]), StudyMaterial.section.is_(None)))

    if query_subj:
        try:
            subj_int = int(query_subj)
            if subj_int in auth_subj_ids:
                q = q.filter(StudyMaterial.subject_id == subj_int)
            else:
                return jsonify({'materials': []})
        except ValueError:
            pass

    if query_search:
        q = q.filter((StudyMaterial.title.ilike(f"%{query_search}%")) | (StudyMaterial.description.ilike(f"%{query_search}%")))
        
    materials = q.order_by(StudyMaterial.uploaded_at.desc()).all()
    accessible_materials = [m for m in materials if AcademicService.can_student_access_material(student, m)[0]]
    return jsonify({'materials': [m.to_dict() for m in accessible_materials]})

@student_bp.route('/materials/<int:mat_id>/download', methods=['GET'])
def download_material(mat_id):
    user = get_current_user()
    student = user.student_profile
    mat = StudyMaterial.query.get_or_404(mat_id)

    # Enforce strict branch, semester, section authorization
    can_access, reason = AcademicService.can_student_access_material(student, mat)
    if not can_access:
        return jsonify({'error': f'Unauthorized: {reason}'}), 403

    if not os.path.exists(mat.file_path):
        return jsonify({'error': 'Physical file not found on server'}), 404
        
    mat.download_count += 1
    db.session.commit()
    return send_file(mat.file_path, as_attachment=True, download_name=mat.file_name)
