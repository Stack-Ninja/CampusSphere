import unittest
import json
from datetime import date, timedelta
from backend.app import create_app
from backend.database import db
from backend.models.user import User, StudentProfile, TeacherProfile
from backend.models.academic import Department, Subject, SubjectTeacher, AcademicSession
from backend.models.assignment import Assignment, Submission
from backend.models.attendance import AttendanceSession, AttendanceRecord
from backend.models.material import StudyMaterial
from backend.services.academic_service import AcademicService

class FacultySubjectAllocationPageTestCase(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app()
        cls.client = cls.app.test_client()

        with cls.app.app_context():
            AcademicService.ensure_academic_schema()
            cls.setup_test_data()

    @classmethod
    def tearDownClass(cls):
        with cls.app.app_context():
            cls.cleanup_test_data()

    @classmethod
    def setup_test_data(cls):
        """Creates test admin, faculty, students, academic sessions, and curriculum subjects."""
        # 1. Admin
        admin = User.query.filter_by(role='admin').first()
        if not admin:
            admin = User(username='test_admin_fsa', email='admin_fsa@college.edu', role='admin', full_name='FSA Admin', is_active=True)
            db.session.add(admin)
        admin.set_password('admin123')
        admin.is_active = True
        db.session.flush()
        cls.admin_username = admin.username

        # 2. Academic Sessions (Historical, Current, Upcoming)
        session_hist = AcademicSession.query.filter_by(session_name='2025-2026').first()
        if not session_hist:
            session_hist = AcademicSession(session_name='2025-2026', start_date=date(2025, 7, 1), end_date=date(2026, 6, 30), is_current=False)
            db.session.add(session_hist)
            db.session.flush()
        cls.session_hist_id = session_hist.id

        session_curr = AcademicSession.query.filter_by(session_name='2026-2027').first()
        if not session_curr:
            session_curr = AcademicSession(session_name='2026-2027', start_date=date(2026, 7, 1), end_date=date(2027, 6, 30), is_current=True)
            db.session.add(session_curr)
            db.session.flush()
        cls.session_curr_id = session_curr.id

        session_fut = AcademicSession.query.filter_by(session_name='2027-2028').first()
        if not session_fut:
            session_fut = AcademicSession(session_name='2027-2028', start_date=date(2027, 7, 1), end_date=date(2028, 6, 30), is_current=False)
            db.session.add(session_fut)
            db.session.flush()
        cls.session_fut_id = session_fut.id

        # 3. Departments
        dept_cse = Department.query.filter_by(code='CSE').first()
        if not dept_cse:
            dept_cse = Department(code='CSE', name='Computer Science & Engineering')
            db.session.add(dept_cse)
            db.session.flush()
        cls.dept_cse_id = dept_cse.id

        dept_ece = Department.query.filter_by(code='ECE').first()
        if not dept_ece:
            dept_ece = Department(code='ECE', name='Electronics & Communication Engineering')
            db.session.add(dept_ece)
            db.session.flush()
        cls.dept_ece_id = dept_ece.id

        # 4. Curriculum Subjects
        # CSE Sem 3: Algorithms
        s_algo = Subject.query.filter_by(code='CS302_FSA').first()
        if not s_algo:
            s_algo = Subject(code='CS302_FSA', name='Design & Analysis of Algorithms FSA', department_id=dept_cse.id, semester=3, credits=4)
            db.session.add(s_algo)
            db.session.flush()
        cls.subj_algo_id = s_algo.id

        # CSE Sem 5: Machine Learning
        s_ml = Subject.query.filter_by(code='CS502_FSA').first()
        if not s_ml:
            s_ml = Subject(code='CS502_FSA', name='Machine Learning FSA', department_id=dept_cse.id, semester=5, credits=4)
            db.session.add(s_ml)
            db.session.flush()
        cls.subj_ml_id = s_ml.id

        # ECE Sem 4: Microprocessors
        s_micro = Subject.query.filter_by(code='EC402_FSA').first()
        if not s_micro:
            s_micro = Subject(code='EC402_FSA', name='Microprocessors & Interfaces FSA', department_id=dept_ece.id, semester=4, credits=4)
            db.session.add(s_micro)
            db.session.flush()
        cls.subj_micro_id = s_micro.id

        # 5. Faculty 1 (Multi-Subject Allocated)
        u_t1 = User.query.filter_by(username='prof_gamma_fsa').first()
        if not u_t1:
            u_t1 = User(username='prof_gamma_fsa', email='gamma_fsa@college.edu', role='teacher', full_name='Prof. Gamma Allocation', is_active=True)
            u_t1.set_password('teacher123')
            db.session.add(u_t1)
            db.session.flush()
            t1_prof = TeacherProfile(user_id=u_t1.id, employee_id='EMP-FSA-001', department_id=dept_cse.id, designation='Professor')
            db.session.add(t1_prof)
            db.session.flush()
            cls.teacher1_id = t1_prof.id
        else:
            cls.teacher1_id = u_t1.teacher_profile.id
            u_t1.set_password('teacher123')
            u_t1.is_active = True
        cls.teacher1_username = u_t1.username

        # 6. Faculty 2 (Single-Subject Allocated)
        u_t2 = User.query.filter_by(username='prof_delta_fsa').first()
        if not u_t2:
            u_t2 = User(username='prof_delta_fsa', email='delta_fsa@college.edu', role='teacher', full_name='Prof. Delta Allocation', is_active=True)
            u_t2.set_password('teacher123')
            db.session.add(u_t2)
            db.session.flush()
            t2_prof = TeacherProfile(user_id=u_t2.id, employee_id='EMP-FSA-002', department_id=dept_ece.id, designation='Assistant Professor')
            db.session.add(t2_prof)
            db.session.flush()
            cls.teacher2_id = t2_prof.id
        else:
            cls.teacher2_id = u_t2.teacher_profile.id
            u_t2.set_password('teacher123')
            u_t2.is_active = True
        cls.teacher2_username = u_t2.username

        # 7. Faculty 3 (Unallocated Faculty)
        u_t3 = User.query.filter_by(username='prof_omega_fsa').first()
        if not u_t3:
            u_t3 = User(username='prof_omega_fsa', email='omega_fsa@college.edu', role='teacher', full_name='Prof. Omega Unassigned', is_active=True)
            u_t3.set_password('teacher123')
            db.session.add(u_t3)
            db.session.flush()
            t3_prof = TeacherProfile(user_id=u_t3.id, employee_id='EMP-FSA-003', department_id=dept_cse.id, designation='Lecturer')
            db.session.add(t3_prof)
            db.session.flush()
            cls.teacher3_id = t3_prof.id
        else:
            cls.teacher3_id = u_t3.teacher_profile.id
            u_t3.set_password('teacher123')
            u_t3.is_active = True
            cls.teacher3_id = u_t3.teacher_profile.id
        u_t3.set_password('teacher123')
        u_t3.is_active = True
        cls.teacher3_username = u_t3.username

        # 8. Student
        u_s = User.query.filter_by(username='student_fsa').first()
        if not u_s:
            u_s = User(username='student_fsa', email='student_fsa@college.edu', role='student', full_name='Student FSA', is_active=True)
            u_s.set_password('student123')
            db.session.add(u_s)
            db.session.flush()
            sp = StudentProfile(user_id=u_s.id, roll_no='FSA-S3-01', department_id=dept_cse.id, academic_year='2nd Year', current_semester=3, section='A')
            db.session.add(sp)
            db.session.flush()
            cls.student_id = sp.id
        else:
            cls.student_id = u_s.student_profile.id
        u_s.is_active = True
        cls.student_username = u_s.username

        db.session.commit()

    @classmethod
    def cleanup_test_data(cls):
        try:
            SubjectTeacher.query.filter(SubjectTeacher.teacher_id.in_([cls.teacher1_id, cls.teacher2_id, cls.teacher3_id])).delete()
            Assignment.query.filter(Assignment.teacher_id.in_([cls.teacher1_id, cls.teacher2_id, cls.teacher3_id])).delete()
            db.session.commit()
        except Exception:
            db.session.rollback()

    def login_as(self, username, password=None):
        if password is None:
            password = 'admin123' if username == self.admin_username else ('student123' if username == self.student_username else 'teacher123')
        return self.client.post('/api/auth/login', json={'login_id': username, 'password': password})

    # ==========================================================================
    # 1. Faculty Directory API Data Completeness (All 9 Column Attributes)
    # ==========================================================================
    def test_01_faculty_directory_columns_and_workload(self):
        """Verify GET /api/admin/academic/allocations provides all 9 required directory column fields."""
        with self.app.app_context():
            SubjectTeacher.query.filter_by(teacher_id=self.teacher1_id).delete()
            # Allocate 2 distinct subjects to Teacher 1: CS302_FSA (Sec A) and CS502_FSA (Sec B)
            db.session.add(SubjectTeacher(teacher_id=self.teacher1_id, subject_id=self.subj_algo_id, section='A', academic_session_id=self.session_curr_id))
            db.session.add(SubjectTeacher(teacher_id=self.teacher1_id, subject_id=self.subj_ml_id, section='B', academic_session_id=self.session_curr_id))
            db.session.commit()

        self.login_as(self.admin_username, 'admin123')
        res = self.client.get(f'/api/admin/academic/allocations?teacher_id={self.teacher1_id}')
        self.assertEqual(res.status_code, 200)
        data = res.get_json()

        workload = data.get('workload', [])
        t1_item = next((w for w in workload if w['teacher_id'] == self.teacher1_id), None)
        self.assertIsNotNone(t1_item)

        # Verify all directory column attributes
        self.assertIn('name', t1_item)                  # 1. Teacher Name
        self.assertIn('employee_id', t1_item)           # 2. Employee ID
        self.assertIn('primary_department', t1_item)    # 3. Department
        self.assertIn('allocations', t1_item)           # 4. Assigned Subjects
        self.assertIn('total_semesters', t1_item)       # 5. Semesters
        self.assertIn('total_sections', t1_item)        # 6. Sections
        self.assertIn('academic_sessions', t1_item)     # 7. Academic Session
        self.assertIn('total_subjects', t1_item)        # 8. Total Workload
        self.assertIn('total_allocations', t1_item)     # 8. Total Workload

        self.assertEqual(t1_item['total_subjects'], 2)
        self.assertEqual(t1_item['total_allocations'], 2)
        self.assertEqual(t1_item['total_semesters'], 2)
        self.assertEqual(t1_item['total_sections'], 2)
        self.assertIn('2026-2027', t1_item['academic_sessions'])

    # ==========================================================================
    # 2. Search & Filtering (Department, Semester, Subject, Session)
    # ==========================================================================
    def test_02_filtering_by_subject_and_academic_session(self):
        """Verify filtering faculty allocations strictly by Subject ID and Academic Session ID."""
        with self.app.app_context():
            # Teacher 2 teaches EC402_FSA in Current Session
            SubjectTeacher.query.filter_by(teacher_id=self.teacher2_id).delete()
            db.session.add(SubjectTeacher(teacher_id=self.teacher2_id, subject_id=self.subj_micro_id, section='A', academic_session_id=self.session_curr_id))
            db.session.commit()

        self.login_as(self.admin_username, 'admin123')

        # Filter by Subject ID (EC402_FSA)
        res_subj = self.client.get(f'/api/admin/academic/allocations?subject_id={self.subj_micro_id}')
        self.assertEqual(res_subj.status_code, 200)
        teachers_subj = [w['teacher_id'] for w in res_subj.get_json().get('workload', [])]
        self.assertIn(self.teacher2_id, teachers_subj)
        self.assertNotIn(self.teacher1_id, teachers_subj)

        # Filter by Session ID
        res_sess = self.client.get(f'/api/admin/academic/allocations?session_id={self.session_curr_id}')
        self.assertEqual(res_sess.status_code, 200)
        allocs_sess = res_sess.get_json().get('allocations', [])
        for a in allocs_sess:
            self.assertEqual(a['academic_session_id'], self.session_curr_id)

    # ==========================================================================
    # 3. Workload Summary Metrics (4 Required KPI Cards)
    # ==========================================================================
    def test_03_workload_summary_metrics_calculation(self):
        """Verify summary cards: Total Faculty, Subject Allocations, Multiple Subjects, and Without Allocations."""
        with self.app.app_context():
            # Ensure teacher 3 has NO allocations
            SubjectTeacher.query.filter_by(teacher_id=self.teacher3_id).delete()
            db.session.commit()

        self.login_as(self.admin_username, 'admin123')
        res = self.client.get('/api/admin/academic/allocations')
        self.assertEqual(res.status_code, 200)
        workload = res.get_json().get('workload', [])

        total_faculty = len(workload)
        total_allocations = sum(t.get('total_allocations', 0) for t in workload)
        multiple_subjects_count = len([t for t in workload if t.get('total_subjects', 0) > 1])
        unallocated_count = len([t for t in workload if t.get('total_allocations', 0) == 0])

        self.assertGreaterEqual(total_faculty, 3)
        self.assertGreaterEqual(total_allocations, 3)
        self.assertGreaterEqual(multiple_subjects_count, 1)  # Teacher 1 has 2 subjects
        self.assertGreaterEqual(unallocated_count, 1)        # Teacher 3 has 0 allocations

    # ==========================================================================
    # 4. Conflict Detection: Duplicate Allocation Blocked
    # ==========================================================================
    def test_04_conflict_duplicate_allocation_rejected(self):
        """Verify assigning teacher to the same subject, semester, and section in the same session is rejected."""
        self.login_as(self.admin_username, 'admin123')

        # Teacher 1 already teaches CS302_FSA Sec A
        res_dup = self.client.post('/api/admin/academic/allocations', json={
            'teacher_id': self.teacher1_id,
            'subject_id': self.subj_algo_id,
            'section': 'A',
            'academic_session_id': self.session_curr_id
        })
        self.assertEqual(res_dup.status_code, 400)
        err = res_dup.get_json().get('error', '').lower()
        self.assertTrue('already allocated' in err or 'already assigned' in err)

    # ==========================================================================
    # 5. Conflict Detection: Department and Semester Mismatches Blocked
    # ==========================================================================
    def test_05_conflict_department_and_semester_mismatches_rejected(self):
        """Verify subject belonging to a different department or semester is strictly rejected."""
        self.login_as(self.admin_username, 'admin123')

        # Department mismatch: CS302_FSA belongs to CSE, but passing ECE department_id
        res_dept_mismatch = self.client.post('/api/admin/academic/allocations', json={
            'teacher_id': self.teacher1_id,
            'subject_id': self.subj_algo_id,
            'section': 'C',
            'academic_session_id': self.session_curr_id,
            'department_id': self.dept_ece_id
        })
        self.assertEqual(res_dept_mismatch.status_code, 400)
        self.assertIn('department', res_dept_mismatch.get_json().get('error', '').lower())

        # Semester mismatch: CS302_FSA belongs to Semester 3, but passing Semester 6
        res_sem_mismatch = self.client.post('/api/admin/academic/allocations', json={
            'teacher_id': self.teacher1_id,
            'subject_id': self.subj_algo_id,
            'section': 'C',
            'academic_session_id': self.session_curr_id,
            'semester': 6
        })
        self.assertEqual(res_sem_mismatch.status_code, 400)
        self.assertIn('semester', res_sem_mismatch.get_json().get('error', '').lower())

    # ==========================================================================
    # 6. Conflict Detection Endpoint (Warning for Reallocation/Shared Section)
    # ==========================================================================
    def test_06_check_conflict_endpoint_reports_warnings(self):
        """Verify POST /api/admin/academic/allocations/check-conflict warns when another teacher is assigned."""
        self.login_as(self.admin_username, 'admin123')

        # Check conflict for Teacher 2 trying to teach CS302_FSA Sec A (already assigned to Teacher 1)
        res_check = self.client.post('/api/admin/academic/allocations/check-conflict', json={
            'teacher_id': self.teacher2_id,
            'subject_id': self.subj_algo_id,
            'section': 'A',
            'academic_session_id': self.session_curr_id,
            'department_id': self.dept_cse_id,
            'semester': 3
        })
        self.assertEqual(res_check.status_code, 200)
        data = res_check.get_json()
        self.assertTrue(data.get('valid'))
        self.assertTrue(data.get('has_conflict'))
        self.assertFalse(data.get('is_blocking'))  # Non-blocking warning (co-teaching / reallocation notice)
        self.assertIn('already assigned', data.get('warning', '').lower())

    # ==========================================================================
    # 7. Historical Allocation Management: Multi-Session Preservation
    # ==========================================================================
    def test_07_historical_sessions_preserved_across_academic_terms(self):
        """Verify allocating for previous session (2025-2026) and future session (2027-2028) preserves both."""
        self.login_as(self.admin_username, 'admin123')

        # 1. Allocate in Historical Session (2025-2026)
        res_hist = self.client.post('/api/admin/academic/allocations', json={
            'teacher_id': self.teacher3_id,
            'subject_id': self.subj_algo_id,
            'section': 'A',
            'academic_session_id': self.session_hist_id
        })
        self.assertEqual(res_hist.status_code, 201)

        # 2. Allocate in Next Session (2027-2028)
        res_fut = self.client.post('/api/admin/academic/allocations', json={
            'teacher_id': self.teacher3_id,
            'subject_id': self.subj_algo_id,
            'section': 'A',
            'academic_session_id': self.session_fut_id
        })
        self.assertEqual(res_fut.status_code, 201)

        # 3. Query historical session
        with self.app.app_context():
            hist_alloc = SubjectTeacher.query.filter_by(
                teacher_id=self.teacher3_id,
                subject_id=self.subj_algo_id,
                academic_session_id=self.session_hist_id
            ).first()
            self.assertIsNotNone(hist_alloc)

            fut_alloc = SubjectTeacher.query.filter_by(
                teacher_id=self.teacher3_id,
                subject_id=self.subj_algo_id,
                academic_session_id=self.session_fut_id
            ).first()
            self.assertIsNotNone(fut_alloc)
            self.assertNotEqual(hist_alloc.id, fut_alloc.id)

    # ==========================================================================
    # 8. Unallocation Safety: Preserves Attendance, Assignments, Submissions & Materials
    # ==========================================================================
    def test_08_safe_unallocation_preserves_materials_and_submissions(self):
        """Verify removing subject allocation preserves all historical study materials, assignments, and submissions."""
        self.login_as(self.admin_username, 'admin123')

        # Allocate CS502_FSA to Teacher 2
        res_alloc = self.client.post('/api/admin/academic/allocations', json={
            'teacher_id': self.teacher2_id,
            'subject_id': self.subj_ml_id,
            'section': 'C',
            'academic_session_id': self.session_curr_id
        })
        self.assertEqual(res_alloc.status_code, 201)
        alloc_id = res_alloc.get_json()['allocation']['id']

        # Create historical StudyMaterial, Assignment, and Submission
        with self.app.app_context():
            mat = StudyMaterial(
                title='FSA ML Notes Unit 1',
                subject_id=self.subj_ml_id,
                teacher_id=self.teacher2_id,
                department_id=self.dept_cse_id,
                semester=5,
                section='C',
                file_name='fsa_notes.pdf',
                file_path='tests/fake_fsa_notes.pdf',
                category='Lecture Notes'
            )
            db.session.add(mat)
            db.session.commit()
            mat_id = mat.id

            asg = Assignment(
                title='FSA ML Project 1',
                subject_id=self.subj_ml_id,
                teacher_id=self.teacher2_id,
                department_id=self.dept_cse_id,
                semester=5,
                section='C',
                due_date=date.today() + timedelta(days=7),
                max_marks=100
            )
            db.session.add(asg)
            db.session.commit()
            asg_id = asg.id

            sub = Submission(
                assignment_id=asg_id,
                student_id=self.student_id,
                file_name='fsa_submission.pdf',
                file_path='tests/fake_fsa_submission.pdf',
                extracted_text='Machine learning model code'
            )
            db.session.add(sub)
            db.session.commit()
            sub_id = sub.id

        # Admin deletes allocation
        res_del = self.client.delete(f'/api/admin/academic/allocations/{alloc_id}')
        self.assertEqual(res_del.status_code, 200)

        # Verify allocation is removed from SubjectTeacher
        with self.app.app_context():
            self.assertIsNone(SubjectTeacher.query.get(alloc_id))

            # BUT StudyMaterial, Assignment, and Submission must STILL EXIST!
            self.assertIsNotNone(StudyMaterial.query.get(mat_id))
            self.assertIsNotNone(Assignment.query.get(asg_id))
            self.assertIsNotNone(Submission.query.get(sub_id))

    # ==========================================================================
    # 9. Backend Security & Role Enforcement (Admin Only)
    # ==========================================================================
    def test_09_non_admin_users_forbidden_from_allocation_management(self):
        """Verify non-admin users (students & teachers) receive HTTP 403 when accessing allocation endpoints."""
        # 1. Student access blocked
        self.login_as(self.student_username, 'student123')
        res_s_get = self.client.get('/api/admin/academic/allocations')
        self.assertEqual(res_s_get.status_code, 403)
        res_s_post = self.client.post('/api/admin/academic/allocations', json={'teacher_id': self.teacher1_id, 'subject_id': self.subj_algo_id})
        self.assertEqual(res_s_post.status_code, 403)

        # 2. Teacher access blocked (cannot allocate to themselves or peers)
        self.login_as(self.teacher1_username, 'teacher123')
        res_t_get = self.client.get('/api/admin/academic/allocations')
        self.assertEqual(res_t_get.status_code, 403)
        res_t_post = self.client.post('/api/admin/academic/allocations', json={'teacher_id': self.teacher1_id, 'subject_id': self.subj_algo_id})
        self.assertEqual(res_t_post.status_code, 403)

    # ==========================================================================
    # 10. Edit / Transfer Existing Allocation
    # ==========================================================================
    def test_10_update_and_transfer_existing_allocation(self):
        """Verify Admin can change section or transfer an allocation across academic sessions."""
        self.login_as(self.admin_username, 'admin123')

        # Find Teacher 1 allocation for CS302_FSA
        with self.app.app_context():
            alloc = SubjectTeacher.query.filter_by(teacher_id=self.teacher1_id, subject_id=self.subj_algo_id).first()
            self.assertIsNotNone(alloc)
            alloc_id = alloc.id

        # Update Section from A to B
        res_upd = self.client.put(f'/api/admin/academic/allocations/{alloc_id}', json={
            'section': 'B'
        })
        self.assertEqual(res_upd.status_code, 200)
        self.assertEqual(res_upd.get_json()['allocation']['section'], 'B')

        with self.app.app_context():
            updated_st = SubjectTeacher.query.get(alloc_id)
            self.assertEqual(updated_st.section, 'B')

if __name__ == '__main__':
    unittest.main()
