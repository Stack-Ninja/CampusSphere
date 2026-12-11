import unittest
import json
import csv
import io
from backend.app import create_app
from backend.database import db
from backend.models.user import User, StudentProfile, TeacherProfile
from backend.models.academic import Department, Course, Subject, Enrollment
from backend.services.academic_service import AcademicService

class AdminBulkAndFiltersTestCase(unittest.TestCase):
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

            # Ensure admin exists
            admin = User.query.filter_by(username='admin').first()
            if not admin:
                admin = User(
                    username='admin',
                    email='admin@campussphere.edu',
                    role='admin',
                    full_name='System Administrator',
                    is_active=True
                )
                admin.set_password('admin123')
                db.session.add(admin)
                db.session.flush()
            cls.admin_id = admin.id

            db.session.commit()

    def login_admin(self):
        return self.client.post('/api/auth/login', json={
            'login_id': 'admin',
            'password': 'admin123'
        })

    def logout(self):
        return self.client.post('/api/auth/logout')

    def test_01_filter_by_role_and_search(self):
        """Test GET /api/admin/users role filtering and search."""
        self.login_admin()
        
        # 1. Filter by role: student
        res = self.client.get('/api/admin/users?role=student')
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertIn('users', data)
        self.assertIn('counts', data)
        for u in data['users']:
            self.assertEqual(u['role'], 'student')

        # 2. Filter by role: teacher
        res = self.client.get('/api/admin/users?role=teacher')
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        for u in data['users']:
            self.assertEqual(u['role'], 'teacher')

        # 3. Filter by role: admin
        res = self.client.get('/api/admin/users?role=admin')
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        for u in data['users']:
            self.assertEqual(u['role'], 'admin')

        # 4. Search by username or name
        res = self.client.get('/api/admin/users?search=admin')
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(any(u['username'] == 'admin' for u in data['users']))

    def test_02_advanced_filters_academic_and_status(self):
        """Test GET /api/admin/users filtering by department, year, semester, section, and status."""
        self.login_admin()

        with self.app.app_context():
            # Create a dedicated test student with known attributes
            u_test = User.query.filter_by(username='bulk_filter_test_student').first()
            if not u_test:
                u_test = User(
                    username='bulk_filter_test_student',
                    email='bft_student@test.edu',
                    role='student',
                    full_name='Bulk Filter Test Student',
                    is_active=True
                )
                u_test.set_password('student123')
                db.session.add(u_test)
                db.session.flush()

                sp = StudentProfile(
                    user_id=u_test.id,
                    roll_no='BFT2026_01',
                    department_id=self.dept_id,
                    academic_year='3rd Year',
                    current_semester=5,
                    section='B'
                )
                db.session.add(sp)
                db.session.commit()

        # Filter by department_id
        res = self.client.get(f'/api/admin/users?department_id={self.dept_id}')
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(len(data['users']) > 0)

        # Filter by academic_year
        res = self.client.get('/api/admin/users?academic_year=3rd%20Year')
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(any(u['username'] == 'bulk_filter_test_student' for u in data['users']))

        # Filter by semester
        res = self.client.get('/api/admin/users?semester=5')
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(any(u['username'] == 'bulk_filter_test_student' for u in data['users']))

        # Filter by section
        res = self.client.get('/api/admin/users?section=B')
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(any(u['username'] == 'bulk_filter_test_student' for u in data['users']))

        # Filter by status: active
        res = self.client.get('/api/admin/users?status=active')
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        for u in data['users']:
            self.assertTrue(u['is_active'])

        # Combined multi-criteria filter
        res = self.client.get(f'/api/admin/users?department_id={self.dept_id}&academic_year=3rd%20Year&semester=5&section=B&status=active')
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        found = [u for u in data['users'] if u['username'] == 'bulk_filter_test_student']
        self.assertEqual(len(found), 1)

    def test_03_bulk_status_update(self):
        """Test POST /api/admin/users/bulk-status to activate and deactivate accounts."""
        self.login_admin()

        with self.app.app_context():
            u1 = User.query.filter_by(username='bulk_toggle_u1').first()
            if not u1:
                u1 = User(username='bulk_toggle_u1', role='student', full_name='Bulk Toggle 1', is_active=True)
                u1.set_password('pass123')
                db.session.add(u1)
                db.session.flush()
                sp1 = StudentProfile(user_id=u1.id, roll_no='BT_01', department_id=self.dept_id)
                db.session.add(sp1)

            u2 = User.query.filter_by(username='bulk_toggle_u2').first()
            if not u2:
                u2 = User(username='bulk_toggle_u2', role='student', full_name='Bulk Toggle 2', is_active=True)
                u2.set_password('pass123')
                db.session.add(u2)
                db.session.flush()
                sp2 = StudentProfile(user_id=u2.id, roll_no='BT_02', department_id=self.dept_id)
                db.session.add(sp2)

            db.session.commit()
            uid1 = u1.id
            uid2 = u2.id

        # 1. Bulk Deactivate
        res = self.client.post('/api/admin/users/bulk-status', json={
            'user_ids': [uid1, uid2],
            'is_active': False
        })
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertIn('updated_count', data)

        with self.app.app_context():
            u1_check = db.session.get(User, uid1)
            u2_check = db.session.get(User, uid2)
            self.assertFalse(u1_check.is_active)
            self.assertFalse(u2_check.is_active)

        # 2. Bulk Activate
        res = self.client.post('/api/admin/users/bulk-status', json={
            'user_ids': [uid1, uid2],
            'is_active': True
        })
        self.assertEqual(res.status_code, 200)

        with self.app.app_context():
            u1_check = db.session.get(User, uid1)
            u2_check = db.session.get(User, uid2)
            self.assertTrue(u1_check.is_active)
            self.assertTrue(u2_check.is_active)

    def test_04_bulk_status_safeguards(self):
        """Test safeguards: Admin cannot self-deactivate and cannot deactivate all active admins."""
        self.login_admin()

        with self.app.app_context():
            admin = User.query.filter_by(username='admin').first()
            admin_id = admin.id

        # Attempt to deactivate self
        res = self.client.post('/api/admin/users/bulk-status', json={
            'user_ids': [admin_id],
            'is_active': False
        })
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data.get('updated_count'), 0)
        self.assertIn(admin_id, data.get('skipped_ids', []))

        # Admin must remain active
        with self.app.app_context():
            admin_check = db.session.get(User, admin_id)
            self.assertTrue(admin_check.is_active)

    def test_05_bulk_delete_and_cascade(self):
        """Test POST /api/admin/users/bulk-delete to remove users and cascades cleanly."""
        self.login_admin()

        with self.app.app_context():
            del_user1 = User(username='bulk_del_student', role='student', full_name='Del Student', is_active=True)
            del_user1.set_password('pass123')
            db.session.add(del_user1)
            db.session.flush()

            del_sp = StudentProfile(user_id=del_user1.id, roll_no='DEL_ST_01', department_id=self.dept_id)
            db.session.add(del_sp)

            del_user2 = User(username='bulk_del_teacher', role='teacher', full_name='Del Teacher', is_active=True)
            del_user2.set_password('pass123')
            db.session.add(del_user2)
            db.session.flush()

            del_tp = TeacherProfile(user_id=del_user2.id, employee_id='DEL_TCH_01', department_id=self.dept_id)
            db.session.add(del_tp)
            db.session.commit()

            uid1 = del_user1.id
            uid2 = del_user2.id

        res = self.client.post('/api/admin/users/bulk-delete', json={
            'user_ids': [uid1, uid2]
        })
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data.get('deleted_count'), 2)

        with self.app.app_context():
            self.assertIsNone(db.session.get(User, uid1))
            self.assertIsNone(db.session.get(User, uid2))

    def test_06_bulk_delete_safeguards(self):
        """Test safeguards: Admin cannot self-delete and cannot delete all admins."""
        self.login_admin()

        with self.app.app_context():
            admin = User.query.filter_by(username='admin').first()
            admin_id = admin.id

        res = self.client.post('/api/admin/users/bulk-delete', json={
            'user_ids': [admin_id]
        })
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data.get('deleted_count'), 0)
        self.assertIn(admin_id, data.get('skipped_ids', []))

        with self.app.app_context():
            self.assertIsNotNone(db.session.get(User, admin_id))

    def test_07_export_csv(self):
        """Test POST /api/admin/users/export and GET /api/admin/users/export."""
        self.login_admin()

        # 1. POST with role filter
        res = self.client.post('/api/admin/users/export', json={
            'role': 'student'
        })
        self.assertEqual(res.status_code, 200)
        self.assertTrue('text/csv' in res.content_type)
        self.assertIn('attachment', res.headers.get('Content-Disposition', ''))

        csv_text = res.data.decode('utf-8')
        reader = csv.reader(io.StringIO(csv_text))
        rows = list(reader)
        self.assertTrue(len(rows) >= 1)
        header = rows[0]
        self.assertIn('User ID', header)
        self.assertIn('Username', header)
        self.assertIn('Full Name', header)
        self.assertIn('Role', header)
        self.assertIn('Department', header)
        self.assertIn('Academic Year', header)
        self.assertIn('Semester', header)
        self.assertIn('Section', header)
        self.assertIn('Identifier / Roll No', header)

        # Ensure NO password hash is exported
        self.assertNotIn('password', csv_text.lower())
        self.assertNotIn('pbkdf2', csv_text.lower())

        # 2. GET export with specific user_ids
        with self.app.app_context():
            admin = User.query.filter_by(username='admin').first()
            admin_id = admin.id

        res2 = self.client.get(f'/api/admin/users/export?user_ids={admin_id}')
        self.assertEqual(res2.status_code, 200)
        csv_text2 = res2.data.decode('utf-8')
        self.assertIn('admin', csv_text2)

if __name__ == '__main__':
    unittest.main()
