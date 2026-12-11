from datetime import datetime, date
from backend.database import db

class AttendanceSession(db.Model):
    __tablename__ = 'attendance_sessions'
    
    id = db.Column(db.Integer, primary_key=True)
    subject_id = db.Column(db.Integer, db.ForeignKey('subjects.id'), nullable=False)
    teacher_id = db.Column(db.Integer, db.ForeignKey('teacher_profiles.id'), nullable=False)
    section = db.Column(db.String(10), nullable=False)
    lecture_date = db.Column(db.Date, nullable=False, default=date.today)
    time_slot = db.Column(db.String(40), default='Period 1 (09:00 - 10:00)')
    topic_covered = db.Column(db.String(255), nullable=True)
    academic_session_id = db.Column(db.Integer, db.ForeignKey('academic_sessions.id'), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Relationships
    records = db.relationship('AttendanceRecord', backref='session', cascade='all, delete-orphan')
    teacher = db.relationship('TeacherProfile')
    session_academic = db.relationship('AcademicSession')
    
    # Unique constraint to prevent duplicate attendance session for same subject, section, date, and slot
    __table_args__ = (
        db.UniqueConstraint('subject_id', 'section', 'lecture_date', 'time_slot', name='unique_attendance_slot'),
    )
    
    def to_dict(self):
        present_count = sum(1 for r in self.records if r.status == 'PRESENT')
        absent_count = sum(1 for r in self.records if r.status == 'ABSENT')
        leave_count = sum(1 for r in self.records if r.status == 'LEAVE')
        total = len(self.records)
        pct = round((present_count / total * 100), 1) if total > 0 else 0
        
        return {
            'id': self.id,
            'subject_id': self.subject_id,
            'subject_name': self.subject.name if self.subject else None,
            'subject_code': self.subject.code if self.subject else None,
            'teacher_id': self.teacher_id,
            'teacher_name': self.teacher.display_name if self.teacher else None,
            'section': self.section,
            'lecture_date': str(self.lecture_date),
            'time_slot': self.time_slot,
            'topic_covered': self.topic_covered,
            'present_count': present_count,
            'absent_count': absent_count,
            'leave_count': leave_count,
            'total_students': total,
            'attendance_percentage': pct,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }


class AttendanceRecord(db.Model):
    __tablename__ = 'attendance_records'
    
    id = db.Column(db.Integer, primary_key=True)
    session_id = db.Column(db.Integer, db.ForeignKey('attendance_sessions.id', ondelete='CASCADE'), nullable=False)
    student_id = db.Column(db.Integer, db.ForeignKey('student_profiles.id', ondelete='CASCADE'), nullable=False)
    status = db.Column(db.String(15), nullable=False, default='PRESENT')  # 'PRESENT', 'ABSENT', 'LEAVE'
    remarks = db.Column(db.String(255), nullable=True)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    __table_args__ = (
        db.UniqueConstraint('session_id', 'student_id', name='unique_session_student_attendance'),
    )
    
    def to_dict(self):
        student = self.student_profile
        user = student.user if student else None
        return {
            'id': self.id,
            'session_id': self.session_id,
            'student_id': self.student_id,
            'roll_no': student.roll_no if student else None,
            'student_name': user.full_name if user else None,
            'status': self.status,
            'remarks': self.remarks,
            'lecture_date': str(self.session.lecture_date) if self.session else None,
            'subject_name': self.session.subject.name if self.session and self.session.subject else None
        }


class AttendanceAudit(db.Model):
    __tablename__ = 'attendance_audits'
    
    id = db.Column(db.Integer, primary_key=True)
    session_id = db.Column(db.Integer, db.ForeignKey('attendance_sessions.id'), nullable=False)
    student_id = db.Column(db.Integer, db.ForeignKey('student_profiles.id'), nullable=False)
    changed_by_user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    old_status = db.Column(db.String(15), nullable=False)
    new_status = db.Column(db.String(15), nullable=False)
    reason = db.Column(db.String(255), nullable=True)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)
    
    changer = db.relationship('User')
    student = db.relationship('StudentProfile')
    session = db.relationship('AttendanceSession')
    
    def to_dict(self):
        return {
            'id': self.id,
            'session_id': self.session_id,
            'student_roll': self.student.roll_no if self.student else None,
            'student_name': self.student.user.full_name if self.student and self.student.user else None,
            'changed_by': self.changer.full_name if self.changer else 'Unknown',
            'old_status': self.old_status,
            'new_status': self.new_status,
            'reason': self.reason,
            'timestamp': self.timestamp.isoformat() if self.timestamp else None
        }
