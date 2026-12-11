from datetime import datetime
from backend.database import db

class StudyMaterial(db.Model):
    __tablename__ = 'study_materials'
    
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=True)
    subject_id = db.Column(db.Integer, db.ForeignKey('subjects.id'), nullable=False)
    teacher_id = db.Column(db.Integer, db.ForeignKey('teacher_profiles.id'), nullable=False)
    category = db.Column(db.String(50), default='Notes')  # Notes, PDF, Presentation, Syllabus, Lab Manual
    section = db.Column(db.String(10), default='ALL')
    department_id = db.Column(db.Integer, db.ForeignKey('departments.id'), nullable=True)
    semester = db.Column(db.Integer, nullable=True)
    file_name = db.Column(db.String(255), nullable=False)
    file_path = db.Column(db.String(500), nullable=False)
    file_size = db.Column(db.Integer, default=0)
    download_count = db.Column(db.Integer, default=0)
    uploaded_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Relationships
    department = db.relationship('Department')
    
    def to_dict(self):
        dept_id = self.department_id or (self.subject.department_id if self.subject else None)
        sem = self.semester or (self.subject.semester if self.subject else None)
        dept_name = self.department.name if self.department else (self.subject.department.name if (self.subject and self.subject.department) else None)
        dept_code = self.department.code if self.department else (self.subject.department.code if (self.subject and self.subject.department) else None)

        return {
            'id': self.id,
            'title': self.title,
            'description': self.description,
            'subject_id': self.subject_id,
            'subject_name': self.subject.name if self.subject else 'N/A',
            'subject_code': self.subject.code if self.subject else 'N/A',
            'teacher_id': self.teacher_id,
            'teacher_name': self.teacher_profile.display_name if self.teacher_profile else 'Teacher',
            'category': self.category,
            'section': self.section or 'ALL',
            'department_id': dept_id,
            'department_name': dept_name,
            'department_code': dept_code,
            'semester': sem,
            'file_name': self.file_name,
            'file_size': self.file_size,
            'download_count': self.download_count,
            'uploaded_at': self.uploaded_at.isoformat() if self.uploaded_at else None
        }
