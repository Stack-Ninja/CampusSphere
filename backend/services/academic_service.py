from datetime import datetime
from backend.database import db
from backend.models.academic import Subject, Department, SubjectTeacher, Enrollment
from backend.models.assignment import Assignment
from backend.models.material import StudyMaterial
from backend.models.user import StudentProfile, TeacherProfile

class AcademicService:
    # Strict Academic Year to Semester Mapping
    YEAR_SEMESTER_MAP = {
        '1st Year': [1, 2],
        '2nd Year': [3, 4],
        '3rd Year': [5, 6],
        '4th Year': [7, 8]
    }

    @classmethod
    def get_valid_semesters_for_year(cls, academic_year):
        """Returns the list of valid semester integers for a given academic year."""
        if not academic_year:
            return []
        return cls.YEAR_SEMESTER_MAP.get(academic_year.strip(), [])

    @classmethod
    def get_academic_year_for_semester(cls, semester):
        """Returns the academic year corresponding to a semester integer."""
        if not semester:
            return None
        try:
            sem_int = int(semester)
        except (ValueError, TypeError):
            return None
        for yr, sems in cls.YEAR_SEMESTER_MAP.items():
            if sem_int in sems:
                return yr
        return None

    @classmethod
    def get_teacher_allocated_subjects(cls, teacher_id):
        """Returns list of Subject entities allocated to a teacher."""
        allocs = SubjectTeacher.query.filter_by(teacher_id=teacher_id).all()
        subjects = []
        seen = set()
        for a in allocs:
            if a.subject and a.subject.id not in seen:
                subjects.append(a.subject)
                seen.add(a.subject.id)
        return subjects

    @classmethod
    def get_teacher_allocated_students(cls, teacher_id):
        """
        Returns the unique list of StudentProfile entities that belong to the
        branches, semesters, and sections assigned to teacher_id.
        """
        allocs = SubjectTeacher.query.filter_by(teacher_id=teacher_id).all()
        if not allocs:
            return []

        conditions = []
        for a in allocs:
            if not a.subject:
                continue
            cond = [
                StudentProfile.department_id == a.subject.department_id,
                StudentProfile.current_semester == a.subject.semester
            ]
            sec = (a.section or 'ALL').strip().upper()
            if sec not in ['ALL', 'ANY', '']:
                cond.append(StudentProfile.section == sec)
            conditions.append(db.and_(*cond))

        if not conditions:
            return []

        return StudentProfile.query.filter(db.or_(*conditions)).order_by(StudentProfile.roll_no).all()

    @classmethod
    def validate_subject_allocation(cls, teacher_id, subject_id, section='ALL', academic_session_id=None, academic_year=None, department_id=None, semester=None, exclude_allocation_id=None, ignore_teacher_existing=False):
        """
        Validates teacher subject allocation parameters and checks for allocation conflicts.
        Returns: (is_valid: bool, error_message: str, validated_data: dict)
        """
        teacher = None
        if teacher_id:
            teacher = db.session.get(TeacherProfile, teacher_id) if hasattr(db.session, 'get') else TeacherProfile.query.get(teacher_id)
            if not teacher:
                return False, "Teacher profile not found", None

        subject = db.session.get(Subject, subject_id) if hasattr(db.session, 'get') else Subject.query.get(subject_id)
        if not subject:
            return False, "Subject not found", None

        # Clean section
        clean_sec = (section or 'ALL').strip().upper()
        if clean_sec not in ['A', 'B', 'C', 'D', 'ALL']:
            clean_sec = 'ALL'

        # Validate department affiliation if explicitly supplied
        if department_id:
            try:
                dept_int = int(department_id)
                if subject.department_id and subject.department_id != dept_int:
                    dept_name = subject.department.name if subject.department else 'another branch'
                    return False, f"Subject '{subject.name}' ({subject.code}) belongs to {dept_name}, which does not match the selected department.", None
            except (ValueError, TypeError):
                pass

        # Validate semester if explicitly supplied
        if semester:
            try:
                sem_int = int(semester)
                if subject.semester and subject.semester != sem_int:
                    return False, f"Subject '{subject.name}' ({subject.code}) belongs to Semester {subject.semester}, not Semester {sem_int}.", None
            except (ValueError, TypeError):
                pass

        # Validate academic year if provided
        if academic_year:
            is_valid_yr, err_yr = cls.validate_year_semester(academic_year, subject.semester)
            if not is_valid_yr:
                return False, f"Academic year mismatch: {err_yr}", None

        # Resolve Academic Session
        from backend.models.academic import AcademicSession
        session_id = academic_session_id
        if not session_id:
            curr_session = AcademicSession.query.filter_by(is_current=True).first() or AcademicSession.query.first()
            session_id = curr_session.id if curr_session else None
        else:
            session_obj = db.session.get(AcademicSession, session_id) if hasattr(db.session, 'get') else AcademicSession.query.get(session_id)
            if not session_obj:
                return False, f"Selected academic session (ID {session_id}) was not found in institutional registry.", None

        # Check duplicate allocation for this teacher
        if not ignore_teacher_existing and teacher_id:
            q_dup = SubjectTeacher.query.filter_by(
                teacher_id=teacher_id,
                subject_id=subject_id,
                section=clean_sec
            )
            if session_id:
                q_dup = q_dup.filter_by(academic_session_id=session_id)
            if exclude_allocation_id:
                q_dup = q_dup.filter(SubjectTeacher.id != exclude_allocation_id)

            existing = q_dup.first()
            if existing:
                sec_label = "All Sections" if clean_sec == 'ALL' else f"Section {clean_sec}"
                teacher_name = teacher.user.full_name if (teacher and teacher.user) else 'Teacher'
                return False, f"Prof. {teacher_name} is already allocated to teach '{subject.name}' ({sec_label}) for this academic session.", None

        # Conflict Detection: Check if another teacher is already assigned to this subject + section + session
        conflict_warning = None
        if session_id:
            q_other = SubjectTeacher.query.filter(
                SubjectTeacher.subject_id == subject_id,
                SubjectTeacher.section == clean_sec,
                SubjectTeacher.academic_session_id == session_id
            )
            if teacher_id:
                q_other = q_other.filter(SubjectTeacher.teacher_id != teacher_id)
            if exclude_allocation_id:
                q_other = q_other.filter(SubjectTeacher.id != exclude_allocation_id)

            other_alloc = q_other.first()
            if other_alloc and other_alloc.teacher_profile:
                other_name = other_alloc.teacher_profile.display_name
                sec_text = "All Sections" if clean_sec == 'ALL' else f"Section {clean_sec}"
                conflict_warning = f"Notice: Prof. {other_name} is already assigned to '{subject.name}' ({sec_text}) for this academic session."

        return True, "", {
            'teacher_id': teacher_id,
            'subject_id': subject_id,
            'section': clean_sec,
            'academic_session_id': session_id,
            'conflict_warning': conflict_warning
        }

    @classmethod
    def validate_year_semester(cls, academic_year, semester):
        """
        Validates academic_year and semester alignment.
        Returns: (is_valid: bool, error_message: str)
        """
        if not academic_year or academic_year.strip() not in cls.YEAR_SEMESTER_MAP:
            allowed = ', '.join(cls.YEAR_SEMESTER_MAP.keys())
            return False, f"Invalid academic year '{academic_year}'. Allowed academic years are: {allowed}."

        clean_year = academic_year.strip()
        valid_sems = cls.YEAR_SEMESTER_MAP[clean_year]

        try:
            sem_int = int(semester)
        except (ValueError, TypeError):
            return False, f"Invalid semester '{semester}'. Semester must be an integer between 1 and 8."

        if sem_int not in valid_sems:
            return False, (
                f"Invalid semester {sem_int} for academic year '{clean_year}'. "
                f"{clean_year} only allows Semester {valid_sems[0]} or Semester {valid_sems[1]}."
            )

        return True, ""

    @staticmethod
    def ensure_academic_schema(engine=None):
        """
        Safely inspects assignments and study_materials tables and adds missing
        columns (department_id, semester, section) without deleting or resetting
        existing data, backfilling existing records from their related subject.
        """
        target_engine = engine or db.engine
        if target_engine.dialect.name == 'sqlite':
            with target_engine.connect() as conn:
                # 1. Inspect assignments table
                res = conn.execute(db.text("PRAGMA table_info(assignments)")).fetchall()
                if res:
                    existing_cols = {row[1] for row in res}

                    if 'department_id' not in existing_cols:
                        conn.execute(db.text("ALTER TABLE assignments ADD COLUMN department_id INTEGER"))
                    if 'semester' not in existing_cols:
                        conn.execute(db.text("ALTER TABLE assignments ADD COLUMN semester INTEGER"))

                    # Backfill assignments from subjects
                    conn.execute(db.text("""
                        UPDATE assignments 
                        SET department_id = (SELECT department_id FROM subjects WHERE subjects.id = assignments.subject_id),
                            semester = (SELECT semester FROM subjects WHERE subjects.id = assignments.subject_id)
                        WHERE department_id IS NULL OR semester IS NULL
                    """))

                # 2. Inspect study_materials table
                res_m = conn.execute(db.text("PRAGMA table_info(study_materials)")).fetchall()
                if res_m:
                    existing_cols_m = {row[1] for row in res_m}

                    if 'section' not in existing_cols_m:
                        conn.execute(db.text("ALTER TABLE study_materials ADD COLUMN section VARCHAR(10) DEFAULT 'ALL'"))
                    if 'department_id' not in existing_cols_m:
                        conn.execute(db.text("ALTER TABLE study_materials ADD COLUMN department_id INTEGER"))
                    if 'semester' not in existing_cols_m:
                        conn.execute(db.text("ALTER TABLE study_materials ADD COLUMN semester INTEGER"))

                    # Backfill study_materials from subjects
                    conn.execute(db.text("""
                        UPDATE study_materials 
                        SET section = 'ALL' 
                        WHERE section IS NULL
                    """))
                    conn.execute(db.text("""
                        UPDATE study_materials 
                        SET department_id = (SELECT department_id FROM subjects WHERE subjects.id = study_materials.subject_id),
                            semester = (SELECT semester FROM subjects WHERE subjects.id = study_materials.subject_id)
                        WHERE department_id IS NULL OR semester IS NULL
                    """))

                conn.commit()

        # 3. Ensure Academic Sessions for Historical & Future Allocation Management
        from backend.models.academic import AcademicSession
        from datetime import date
        sessions_to_ensure = [
            ('2025-2026', False, date(2025, 7, 15), date(2026, 6, 30)),
            ('2026-2027', True, date(2026, 7, 15), date(2027, 6, 30)),
            ('2027-2028', False, date(2027, 7, 15), date(2028, 6, 30))
        ]
        for s_name, is_curr, s_start, s_end in sessions_to_ensure:
            try:
                if not AcademicSession.query.filter_by(session_name=s_name).first():
                    db.session.add(AcademicSession(session_name=s_name, is_current=is_curr, start_date=s_start, end_date=s_end))
                    db.session.commit()
            except Exception:
                db.session.rollback()

    @staticmethod
    def get_student_authorized_subjects(student):
        """
        Returns the list of Subject entities that the student is enrolled in or authorized for.
        """
        if not student:
            return []

        # Explicit enrollments
        enrollments = Enrollment.query.filter_by(student_id=student.id).all()
        if enrollments:
            subject_ids = [e.subject_id for e in enrollments]
            subjects = Subject.query.filter(
                Subject.id.in_(subject_ids),
                Subject.department_id == student.department_id,
                Subject.semester == student.current_semester
            ).all()
            if subjects:
                return subjects

        # Fallback to department & current_semester subjects
        return Subject.query.filter_by(
            department_id=student.department_id,
            semester=student.current_semester
        ).all()

    @staticmethod
    def can_student_access_assignment(student, assignment):
        """
        Validates whether a student has authorization to view, download, or submit
        to an assignment based on branch, semester, section, and subject enrollment.
        Returns: (bool, str error_message)
        """
        if not student or not assignment:
            return False, "Invalid student or assignment reference"

        # Resolve department
        asg_dept_id = assignment.department_id or (assignment.subject.department_id if assignment.subject else None)
        if student.department_id and asg_dept_id and student.department_id != asg_dept_id:
            dept_name = assignment.subject.department.name if (assignment.subject and assignment.subject.department) else "another branch"
            return False, f"Access restricted: Assignment belongs to {dept_name}"

        # Resolve semester
        asg_sem = assignment.semester or (assignment.subject.semester if assignment.subject else None)
        if student.current_semester is not None and asg_sem is not None and student.current_semester != asg_sem:
            return False, f"Access restricted: Assignment is scheduled for Semester {asg_sem} (enrolled: Semester {student.current_semester})"

        # Resolve section
        asg_sec = (assignment.section or 'ALL').strip().upper()
        student_sec = (student.section or '').strip().upper()
        if asg_sec not in ['ALL', '', 'ANY'] and student_sec and asg_sec != student_sec:
            return False, f"Access restricted: Assignment is designated for Section {asg_sec} only (enrolled: Section {student_sec})"

        # Verify subject is part of student's academic curriculum
        auth_subjects = AcademicService.get_student_authorized_subjects(student)
        auth_subj_ids = {s.id for s in auth_subjects}
        if auth_subj_ids and assignment.subject_id not in auth_subj_ids:
            return False, f"Access restricted: Subject '{assignment.subject.name if assignment.subject else assignment.subject_id}' is not in your current semester curriculum"

        return True, ""

    @staticmethod
    def can_student_access_material(student, material):
        """
        Validates whether a student has authorization to view or download a study material
        based on branch, semester, section, and subject enrollment.
        Returns: (bool, str error_message)
        """
        if not student or not material:
            return False, "Invalid student or material reference"

        # Resolve department
        mat_dept_id = material.department_id or (material.subject.department_id if material.subject else None)
        if student.department_id and mat_dept_id and student.department_id != mat_dept_id:
            dept_name = material.subject.department.name if (material.subject and material.subject.department) else "another branch"
            return False, f"Access restricted: Study material belongs to {dept_name}"

        # Resolve semester
        mat_sem = material.semester or (material.subject.semester if material.subject else None)
        if student.current_semester is not None and mat_sem is not None and student.current_semester != mat_sem:
            return False, f"Access restricted: Study material is for Semester {mat_sem} (enrolled: Semester {student.current_semester})"

        # Resolve section
        mat_sec = (material.section or 'ALL').strip().upper()
        student_sec = (student.section or '').strip().upper()
        if mat_sec not in ['ALL', '', 'ANY'] and student_sec and mat_sec != student_sec:
            return False, f"Access restricted: Study material is designated for Section {mat_sec} only (enrolled: Section {student_sec})"

        # Verify subject is part of student's academic curriculum
        auth_subjects = AcademicService.get_student_authorized_subjects(student)
        auth_subj_ids = {s.id for s in auth_subjects}
        if auth_subj_ids and material.subject_id not in auth_subj_ids:
            return False, f"Access restricted: Subject '{material.subject.name if material.subject else material.subject_id}' is not in your current semester curriculum"

        return True, ""

    @staticmethod
    def can_teacher_manage_subject(teacher, subject_id, section=None):
        """
        Validates whether a teacher is authorized to publish assignments, upload materials,
        or record attendance for a given subject and section.
        Returns: (bool, str error_message)
        """
        if not teacher:
            return False, "Teacher profile required"

        subject = db.session.get(Subject, subject_id) if hasattr(db.session, 'get') else Subject.query.get(subject_id)
        if not subject:
            return False, "Subject not found"

        # Check teacher allocations
        allocations = SubjectTeacher.query.filter_by(teacher_id=teacher.id).all()
        if allocations:
            # If teacher has explicit allocations, check if subject_id is among them
            matched = [a for a in allocations if a.subject_id == subject_id]
            if not matched:
                return False, f"You are not assigned to teach '{subject.name} ({subject.code})'"
            if section:
                sec_upper = section.strip().upper()
                # If specific section assigned (not ALL)
                has_section_access = any(a.section.upper() in ['ALL', sec_upper] for a in matched)
                if not has_section_access:
                    return False, f"You are not assigned to teach Section {sec_upper} for '{subject.name}'"
            return True, ""

        # Fallback: if no allocations configured yet, verify department matches
        if teacher.department_id and subject.department_id and teacher.department_id != subject.department_id:
            return False, f"Subject belongs to department '{subject.department.name if subject.department else subject.department_id}', which does not match your assigned department."

        return True, ""
