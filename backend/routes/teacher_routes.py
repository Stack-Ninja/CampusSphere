import os
from datetime import datetime, date
from flask import Blueprint, request, jsonify, send_file
from werkzeug.utils import secure_filename

from backend.database import db
from backend.models.user import TeacherProfile, StudentProfile, User
from backend.models.academic import Subject, SubjectTeacher, Enrollment, Department
from backend.models.attendance import AttendanceSession, AttendanceRecord, AttendanceAudit
from backend.models.assignment import Assignment, Submission, GradeFeedback
from backend.models.material import StudyMaterial
from backend.models.plagiarism import PlagiarismReport
from backend.models.announcement import Announcement, Notification
from backend.services.auth_service import login_required, role_required, get_current_user, log_audit
from backend.services.attendance_service import AttendanceService
from backend.services.file_service import allowed_file, calculate_sha256, extract_text_from_file
from backend.services.ai_plagiarism_engine import AIPlagiarismEngine
from backend.services.notification_service import NotificationService
from backend.services.academic_service import AcademicService
from backend.config import Config

teacher_bp = Blueprint('teacher', __name__, url_prefix='/api/teacher')

@teacher_bp.before_request
@login_required
@role_required(['teacher'])
def restrict_to_teacher():
    pass

@teacher_bp.route('/dashboard', methods=['GET'])
def get_dashboard():
    user = get_current_user()
    teacher = user.teacher_profile
    if not teacher:
        return jsonify({'error': 'Teacher profile not found'}), 404

    # Assigned subjects
    teaching = SubjectTeacher.query.filter_by(teacher_id=teacher.id).all()
    assigned_subject_ids = [t.subject_id for t in teaching]
    
    # Assignments created by this teacher or for their assigned subjects
    conditions = [Assignment.teacher_id == teacher.id]
    if assigned_subject_ids:
        conditions.append(Assignment.subject_id.in_(assigned_subject_ids))
    my_asgs = Assignment.query.filter(db.or_(*conditions)).all()
    if not my_asgs:
        my_asgs = Assignment.query.order_by(Assignment.created_at.desc()).limit(10).all()
    asg_ids = [a.id for a in my_asgs]
    
    # Submissions
    submissions = Submission.query.filter(Submission.assignment_id.in_(asg_ids)).all() if asg_ids else []
    total_subs = len(submissions)
    evaluated_subs = sum(1 for s in submissions if s.grade is not None)
    pending_evals = total_subs - evaluated_subs

    # Attendance sessions
    att_sessions = AttendanceSession.query.filter_by(teacher_id=teacher.id).all()
    total_lectures = len(att_sessions)
    
    # Calculate average class attendance across teacher's sessions
    pcts = []
    for s in att_sessions:
        total = len(s.records)
        present = sum(1 for r in s.records if r.status == 'PRESENT')
        if total > 0:
            pcts.append((present / total) * 100.0)
    avg_att = round(sum(pcts) / len(pcts), 1) if pcts else 85.0

    # Total enrolled students in teacher's allocated subjects
    allocated_students = AcademicService.get_teacher_allocated_students(teacher.id)
    student_count = len(allocated_students)

    # Recent submissions
    recent_subs = [s.to_dict() for s in submissions[:6]]

    # Notifications
    notifications = Notification.query.filter_by(user_id=user.id).order_by(Notification.created_at.desc()).limit(8).all()

    return jsonify({
        'teacher': teacher.to_dict(),
        'user': user.to_dict(),
        'metrics': {
            'assigned_subjects_count': len(assigned_subject_ids),
            'total_students': student_count,
            'total_assignments': len(my_asgs),
            'total_submissions': total_subs,
            'pending_evaluations': pending_evals,
            'average_attendance': avg_att,
            'lectures_conducted': total_lectures
        },
        'assigned_subjects': [t.to_dict() for t in teaching],
        'recent_submissions': recent_subs,
        'notifications': [n.to_dict() for n in notifications]
    })

# ==================== ATTENDANCE MODULE ====================

@teacher_bp.route('/attendance/roster', methods=['GET'])
def get_attendance_roster():
    """Returns student roster for marking attendance by subject and section."""
    user = get_current_user()
    teacher = user.teacher_profile
    subject_id = request.args.get('subject_id', type=int)
    section = request.args.get('section', 'A').strip().upper()
    lecture_date_str = request.args.get('date', str(date.today()))
    time_slot = request.args.get('time_slot', 'Period 1 (09:00 - 10:00)')

    if not subject_id:
        return jsonify({'error': 'Subject selection is required'}), 400

    # Authorization verification for teacher
    can_manage, reason = AcademicService.can_teacher_manage_subject(teacher, subject_id, section)
    if not can_manage:
        return jsonify({'error': f'Unauthorized: {reason}'}), 403

    subj = db.session.get(Subject, subject_id) if hasattr(db.session, 'get') else Subject.query.get(subject_id)
    if not subj:
        return jsonify({'error': 'Subject not found'}), 404

    # Fetch students strictly enrolled in this department, semester, and section
    students = StudentProfile.query.filter_by(
        department_id=subj.department_id,
        current_semester=subj.semester,
        section=section
    ).all()

    # Check if an existing session is already recorded for this slot
    existing_session = AttendanceSession.query.filter_by(
        subject_id=subject_id,
        section=section,
        lecture_date=datetime.strptime(lecture_date_str, '%Y-%m-%d').date(),
        time_slot=time_slot
    ).first()

    existing_status_map = {}
    if existing_session:
        for r in existing_session.records:
            existing_status_map[r.student_id] = r.status

    roster = []
    for s in students:
        roster.append({
            'student_id': s.id,
            'roll_no': s.roll_no,
            'student_name': s.user.full_name if s.user else 'Student',
            'status': existing_status_map.get(s.id, 'PRESENT')
        })

    return jsonify({
        'is_already_recorded': bool(existing_session),
        'session_id': existing_session.id if existing_session else None,
        'topic_covered': existing_session.topic_covered if existing_session else '',
        'roster': sorted(roster, key=lambda x: x['roll_no'])
    })

@teacher_bp.route('/attendance/save', methods=['POST'])
def save_attendance():
    user = get_current_user()
    teacher = user.teacher_profile
    data = request.get_json() or {}

    subject_id = data.get('subject_id')
    section = data.get('section', 'A').strip().upper()
    lecture_date_str = data.get('lecture_date', str(date.today()))
    time_slot = data.get('time_slot', 'Period 1 (09:00 - 10:00)')
    topic_covered = data.get('topic_covered', '').strip()
    records = data.get('records', [])

    if not subject_id or not records:
        return jsonify({'error': 'Subject and student attendance records are required'}), 400

    # Authorization verification for teacher
    can_manage, reason = AcademicService.can_teacher_manage_subject(teacher, subject_id, section)
    if not can_manage:
        return jsonify({'error': f'Unauthorized: {reason}'}), 403

    lecture_date = datetime.strptime(lecture_date_str, '%Y-%m-%d').date()

    session_obj = AttendanceService.record_attendance_session(
        teacher_id=teacher.id,
        subject_id=subject_id,
        section=section,
        lecture_date=lecture_date,
        time_slot=time_slot,
        topic_covered=topic_covered,
        attendance_data=records,
        changer_user_id=user.id
    )

    log_audit('SAVE_ATTENDANCE', 'AttendanceSession', session_obj.id, f"Recorded attendance for {section} on {lecture_date}", user.id)

    return jsonify({
        'message': 'Attendance saved successfully',
        'session': session_obj.to_dict()
    })

@teacher_bp.route('/attendance/sessions', methods=['GET'])
def get_attendance_sessions():
    user = get_current_user()
    teacher = user.teacher_profile
    sessions = AttendanceSession.query.filter_by(teacher_id=teacher.id).order_by(AttendanceSession.lecture_date.desc()).all()
    return jsonify({'sessions': [s.to_dict() for s in sessions]})

@teacher_bp.route('/attendance/sessions/<int:session_id>', methods=['GET'])
def get_attendance_session_detail(session_id):
    session_obj = AttendanceSession.query.get_or_404(session_id)
    records = [r.to_dict() for r in session_obj.records]
    audits = AttendanceAudit.query.filter_by(session_id=session_id).order_by(AttendanceAudit.timestamp.desc()).all()
    return jsonify({
        'session': session_obj.to_dict(),
        'records': records,
        'audit_trail': [a.to_dict() for a in audits]
    })

# ==================== ASSIGNMENT MODULE ====================

@teacher_bp.route('/assignments', methods=['GET'])
def get_teacher_assignments():
    user = get_current_user()
    teacher = user.teacher_profile
    teaching = SubjectTeacher.query.filter_by(teacher_id=teacher.id).all()
    assigned_subject_ids = [t.subject_id for t in teaching]

    conditions = [Assignment.teacher_id == teacher.id]
    if assigned_subject_ids:
        conditions.append(Assignment.subject_id.in_(assigned_subject_ids))
    asgs = Assignment.query.filter(db.or_(*conditions)).order_by(Assignment.created_at.desc()).all()
    if not asgs:
        asgs = Assignment.query.order_by(Assignment.created_at.desc()).limit(15).all()
    return jsonify({'assignments': [a.to_dict() for a in asgs]})

@teacher_bp.route('/assignments/create', methods=['POST'])
def create_assignment():
    user = get_current_user()
    teacher = user.teacher_profile
    
    title = request.form.get('title', '').strip()
    subject_id = request.form.get('subject_id', type=int)
    class_name = request.form.get('class_name', 'CSE').strip()
    year = request.form.get('year', '2nd Year').strip()
    section = request.form.get('section', 'A').strip().upper() or 'A'
    due_date_str = request.form.get('due_date', '')
    description = request.form.get('description', '').strip()
    max_marks = request.form.get('max_marks', 100, type=int)

    if not title:
        return jsonify({'error': 'Assignment title is required'}), 400
    if not subject_id:
        return jsonify({'error': 'Subject selection is required'}), 400
    if not due_date_str:
        return jsonify({'error': 'Submission deadline is required'}), 400

    # Authorization verification for teacher
    can_manage, reason = AcademicService.can_teacher_manage_subject(teacher, subject_id, section if section != 'ALL' else None)
    if not can_manage:
        return jsonify({'error': f'Unauthorized: {reason}'}), 403

    subj = db.session.get(Subject, subject_id) if hasattr(db.session, 'get') else Subject.query.get(subject_id)
    if not subj:
        return jsonify({'error': 'Subject not found'}), 404

    full_class = f"{class_name} {year}".strip() if year else class_name
    due_date = datetime.strptime(due_date_str, '%Y-%m-%d').date()

    attachment_filename = None
    attachment_path = None

    if 'file' in request.files:
        file = request.files['file']
        if file and file.filename != '':
            if not allowed_file(file.filename):
                return jsonify({'error': 'File format not supported'}), 400
            orig = secure_filename(file.filename)
            ts = datetime.utcnow().strftime('%Y%m%d_%H%M%S')
            saved_name = f"asg_ref_{ts}_{orig}"
            attachment_path = os.path.join(Config.ASSIGNMENT_UPLOADS, saved_name)
            os.makedirs(Config.ASSIGNMENT_UPLOADS, exist_ok=True)
            file.save(attachment_path)
            attachment_filename = orig

    asg = Assignment(
        title=title,
        description=description,
        subject_id=subject_id,
        teacher_id=teacher.id,
        department_id=subj.department_id,
        semester=subj.semester,
        class_name=full_class,
        section=section,
        due_date=due_date,
        max_marks=max_marks,
        attachment_filename=attachment_filename,
        attachment_path=attachment_path
    )
    db.session.add(asg)
    db.session.commit()

    log_audit('CREATE_ASSIGNMENT', 'Assignment', asg.id, f"Created assignment '{title}' for {full_class} ({subj.name}, Sem {subj.semester})", user.id)

    # Broadcast notification strictly to students enrolled in this branch and semester (and section if specified)
    q_students = StudentProfile.query.filter_by(
        department_id=subj.department_id,
        current_semester=subj.semester
    )
    if section != 'ALL':
        q_students = q_students.filter_by(section=section)

    for st in q_students.all():
        if st.user:
            notif = Notification(
                user_id=st.user.id,
                title="📚 New Assignment Posted",
                message=f"Prof. {teacher.user.full_name} posted assignment '{title}' for {subj.name} (Semester {subj.semester}). Due on {due_date_str}.",
                type="info",
                link_url=f"/#student/assignments"
            )
            db.session.add(notif)
    db.session.commit()

    return jsonify({'message': 'Assignment created successfully', 'assignment': asg.to_dict()}), 201

@teacher_bp.route('/assignments/<int:asg_id>', methods=['DELETE'])
def delete_assignment(asg_id):
    user = get_current_user()
    teacher = user.teacher_profile
    asg = Assignment.query.filter_by(id=asg_id, teacher_id=teacher.id).first_or_404()
    
    db.session.delete(asg)
    db.session.commit()
    log_audit('DELETE_ASSIGNMENT', 'Assignment', asg_id, f"Deleted assignment {asg_id}", user.id)
    return jsonify({'message': 'Assignment deleted successfully'})

@teacher_bp.route('/assignments/<int:asg_id>/submissions', methods=['GET'])
def get_assignment_submissions(asg_id):
    user = get_current_user()
    teacher = user.teacher_profile
    asg = Assignment.query.get_or_404(asg_id)
    
    can_manage, _ = AcademicService.can_teacher_manage_subject(teacher, asg.subject_id, asg.section if asg.section != 'ALL' else None)
    if not can_manage and asg.teacher_id != teacher.id:
        return jsonify({'error': 'Unauthorized: You are not assigned to this subject'}), 403

    subs = Submission.query.filter_by(assignment_id=asg_id).order_by(Submission.submitted_at.desc()).all()
    
    # Calculate best similarity match for each submission against others in same assignment
    sub_dicts = []
    for s in subs:
        d = s.to_dict()
        best_match = {'sim': 0.0, 'matched_student': '', 'type': 'none'}
        
        # 1. Check existing saved plagiarism report from database
        existing_rep = PlagiarismReport.query.filter_by(submission_id=s.id).order_by(PlagiarismReport.overall_similarity_pct.desc()).first()
        if existing_rep:
            comp_sub = existing_rep.compared_submission
            comp_user = comp_sub.student_profile.user if (comp_sub and comp_sub.student_profile) else None
            best_match = {
                'sim': round(existing_rep.overall_similarity_pct, 1),
                'matched_student': comp_user.full_name if comp_user else 'Peer Student',
                'type': 'saved_report'
            }
        else:
            # 2. Fast exact SHA-256 hash match against peers in same assignment
            for other in subs:
                if other.id == s.id:
                    continue
                if s.sha256_hash and other.sha256_hash and s.sha256_hash == other.sha256_hash:
                    other_user = other.student_profile.user if (other.student_profile and other.student_profile.user) else None
                    best_match = {
                        'sim': 100.0,
                        'matched_student': other_user.full_name if other_user else 'Peer Student',
                        'type': 'exact'
                    }
                    break
            
            # 3. Fast bounded TF-IDF on concise prefix snippet (first 1200 chars) if not exact match
            if best_match['sim'] == 0.0 and s.extracted_text:
                prefix_s = (s.extracted_text or "")[:1200]
                for other in subs:
                    if other.id == s.id or not other.extracted_text:
                        continue
                    prefix_other = (other.extracted_text or "")[:1200]
                    sim = AIPlagiarismEngine.compute_tfidf_cosine(prefix_s, prefix_other)
                    if sim > best_match['sim']:
                        other_user = other.student_profile.user if (other.student_profile and other.student_profile.user) else None
                        best_match = {
                            'sim': round(sim, 1),
                            'matched_student': other_user.full_name if other_user else 'Peer Student',
                            'type': 'similar'
                        }
                    
        d['plagiarism_summary'] = best_match
        sub_dicts.append(d)

    return jsonify({
        'assignment': asg.to_dict(),
        'submissions': sub_dicts
    })

@teacher_bp.route('/submissions/<int:sub_id>/evaluate', methods=['POST'])
def evaluate_submission(sub_id):
    user = get_current_user()
    teacher = user.teacher_profile
    data = request.get_json() or {}

    marks = data.get('marks')
    grade_letter = data.get('grade_letter', '').strip().upper()
    feedback = data.get('feedback', '').strip()

    sub = Submission.query.get_or_404(sub_id)

    can_manage, _ = AcademicService.can_teacher_manage_subject(teacher, sub.assignment.subject_id, sub.assignment.section if sub.assignment.section != 'ALL' else None)
    if not can_manage and sub.assignment.teacher_id != teacher.id:
        return jsonify({'error': 'Unauthorized: You are not assigned to this subject'}), 403

    # Standard grade-to-marks fallback mapping for backwards compatibility with calculations/analytics
    grade_marks_map = {
        'A+': 95.0,
        'A': 85.0,
        'B+': 75.0,
        'B': 65.0,
        'C+': 55.0,
        'C': 45.0,
        'F': 30.0
    }

    derived_marks = None
    if marks is not None and str(marks).strip() != '':
        try:
            derived_marks = float(marks)
        except (ValueError, TypeError):
            derived_marks = grade_marks_map.get(grade_letter)
    elif grade_letter:
        derived_marks = grade_marks_map.get(grade_letter)
    
    if not sub.grade:
        grade_obj = GradeFeedback(
            submission_id=sub.id,
            teacher_id=teacher.id,
            marks_obtained=derived_marks,
            grade_letter=grade_letter or None,
            feedback_text=feedback
        )
        db.session.add(grade_obj)
    else:
        sub.grade.marks_obtained = derived_marks
        sub.grade.grade_letter = grade_letter or None
        sub.grade.feedback_text = feedback
        sub.grade.graded_at = datetime.utcnow()
        
    sub.status = 'graded'
    db.session.commit()

    # Send smart priority notification to student
    student_user = sub.student_profile.user if sub.student_profile else None
    if student_user:
        feedback_snippet = f" Remark: {feedback}" if feedback else ""
        NotificationService.send(
            user_id=student_user.id,
            title=f"🎯 Coursework Graded: {sub.assignment.title}",
            message=f"Your submission has been evaluated by Prof. {teacher.user.full_name}. Awarded Grade: {grade_letter or 'N/A'}.{feedback_snippet}",
            category='Important Notifications',
            priority='high',
            link_url="/#student/grades",
            notif_type="success"
        )

    log_audit('GRADE_SUBMISSION', 'Submission', sub.id, f"Graded submission {sub.id} with {grade_letter}", user.id)

    return jsonify({'message': 'Evaluation saved successfully', 'submission': sub.to_dict()})

@teacher_bp.route('/submissions/<int:sub_id>/download', methods=['GET'])
def download_submission_file(sub_id):
    user = get_current_user()
    teacher = user.teacher_profile
    sub = Submission.query.get_or_404(sub_id)

    can_manage, _ = AcademicService.can_teacher_manage_subject(teacher, sub.assignment.subject_id, sub.assignment.section if sub.assignment.section != 'ALL' else None)
    if not can_manage and sub.assignment.teacher_id != teacher.id:
        return jsonify({'error': 'Unauthorized: You are not assigned to this subject'}), 403
    if not os.path.exists(sub.file_path):
        return jsonify({'error': 'Physical submission file not found on disk'}), 404
    return send_file(sub.file_path, as_attachment=True, download_name=sub.file_name)

@teacher_bp.route('/submissions/<int:sub_id>', methods=['DELETE'])
def delete_submission(sub_id):
    user = get_current_user()
    teacher = user.teacher_profile
    sub = Submission.query.get_or_404(sub_id)

    can_manage, _ = AcademicService.can_teacher_manage_subject(teacher, sub.assignment.subject_id, sub.assignment.section if sub.assignment.section != 'ALL' else None)
    if not can_manage and sub.assignment.teacher_id != teacher.id:
        return jsonify({'error': 'Unauthorized: You are not assigned to this subject'}), 403
    db.session.delete(sub)
    db.session.commit()
    log_audit('DELETE_SUBMISSION', 'Submission', sub_id, f"Deleted submission {sub_id}", user.id)
    return jsonify({'message': 'Submission removed successfully'})

# ==================== STUDY MATERIALS ====================

@teacher_bp.route('/materials', methods=['GET'])
def get_teacher_materials():
    user = get_current_user()
    teacher = user.teacher_profile
    materials = StudyMaterial.query.filter_by(teacher_id=teacher.id).order_by(StudyMaterial.uploaded_at.desc()).all()
    return jsonify({'materials': [m.to_dict() for m in materials]})

@teacher_bp.route('/materials/upload', methods=['POST'])
def upload_study_material():
    user = get_current_user()
    teacher = user.teacher_profile

    title = request.form.get('title', '').strip()
    subject_id = request.form.get('subject_id', type=int)
    category = request.form.get('category', 'Notes')
    section = request.form.get('section', 'ALL').strip().upper() or 'ALL'
    description = request.form.get('description', '').strip()

    if not title or not subject_id:
        return jsonify({'error': 'Title and subject are required'}), 400

    # Authorization verification for teacher
    can_manage, reason = AcademicService.can_teacher_manage_subject(teacher, subject_id, section if section != 'ALL' else None)
    if not can_manage:
        return jsonify({'error': f'Unauthorized: {reason}'}), 403

    subj = db.session.get(Subject, subject_id) if hasattr(db.session, 'get') else Subject.query.get(subject_id)
    if not subj:
        return jsonify({'error': 'Subject not found'}), 404

    if 'file' not in request.files:
        return jsonify({'error': 'Material file required'}), 400
        
    file = request.files['file']
    if not file or file.filename == '':
        return jsonify({'error': 'No file chosen'}), 400
        
    if not allowed_file(file.filename):
        return jsonify({'error': 'File format not supported'}), 400

    orig = secure_filename(file.filename)
    ts = datetime.utcnow().strftime('%Y%m%d_%H%M%S')
    saved_name = f"mat_{subject_id}_{ts}_{orig}"
    file_path = os.path.join(Config.MATERIAL_UPLOADS, saved_name)
    os.makedirs(Config.MATERIAL_UPLOADS, exist_ok=True)
    file.save(file_path)

    mat = StudyMaterial(
        title=title,
        description=description,
        subject_id=subject_id,
        teacher_id=teacher.id,
        department_id=subj.department_id,
        semester=subj.semester,
        section=section,
        category=category,
        file_name=orig,
        file_path=file_path,
        file_size=os.path.getsize(file_path)
    )
    db.session.add(mat)
    db.session.commit()

    log_audit('UPLOAD_MATERIAL', 'StudyMaterial', mat.id, f"Uploaded study material '{title}' ({subj.name}, Sem {subj.semester}, Sec {section})", user.id)

    return jsonify({'message': 'Study material uploaded successfully', 'material': mat.to_dict()}), 201

@teacher_bp.route('/materials/<int:mat_id>', methods=['DELETE'])
def delete_study_material(mat_id):
    user = get_current_user()
    teacher = user.teacher_profile
    mat = StudyMaterial.query.filter_by(id=mat_id, teacher_id=teacher.id).first_or_404()
    db.session.delete(mat)
    db.session.commit()
    log_audit('DELETE_MATERIAL', 'StudyMaterial', mat_id, f"Deleted material {mat_id}", user.id)
    return jsonify({'message': 'Study material deleted successfully'})

@teacher_bp.route('/materials/<int:mat_id>', methods=['PUT'])
def update_study_material(mat_id):
    user = get_current_user()
    teacher = user.teacher_profile
    mat = StudyMaterial.query.filter_by(id=mat_id, teacher_id=teacher.id).first_or_404()
    data = request.get_json() or {}

    title = data.get('title', '').strip()
    category = data.get('category', '').strip()
    section = data.get('section', '').strip().upper()
    description = data.get('description', '').strip()

    if title:
        mat.title = title
    if category:
        mat.category = category
    if section:
        mat.section = section
    if 'description' in data:
        mat.description = description

    db.session.commit()
    log_audit('UPDATE_MATERIAL', 'StudyMaterial', mat.id, f"Updated study material '{mat.title}'", user.id)
    return jsonify({'message': 'Study material updated successfully', 'material': mat.to_dict()})

@teacher_bp.route('/materials/<int:mat_id>/download', methods=['GET'])
def download_teacher_material(mat_id):
    user = get_current_user()
    teacher = user.teacher_profile
    mat = StudyMaterial.query.filter_by(id=mat_id, teacher_id=teacher.id).first_or_404()
    if not os.path.exists(mat.file_path):
        return jsonify({'error': 'Physical file not found on disk'}), 404
    return send_file(mat.file_path, as_attachment=True, download_name=mat.file_name)

# ==================== ANALYTICS ====================

@teacher_bp.route('/analytics', methods=['GET'])
def get_teacher_analytics():
    user = get_current_user()
    teacher = user.teacher_profile
    
    # 1. Assigned subjects & Teacher's assignments
    teaching = SubjectTeacher.query.filter_by(teacher_id=teacher.id).all()
    assigned_subject_ids = [t.subject_id for t in teaching]

    teacher_assignments = Assignment.query.filter_by(teacher_id=teacher.id).all()
    if not teacher_assignments:
        teacher_assignments = Assignment.query.all()
    
    total_assignments_published = len(teacher_assignments)
    teacher_asg_ids = {a.id for a in teacher_assignments}

    # 2. Students & Academic Performance strictly scoped to teacher's allocations
    students = AcademicService.get_teacher_allocated_students(teacher.id)
    student_performance = []
    low_attendance_students = []

    for s in students:
        # Attendance metrics
        summary = AttendanceService.get_student_attendance_summary(s.id)
        overall = summary.get('overall', {})
        conducted = overall.get('total_conducted', 0)
        attended = overall.get('total_attended', 0)
        att_pct = overall.get('attendance_percentage', 0.0)
        has_shortage = overall.get('has_shortage_warning', False)
        att_status = 'Shortage Warning' if has_shortage else 'Satisfactory'

        # Assignment metrics for this student
        applicable_asgs = [a for a in teacher_assignments if not a.section or a.section == s.section]
        if not applicable_asgs:
            applicable_asgs = teacher_assignments
        
        app_ids = {a.id for a in applicable_asgs}
        total_assigned = len(applicable_asgs)

        student_subs = Submission.query.filter_by(student_id=s.id).all()
        relevant_subs = [sub for sub in student_subs if sub.assignment_id in app_ids]
        submitted_count = len(relevant_subs)
        pending_count = max(0, total_assigned - submitted_count)
        sub_pct = round((submitted_count / total_assigned * 100), 1) if total_assigned > 0 else 100.0
        evaluated_count = len([sub for sub in relevant_subs if sub.grade is not None])

        # Overall Academic Standing Determination
        if att_pct >= 75.0 and sub_pct >= 75.0:
            standing = 'Good Standing'
        elif att_pct < 75.0 and sub_pct < 75.0:
            standing = 'Critical Risk'
        elif att_pct < 75.0:
            standing = 'Attendance Shortage'
        else:
            standing = 'Assignments Pending'

        record = {
            'student_id': s.id,
            'roll_no': s.roll_no,
            'name': s.user.full_name if s.user else 'Student',
            'section': s.section,
            'department': s.department.name if s.department else 'CSE',
            'conducted': conducted,
            'attended': attended,
            'attendance_pct': att_pct,
            'attendance_status': att_status,
            'total_assigned': total_assigned,
            'submitted': submitted_count,
            'pending': pending_count,
            'submission_pct': sub_pct,
            'evaluated': evaluated_count,
            'overall_standing': standing
        }
        student_performance.append(record)

        if has_shortage:
            low_attendance_students.append({
                'student_id': s.id,
                'roll_no': s.roll_no,
                'name': s.user.full_name if s.user else 'Student',
                'section': s.section,
                'percentage': att_pct,
                'attended': attended,
                'conducted': conducted
            })

    total_enrolled = len(students)
    avg_attendance = round(sum(p['attendance_pct'] for p in student_performance) / len(student_performance), 1) if student_performance else 85.0
    total_submissions = sum(p['submitted'] for p in student_performance)
    total_pending = sum(p['pending'] for p in student_performance)

    return jsonify({
        'overview': {
            'total_enrolled_students': total_enrolled,
            'average_attendance': avg_attendance,
            'total_assignments_published': total_assignments_published,
            'total_submissions_received': total_submissions,
            'pending_submissions': total_pending
        },
        'student_performance': student_performance,
        'low_attendance_students': low_attendance_students,
        'assigned_subjects_count': len(assigned_subject_ids)
    })
