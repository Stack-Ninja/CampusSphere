import unittest
import json
from datetime import date, timedelta
from backend.app import create_app
from backend.database import db
from backend.models.user import User, StudentProfile
from backend.models.academic import Department, Subject, Enrollment
from backend.models.assignment import Assignment
from backend.models.material import StudyMaterial
from backend.services.academic_service import AcademicService

class DynamicAcademicYearSemTestCase(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app()
        cls.client = cls.app.test_client()
        with cls.app.app_context():
            AcademicService.ensure_academic_schema()
            # Ensure CSE department exists
            dept = Department.query.filter_by(code='CSE').first()
            if not dept:
                dept = Department(code='CSE', name='Computer Science & Engineering')
                db.session.add(dept)
                db.session.flush()
            cls.dept_id = dept.id

    def login(self, username, password):
        return self.client.post('/api/auth/login', json={
            'login_id': username,
            'password': password
        })

    def logout(self):
        return self.client.post('/api/auth/logout')

    def test_01_academic_service_mapping_and_validation(self):
        """1. Verify AcademicService mapping constants and validation helper."""
        self.assertEqual(AcademicService.get_valid_semesters_for_year('1st Year'), [1, 2])
        self.assertEqual(AcademicService.get_valid_semesters_for_year('2nd Year'), [3, 4])
        self.assertEqual(AcademicService.get_valid_semesters_for_year('3rd Year'), [5, 6])
        self.assertEqual(AcademicService.get_valid_semesters_for_year('4th Year'), [7, 8])
        self.assertEqual(AcademicService.get_valid_semesters_for_year('5th Year'), [])

        # Valid combinations
        for yr, sems in AcademicService.YEAR_SEMESTER_MAP.items():
            for sem in sems:
                is_valid, err = AcademicService.validate_year_semester(yr, sem)
                self.assertTrue(is_valid)
                self.assertEqual(err, "")

        # Invalid combinations
        is_val, err = AcademicService.validate_year_semester('1st Year', 3)
        self.assertFalse(is_val)
        self.assertIn('1st Year only allows Semester 1 or Semester 2', err)

        is_val, err = AcademicService.validate_year_semester('2nd Year', 5)
        self.assertFalse(is_val)
        self.assertIn('2nd Year only allows Semester 3 or Semester 4', err)

        is_val, err = AcademicService.validate_year_semester('3rd Year', 2)
        self.assertFalse(is_val)
        self.assertIn('3rd Year only allows Semester 5 or Semester 6', err)

        is_val, err = AcademicService.validate_year_semester('4th Year', 4)
        self.assertFalse(is_val)
        self.assertIn('4th Year only allows Semester 7 or Semester 8', err)

        is_val, err = AcademicService.validate_year_semester('5th Year', 1)
        self.assertFalse(is_val)
        self.assertIn("Invalid academic year '5th Year'", err)

        is_val, err = AcademicService.validate_year_semester('1st Year', 'abc')
        self.assertFalse(is_val)
        self.assertIn('Semester must be an integer', err)

    def test_02_create_student_valid_academic_years_and_semesters(self):
        """2. Verify Admin can provision students across all 4 academic years with both semester options."""
        self.login('admin', 'admin123')

        test_matrix = [
            ('1st Year', 1, 'cs_y1_s1'),
            ('1st Year', 2, 'cs_y1_s2'),
            ('2nd Year', 3, 'cs_y2_s3'),
            ('2nd Year', 4, 'cs_y2_s4'),
            ('3rd Year', 5, 'cs_y3_s5'),
            ('3rd Year', 6, 'cs_y3_s6'),
            ('4th Year', 7, 'cs_y4_s7'),
            ('4th Year', 8, 'cs_y4_s8'),
        ]

        created_user_ids = []
        for year, sem, uname in test_matrix:
            roll = uname.upper()
            payload = {
                'role': 'student',
                'full_name': f'Student {uname}',
                'username': uname,
                'email': f'{uname}@college.edu',
                'password': 'student123',
                'department_id': self.dept_id,
                'academic_year': year,
                'current_semester': sem,
                'section': 'A',
                'batch_year': '2024-2028',
                'is_active': True
            }
            res = self.client.post('/api/admin/users', json=payload)
            self.assertEqual(res.status_code, 201, f"Failed for {year} Sem {sem}: {res.json}")
            data = res.json.get('user', {})
            created_user_ids.append(data.get('id'))

            # Verify in DB
            with self.app.app_context():
                sp = StudentProfile.query.filter_by(roll_no=roll).first()
                self.assertIsNotNone(sp)
                self.assertEqual(sp.academic_year, year)
                self.assertEqual(sp.current_semester, sem)

        # Cleanup created users
        with self.app.app_context():
            for uid in created_user_ids:
                if uid:
                    u = User.query.get(uid)
                    if u:
                        db.session.delete(u)
            db.session.commit()

        self.logout()

    def test_03_create_student_rejects_invalid_combinations(self):
        """3. Verify backend rejects invalid Academic Year–Semester combinations on student creation with HTTP 400."""
        self.login('admin', 'admin123')

        invalid_cases = [
            ('1st Year', 3),
            ('1st Year', 4),
            ('2nd Year', 1),
            ('2nd Year', 6),
            ('3rd Year', 4),
            ('3rd Year', 7),
            ('4th Year', 2),
            ('4th Year', 5),
            ('5th Year', 9),
            ('Invalid Year', 1),
        ]

        for year, sem in invalid_cases:
            uname = f'inv_{year.replace(" ", "_")}_{sem}'.lower()
            payload = {
                'role': 'student',
                'full_name': 'Invalid Test Student',
                'username': uname,
                'email': f'{uname}@college.edu',
                'password': 'student123',
                'department_id': self.dept_id,
                'academic_year': year,
                'current_semester': sem,
                'section': 'A',
                'is_active': True
            }
            res = self.client.post('/api/admin/users', json=payload)
            self.assertEqual(res.status_code, 400, f"Expected 400 for {year} sem {sem}, got {res.status_code}")
            err = res.json.get('error', '')
            self.assertTrue(len(err) > 0)

        self.logout()

    def test_04_edit_student_academic_year_and_semester_updates(self):
        """4. Verify Admin can update student's academic year and semester with strict validation."""
        self.login('admin', 'admin123')

        # 1. Create a test student in 1st Year Sem 1
        create_res = self.client.post('/api/admin/users', json={
            'role': 'student',
            'full_name': 'Edit Sem Test Student',
            'username': 'edit_sem_user',
            'email': 'edit_sem_user@college.edu',
            'password': 'student123',
            'department_id': self.dept_id,
            'academic_year': '1st Year',
            'current_semester': 1,
            'section': 'A',
            'is_active': True
        })
        self.assertEqual(create_res.status_code, 201)
        user_id = create_res.json['user']['id']

        # 2. Update to 1st Year Sem 2 (Valid)
        res_up1 = self.client.put(f'/api/admin/users/{user_id}', json={
            'academic_year': '1st Year',
            'current_semester': 2
        })
        self.assertEqual(res_up1.status_code, 200)
        with self.app.app_context():
            sp = User.query.get(user_id).student_profile
            self.assertEqual(sp.academic_year, '1st Year')
            self.assertEqual(sp.current_semester, 2)

        # 3. Try to update to 1st Year with Sem 4 (Invalid -> 400)
        res_fail1 = self.client.put(f'/api/admin/users/{user_id}', json={
            'academic_year': '1st Year',
            'current_semester': 4
        })
        self.assertEqual(res_fail1.status_code, 400)
        self.assertIn("1st Year only allows Semester 1 or Semester 2", res_fail1.json.get('error', ''))

        # 4. Promote student to 2nd Year Sem 3 (Valid)
        res_up2 = self.client.put(f'/api/admin/users/{user_id}', json={
            'academic_year': '2nd Year',
            'current_semester': 3
        })
        self.assertEqual(res_up2.status_code, 200)
        with self.app.app_context():
            sp = User.query.get(user_id).student_profile
            self.assertEqual(sp.academic_year, '2nd Year')
            self.assertEqual(sp.current_semester, 3)

        # 5. Try updating current_semester to 5 while year is 2nd Year (Invalid -> 400)
        res_fail2 = self.client.put(f'/api/admin/users/{user_id}', json={
            'current_semester': 5
        })
        self.assertEqual(res_fail2.status_code, 400)
        self.assertIn("2nd Year only allows Semester 3 or Semester 4", res_fail2.json.get('error', ''))

        # 6. Update student metadata (e.g. section) without changing year/semester: must preserve existing year & sem
        res_up3 = self.client.put(f'/api/admin/users/{user_id}', json={
            'section': 'B'
        })
        self.assertEqual(res_up3.status_code, 200)
        with self.app.app_context():
            sp = User.query.get(user_id).student_profile
            self.assertEqual(sp.section, 'B')
            self.assertEqual(sp.academic_year, '2nd Year')
            self.assertEqual(sp.current_semester, 3)

        # 7. Promote to 4th Year Sem 8 (Valid)
        res_up4 = self.client.put(f'/api/admin/users/{user_id}', json={
            'academic_year': '4th Year',
            'current_semester': 8
        })
        self.assertEqual(res_up4.status_code, 200)
        with self.app.app_context():
            sp = User.query.get(user_id).student_profile
            self.assertEqual(sp.academic_year, '4th Year')
            self.assertEqual(sp.current_semester, 8)

        # Cleanup
        with self.app.app_context():
            u = User.query.get(user_id)
            if u:
                db.session.delete(u)
            db.session.commit()

        self.logout()

    def test_05_year_and_semester_shift_updates_academic_content_visibility(self):
        """5. Verify updating student year and semester immediately alters their visible academic resources."""
        self.login('admin', 'admin123')

        # Create user in 2nd Year Sem 3
        res_u = self.client.post('/api/admin/users', json={
            'role': 'student',
            'full_name': 'Content Shift Student',
            'username': 'shift_student',
            'email': 'shift_student@college.edu',
            'password': 'student123',
            'department_id': self.dept_id,
            'academic_year': '2nd Year',
            'current_semester': 3,
            'section': 'A',
            'is_active': True
        })
        self.assertEqual(res_u.status_code, 201)
        uid = res_u.json['user']['id']
        self.logout()

        # Login as student in Sem 3: must see Sem 3 materials
        self.login('shift_student', 'student123')
        res_mat = self.client.get('/api/student/materials')
        self.assertEqual(res_mat.status_code, 200)
        mats = res_mat.json.get('materials', [])
        for m in mats:
            self.assertEqual(m['semester'], 3)
        self.logout()

        # Admin shifts student to 3rd Year Sem 5
        self.login('admin', 'admin123')
        res_shift = self.client.put(f'/api/admin/users/{uid}', json={
            'academic_year': '3rd Year',
            'current_semester': 5
        })
        self.assertEqual(res_shift.status_code, 200)
        self.logout()

        # Login as student: now must see Sem 5 materials and no Sem 3 materials
        self.login('shift_student', 'student123')
        res_mat_s5 = self.client.get('/api/student/materials')
        self.assertEqual(res_mat_s5.status_code, 200)
        mats_s5 = res_mat_s5.json.get('materials', [])
        for m in mats_s5:
            self.assertEqual(m['semester'], 5)
        self.logout()

        # Cleanup
        with self.app.app_context():
            u = User.query.get(uid)
            if u:
                db.session.delete(u)
            db.session.commit()

if __name__ == '__main__':
    unittest.main()
