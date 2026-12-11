import unittest
import json
from datetime import date, timedelta
from backend.app import create_app
from backend.database import db
from backend.models.user import User, StudentProfile, TeacherProfile
from backend.models.academic import Department, Subject, SubjectTeacher, Enrollment, AcademicSession
from backend.models.attendance import AttendanceSession, AttendanceRecord
from backend.models.assignment import Assignment, Submission
from backend.models.material import StudyMaterial
from backend.services.academic_service import AcademicService

class FacultyWorkloadAndAllocationsTestCase(unittest.TestCase):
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
        """Creates test admin, test teachers, test students, departments, sessions, and subjects."""
        # 1. Admin
        admin = User.query.filter_by(role='admin').first()
        if not admin:
            admin = User(username='test_admin_fw', email='admin_fw@college.edu', role='admin', full_name='Workload Admin', is_active=True)
            db.session.add(admin)
        admin.set_password('admin123')
        admin.is_active = True
        db.session.flush()
        cls.admin_username = admin.username
        cls.admin_password = 'admin123'

        # 2. Academic Session
        session = AcademicSession.query.filter_by(is_current=True).first()
        if not session:
            session = AcademicSession(session_name='2026-2027', start_date=date(2026, 7, 1), end_date=date(2027, 6, 30), is_current=True)
            db.session.add(session)
            db.session.flush()
        cls.session_id = session.id

        # 3. Departments
        dept_cse = Department.query.filter_by(code='CSE').first()
        if not dept_cse:
            dept_cse = Department(code='CSE', name='Computer Science & Engineering')
            db.session.add(dept_cse)
            db.session.flush()
        cls.dept_cse_id = dept_cse.id

        dept_it = Department.query.filter_by(code='IT').first()
        if not dept_it:
            dept_it = Department(code='IT', name='Information Technology')
            db.session.add(dept_it)
            db.session.flush()
        cls.dept_it_id = dept_it.id

        # 4. Subjects across multiple semesters & departments
        # CSE Sem 3: Data Structures
        subj_ds = Subject.query.filter_by(code='CS301_FW').first()
        if not subj_ds:
            subj_ds = Subject(code='CS301_FW', name='Data Structures & Algorithms FW', department_id=dept_cse.id, semester=3, credits=4)
            db.session.add(subj_ds)
            db.session.flush()
        cls.subj_ds_id = subj_ds.id

        # CSE Sem 5: Artificial Intelligence
        subj_ai = Subject.query.filter_by(code='CS501_FW').first()
        if not subj_ai:
            subj_ai = Subject(code='CS501_FW', name='Artificial Intelligence FW', department_id=dept_cse.id, semester=5, credits=4)
            db.session.add(subj_ai)
            db.session.flush()
        cls.subj_ai_id = subj_ai.id

        # IT Sem 4: Database Management
        subj_db = Subject.query.filter_by(code='IT401_FW').first()
        if not subj_db:
            subj_db = Subject(code='IT401_FW', name='Database Systems FW', department_id=dept_it.id, semester=4, credits=4)
            db.session.add(subj_db)
            db.session.flush()
        cls.subj_db_id = subj_db.id

        # 5. Teacher 1: Multi-subject faculty
        user_t1 = User.query.filter_by(username='prof_alpha_fw').first()
        if not user_t1:
            user_t1 = User(username='prof_alpha_fw', email='alpha_fw@college.edu', role='teacher', full_name='Prof. Alpha Workload', is_active=True)
            user_t1.set_password('teacher123')
            db.session.add(user_t1)
            db.session.flush()
            t1_prof = TeacherProfile(user_id=user_t1.id, employee_id='EMP-FW-001', department_id=dept_cse.id, designation='Associate Professor')
            db.session.add(t1_prof)
            db.session.flush()
            cls.teacher1_id = t1_prof.id
        else:
            cls.teacher1_id = user_t1.teacher_profile.id
            user_t1.set_password('teacher123')
            user_t1.is_active = True
        cls.teacher1_username = user_t1.username

        # Teacher 2: Isolated faculty for unassigned/unauthorized test
        user_t2 = User.query.filter_by(username='prof_beta_fw').first()
        if not user_t2:
            user_t2 = User(username='prof_beta_fw', email='beta_fw@college.edu', role='teacher', full_name='Prof. Beta Workload', is_active=True)
            user_t2.set_password('teacher123')
            db.session.add(user_t2)
            db.session.flush()
            t2_prof = TeacherProfile(user_id=user_t2.id, employee_id='EMP-FW-002', department_id=dept_it.id, designation='Assistant Professor')
            db.session.add(t2_prof)
            db.session.flush()
            cls.teacher2_id = t2_prof.id
        else:
            cls.teacher2_id = user_t2.teacher_profile.id
            user_t2.set_password('teacher123')
            user_t2.is_active = True
        cls.teacher2_username = user_t2.username

        # 6. Students
        # Student A: CSE Sem 3, Sec A
        user_s1 = User.query.filter_by(username='student_s3_sec_a').first()
        if not user_s1:
            user_s1 = User(username='student_s3_sec_a', email='s3a@college.edu', role='student', full_name='Student S3 Sec A')
            user_s1.set_password('student123')
            db.session.add(user_s1)
            db.session.flush()
            sp1 = StudentProfile(user_id=user_s1.id, roll_no='FW-S3-A-01', department_id=dept_cse.id, academic_year='2nd Year', current_semester=3, section='A')
            db.session.add(sp1)
            db.session.flush()
            cls.student_s3_a_id = sp1.id
            cls.student_s3_a_roll = sp1.roll_no
        else:
            cls.student_s3_a_id = user_s1.student_profile.id
            cls.student_s3_a_roll = user_s1.student_profile.roll_no

        # Student B: CSE Sem 3, Sec B
        user_s2 = User.query.filter_by(username='student_s3_sec_b').first()
        if not user_s2:
            user_s2 = User(username='student_s3_sec_b', email='s3b@college.edu', role='student', full_name='Student S3 Sec B')
            user_s2.set_password('student123')
            db.session.add(user_s2)
            db.session.flush()
            sp2 = StudentProfile(user_id=user_s2.id, roll_no='FW-S3-B-01', department_id=dept_cse.id, academic_year='2nd Year', current_semester=3, section='B')
            db.session.add(sp2)
            db.session.flush()
            cls.student_s3_b_id = sp2.id
            cls.student_s3_b_roll = sp2.roll_no
        else:
            cls.student_s3_b_id = user_s2.student_profile.id
            cls.student_s3_b_roll = user_s2.student_profile.roll_no

        # Student C: CSE Sem 5, Sec A
        user_s3 = User.query.filter_by(username='student_s5_sec_a').first()
        if not user_s3:
            user_s3 = User(username='student_s5_sec_a', email='s5a@college.edu', role='student', full_name='Student S5 Sec A')
            user_s3.set_password('student123')
            db.session.add(user_s3)
            db.session.flush()
            sp3 = StudentProfile(user_id=user_s3.id, roll_no='FW-S5-A-01', department_id=dept_cse.id, academic_year='3rd Year', current_semester=5, section='A')
            db.session.add(sp3)
            db.session.flush()
            cls.student_s5_a_id = sp3.id
            cls.student_s5_a_roll = sp3.roll_no
        else:
            cls.student_s5_a_id = user_s3.student_profile.id
            cls.student_s5_a_roll = user_s3.student_profile.roll_no

        db.session.commit()

    @classmethod
    def cleanup_test_data(cls):
        """Cleans up allocations and records created during tests."""
        try:
            SubjectTeacher.query.filter(SubjectTeacher.teacher_id.in_([cls.teacher1_id, cls.teacher2_id])).delete()
            Assignment.query.filter(Assignment.teacher_id.in_([cls.teacher1_id, cls.teacher2_id])).delete()
            db.session.commit()
        except Exception:
            db.session.rollback()

    def login_as(self, username, password=None):
        """Helper to authenticate test sessions."""
        if password is None:
            password = 'admin123' if username == self.admin_username else 'teacher123'
        return self.client.post('/api/auth/login', json={'login_id': username, 'password': password})

    # --------------------------------------------------------------------------
    # 1. Multiple Subjects Allocation per Teacher
    # --------------------------------------------------------------------------
    def test_01_assign_multiple_subjects_to_single_teacher(self):
        """Verify allocating multiple distinct subjects to a single teacher."""
        self.login_as(self.admin_username, 'admin123')

        # Allocate Subject 1 (CS301_FW) Sec A
        res1 = self.client.post('/api/admin/academic/allocations', json={
            'teacher_id': self.teacher1_id,
            'subject_id': self.subj_ds_id,
            'section': 'A',
            'academic_session_id': self.session_id
        })
        self.assertEqual(res1.status_code, 201)

        # Allocate Subject 2 (IT401_FW) ALL Sections (Cross-department teaching)
        res2 = self.client.post('/api/admin/academic/allocations', json={
            'teacher_id': self.teacher1_id,
            'subject_id': self.subj_db_id,
            'section': 'ALL',
            'academic_session_id': self.session_id
        })
        self.assertEqual(res2.status_code, 201)

        # Verify teacher has both allocations
        with self.app.app_context():
            allocs = SubjectTeacher.query.filter_by(teacher_id=self.teacher1_id).all()
            subj_ids = {a.subject_id for a in allocs}
            self.assertIn(self.subj_ds_id, subj_ids)
            self.assertIn(self.subj_db_id, subj_ids)
            self.assertGreaterEqual(len(allocs), 2)

    # --------------------------------------------------------------------------
    # 2. Multiple Semesters Allocation per Teacher
    # --------------------------------------------------------------------------
    def test_02_assign_subjects_from_different_semesters(self):
        """Verify allocating subjects across different semesters (Sem 3 and Sem 5) to one teacher."""
        self.login_as(self.admin_username, 'admin123')

        # Allocate Sem 5 subject (CS501_FW)
        res = self.client.post('/api/admin/academic/allocations', json={
            'teacher_id': self.teacher1_id,
            'subject_id': self.subj_ai_id,
            'section': 'A',
            'academic_session_id': self.session_id,
            'academic_year': '3rd Year'
        })
        self.assertEqual(res.status_code, 201)

        # Check teacher teaching assignments cover Sem 3 and Sem 5
        with self.app.app_context():
            allocs = SubjectTeacher.query.filter_by(teacher_id=self.teacher1_id).all()
            semesters = {a.subject.semester for a in allocs if a.subject}
            self.assertIn(3, semesters)
            self.assertIn(5, semesters)

    # --------------------------------------------------------------------------
    # 3. Multiple Sections of Same Subject Allocation
    # --------------------------------------------------------------------------
    def test_03_assign_multiple_sections_of_same_subject(self):
        """Verify allocating both Section A and Section B of the same subject to a teacher."""
        self.login_as(self.admin_username, 'admin123')

        # Prof. Alpha already has CS301_FW Sec A. Now allocate CS301_FW Sec B.
        res = self.client.post('/api/admin/academic/allocations', json={
            'teacher_id': self.teacher1_id,
            'subject_id': self.subj_ds_id,
            'section': 'B',
            'academic_session_id': self.session_id
        })
        self.assertEqual(res.status_code, 201)

        # Duplicate allocation of same subject + section should be rejected
        res_dup = self.client.post('/api/admin/academic/allocations', json={
            'teacher_id': self.teacher1_id,
            'subject_id': self.subj_ds_id,
            'section': 'B',
            'academic_session_id': self.session_id
        })
        self.assertEqual(res_dup.status_code, 400)
        self.assertIn('already allocated', res_dup.get_json().get('error', '').lower())

    # --------------------------------------------------------------------------
    # 4. Academic Year-Semester Alignment Validation
    # --------------------------------------------------------------------------
    def test_04_reject_invalid_academic_year_semester_mismatch(self):
        """Verify rejecting allocation when academic year does not map to subject semester."""
        self.login_as(self.admin_username, 'admin123')

        # CS501_FW is Semester 5 (belongs to 3rd Year). Passing '1st Year' must be rejected.
        res = self.client.post('/api/admin/academic/allocations', json={
            'teacher_id': self.teacher1_id,
            'subject_id': self.subj_ai_id,
            'section': 'C',
            'academic_session_id': self.session_id,
            'academic_year': '1st Year'
        })
        self.assertEqual(res.status_code, 400)
        err = res.get_json().get('error', '')
        self.assertTrue('academic year' in err.lower() or 'semester' in err.lower())

    # --------------------------------------------------------------------------
    # 5. Unauthorized Access Blocked for Unallocated Teacher
    # --------------------------------------------------------------------------
    def test_05_teacher_without_subject_allocation_blocked(self):
        """Verify teacher without subject allocation is strictly rejected from unauthorized subject operations."""
        # Ensure teacher2 has NO allocation for CS301_FW
        with self.app.app_context():
            SubjectTeacher.query.filter_by(teacher_id=self.teacher2_id, subject_id=self.subj_ds_id).delete()
            db.session.commit()

        # Login as Teacher 2 (Prof. Beta)
        self.login_as(self.teacher2_username, 'teacher123')

        # Attempt to access attendance roster for CS301_FW
        res_roster = self.client.get(f'/api/teacher/attendance/roster?subject_id={self.subj_ds_id}&section=A')
        self.assertEqual(res_roster.status_code, 403)
        self.assertIn('unauthorized', res_roster.get_json().get('error', '').lower())

        # Attempt to record attendance for CS301_FW
        res_att = self.client.post('/api/teacher/attendance/save', json={
            'subject_id': self.subj_ds_id,
            'section': 'A',
            'records': [{'student_id': self.student_s3_a_id, 'status': 'PRESENT'}]
        })
        self.assertEqual(res_att.status_code, 403)

        # Attempt to create assignment for CS301_FW
        res_asg = self.client.post('/api/teacher/assignments/create', data={
            'title': 'Unauthorized Homework',
            'subject_id': self.subj_ds_id,
            'section': 'A',
            'due_date': str(date.today() + timedelta(days=7))
        })
        self.assertEqual(res_asg.status_code, 403)

    # --------------------------------------------------------------------------
    # 6. Removing One Allocation Isolates Others
    # --------------------------------------------------------------------------
    def test_06_removing_one_allocation_preserves_others(self):
        """Verify deleting one subject allocation row does not affect other allocated subjects."""
        # Ensure base allocations exist for test isolation
        with self.app.app_context():
            for s_id, sec in [(self.subj_ds_id, 'A'), (self.subj_db_id, 'ALL'), (self.subj_ai_id, 'A')]:
                if not SubjectTeacher.query.filter_by(teacher_id=self.teacher1_id, subject_id=s_id).first():
                    db.session.add(SubjectTeacher(teacher_id=self.teacher1_id, subject_id=s_id, section=sec, academic_session_id=self.session_id))
            db.session.commit()

        self.login_as(self.admin_username, 'admin123')

        # Find the allocation for IT401_FW on teacher1
        with self.app.app_context():
            target_alloc = SubjectTeacher.query.filter_by(teacher_id=self.teacher1_id, subject_id=self.subj_db_id).first()
            self.assertIsNotNone(target_alloc)
            alloc_id = target_alloc.id

        # Delete IT401_FW allocation
        res_del = self.client.delete(f'/api/admin/academic/allocations/{alloc_id}')
        self.assertEqual(res_del.status_code, 200)

        # Verify IT401_FW is unallocated, while CS301_FW and CS501_FW remain allocated
        with self.app.app_context():
            remaining_target = SubjectTeacher.query.filter_by(id=alloc_id).first()
            self.assertIsNone(remaining_target)

            remaining_allocs = SubjectTeacher.query.filter_by(teacher_id=self.teacher1_id).all()
            rem_subj_ids = {a.subject_id for a in remaining_allocs}
            self.assertIn(self.subj_ds_id, rem_subj_ids)
            self.assertIn(self.subj_ai_id, rem_subj_ids)

    # --------------------------------------------------------------------------
    # 7. Historical Records Preserved When Allocation Removed
    # --------------------------------------------------------------------------
    def test_07_historical_assignments_and_attendance_preserved_on_unallocation(self):
        """Verify removing a subject allocation preserves historical assignments, submissions, and attendance."""
        self.login_as(self.admin_username, 'admin123')

        # Allocate temporary subject to Teacher 2
        res_alloc = self.client.post('/api/admin/academic/allocations', json={
            'teacher_id': self.teacher2_id,
            'subject_id': self.subj_ai_id,
            'section': 'A',
            'academic_session_id': self.session_id
        })
        self.assertEqual(res_alloc.status_code, 201)
        temp_alloc_id = res_alloc.get_json()['allocation']['id']

        # Teacher 2 creates an assignment
        self.login_as(self.teacher2_username, 'teacher123')
        with self.app.app_context():
            asg = Assignment(
                title='AI Milestone Test 1',
                description='Test preservation',
                subject_id=self.subj_ai_id,
                teacher_id=self.teacher2_id,
                department_id=self.dept_cse_id,
                semester=5,
                class_name='CSE 3rd Year',
                section='A',
                due_date=date.today() + timedelta(days=5),
                max_marks=100
            )
            db.session.add(asg)
            db.session.commit()
            asg_id = asg.id

            sub = Submission(
                assignment_id=asg_id,
                student_id=self.student_s5_a_id,
                file_name='solution.txt',
                file_path='tests/fake_solution.txt',
                extracted_text='Hello AI'
            )
            db.session.add(sub)
            db.session.commit()
            sub_id = sub.id

        # Admin unallocates subject from Teacher 2
        self.login_as(self.admin_username, 'admin123')
        del_res = self.client.delete(f'/api/admin/academic/allocations/{temp_alloc_id}')
        self.assertEqual(del_res.status_code, 200)

        # VERIFY assignment and submission still exist in database!
        with self.app.app_context():
            saved_asg = Assignment.query.get(asg_id)
            self.assertIsNotNone(saved_asg)
            saved_sub = Submission.query.get(sub_id)
            self.assertIsNotNone(saved_sub)

    # --------------------------------------------------------------------------
    # 8. Teacher Operations Respect Allocated Subjects and Sections
    # --------------------------------------------------------------------------
    def test_08_teacher_operations_scoped_to_allocations(self):
        """Verify attendance and student roster strictly scoped to teacher's allocated subjects and sections."""
        # Ensure teacher 1 is allocated CS301_FW Sec A and Sec B only
        with self.app.app_context():
            SubjectTeacher.query.filter_by(teacher_id=self.teacher1_id).delete()
            alloc_a = SubjectTeacher(teacher_id=self.teacher1_id, subject_id=self.subj_ds_id, section='A', academic_session_id=self.session_id)
            alloc_b = SubjectTeacher(teacher_id=self.teacher1_id, subject_id=self.subj_ds_id, section='B', academic_session_id=self.session_id)
            db.session.add(alloc_a)
            db.session.add(alloc_b)
            db.session.commit()

        self.login_as(self.teacher1_username, 'teacher123')

        # Access Sec A roster
        res_a = self.client.get(f'/api/teacher/attendance/roster?subject_id={self.subj_ds_id}&section=A')
        self.assertEqual(res_a.status_code, 200)
        roster_a = res_a.get_json()['roster']
        rolls_a = {r['roll_no'] for r in roster_a}
        self.assertIn(self.student_s3_a_roll, rolls_a)
        self.assertNotIn(self.student_s3_b_roll, rolls_a) # Sec B student must not leak into Sec A roster

        # Access Sec B roster
        res_b = self.client.get(f'/api/teacher/attendance/roster?subject_id={self.subj_ds_id}&section=B')
        self.assertEqual(res_b.status_code, 200)
        roster_b = res_b.get_json()['roster']
        rolls_b = {r['roll_no'] for r in roster_b}
        self.assertIn(self.student_s3_b_roll, rolls_b)
        self.assertNotIn(self.student_s3_a_roll, rolls_b)

        # Access Section C (which teacher1 is NOT allocated for)
        res_c = self.client.get(f'/api/teacher/attendance/roster?subject_id={self.subj_ds_id}&section=C')
        self.assertEqual(res_c.status_code, 403)

    # --------------------------------------------------------------------------
    # 9. Faculty Workload Aggregation API
    # --------------------------------------------------------------------------
    def test_09_faculty_workload_summary_retrievable(self):
        """Verify GET /api/admin/academic/allocations returns structured workload summary."""
        # Ensure teacher 1 has at least 2 allocations across distinct subjects/semesters
        with self.app.app_context():
            for s_id, sec in [(self.subj_ds_id, 'A'), (self.subj_ai_id, 'B')]:
                if not SubjectTeacher.query.filter_by(teacher_id=self.teacher1_id, subject_id=s_id).first():
                    db.session.add(SubjectTeacher(teacher_id=self.teacher1_id, subject_id=s_id, section=sec, academic_session_id=self.session_id))
            db.session.commit()

        self.login_as(self.admin_username, 'admin123')

        res = self.client.get(f'/api/admin/academic/allocations?teacher_id={self.teacher1_id}')
        self.assertEqual(res.status_code, 200)
        data = res.get_json()

        self.assertIn('allocations', data)
        self.assertIn('workload', data)
        workload = data['workload']
        self.assertGreaterEqual(len(workload), 1)

        t1_summary = next((w for w in workload if w['teacher_id'] == self.teacher1_id), None)
        self.assertIsNotNone(t1_summary)
        self.assertGreaterEqual(t1_summary['total_allocations'], 2)
        self.assertGreaterEqual(t1_summary['total_subjects'], 2)
        self.assertGreaterEqual(t1_summary['total_semesters'], 2)
        self.assertIn('Computer Science & Engineering', t1_summary['assigned_branches'])

    # --------------------------------------------------------------------------
    # 10. Admin User Creation and Update with Multiple Allocations
    # --------------------------------------------------------------------------
    def test_10_admin_create_and_update_teacher_with_allocations(self):
        """Verify creating and updating a teacher with multiple subject allocation payload."""
        # Clean up any leftover test user
        with self.app.app_context():
            old_u = User.query.filter_by(username='prof_multi_new').first()
            if old_u:
                if old_u.teacher_profile:
                    SubjectTeacher.query.filter_by(teacher_id=old_u.teacher_profile.id).delete()
                    TeacherProfile.query.filter_by(id=old_u.teacher_profile.id).delete()
                User.query.filter_by(id=old_u.id).delete()
                db.session.commit()

        self.login_as(self.admin_username, 'admin123')

        # 1. Create new teacher with 2 initial allocations
        new_emp_id = 'EMP-NEW-99'
        create_payload = {
            'role': 'teacher',
            'full_name': 'Prof. Multi Alloc New',
            'username': 'prof_multi_new',
            'email': 'multi_new@college.edu',
            'password': 'teacher123',
            'employee_id': new_emp_id,
            'department_id': self.dept_cse_id,
            'designation': 'Assistant Professor',
            'allocations': [
                {
                    'subject_id': self.subj_ds_id,
                    'section': 'A',
                    'academic_session_id': self.session_id
                },
                {
                    'subject_id': self.subj_ai_id,
                    'section': 'ALL',
                    'academic_session_id': self.session_id
                }
            ]
        }
        res_create = self.client.post('/api/admin/users', json=create_payload)
        self.assertEqual(res_create.status_code, 201)
        created_user = res_create.get_json()['user']
        created_user_id = created_user['id']

        # Verify allocations were created in database
        with self.app.app_context():
            tp = TeacherProfile.query.filter_by(user_id=created_user_id).first()
            self.assertIsNotNone(tp)
            self.assertEqual(len(tp.teaching_assignments), 2)

        # 2. Update teacher allocations via PUT /api/admin/users/<id>
        update_payload = {
            'full_name': 'Prof. Multi Alloc Updated',
            'allocations': [
                {
                    'subject_id': self.subj_ai_id,
                    'section': 'B',
                    'academic_session_id': self.session_id
                }
            ]
        }
        res_update = self.client.put(f'/api/admin/users/{created_user_id}', json=update_payload)
        self.assertEqual(res_update.status_code, 200)

        # Verify allocations replaced cleanly
        with self.app.app_context():
            tp_refreshed = TeacherProfile.query.filter_by(user_id=created_user_id).first()
            self.assertEqual(len(tp_refreshed.teaching_assignments), 1)
            self.assertEqual(tp_refreshed.teaching_assignments[0].subject_id, self.subj_ai_id)
            self.assertEqual(tp_refreshed.teaching_assignments[0].section, 'B')

            # Clean up created user
            SubjectTeacher.query.filter_by(teacher_id=tp_refreshed.id).delete()
            TeacherProfile.query.filter_by(id=tp_refreshed.id).delete()
            User.query.filter_by(id=created_user_id).delete()
            db.session.commit()

if __name__ == '__main__':
    unittest.main()
