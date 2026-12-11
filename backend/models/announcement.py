from datetime import datetime
from backend.database import db

class Announcement(db.Model):
    __tablename__ = 'announcements'
    
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200), nullable=False)
    content = db.Column(db.Text, nullable=False)
    category = db.Column(db.String(50), default='General')  # College, Department, Exam, Assignment, Notice
    target_role = db.Column(db.String(20), default='ALL')   # ALL, STUDENT, TEACHER
    published_by_user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    is_pinned = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    publisher = db.relationship('User')
    
    def to_dict(self):
        return {
            'id': self.id,
            'title': self.title,
            'content': self.content,
            'category': self.category,
            'target_role': self.target_role,
            'publisher_name': self.publisher.full_name if self.publisher else 'CampusSphere Admin',
            'is_pinned': self.is_pinned,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }


class Notification(db.Model):
    __tablename__ = 'notifications'
    
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False)
    title = db.Column(db.String(150), nullable=False)
    message = db.Column(db.Text, nullable=False)
    type = db.Column(db.String(20), default='info')  # info, warning, danger, success
    category = db.Column(db.String(50), default='General')  # Critical, Important, General
    priority = db.Column(db.String(20), default='medium')   # critical, high, medium, low
    is_read = db.Column(db.Boolean, default=False)
    link_url = db.Column(db.String(255), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'title': self.title,
            'message': self.message,
            'type': self.type or 'info',
            'category': self.category or 'General',
            'priority': self.priority or 'medium',
            'is_read': self.is_read,
            'link_url': self.link_url,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }
