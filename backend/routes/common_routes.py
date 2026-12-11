from datetime import datetime
from flask import Blueprint, request, jsonify
from backend.database import db
from backend.models.announcement import Announcement, Notification
from backend.models.academic import Subject, Department, Course, AcademicSession
from backend.services.auth_service import login_required, role_required, get_current_user, log_audit
from backend.services.notification_service import NotificationService

common_bp = Blueprint('common', __name__, url_prefix='/api/common')

@common_bp.route('/announcements', methods=['GET'])
def get_announcements():
    user = get_current_user()
    role = user.role if user else 'STUDENT'
    
    q = Announcement.query.filter(
        (Announcement.target_role == 'ALL') | 
        (Announcement.target_role == role.upper())
    )
    
    cat = request.args.get('category')
    if cat:
        q = q.filter_by(category=cat)
        
    announcements = q.order_by(Announcement.is_pinned.desc(), Announcement.created_at.desc()).all()
    return jsonify({'announcements': [a.to_dict() for a in announcements]})

@common_bp.route('/announcements', methods=['POST'])
@login_required
@role_required(['teacher', 'admin'])
def create_announcement():
    user = get_current_user()
    data = request.get_json() or {}
    
    title = data.get('title', '').strip()
    content = data.get('content', '').strip()
    category = data.get('category', 'General')
    target_role = data.get('target_role', 'ALL').upper()
    is_pinned = bool(data.get('is_pinned', False))
    
    if not title or not content:
        return jsonify({'error': 'Title and content are required'}), 400
        
    a = Announcement(
        title=title,
        content=content,
        category=category,
        target_role=target_role,
        published_by_user_id=user.id,
        is_pinned=is_pinned
    )
    db.session.add(a)
    db.session.commit()
    
    log_audit('CREATE_ANNOUNCEMENT', 'Announcement', a.id, f"Published announcement '{title}'", user.id)
    return jsonify({'message': 'Announcement published successfully', 'announcement': a.to_dict()}), 201

@common_bp.route('/notifications', methods=['GET'])
@login_required
def get_notifications():
    user = get_current_user()
    NotificationService.ensure_columns()
    
    # Run automated smart milestone reminders
    try:
        NotificationService.check_and_trigger_automated_reminders(user)
    except Exception:
        db.session.rollback()

    all_user_notifs = Notification.query.filter_by(user_id=user.id).all()
    unread_count = sum(1 for n in all_user_notifs if not n.is_read)
    
    # Calculate category counts across all notifications
    cat_counts = {
        'all': len(all_user_notifs),
        'critical': sum(1 for n in all_user_notifs if (n.category or '').startswith('Critical') or n.priority == 'critical'),
        'important': sum(1 for n in all_user_notifs if (n.category or '').startswith('Important') or n.priority in ['high', 'medium']),
        'general': sum(1 for n in all_user_notifs if (n.category or '').startswith('General') or n.priority == 'low')
    }

    # Filter by category if requested
    cat_filter = request.args.get('category', '').strip().lower()
    search_query = request.args.get('search', '').strip().lower()

    filtered = all_user_notifs
    if cat_filter in ['critical', 'critical alerts']:
        filtered = [n for n in filtered if (n.category or '').startswith('Critical') or n.priority == 'critical']
    elif cat_filter in ['important', 'important notifications']:
        filtered = [n for n in filtered if (n.category or '').startswith('Important') or n.priority in ['high', 'medium']]
    elif cat_filter in ['general', 'general notifications']:
        filtered = [n for n in filtered if (n.category or '').startswith('General') or n.priority == 'low']

    if search_query:
        filtered = [n for n in filtered if search_query in (n.title or '').lower() or search_query in (n.message or '').lower()]

    # Priority ranking for sorting: Critical (4) > High (3) > Medium (2) > Low (1)
    priority_weights = {'critical': 4, 'high': 3, 'medium': 2, 'low': 1}
    def notif_sort_key(n):
        p_weight = priority_weights.get((n.priority or 'medium').lower(), 2)
        unread_weight = 1 if not n.is_read else 0
        return (p_weight, unread_weight, n.created_at or datetime.min)

    sorted_notifs = sorted(filtered, key=notif_sort_key, reverse=True)

    return jsonify({
        'notifications': [n.to_dict() for n in sorted_notifs[:35]],
        'unread_count': unread_count,
        'category_counts': cat_counts
    })

@common_bp.route('/notifications/<int:notif_id>/read', methods=['POST'])
@login_required
def mark_notification_read(notif_id):
    user = get_current_user()
    n = Notification.query.filter_by(id=notif_id, user_id=user.id).first()
    if not n:
        return jsonify({'error': 'Notification not found'}), 404
    try:
        if not n.is_read:
            n.is_read = True
            db.session.commit()
        unread_count = Notification.query.filter_by(user_id=user.id, is_read=False).count()
        return jsonify({
            'message': 'Notification marked as read',
            'notification_id': notif_id,
            'unread_count': unread_count
        })
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': f'Failed to mark notification as read: {str(e)}'}), 500

@common_bp.route('/notifications/mark-all-read', methods=['POST'])
@login_required
def mark_all_read():
    user = get_current_user()
    try:
        updated_count = Notification.query.filter_by(user_id=user.id, is_read=False).update(
            {'is_read': True},
            synchronize_session=False
        )
        db.session.commit()
        return jsonify({
            'message': 'All notifications marked as read.',
            'updated_count': updated_count,
            'unread_count': 0
        })
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': f'Failed to mark notifications as read: {str(e)}'}), 500

@common_bp.route('/subjects', methods=['GET'])
def get_subjects():
    subjects = Subject.query.all()
    return jsonify({'subjects': [s.to_dict() for s in subjects]})

@common_bp.route('/departments', methods=['GET'])
def get_departments():
    depts = Department.query.all()
    return jsonify({'departments': [d.to_dict() for d in depts]})

@common_bp.route('/academic-options', methods=['GET'])
def get_academic_options():
    depts = [d.to_dict() for d in Department.query.all()]
    courses = [c.to_dict() for c in Course.query.all()]
    subjects = [s.to_dict() for s in Subject.query.all()]
    sessions = [s.to_dict() for s in AcademicSession.query.all()]
    if not sessions:
        sessions = [{'id': 1, 'session_name': '2026-2027', 'is_current': True}]
    
    return jsonify({
        'departments': depts,
        'courses': courses,
        'subjects': subjects,
        'sessions': sessions,
        'classes': ['CSE', 'CSE-AI', 'CSE-DS', 'CSE-AIML', 'IT', 'ECE', 'ME'],
        'years': ['1st Year', '2nd Year', '3rd Year', '4th Year'],
        'sections': ['ALL', 'A', 'B', 'C', 'D'],
        'semesters': [1, 2, 3, 4, 5, 6, 7, 8],
        'time_slots': [
            'Period 1 (09:00 - 10:00)',
            'Period 2 (10:00 - 11:00)',
            'Period 3 (11:15 - 12:15)',
            'Period 4 (12:15 - 01:15)',
            'Period 5 (02:00 - 03:00)',
            'Period 6 (03:00 - 04:00)'
        ]
    })
