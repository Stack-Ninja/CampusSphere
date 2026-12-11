from datetime import datetime
from backend.database import db

class Assignment(db.Model):
    __tablename__ = 'assignments'
    
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=True)
    subject_id = db.Column(db.Integer, db.ForeignKey('subjects.id'), nullable=False)
    teacher_id = db.Column(db.Integer, db.ForeignKey('teacher_profiles.id'), nullable=False)
    department_id = db.Column(db.Integer, db.ForeignKey('departments.id'), nullable=True)
    semester = db.Column(db.Integer, nullable=True)
    class_name = db.Column(db.String(80), nullable=True)  # e.g. 'CSE 2nd Year'
    section = db.Column(db.String(10), default='A')
    due_date = db.Column(db.Date, nullable=False)
    max_marks = db.Column(db.Integer, default=100)
    attachment_filename = db.Column(db.String(255), nullable=True)
    attachment_path = db.Column(db.String(500), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Relationships
    department = db.relationship('Department')
    submissions = db.relationship('Submission', backref='assignment', cascade='all, delete-orphan')
    
    def to_dict(self, student_id=None):
        dept_id = self.department_id or (self.subject.department_id if self.subject else None)
        sem = self.semester or (self.subject.semester if self.subject else None)
        dept_name = self.department.name if self.department else (self.subject.department.name if (self.subject and self.subject.department) else None)
        dept_code = self.department.code if self.department else (self.subject.department.code if (self.subject and self.subject.department) else None)

        data = {
            'id': self.id,
            'title': self.title,
            'description': self.description,
            'subject_id': self.subject_id,
            'subject_name': self.subject.name if self.subject else 'General',
            'subject_code': self.subject.code if self.subject else 'GEN',
            'teacher_id': self.teacher_id,
            'teacher_name': self.teacher_profile.display_name if self.teacher_profile else 'Teacher',
            'department_id': dept_id,
            'department_name': dept_name,
            'department_code': dept_code,
            'semester': sem,
            'class_name': self.class_name,
            'section': self.section,
            'due_date': str(self.due_date),
            'max_marks': self.max_marks,
            'attachment_filename': self.attachment_filename,
            'has_attachment': bool(self.attachment_path),
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'total_submissions': len(self.submissions)
        }
        if student_id:
            sub = next((s for s in self.submissions if s.student_id == student_id), None)
            data['my_submission'] = sub.to_dict() if sub else None
            data['is_submitted'] = bool(sub)
            data['is_hidden_by_me'] = sub.is_hidden_by_student if sub else False
        return data


class Submission(db.Model):
    __tablename__ = 'submissions'
    
    id = db.Column(db.Integer, primary_key=True)
    assignment_id = db.Column(db.Integer, db.ForeignKey('assignments.id', ondelete='CASCADE'), nullable=False)
    student_id = db.Column(db.Integer, db.ForeignKey('student_profiles.id', ondelete='CASCADE'), nullable=False)
    submitted_at = db.Column(db.DateTime, default=datetime.utcnow)
    file_name = db.Column(db.String(255), nullable=False)
    file_path = db.Column(db.String(500), nullable=False)
    file_type = db.Column(db.String(50), nullable=True)
    file_size = db.Column(db.Integer, default=0)
    sha256_hash = db.Column(db.String(64), nullable=True, index=True)
    extracted_text = db.Column(db.Text, nullable=True)
    status = db.Column(db.String(30), default='submitted')  # submitted, graded, flagged
    is_hidden_by_student = db.Column(db.Boolean, default=False)
    
    # Relationships
    grade = db.relationship('GradeFeedback', backref='submission', uselist=False, cascade='all, delete-orphan')
    plagiarism_reports = db.relationship('PlagiarismReport', 
                                         foreign_keys='PlagiarismReport.submission_id',
                                         backref='submission', cascade='all, delete-orphan')
    
    def to_dict(self):
        student = self.student_profile
        user = student.user if student else None
        asg = self.assignment
        return {
            'id': self.id,
            'assignment_id': self.assignment_id,
            'assignment_title': asg.title if asg else None,
            'subject_name': asg.subject.name if asg and asg.subject else None,
            'class_name': asg.class_name if asg else None,
            'section': asg.section if asg else None,
            'student_id': self.student_id,
            'student_name': user.full_name if user else None,
            'roll_no': student.roll_no if student else None,
            'submitted_at': self.submitted_at.isoformat() if self.submitted_at else None,
            'file_name': self.file_name,
            'file_size': self.file_size,
            'sha256_hash': self.sha256_hash,
            'has_text': bool(self.extracted_text),
            'status': self.status,
            'is_hidden_by_student': self.is_hidden_by_student,
            'grade': self.grade.to_dict() if self.grade else None
        }


class GradeFeedback(db.Model):
    __tablename__ = 'grades_feedback'
    
    id = db.Column(db.Integer, primary_key=True)
    submission_id = db.Column(db.Integer, db.ForeignKey('submissions.id', ondelete='CASCADE'), nullable=False, unique=True)
    teacher_id = db.Column(db.Integer, db.ForeignKey('teacher_profiles.id'), nullable=False)
    marks_obtained = db.Column(db.Float, nullable=True)
    grade_letter = db.Column(db.String(5), nullable=True)  # A+, A, B, C, F
    feedback_text = db.Column(db.Text, nullable=True)
    graded_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    teacher = db.relationship('TeacherProfile')
    
    def to_dict(self):
        return {
            'id': self.id,
            'submission_id': self.submission_id,
            'marks_obtained': self.marks_obtained,
            'grade_letter': self.grade_letter,
            'feedback_text': self.feedback_text,
            'graded_by': self.teacher.display_name if self.teacher else 'Teacher',
            'graded_at': self.graded_at.isoformat() if self.graded_at else None
        }
