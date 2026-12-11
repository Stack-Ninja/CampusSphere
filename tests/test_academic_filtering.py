import unittest
import json
import os
import io
from datetime import date, timedelta
from backend.app import create_app
from backend.database import db
from backend.models.user import User, StudentProfile, TeacherProfile
from backend.models.academic import Department, Subject, SubjectTeacher, Enrollment
from backend.models.assignment import Assignment, Submission
from backend.models.material import StudyMaterial
from backend.services.academic_service import AcademicService
from backend.config import Config

class AcademicContentFilteringTestCase(unittest.TestCase):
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
        """Creates distinct branches, semesters, subjects, assignments, materials, and test accounts."""
        # 1. Departments
        dept_cse = Department.query.filter_by(code='CSE').first()
        dept_me = Department.query.filter_by(code='ME').first()
        if not dept_me:
            dept_me = Department(code='ME', name='Mechanical Engineering')
            db.session.add(dept_me)
            db.session.flush()

        cls.dept_cse_id = dept_cse.id
        cls.dept_me_id = dept_me.id

        # 2. Subjects
        # CSE Sem 3 subject (e.g. CS301 - Data Structures)
        sub_cse_s3 = Subject.query.filter_by(code='CS301').first()
        cls.sub_cse_s3_id = sub_cse_s3.id

        # CSE Sem 5 subject (e.g. CS501 - Advanced AI)
        sub_cse_s5 = Subject.query.filter_by(code='CS501').first()
        if not sub_cse_s5:
            sub_cse_s5 = Subject(code='CS501', name='Advanced Artificial Intelligence', department_id=dept_cse.id, semester=5, credits=4)
            db.session.add(sub_cse_s5)
            db.session.flush()
        cls.sub_cse_s5_id = sub_cse_s5.id

        # ME Sem 5 subject (e.g. ME501 - Thermodynamics & Heat Transfer)
        sub_me_s5 = Subject.query.filter_by(code='ME501').first()
        if not sub_me_s5:
            sub_me_s5 = Subject(code='ME501', name='Applied Thermodynamics', department_id=dept_me.id, semester=5, credits=4)
            db.session.add(sub_me_s5)
            db.session.flush()
        cls.sub_me_s5_id = sub_me_s5.id

        # 3. Teacher 1 (CSE Teacher)
        t_cse = User.query.filter_by(username='prof_sharma').first()
        cls.t_cse_profile_id = t_cse.teacher_profile.id

        # Create Mech Teacher
        t_me_user = User.query.filter_by(username='prof_verma_me').first()
        if not t_me_user:
            t_me_user = User(username='prof_verma_me', email='verma_me@campussphere.edu', role='teacher', full_name='Dr. Vikram Verma')
            t_me_user.set_password('teacher123')
            db.session.add(t_me_user)
            db.session.flush()
            t_me_prof = TeacherProfile(
                user_id=t_me_user.id,
                employee_id='EMP-ME-01',
                title='Dr.',
                department_id=dept_me.id,
                designation='Professor',
                specialization='Thermodynamics'
            )
            db.session.add(t_me_prof)
            db.session.flush()
            st_me = SubjectTeacher(subject_id=sub_me_s5.id, teacher_id=t_me_prof.id, section='A')
            db.session.add(st_me)
            cls.t_me_profile_id = t_me_prof.id
        else:
            cls.t_me_profile_id = t_me_user.teacher_profile.id

        # 4. Students
        # Existing CSE Sem 3 Sec A student: 'cs202601'
        u_cs_a = User.query.filter_by(username='cs202601').first()
        if u_cs_a and u_cs_a.student_profile:
            u_cs_a.student_profile.current_semester = 3
            u_cs_a.student_profile.academic_year = '2nd Year'
            u_cs_a.student_profile.section = 'A'

        # Existing CSE Sem 3 Sec B student: 'cs202604'
        u_cs_b = User.query.filter_by(username='cs202604').first()
        if u_cs_b and u_cs_b.student_profile:
            u_cs_b.student_profile.current_semester = 3
            u_cs_b.student_profile.academic_year = '2nd Year'
            u_cs_b.student_profile.section = 'B'
        db.session.flush()

        # Create Mech Sem 5 Sec A student: 'me202601'
        me_stud_user = User.query.filter_by(username='me202601').first()
        if not me_stud_user:
            me_stud_user = User(username='me202601', email='karan_me@campussphere.edu', role='student', full_name='Karan Sharma')
            me_stud_user.set_password('student123')
            db.session.add(me_stud_user)
            db.session.flush()
            me_sp = StudentProfile(
                user_id=me_stud_user.id,
                roll_no='ME202601',
                department_id=dept_me.id,
                current_semester=5,
                section='A',
                academic_year='3rd Year',
                batch_year='2024-2028'
            )
            db.session.add(me_sp)
            db.session.flush()
            enr_me = Enrollment(student_id=me_sp.id, subject_id=sub_me_s5.id)
            db.session.add(enr_me)
            cls.me_student_id = me_sp.id
        else:
            me_sp = me_stud_user.student_profile
            me_sp.current_semester = 5
            me_sp.academic_year = '3rd Year'
            me_sp.department_id = dept_me.id
            me_sp.section = 'A'
            cls.me_student_id = me_sp.id
            if not Enrollment.query.filter_by(student_id=me_sp.id, subject_id=sub_me_s5.id).first():
                db.session.add(Enrollment(student_id=me_sp.id, subject_id=sub_me_s5.id))
            db.session.flush()

        # 5. Targeted Assignments
        # A1: CSE Sem 3 Sec A (Binary Search Tree) -> id=1 already exists
        # A2: CSE Sem 3 Sec B ONLY
        asg_cse_sec_b = Assignment.query.filter_by(title='CSE S3 Sec B Advanced Linked Lists').first()
        if not asg_cse_sec_b:
            asg_cse_sec_b = Assignment(
                title='CSE S3 Sec B Advanced Linked Lists',
                description='Section B specific linked list exercises.',
                subject_id=cls.sub_cse_s3_id,
                teacher_id=cls.t_cse_profile_id,
                department_id=dept_cse.id,
                semester=3,
                class_name='CSE 2nd Year',
                section='B',
                due_date=date.today() + timedelta(days=10),
                max_marks=50
            )
            db.session.add(asg_cse_sec_b)
            db.session.flush()
        cls.asg_cse_sec_b_id = asg_cse_sec_b.id

        # A3: CSE Sem 5 Sec ALL
        asg_cse_s5 = Assignment.query.filter_by(title='Deep Neural Networks Hyperparameter Tuning').first()
        if not asg_cse_s5:
            asg_cse_s5 = Assignment(
                title='Deep Neural Networks Hyperparameter Tuning',
                description='Semester 5 Machine Learning coursework.',
                subject_id=sub_cse_s5.id,
                teacher_id=cls.t_cse_profile_id,
                department_id=dept_cse.id,
                semester=5,
                class_name='CSE 3rd Year',
                section='ALL',
                due_date=date.today() + timedelta(days=14),
                max_marks=100
            )
            db.session.add(asg_cse_s5)
            db.session.flush()
        cls.asg_cse_s5_id = asg_cse_s5.id

        # A4: ME Sem 5 Sec A
        asg_me_s5 = Assignment.query.filter_by(title='Rankine Cycle Thermal Efficiency Analysis').first()
        if not asg_me_s5:
            asg_me_s5 = Assignment(
                title='Rankine Cycle Thermal Efficiency Analysis',
                description='Mechanical Engineering thermodynamics design.',
                subject_id=sub_me_s5.id,
                teacher_id=cls.t_me_profile_id,
                department_id=dept_me.id,
                semester=5,
                class_name='ME 3rd Year',
                section='A',
                due_date=date.today() + timedelta(days=7),
                max_marks=100
            )
            db.session.add(asg_me_s5)
            db.session.flush()
        cls.asg_me_s5_id = asg_me_s5.id

        # 6. Targeted Study Materials
        # M1: CSE Sem 3 All Sections -> mat1 already exists
        # M2: CSE Sem 3 Sec B Only
        mat_sec_b = StudyMaterial.query.filter_by(title='CSE S3 Sec B Exclusive Revision Notes').first()
        if not mat_sec_b:
            mat_sec_b = StudyMaterial(
                title='CSE S3 Sec B Exclusive Revision Notes',
                description='Notes intended for Section B tutorial class.',
                subject_id=cls.sub_cse_s3_id,
                teacher_id=cls.t_cse_profile_id,
                department_id=dept_cse.id,
                semester=3,
                section='B',
                category='Notes',
                file_name='sec_b_notes.pdf',
                file_path=os.path.join(Config.MATERIAL_UPLOADS, 'DS_Unit1_Trees_Graphs.txt')
            )
            db.session.add(mat_sec_b)
            db.session.flush()
        cls.mat_sec_b_id = mat_sec_b.id

        # M3: CSE Sem 5 Material
        mat_cse_s5 = StudyMaterial.query.filter_by(title='Deep Learning Convolutional Architectures').first()
        if not mat_cse_s5:
            mat_cse_s5 = StudyMaterial(
                title='Deep Learning Convolutional Architectures',
                description='Semester 5 AI lecture slides.',
                subject_id=sub_cse_s5.id,
                teacher_id=cls.t_cse_profile_id,
                department_id=dept_cse.id,
                semester=5,
                section='ALL',
                category='Presentation',
                file_name='cnn_lecture.pptx',
                file_path=os.path.join(Config.MATERIAL_UPLOADS, 'DS_Unit1_Trees_Graphs.txt')
            )
            db.session.add(mat_cse_s5)
            db.session.flush()
        cls.mat_cse_s5_id = mat_cse_s5.id

        # M4: ME Sem 5 Material
        mat_me_s5 = StudyMaterial.query.filter_by(title='Steam Tables & Thermodynamic Properties').first()
        if not mat_me_s5:
            mat_me_s5 = StudyMaterial(
                title='Steam Tables & Thermodynamic Properties',
                description='Thermodynamic tables for ME Semester 5.',
                subject_id=sub_me_s5.id,
                teacher_id=cls.t_me_profile_id,
                department_id=dept_me.id,
                semester=5,
                section='A',
                category='Notes',
                file_name='steam_tables.pdf',
                file_path=os.path.join(Config.MATERIAL_UPLOADS, 'DS_Unit1_Trees_Graphs.txt')
            )
            db.session.add(mat_me_s5)
            db.session.flush()
        cls.mat_me_s5_id = mat_me_s5.id

        db.session.commit()

    @classmethod
    def cleanup_test_data(cls):
        """Cleans up test records created for filtering tests."""
        # Optional: keep or delete non-demo entities
        pass

    def login(self, username, password):
        return self.client.post('/api/auth/login', json={'username': username, 'password': password})

    def logout(self):
        return self.client.post('/api/auth/logout')

    # ==================== TEST SCENARIOS ====================

    def test_01_cse_sem3_student_content_filtering(self):
        """1. CSE Sem 3 student CS202601 sees only CSE Semester 3 assignments and materials."""
        self.login('cs202601', 'student123')

        # Check assignments
        res_asg = self.client.get('/api/student/assignments')
        self.assertEqual(res_asg.status_code, 200)
        asgs = res_asg.json.get('all_assignments', [])
        asg_titles = [a['title'] for a in asgs]

        # Must see CSE Sem 3 assignments
        self.assertTrue(any('Binary Search Tree' in t for t in asg_titles))
        # Must NOT see CSE Sem 5 assignment
        self.assertFalse(any('Deep Neural Networks' in t for t in asg_titles))
        # Must NOT see Mechanical Engineering assignment
        self.assertFalse(any('Rankine Cycle' in t for t in asg_titles))

        # Check materials
        res_mat = self.client.get('/api/student/materials')
        self.assertEqual(res_mat.status_code, 200)
        mats = res_mat.json.get('materials', [])
        mat_titles = [m['title'] for m in mats]

        # Must see CSE Sem 3 notes
        self.assertTrue(any('AVL Rotations' in t for t in mat_titles))
        # Must NOT see CSE Sem 5 or ME Sem 5 notes
        self.assertFalse(any('Deep Learning' in t for t in mat_titles))
        self.assertFalse(any('Steam Tables' in t for t in mat_titles))

        self.logout()

    def test_02_cross_semester_access_blocked(self):
        """2. CSE Sem 3 student cannot access Semester 5 content (returns 403 Forbidden)."""
        self.login('cs202601', 'student123')

        # Attempt to submit to Semester 5 assignment
        data = {
            'file': (io.BytesIO(b"Unauthorized semester submission text"), 'solution.txt')
        }
        res_sub = self.client.post(
            f'/api/student/assignments/{self.asg_cse_s5_id}/submit',
            data=data,
            content_type='multipart/form-data'
        )
        self.assertEqual(res_sub.status_code, 403)
        self.assertIn('Access restricted', res_sub.json.get('error', ''))

        # Attempt to download Semester 5 study material
        res_mat_dl = self.client.get(f'/api/student/materials/{self.mat_cse_s5_id}/download')
        self.assertEqual(res_mat_dl.status_code, 403)
        self.assertIn('Access restricted', res_mat_dl.json.get('error', ''))

        self.logout()

    def test_03_cross_branch_access_blocked(self):
        """3. Mechanical student cannot access CSE content and CSE student cannot access ME content."""
        # Test 3a: Mechanical student Karan Sharma (ME Sem 5)
        self.login('me202601', 'student123')

        res_asg = self.client.get('/api/student/assignments')
        self.assertEqual(res_asg.status_code, 200)
        asg_titles = [a['title'] for a in res_asg.json.get('all_assignments', [])]

        # Mechanical student sees ME assignment
        self.assertTrue(any('Rankine Cycle' in t for t in asg_titles))
        # Cannot see CSE assignments
        self.assertFalse(any('Binary Search Tree' in t for t in asg_titles))
        self.assertFalse(any('Deep Neural Networks' in t for t in asg_titles))

        # Direct API submission attempt to CSE assignment returns 403
        data = {'file': (io.BytesIO(b"Cross branch attempt"), 'test.txt')}
        res_cross = self.client.post(
            f'/api/student/assignments/1/submit',
            data=data,
            content_type='multipart/form-data'
        )
        self.assertEqual(res_cross.status_code, 403)
        self.assertIn('Access restricted', res_cross.json.get('error', ''))

        # Direct download of CSE material returns 403
        res_dl = self.client.get(f'/api/student/materials/1/download')
        self.assertEqual(res_dl.status_code, 403)

        self.logout()

        # Test 3b: CSE student cannot access ME Sem 5 content
        self.login('cs202601', 'student123')
        res_me_dl = self.client.get(f'/api/student/materials/{self.mat_me_s5_id}/download')
        self.assertEqual(res_me_dl.status_code, 403)
        self.logout()

    def test_04_section_specific_filtering(self):
        """4. Section A student cannot access Section B-restricted assignments or study materials."""
        # Student CS202601 is in Section A
        self.login('cs202601', 'student123')

        # Section B-restricted assignment should not appear in assignments list
        res_asg = self.client.get('/api/student/assignments')
        asg_ids = [a['id'] for a in res_asg.json.get('all_assignments', [])]
        self.assertNotIn(self.asg_cse_sec_b_id, asg_ids)

        # Direct submission attempt to Section B assignment returns 403
        data = {'file': (io.BytesIO(b"Section violation"), 'sec.txt')}
        res_sub = self.client.post(
            f'/api/student/assignments/{self.asg_cse_sec_b_id}/submit',
            data=data,
            content_type='multipart/form-data'
        )
        self.assertEqual(res_sub.status_code, 403)
        self.assertIn('Section', res_sub.json.get('error', ''))

        # Section B-restricted study material should not appear in materials list
        res_mat = self.client.get('/api/student/materials')
        mat_ids = [m['id'] for m in res_mat.json.get('materials', [])]
        self.assertNotIn(self.mat_sec_b_id, mat_ids)

        # Direct download of Section B material returns 403
        res_mat_dl = self.client.get(f'/api/student/materials/{self.mat_sec_b_id}/download')
        self.assertEqual(res_mat_dl.status_code, 403)

        self.logout()

        # Student CS202604 is in Section B -> must see Section B content
        self.login('cs202604', 'student123')
        res_b_asg = self.client.get('/api/student/assignments')
        b_asg_ids = [a['id'] for a in res_b_asg.json.get('all_assignments', [])]
        self.assertIn(self.asg_cse_sec_b_id, b_asg_ids)

        res_b_mat = self.client.get('/api/student/materials')
        b_mat_ids = [m['id'] for m in res_b_mat.json.get('materials', [])]
        self.assertIn(self.mat_sec_b_id, b_mat_ids)

        self.logout()

    def test_05_teacher_authorization_restrictions(self):
        """5. Teachers cannot publish assignments or materials to unauthorized branches/subjects."""
        # CSE Teacher Dr. Rahul Sharma attempts to publish assignment for ME501 (Mechanical Engineering)
        self.login('prof_sharma', 'teacher123')

        asg_data = {
            'title': 'Illegal Assignment in Mechanical Branch',
            'subject_id': self.sub_me_s5_id,
            'class_name': 'ME 3rd Year',
            'year': '3rd Year',
            'section': 'A',
            'due_date': str(date.today() + timedelta(days=5)),
            'description': 'Attempting unauthorized assignment creation'
        }
        res_pub = self.client.post('/api/teacher/assignments/create', data=asg_data)
        self.assertEqual(res_pub.status_code, 403)
        self.assertIn('not assigned to teach', res_pub.json.get('error', ''))

        # Teacher attempts to upload material to unauthorized ME subject
        mat_data = {
            'title': 'Illegal ME Study Notes',
            'subject_id': self.sub_me_s5_id,
            'category': 'Notes',
            'section': 'A',
            'description': 'Attempting unauthorized material upload',
            'file': (io.BytesIO(b"Notes content"), 'notes.pdf')
        }
        res_mat_pub = self.client.post('/api/teacher/materials/upload', data=mat_data, content_type='multipart/form-data')
        self.assertEqual(res_mat_pub.status_code, 403)
        self.assertIn('not assigned to teach', res_mat_pub.json.get('error', ''))

        self.logout()

    def test_06_attendance_roster_filtering(self):
        """6. Attendance roster strictly returns students belonging to the subject's branch, semester, and section."""
        self.login('prof_sharma', 'teacher123')

        # Request roster for Data Structures (CSE, Sem 3, Sec A)
        res_roster = self.client.get(f'/api/teacher/attendance/roster?subject_id={self.sub_cse_s3_id}&section=A')
        self.assertEqual(res_roster.status_code, 200)
        roster = res_roster.json.get('roster', [])
        rolls = [r['roll_no'] for r in roster]

        # Section A CSE students should be present
        self.assertIn('CS202601', rolls)
        self.assertIn('CS202602', rolls)
        # Section B CSE students or Mechanical students should NOT be in Section A roster
        self.assertNotIn('CS202604', rolls)
        self.assertNotIn('ME202601', rolls)

        self.logout()

    def test_07_dashboard_metrics_reflect_filtering(self):
        """7. Student dashboard metrics (pending assignments, materials) reflect filtered content."""
        self.login('cs202601', 'student123')
        res_dash = self.client.get('/api/student/dashboard')
        self.assertEqual(res_dash.status_code, 200)
        dash = res_dash.json

        # Deadlines must not contain unauthorized semesters or branches
        upcoming = dash.get('upcoming_deadlines', [])
        for u in upcoming:
            self.assertEqual(u['department_id'], self.dept_cse_id)
            self.assertEqual(u['semester'], 3)

        # Latest materials must not contain unauthorized semesters or branches
        latest_mats = dash.get('latest_materials', [])
        for m in latest_mats:
            self.assertEqual(m['department_id'], self.dept_cse_id)
            self.assertEqual(m['semester'], 3)

        self.logout()

    def test_08_dynamic_semester_update_updates_content(self):
        """8. Updating a student's current_semester immediately shifts content visibility."""
        with self.app.app_context():
            u = User.query.filter_by(username='cs202601').first()
            user_id = u.id

        # Admin updates CS202601 from Semester 3 (2nd Year) to Semester 5 (3rd Year)
        self.login('admin', 'admin123')
        res_update = self.client.put(f'/api/admin/users/{user_id}', json={
            'academic_year': '3rd Year',
            'current_semester': 5
        })
        self.assertEqual(res_update.status_code, 200)
        self.logout()

        # Student logs in: now in Semester 5!
        self.login('cs202601', 'student123')
        res_asg = self.client.get('/api/student/assignments')
        self.assertEqual(res_asg.status_code, 200)
        asgs = res_asg.json.get('all_assignments', [])
        asg_titles = [a['title'] for a in asgs]

        # Must now see CSE Semester 5 assignment!
        self.assertTrue(any('Deep Neural Networks' in t for t in asg_titles))
        # Must no longer see Semester 3 assignments
        self.assertFalse(any('Binary Search Tree' in t for t in asg_titles))

        # Revert student back to Semester 3 (2nd Year)
        self.logout()
        self.login('admin', 'admin123')
        self.client.put(f'/api/admin/users/{user_id}', json={
            'academic_year': '2nd Year',
            'current_semester': 3
        })
        self.logout()

    def test_09_database_backwards_compatibility(self):
        """9. Verify schema backfill preserves legacy assignments with correct department and semester."""
        with self.app.app_context():
            asgs = Assignment.query.all()
            self.assertGreater(len(asgs), 0)
            for a in asgs:
                self.assertIsNotNone(a.department_id, f"Assignment {a.id} missing department_id")
                self.assertIsNotNone(a.semester, f"Assignment {a.id} missing semester")

            mats = StudyMaterial.query.all()
            self.assertGreater(len(mats), 0)
            for m in mats:
                self.assertIsNotNone(m.section, f"Material {m.id} missing section")
                self.assertIsNotNone(m.department_id, f"Material {m.id} missing department_id")
                self.assertIsNotNone(m.semester, f"Material {m.id} missing semester")

    def test_10_teacher_material_update_and_download(self):
        """10. Verify teacher can update their study material and download/preview it, while other teachers cannot access it."""
        # 1. Non-owner teacher cannot update or download
        self.login('prof_verma_me', 'teacher123')
        res_fail_put = self.client.put(f'/api/teacher/materials/{self.mat_sec_b_id}', json={
            'title': 'Hacked Title'
        })
        self.assertEqual(res_fail_put.status_code, 404)

        res_fail_dl = self.client.get(f'/api/teacher/materials/{self.mat_sec_b_id}/download')
        self.assertEqual(res_fail_dl.status_code, 404)
        self.logout()

        # 2. Owner teacher updates title and section
        self.login('prof_sharma', 'teacher123')
        res_put = self.client.put(f'/api/teacher/materials/{self.mat_sec_b_id}', json={
            'title': 'CSE S3 Sec B Updated Tutorial Pack',
            'category': 'Notes',
            'section': 'ALL',
            'description': 'Updated comprehensive tutorial pack for all sections.'
        })
        self.assertEqual(res_put.status_code, 200)
        data = res_put.json.get('material', {})
        self.assertEqual(data.get('title'), 'CSE S3 Sec B Updated Tutorial Pack')
        self.assertEqual(data.get('section'), 'ALL')

        # 3. Owner teacher downloads / previews file
        res_dl = self.client.get(f'/api/teacher/materials/{self.mat_sec_b_id}/download')
        self.assertEqual(res_dl.status_code, 200)
        self.assertTrue(len(res_dl.data) > 0)
        self.logout()

if __name__ == '__main__':
    unittest.main()
