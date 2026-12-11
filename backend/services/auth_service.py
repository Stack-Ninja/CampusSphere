from functools import wraps
from flask import session, jsonify, request
from backend.models.user import User, AuditLog
from backend.database import db

def get_current_user():
    user_id = session.get('user_id')
    if not user_id:
        return None
    return User.query.get(user_id)

def login_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        user = get_current_user()
        if not user or not user.is_active:
            return jsonify({'error': 'Unauthorized: Please log in to continue', 'authenticated': False}), 401
        return f(*args, **kwargs)
    return decorated_function

def role_required(allowed_roles):
    def decorator(f):
        @wraps(f)
        def decorated_function(*args, **kwargs):
            user = get_current_user()
            if not user or not user.is_active:
                return jsonify({'error': 'Unauthorized: Session expired or invalid', 'authenticated': False}), 401
            if user.role not in allowed_roles:
                return jsonify({
                    'error': f"Forbidden: '{user.role}' role does not have permission for this resource",
                    'required_roles': allowed_roles,
                    'user_role': user.role
                }), 403
            return f(*args, **kwargs)
        return decorated_function
    return decorator

# Decorator aliases
require_auth = login_required
require_role = role_required

def log_audit(action, entity_type, entity_id=None, details=None, user_id=None):
    try:
        if not user_id:
            user = get_current_user()
            user_id = user.id if user else None
            
        ip = request.remote_addr if request else '127.0.0.1'
        log = AuditLog(
            user_id=user_id,
            action=action,
            entity_type=entity_type,
            entity_id=str(entity_id) if entity_id else None,
            details=details,
            ip_address=ip
        )
        db.session.add(log)
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        print(f"Audit log failed: {e}")
