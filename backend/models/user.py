from datetime import datetime
from werkzeug.security import generate_password_hash, check_password_hash
from backend.database import db

class User(db.Model):
    __tablename__ = 'users'
    
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False, index=True)
    email = db.Column(db.String(120), unique=True, nullable=True, index=True)
    password_hash = db.Column(db.String(256), nullable=False)
    role = db.Column(db.String(20), nullable=False)  # 'student', 'teacher', 'admin'
    full_name = db.Column(db.String(120), nullable=False)
    phone = db.Column(db.String(20), nullable=True)
    avatar_url = db.Column(db.String(255), nullable=True)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    student_profile = db.relationship('StudentProfile', backref='user', uselist=False, cascade='all, delete-orphan')
    teacher_profile = db.relationship('TeacherProfile', backref='user', uselist=False, cascade='all, delete-orphan')
    notifications = db.relationship('Notification', backref='user', lazy='dynamic', cascade='all, delete-orphan')
    
    def set_password(self, password):
        self.password_hash = generate_password_hash(password)
        
    def check_password(self, password):
        return check_password_hash(self.password_hash, password)
        
    def to_dict(self):
        data = {
            'id': self.id,
            'username': self.username,
            'email': self.email,
            'role': self.role,
            'full_name': self.full_name,
            'phone': self.phone,
            'avatar_url': self.avatar_url,
            'is_active': self.is_active,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }
        if self.role == 'student' and self.student_profile:
            data['student_profile'] = self.student_profile.to_dict()
        elif self.role == 'teacher' and self.teacher_profile:
            data['teacher_profile'] = self.teacher_profile.to_dict()
        return data


class StudentProfile(db.Model):
    __tablename__ = 'student_profiles'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, unique=True)
    roll_no = db.Column(db.String(40), unique=True, nullable=False, index=True)
    department_id = db.Column(db.Integer, db.ForeignKey('departments.id'), nullable=True)
    course_id = db.Column(db.Integer, db.ForeignKey('courses.id'), nullable=True)
    current_semester = db.Column(db.Integer, default=1)
    section = db.Column(db.String(10), default='A')
    academic_year = db.Column(db.String(20), default='1st Year')
    batch_year = db.Column(db.String(20), default='2024-2028')
    
    # Relationships
    department = db.relationship('Department', backref='students')
    course = db.relationship('Course', backref='students')
    enrollments = db.relationship('Enrollment', backref='student_profile', cascade='all, delete-orphan')
    attendance_records = db.relationship('AttendanceRecord', backref='student_profile', cascade='all, delete-orphan')
    submissions = db.relationship('Submission', backref='student_profile', cascade='all, delete-orphan')
    
    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'roll_no': self.roll_no,
            'department_id': self.department_id,
            'department_name': self.department.name if self.department else 'N/A',
            'course_id': self.course_id,
            'course_name': self.course.name if self.course else 'N/A',
            'course_code': self.course.code if self.course else 'N/A',
            'current_semester': self.current_semester,
            'section': self.section,
            'academic_year': self.academic_year,
            'batch_year': self.batch_year
        }


class TeacherProfile(db.Model):
    __tablename__ = 'teacher_profiles'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, unique=True)
    employee_id = db.Column(db.String(40), unique=True, nullable=True)
    title = db.Column(db.String(20), default='Prof.')  # Dr., Prof., Mr., Ms., Mrs.
    department_id = db.Column(db.Integer, db.ForeignKey('departments.id'), nullable=True)
    designation = db.Column(db.String(80), default='Assistant Professor')
    specialization = db.Column(db.String(120), nullable=True)
    
    # Relationships
    department = db.relationship('Department', backref='teachers')
    teaching_assignments = db.relationship('SubjectTeacher', backref='teacher_profile', cascade='all, delete-orphan')
    created_assignments = db.relationship('Assignment', backref='teacher_profile', cascade='all, delete-orphan')
    uploaded_materials = db.relationship('StudyMaterial', backref='teacher_profile', cascade='all, delete-orphan')
    
    @property
    def display_name(self):
        return f"{self.title} {self.user.full_name}" if self.user else self.title

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'employee_id': self.employee_id,
            'title': self.title,
            'department_id': self.department_id,
            'department_name': self.department.name if self.department else 'N/A',
            'designation': self.designation,
            'specialization': self.specialization,
            'display_name': self.display_name,
            'allocations': [a.to_dict() for a in self.teaching_assignments]
        }


class AuditLog(db.Model):
    __tablename__ = 'audit_logs'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    action = db.Column(db.String(80), nullable=False)
    entity_type = db.Column(db.String(50), nullable=False)
    entity_id = db.Column(db.String(50), nullable=True)
    details = db.Column(db.Text, nullable=True)
    ip_address = db.Column(db.String(50), nullable=True)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)
    
    user = db.relationship('User', backref='audit_logs')
    
    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'user_name': self.user.full_name if self.user else 'System',
            'action': self.action,
            'entity_type': self.entity_type,
            'entity_id': self.entity_id,
            'details': self.details,
            'timestamp': self.timestamp.isoformat() if self.timestamp else None
        }
