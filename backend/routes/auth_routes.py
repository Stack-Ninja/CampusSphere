import os
import time
from datetime import datetime
from flask import Blueprint, request, jsonify, session
from backend.config import Config
from backend.database import db
from backend.models.user import User, StudentProfile, TeacherProfile
from backend.models.academic import Department, Subject, SubjectTeacher
from backend.services.auth_service import login_required, get_current_user, log_audit
from backend.services.notification_service import NotificationService
from backend.services.academic_service import AcademicService

auth_bp = Blueprint('auth', __name__, url_prefix='/api/auth')

@auth_bp.route('/register', methods=['POST'])
def register():
    # Strict Backend Security: Public registration is completely disabled
    current_admin = get_current_user()
    if not current_admin or not current_admin.is_active or current_admin.role != 'admin':
        return jsonify({
            'error': 'Public registration is disabled. Only administrators can create new accounts.'
        }), 403

    data = request.get_json() or {}
    role = data.get('role', 'student').lower()
    full_name = data.get('full_name', '').strip()
    password = data.get('password', '')
    confirm = data.get('confirm_password', '')
    
    if not full_name or not password:
        return jsonify({'error': 'Name and password are required'}), 400
    if password != confirm:
        return jsonify({'error': 'Passwords do not match'}), 400
    if len(password) < 4:
        return jsonify({'error': 'Password must be at least 4 characters'}), 400

    if role == 'student':
        roll_no = data.get('roll_no', '').strip()
        if not roll_no:
            return jsonify({'error': 'Roll number is required for students'}), 400
            
        existing_profile = StudentProfile.query.filter_by(roll_no=roll_no).first()
        if existing_profile:
            return jsonify({'error': f'Roll No {roll_no} is already registered'}), 400
            
        username = roll_no.lower()
        if User.query.filter_by(username=username).first():
            return jsonify({'error': 'A user with this identifier already exists'}), 400
            
        user = User(
            username=username,
            email=data.get('email') or f"{roll_no.lower()}@college.edu",
            role='student',
            full_name=full_name
        )
        user.set_password(password)
        db.session.add(user)
        db.session.flush()
        
        # Default to department 1 (CSE)
        dept = Department.query.first()
        dept_id = dept.id if dept else None
        
        acad_year = data.get('academic_year', '1st Year')
        valid_sems = AcademicService.get_valid_semesters_for_year(acad_year)
        init_sem = valid_sems[0] if valid_sems else 1
        sem_input = data.get('current_semester')
        if sem_input:
            try:
                parsed_sem = int(sem_input)
                if parsed_sem in valid_sems:
                    init_sem = parsed_sem
            except (ValueError, TypeError):
                pass

        student_prof = StudentProfile(
            user_id=user.id,
            roll_no=roll_no,
            department_id=dept_id,
            current_semester=init_sem,
            section=data.get('section', 'A'),
            academic_year=acad_year
        )
        db.session.add(student_prof)
        db.session.commit()
        
        log_audit('REGISTER_STUDENT', 'User', user.id, f"Registered student {roll_no}", user.id)
        
        # Notify Administrators
        NotificationService.broadcast_role(
            role='admin',
            title=f"👤 New Student Registered: {full_name}",
            message=f"Student {full_name} enrolled with Roll No {roll_no} in section {student_prof.section}.",
            category='Important Notifications',
            priority='high',
            link_url="/#admin/users",
            notif_type='info'
        )

        return jsonify({'message': 'Student registered successfully', 'user': user.to_dict()}), 201

    elif role == 'teacher':
        username = data.get('username', '').strip().lower()
        title = data.get('title', 'Prof.').strip()
        subject_name = data.get('subject', '').strip()
        
        if not username:
            return jsonify({'error': 'Username is required for teachers'}), 400
        if User.query.filter_by(username=username).first():
            return jsonify({'error': f"Username '{username}' is already taken"}), 400
            
        user = User(
            username=username,
            email=data.get('email') or f"{username}@college.edu",
            role='teacher',
            full_name=full_name
        )
        user.set_password(password)
        db.session.add(user)
        db.session.flush()
        
        dept = Department.query.first()
        dept_id = dept.id if dept else None
        
        teacher_prof = TeacherProfile(
            user_id=user.id,
            employee_id=f"EMP-{user.id:04d}",
            title=title,
            department_id=dept_id,
            designation='Assistant Professor',
            specialization=subject_name or 'Computer Science'
        )
        db.session.add(teacher_prof)
        db.session.commit()
        
        # If subject given, link or create subject teacher
        if subject_name and dept_id:
            subj = Subject.query.filter(Subject.name.ilike(f"%{subject_name}%")).first()
            if subj:
                st = SubjectTeacher(subject_id=subj.id, teacher_id=teacher_prof.id, section='A')
                db.session.add(st)
                db.session.commit()
                
        log_audit('REGISTER_TEACHER', 'User', user.id, f"Registered teacher {username}", user.id)
        
        # Notify Administrators
        NotificationService.broadcast_role(
            role='admin',
            title=f"👤 New Faculty Registered: {full_name}",
            message=f"Faculty account created for {full_name} ({username}) in {teacher_prof.department.name if teacher_prof.department else 'Engineering'}.",
            category='Important Notifications',
            priority='high',
            link_url="/#admin/users",
            notif_type='info'
        )

        return jsonify({'message': 'Teacher registered successfully', 'user': user.to_dict()}), 201
        
    return jsonify({'error': 'Invalid role specified'}), 400

@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json() or {}
    identifier = (data.get('login_id') or data.get('username') or data.get('identifier') or '').strip()
    password = data.get('password', '')
    
    if not identifier or not password:
        return jsonify({'error': 'Identifier and password are required'}), 400

    # 1. Search by student roll no first
    user = None
    student_profile = StudentProfile.query.filter_by(roll_no=identifier).first()
    if student_profile:
        user = student_profile.user
        
    # 2. Search by username or email
    if not user:
        user = User.query.filter(
            (User.username.ilike(identifier)) | (User.email.ilike(identifier))
        ).first()

    if not user or not user.check_password(password):
        return jsonify({'error': 'Invalid credentials. Please verify your username/roll and password.'}), 401

    if not user.is_active:
        return jsonify({'error': 'Account is deactivated. Contact campus administrator.'}), 403

    # Set session
    session.clear()
    session['user_id'] = user.id
    session['role'] = user.role
    session.permanent = True

    log_audit('LOGIN', 'User', user.id, f"User {user.username} logged in as {user.role}", user.id)
    
    redirect_map = {
        'student': '/#student/overview',
        'teacher': '/#teacher/overview',
        'admin': '/#admin/overview'
    }

    return jsonify({
        'message': 'Login successful',
        'user': user.to_dict(),
        'redirect_url': redirect_map.get(user.role, '/#dashboard')
    })

@auth_bp.route('/me', methods=['GET'])
def get_me():
    user = get_current_user()
    if not user:
        return jsonify({'authenticated': False}), 401
    return jsonify({'authenticated': True, 'user': user.to_dict()})

@auth_bp.route('/logout', methods=['POST'])
def logout():
    user = get_current_user()
    if user:
        log_audit('LOGOUT', 'User', user.id, f"User {user.username} logged out", user.id)
    session.clear()
    return jsonify({'message': 'Logged out successfully'})

@auth_bp.route('/forgot-password', methods=['POST'])
def forgot_password():
    data = request.get_json() or {}
    identifier = data.get('identifier', '').strip()
    if not identifier:
        return jsonify({'error': 'Please provide your Username, Roll Number, or Email'}), 400
        
    user = User.query.filter(
        (User.username.ilike(identifier)) | 
        (User.email.ilike(identifier))
    ).first()
    
    if not user:
        student = StudentProfile.query.filter_by(roll_no=identifier).first()
        if student:
            user = student.user
            
    if not user:
        return jsonify({'message': 'If the identifier exists in our records, instructions have been sent.'})
        
    # In a full deployment, an email/SMS token is sent. We provide a demo recovery note.
    return jsonify({
        'message': f"Password recovery instructions sent to {user.email or 'registered email'}. For demo accounts, default passwords are 'student123', 'teacher123', or 'admin123'."
    })

@auth_bp.route('/profile', methods=['PUT'])
@login_required
def update_profile():
    user = get_current_user()
    data = request.get_json() or {}
    
    if 'full_name' in data and data['full_name'].strip():
        user.full_name = data['full_name'].strip()
    if 'email' in data and data['email'].strip():
        user.email = data['email'].strip()
    if 'phone' in data:
        user.phone = data['phone'].strip()
        
    new_password = data.get('new_password')
    if new_password:
        curr_password = data.get('current_password', '')
        if not user.check_password(curr_password):
            return jsonify({'error': 'Current password is incorrect'}), 400
        user.set_password(new_password)
        
    db.session.commit()
    log_audit('UPDATE_PROFILE', 'User', user.id, f"Updated profile for {user.username}", user.id)
    return jsonify({'message': 'Profile updated successfully', 'user': user.to_dict()})

@auth_bp.route('/profile/avatar', methods=['POST'])
@login_required
def upload_avatar():
    user = get_current_user()
    if 'avatar' not in request.files:
        return jsonify({'error': 'No image file provided in upload'}), 400

    file = request.files['avatar']
    if not file or file.filename == '':
        return jsonify({'error': 'No file selected'}), 400

    filename = file.filename
    if '.' not in filename:
        return jsonify({'error': 'Invalid file format. Please upload JPG, PNG, or WEBP'}), 400

    ext = filename.rsplit('.', 1)[1].lower()
    if ext not in Config.ALLOWED_IMAGE_EXTENSIONS:
        return jsonify({'error': f'Unsupported image format .{ext}. Allowed formats: JPG, JPEG, PNG, WEBP'}), 400

    # Validate file size
    file.seek(0, os.SEEK_END)
    file_size = file.tell()
    file.seek(0)

    if file_size > Config.MAX_AVATAR_SIZE:
        return jsonify({'error': 'Photograph file size exceeds 5 MB limit. Please select a smaller photo.'}), 400

    if file_size == 0:
        return jsonify({'error': 'Selected image file is empty'}), 400

    # Ensure avatar directory exists
    os.makedirs(Config.AVATAR_UPLOADS, exist_ok=True)

    # Delete previous custom avatar if exists
    if user.avatar_url and user.avatar_url.startswith('/uploads/avatars/'):
        old_filename = os.path.basename(user.avatar_url)
        old_path = os.path.join(Config.AVATAR_UPLOADS, old_filename)
        if os.path.exists(old_path):
            try:
                os.remove(old_path)
            except Exception:
                pass

    # Save new file
    safe_name = f"avatar_{user.id}_{int(time.time())}.{ext}"
    dest_path = os.path.join(Config.AVATAR_UPLOADS, safe_name)
    file.save(dest_path)

    user.avatar_url = f"/uploads/avatars/{safe_name}"
    db.session.commit()

    log_audit('UPLOAD_AVATAR', 'User', user.id, f"Uploaded profile photograph for {user.username}", user.id)
    return jsonify({
        'message': 'Profile photograph uploaded successfully!',
        'avatar_url': user.avatar_url,
        'user': user.to_dict()
    })

@auth_bp.route('/profile/avatar', methods=['DELETE'])
@login_required
def remove_avatar():
    user = get_current_user()
    if user.avatar_url and user.avatar_url.startswith('/uploads/avatars/'):
        old_filename = os.path.basename(user.avatar_url)
        old_path = os.path.join(Config.AVATAR_UPLOADS, old_filename)
        if os.path.exists(old_path):
            try:
                os.remove(old_path)
            except Exception:
                pass

    user.avatar_url = None
    db.session.commit()

    log_audit('REMOVE_AVATAR', 'User', user.id, f"Removed profile photograph for {user.username}", user.id)
    return jsonify({
        'message': 'Profile photograph removed. Default initials avatar restored.',
        'user': user.to_dict()
    })
