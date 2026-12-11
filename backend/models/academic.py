from datetime import datetime
from backend.database import db

class Department(db.Model):
    __tablename__ = 'departments'
    
    id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.String(20), unique=True, nullable=False)
    name = db.Column(db.String(120), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    courses = db.relationship('Course', backref='department', lazy='dynamic')
    subjects = db.relationship('Subject', backref='department', lazy='dynamic')
    
    def to_dict(self):
        return {
            'id': self.id,
            'code': self.code,
            'name': self.name,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }


class Course(db.Model):
    __tablename__ = 'courses'
    
    id = db.Column(db.Integer, primary_key=True)
    department_id = db.Column(db.Integer, db.ForeignKey('departments.id'), nullable=False)
    code = db.Column(db.String(40), unique=True, nullable=False)
    name = db.Column(db.String(120), nullable=False)
    duration_years = db.Column(db.Integer, default=4)
    
    def to_dict(self):
        return {
            'id': self.id,
            'department_id': self.department_id,
            'department_name': self.department.name if self.department else None,
            'code': self.code,
            'name': self.name,
            'duration_years': self.duration_years
        }


class AcademicSession(db.Model):
    __tablename__ = 'academic_sessions'
    
    id = db.Column(db.Integer, primary_key=True)
    session_name = db.Column(db.String(40), unique=True, nullable=False)  # e.g., '2026-2027'
    is_current = db.Column(db.Boolean, default=False)
    start_date = db.Column(db.Date, nullable=True)
    end_date = db.Column(db.Date, nullable=True)
    
    def to_dict(self):
        return {
            'id': self.id,
            'session_name': self.session_name,
            'is_current': self.is_current,
            'start_date': str(self.start_date) if self.start_date else None,
            'end_date': str(self.end_date) if self.end_date else None
        }


class Subject(db.Model):
    __tablename__ = 'subjects'
    
    id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.String(30), unique=True, nullable=False)
    name = db.Column(db.String(120), nullable=False)
    department_id = db.Column(db.Integer, db.ForeignKey('departments.id'), nullable=False)
    semester = db.Column(db.Integer, default=1)
    credits = db.Column(db.Integer, default=4)
    
    # Relationships
    teachers = db.relationship('SubjectTeacher', backref='subject', cascade='all, delete-orphan')
    enrollments = db.relationship('Enrollment', backref='subject', cascade='all, delete-orphan')
    assignments = db.relationship('Assignment', backref='subject', cascade='all, delete-orphan')
    study_materials = db.relationship('StudyMaterial', backref='subject', cascade='all, delete-orphan')
    attendance_sessions = db.relationship('AttendanceSession', backref='subject', cascade='all, delete-orphan')
    
    def to_dict(self):
        return {
            'id': self.id,
            'code': self.code,
            'name': self.name,
            'department_id': self.department_id,
            'department_name': self.department.name if self.department else None,
            'semester': self.semester,
            'credits': self.credits
        }


class SubjectTeacher(db.Model):
    __tablename__ = 'subject_teachers'
    
    id = db.Column(db.Integer, primary_key=True)
    subject_id = db.Column(db.Integer, db.ForeignKey('subjects.id'), nullable=False)
    teacher_id = db.Column(db.Integer, db.ForeignKey('teacher_profiles.id'), nullable=False)
    section = db.Column(db.String(10), default='A')
    academic_session_id = db.Column(db.Integer, db.ForeignKey('academic_sessions.id'), nullable=True)
    
    session = db.relationship('AcademicSession')
    
    def to_dict(self):
        sem = self.subject.semester if self.subject else None
        acad_year = None
        if sem:
            if sem in [1, 2]:
                acad_year = '1st Year'
            elif sem in [3, 4]:
                acad_year = '2nd Year'
            elif sem in [5, 6]:
                acad_year = '3rd Year'
            elif sem in [7, 8]:
                acad_year = '4th Year'

        return {
            'id': self.id,
            'subject_id': self.subject_id,
            'subject_code': self.subject.code if self.subject else None,
            'subject_name': self.subject.name if self.subject else None,
            'department_id': self.subject.department_id if self.subject else None,
            'department_name': self.subject.department.name if self.subject and self.subject.department else None,
            'department_code': self.subject.department.code if self.subject and self.subject.department else None,
            'semester': sem,
            'academic_year': acad_year,
            'teacher_id': self.teacher_id,
            'teacher_name': self.teacher_profile.display_name if self.teacher_profile else None,
            'teacher_emp_id': self.teacher_profile.employee_id if self.teacher_profile else None,
            'section': self.section or 'A',
            'academic_session_id': self.academic_session_id,
            'session_name': self.session.session_name if self.session else '2026-2027'
        }


class Enrollment(db.Model):
    __tablename__ = 'enrollments'
    
    id = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(db.Integer, db.ForeignKey('student_profiles.id'), nullable=False)
    subject_id = db.Column(db.Integer, db.ForeignKey('subjects.id'), nullable=False)
    academic_session_id = db.Column(db.Integer, db.ForeignKey('academic_sessions.id'), nullable=True)
    enrolled_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    session = db.relationship('AcademicSession')
    
    def to_dict(self):
        return {
            'id': self.id,
            'student_id': self.student_id,
            'student_name': self.student_profile.user.full_name if self.student_profile and self.student_profile.user else None,
            'roll_no': self.student_profile.roll_no if self.student_profile else None,
            'subject_id': self.subject_id,
            'subject_name': self.subject.name if self.subject else None,
            'subject_code': self.subject.code if self.subject else None,
            'enrolled_at': self.enrolled_at.isoformat() if self.enrolled_at else None
        }
