import json
from datetime import datetime
from backend.database import db

class PlagiarismReport(db.Model):
    __tablename__ = 'plagiarism_reports'
    
    id = db.Column(db.Integer, primary_key=True)
    submission_id = db.Column(db.Integer, db.ForeignKey('submissions.id', ondelete='CASCADE'), nullable=False)
    compared_submission_id = db.Column(db.Integer, db.ForeignKey('submissions.id', ondelete='CASCADE'), nullable=True)
    
    overall_similarity_pct = db.Column(db.Float, default=0.0)
    exact_hash_match = db.Column(db.Boolean, default=False)
    exact_match_pct = db.Column(db.Float, default=0.0)
    tfidf_cosine_pct = db.Column(db.Float, default=0.0)
    ngram_overlap_pct = db.Column(db.Float, default=0.0)
    semantic_similarity_pct = db.Column(db.Float, default=0.0)
    ocr_confidence_pct = db.Column(db.Float, default=0.0)
    
    matching_segments_json = db.Column(db.Text, default='[]')
    analysis_details_json = db.Column(db.Text, default='{}')
    
    teacher_review_status = db.Column(db.String(30), default='pending')  # pending, cleared, flagged_plagiarized
    teacher_notes = db.Column(db.Text, nullable=True)
    analyzed_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    compared_submission = db.relationship('Submission', foreign_keys=[compared_submission_id])
    
    def to_dict(self):
        try:
            segments = json.loads(self.matching_segments_json) if self.matching_segments_json else []
        except Exception:
            segments = []
        try:
            details = json.loads(self.analysis_details_json) if self.analysis_details_json else {}
        except Exception:
            details = {}
            
        comp_sub = self.compared_submission
        comp_student = comp_sub.student_profile if comp_sub else None
        comp_user = comp_student.user if comp_student else None
        
        main_student = self.submission.student_profile if self.submission else None
        main_user = main_student.user if main_student else None
        
        return {
            'id': self.id,
            'submission_id': self.submission_id,
            'student_name': main_user.full_name if main_user else 'Student',
            'roll_no': main_student.roll_no if main_student else 'N/A',
            'file_name': self.submission.file_name if self.submission else 'N/A',
            
            'compared_submission_id': self.compared_submission_id,
            'compared_student_name': comp_user.full_name if comp_user else 'Another Student',
            'compared_roll_no': comp_student.roll_no if comp_student else 'N/A',
            'compared_file_name': comp_sub.file_name if comp_sub else 'N/A',
            
            'overall_similarity_pct': round(self.overall_similarity_pct, 1),
            'exact_hash_match': self.exact_hash_match,
            'exact_match_pct': round(self.exact_match_pct, 1),
            'tfidf_cosine_pct': round(self.tfidf_cosine_pct, 1),
            'ngram_overlap_pct': round(self.ngram_overlap_pct, 1),
            'semantic_similarity_pct': round(self.semantic_similarity_pct, 1),
            'ocr_confidence_pct': round(self.ocr_confidence_pct, 1),
            
            'matching_segments': segments,
            'analysis_details': details,
            'teacher_review_status': self.teacher_review_status,
            'teacher_notes': self.teacher_notes,
            'analyzed_at': self.analyzed_at.isoformat() if self.analyzed_at else None
        }
