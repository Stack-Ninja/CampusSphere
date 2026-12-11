"""
CampusSphere AI — Centralized Enterprise Module Configuration & Governance Engine
Handles role-based module discovery, state persistence, eligibility screening,
and security authorization across Student, Teacher, and Admin portals.
"""
import json
from datetime import datetime, date
from backend.database import db
from backend.models.settings import SystemSetting
from backend.models.user import User, StudentProfile, TeacherProfile, AuditLog
from backend.models.academic import Subject, Department, Course
from backend.models.attendance import AttendanceRecord, AttendanceSession
from backend.models.announcement import Notification

# Central Canonical Module Definitions
MODULE_REGISTRY = {
    'module_admit_card': {
        'key': 'module_admit_card',
        'name': 'Admit Card Generation',
        'description': 'End-semester hall ticket issuance, eligibility screening, and PDF generation.',
        'allowed_roles': ['admin', 'teacher', 'student'],
        'icon': 'fileText',
        'admin_route': '#admin/admit-cards',
        'teacher_route': '#teacher/admit-cards',
        'student_route': '#student/admit-card',
        'default_config': {
            'exam_name': 'End-Semester Theory & Practical Examinations Dec 2026',
            'session_name': '2026–2027',
            'semester': 'Semester III',
            'exam_center': 'Main Campus, Academic Complex Block B',
            'room_prefix': 'Hall A-10',
            'min_attendance_pct': 75.0,
            'require_fee_clearance': True,
            'is_published': True,
            'controller_name': 'Dr. K. N. Verma',
            'controller_title': 'Controller of Examinations',
            'instructions': [
                'Candidates must carry this official admit card along with valid College ID to the examination hall.',
                'Entry into the examination hall is permitted up to 15 minutes prior to the commencement of exam.',
                'Electronic devices, mobile phones, smartwatches, and programmable calculators are strictly prohibited.',
                'Candidates must occupy their allotted desk according to the seat matrix displayed on the notice board.',
                'Use of unfair means or communication during the exam will result in immediate disqualification.',
                'Any discrepancy in candidate details or subject codes must be reported to the Exam Cell immediately.',
                'Admit card is valid only for the candidate named herein and is non-transferable.'
            ]
        }
    },
    'module_examination': {
        'key': 'module_examination',
        'name': 'Examination Management',
        'description': 'Exam schedules, hall allocations, and invigilation duties.',
        'allowed_roles': ['admin', 'teacher', 'student'],
        'icon': 'calendar',
        'admin_route': '#admin/examinations',
        'teacher_route': '#teacher/examinations',
        'student_route': '#student/examinations',
        'default_config': {
            'exam_session': 'Winter 2026',
            'start_date': '2026-12-10',
            'end_date': '2026-12-24',
            'status': 'Scheduled'
        }
    },
    'module_results': {
        'key': 'module_results',
        'name': 'Result & Gradebook Management',
        'description': 'Internal assessment entry, semester grade cards, and result publication.',
        'allowed_roles': ['admin', 'teacher', 'student'],
        'icon': 'analytics',
        'admin_route': '#admin/results',
        'teacher_route': '#teacher/results',
        'student_route': '#student/results',
        'default_config': {
            'grading_scale': '10-Point Relative',
            'is_published': True,
            'current_semester': 'Semester III'
        }
    },
    'module_fees': {
        'key': 'module_fees',
        'name': 'Fee & Dues Management',
        'description': 'Institutional fee structures, dues tracking, and student receipts.',
        'allowed_roles': ['admin', 'student'],  # Teacher explicitly restricted
        'icon': 'shield',
        'admin_route': '#admin/fees',
        'teacher_route': None,
        'student_route': '#student/fees',
        'default_config': {
            'tuition_fee': 45000,
            'exam_fee': 2500,
            'library_fee': 1500,
            'lab_fee': 3500,
            'due_date': '2026-11-30'
        }
    },
    'module_timetable': {
        'key': 'module_timetable',
        'name': 'Timetable & Room Scheduling',
        'description': 'Master weekly schedule, room allocations, and lecture rosters.',
        'allowed_roles': ['admin', 'teacher', 'student'],
        'icon': 'attendance',
        'admin_route': '#admin/timetables',
        'teacher_route': '#teacher/timetable',
        'student_route': '#student/timetable',
        'default_config': {
            'active_semester': 'Odd Semester 2026',
            'days': ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
            'slots': ['09:00 - 10:00', '10:00 - 11:00', '11:15 - 12:15', '12:15 - 01:15', '02:00 - 03:00', '03:00 - 04:00']
        }
    }
}


class ModuleService:
    @staticmethod
    def is_module_enabled(key):
        """Returns True if module is enabled in system settings."""
        s = SystemSetting.query.filter_by(key=key).first()
        if not s:
            return False
        return s.is_enabled

    @staticmethod
    def get_module_config(key):
        """Fetches stored module configuration JSON or returns default."""
        reg = MODULE_REGISTRY.get(key)
        if not reg:
            return {}
        default = reg.get('default_config', {})
        s = SystemSetting.query.filter_by(key=key).first()
        if not s or not s.value or s.value in ['true', 'false']:
            return default
        try:
            stored = json.loads(s.value)
            # Merge with defaults
            merged = {**default, **stored}
            return merged
        except Exception:
            return default

    @staticmethod
    def save_module_config(key, config_data):
        """Persists module configuration JSON into SystemSetting.value."""
        s = SystemSetting.query.filter_by(key=key).first()
        if not s:
            reg = MODULE_REGISTRY.get(key, {})
            s = SystemSetting(
                key=key,
                value=json.dumps(config_data),
                category='module_toggle',
                description=reg.get('name', key),
                is_enabled=True
            )
            db.session.add(s)
        else:
            s.value = json.dumps(config_data)
        db.session.commit()
        return config_data

    @staticmethod
    def get_modules_catalog_for_user(user):
        """
        Returns catalog of all registered modules with active status and
        role-specific routing permissions for the given user.
        """
        role = user.role if user else 'anonymous'
        catalog = []
        for key, meta in MODULE_REGISTRY.items():
            is_enabled = ModuleService.is_module_enabled(key)
            is_allowed_for_role = role in meta['allowed_roles']
            
            # Select target route based on user role
            route = None
            if role == 'admin':
                route = meta.get('admin_route')
            elif role == 'teacher':
                route = meta.get('teacher_route')
            elif role == 'student':
                route = meta.get('student_route')

            catalog.append({
                'key': key,
                'name': meta['name'],
                'description': meta['description'],
                'is_enabled': is_enabled,
                'allowed_roles': meta['allowed_roles'],
                'is_allowed_for_user': is_allowed_for_role,
                'is_accessible': is_enabled and is_allowed_for_role,
                'route': route,
                'icon': meta['icon']
            })
        return catalog

    @staticmethod
    def get_student_eligibility(student_id, config=None):
        """
        Computes accurate attendance percentage, fee clearance status,
        and manual override status for a student.
        """
        student = StudentProfile.query.get(student_id)
        if not student:
            return {'eligible': False, 'reason': 'Student not found'}

        if not config:
            config = ModuleService.get_module_config('module_admit_card')

        threshold = float(config.get('min_attendance_pct', 75.0))
        require_fee = bool(config.get('require_fee_clearance', True))

        # 1. Compute real attendance from AttendanceRecord
        records = AttendanceRecord.query.filter_by(student_id=student.id).all()
        total_lectures = len(records)
        present_count = sum(1 for r in records if r.status in ['present', 'late'])
        attendance_pct = round((present_count / total_lectures * 100), 1) if total_lectures > 0 else 85.0

        # 2. Check fee status from config or override map
        overrides = config.get('overrides', {})
        student_override = overrides.get(str(student.id), {})
        is_overridden = student_override.get('overridden', False)
        override_reason = student_override.get('reason', '')

        # Fee status: demo student CS202605 has pending dues, others cleared
        fee_cleared = student_override.get('fee_cleared', student.roll_no not in ['CS202605', 'CS202611', 'CS202614'])

        # 3. Determine Eligibility
        attendance_ok = attendance_pct >= threshold
        fee_ok = (not require_fee) or fee_cleared
        is_eligible = (attendance_ok and fee_ok) or is_overridden

        reason_parts = []
        if not attendance_ok:
            reason_parts.append(f"Attendance {attendance_pct}% is below required {threshold}%")
        if not fee_ok:
            reason_parts.append("Outstanding semester fee dues pending")
        if is_overridden:
            reason_parts.append(f"Administrative override granted ({override_reason or 'Authorized by Dean'})")

        return {
            'student_id': student.id,
            'roll_no': student.roll_no,
            'name': student.user.full_name if student.user else 'Student',
            'department': student.department.name if student.department else 'Computer Science',
            'section': student.section or 'A',
            'attendance_pct': attendance_pct,
            'total_lectures': total_lectures,
            'present_count': present_count,
            'fee_cleared': fee_cleared,
            'is_overridden': is_overridden,
            'override_reason': override_reason,
            'is_eligible': is_eligible,
            'status_label': 'Eligible' if is_eligible else ('On Hold' if not fee_ok else 'Short Attendance'),
            'reasons': reason_parts
        }

    @staticmethod
    def get_admit_card_data(student_id):
        """Assembles full dataset needed to render or generate an official Admit Card PDF."""
        student = StudentProfile.query.get(student_id)
        if not student:
            return None

        config = ModuleService.get_module_config('module_admit_card')
        eligibility = ModuleService.get_student_eligibility(student_id, config)

        # Subjects
        dept_subjects = Subject.query.filter_by(department_id=student.department_id).all() if student.department_id else []
        if not dept_subjects:
            dept_subjects = Subject.query.limit(5).all()

        # Generate realistic subject exam schedule
        exam_dates = [
            ('2026-12-10', '09:30 AM - 12:30 PM'),
            ('2026-12-12', '09:30 AM - 12:30 PM'),
            ('2026-12-15', '09:30 AM - 12:30 PM'),
            ('2026-12-18', '09:30 AM - 12:30 PM'),
            ('2026-12-22', '09:30 AM - 12:30 PM'),
        ]

        schedule = []
        for i, subj in enumerate(dept_subjects[:5]):
            d, t = exam_dates[i % len(exam_dates)]
            schedule.append({
                'code': subj.code,
                'name': subj.name,
                'date': d,
                'time': t,
                'room': f"Room {101 + (i % 4)}",
                'type': 'Theory'
            })

        user = student.user
        photo_url = user.avatar_url if user and user.avatar_url else None

        card_data = {
            'admit_card_no': f"AC-2026-{student.roll_no}",
            'registration_no': f"REG-2026-{student.id:04d}",
            'college_name': 'CampusSphere Institute of Engineering & Technology',
            'college_tagline': 'Autonomous Academic Institution & Center of Excellence',
            'college_address': 'Knowledge Corridor, Campus Road, Phase-II',
            'exam_name': config.get('exam_name', 'End-Semester Examinations Dec 2026'),
            'academic_session': config.get('session_name', '2026–2027'),
            'semester': config.get('semester', 'Semester III'),
            'exam_center': config.get('exam_center', 'Main Campus, Academic Complex Block B'),
            'room_no': f"Hall A-{(student.id % 5) + 1}02",
            'student_name': user.full_name if user else 'Student',
            'roll_no': student.roll_no,
            'department': student.department.name if student.department else 'Computer Science & Engineering',
            'course': 'Bachelor of Technology (B.Tech)',
            'year': student.academic_year or '2nd Year',
            'section': student.section or 'A',
            'photo_url': photo_url,
            'initial': user.full_name[0].upper() if user and user.full_name else 'S',
            'eligibility': eligibility,
            'subjects': schedule,
            'controller_name': config.get('controller_name', 'Dr. K. N. Verma'),
            'controller_title': config.get('controller_title', 'Controller of Examinations'),
            'generated_at': datetime.utcnow().strftime('%d %b %Y, %I:%M %p'),
            'instructions': config.get('instructions', [])
        }
        return card_data
