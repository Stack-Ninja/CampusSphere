import unittest
import json
from backend.app import create_app
from backend.database import db
from backend.models.user import User, StudentProfile, TeacherProfile, AuditLog

class AdminRegistrationManagementTestCase(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app()
        cls.client = cls.app.test_client()
        cls.clean_test_users()

    @classmethod
    def tearDownClass(cls):
        cls.clean_test_users()

    @classmethod
    def clean_test_users(cls):
        with cls.app.app_context():
            test_usernames = ['tanya_s', 'tanya_sharma_updated', 'prof_alok', 'admin_rajesh', 'unique_user_name', 'unique_teacher_name']
            for un in test_usernames:
                u = User.query.filter_by(username=un).first()
                if u:
                    if u.role == 'student' and u.student_profile:
                        db.session.delete(u.student_profile)
                    elif u.role == 'teacher' and u.teacher_profile:
                        db.session.delete(u.teacher_profile)
                    db.session.delete(u)
            sp = StudentProfile.query.filter_by(roll_no='CS202688').first()
            if sp:
                if sp.user:
                    db.session.delete(sp.user)
                db.session.delete(sp)
            tp = TeacherProfile.query.filter_by(employee_id='EMP-2088').first()
            if tp:
                if tp.user:
                    db.session.delete(tp.user)
                db.session.delete(tp)
            db.session.commit()

    def test_01_public_registration_disabled(self):
        """Verify that public registration endpoint /api/auth/register is strictly blocked with HTTP 403."""
        # Unauthenticated request
        res = self.client.post('/api/auth/register', json={
            'role': 'student',
            'full_name': 'Hacker Student',
            'username': 'hacker_stud',
            'password': 'pass123@Hacker',
            'roll_no': 'CS999999'
        })
        self.assertEqual(res.status_code, 403)
        data = res.get_json()
        self.assertIn('Public registration is disabled', data.get('error', ''))

        # Logged in as student
        self.client.post('/api/auth/login', json={'login_id': 'CS202601', 'password': 'student123'})
        res2 = self.client.post('/api/auth/register', json={
            'role': 'student',
            'full_name': 'Another Hacker',
            'username': 'another_hacker',
            'password': 'pass123@Hacker'
        })
        self.assertEqual(res2.status_code, 403)
        self.client.get('/api/auth/logout')

    def test_02_admin_only_user_creation(self):
        """Verify only Admin can create accounts, and non-admin is blocked with 403."""
        # Non-admin attempt
        res_fail = self.client.post('/api/admin/users', json={
            'role': 'student',
            'full_name': 'Unauthorized Student',
            'username': 'unauth_stud',
            'password': 'password123'
        })
        self.assertEqual(res_fail.status_code, 403)

        # Login as Admin
        login_res = self.client.post('/api/auth/login', json={'login_id': 'admin', 'password': 'admin123'})
        self.assertEqual(login_res.status_code, 200)

        # 1. Admin creates a Student account
        res_student = self.client.post('/api/admin/users', json={
            'role': 'student',
            'full_name': 'Tanya Sharma',
            'username': 'tanya_s',
            'email': 'tanya.sharma@campussphere.edu',
            'password': 'Password@123',
            'phone': '9876543299',
            'roll_no': 'CS202688',
            'section': 'B',
            'academic_year': '2nd Year',
            'is_active': True
        })
        self.assertEqual(res_student.status_code, 201)
        stud_data = res_student.get_json()
        self.assertEqual(stud_data['user']['role'], 'student')
        self.assertEqual(stud_data['user']['student_profile']['roll_no'], 'CS202688')
        tanya_id = stud_data['user']['id']

        # 2. Admin creates a Teacher account
        res_teacher = self.client.post('/api/admin/users', json={
            'role': 'teacher',
            'full_name': 'Dr. Alok Verma',
            'username': 'prof_alok',
            'email': 'alok.verma@campussphere.edu',
            'password': 'Password@123',
            'employee_id': 'EMP-2088',
            'title': 'Dr.',
            'designation': 'Associate Professor',
            'specialization': 'Cloud Architecture',
            'is_active': True
        })
        self.assertEqual(res_teacher.status_code, 201)
        prof_data = res_teacher.get_json()
        self.assertEqual(prof_data['user']['role'], 'teacher')
        self.assertEqual(prof_data['user']['teacher_profile']['employee_id'], 'EMP-2088')
        alok_id = prof_data['user']['id']

        # 3. Admin creates an Admin account
        res_admin = self.client.post('/api/admin/users', json={
            'role': 'admin',
            'full_name': 'Sub-Admin Rajesh',
            'username': 'admin_rajesh',
            'email': 'rajesh.admin@campussphere.edu',
            'password': 'Password@123',
            'is_active': True
        })
        self.assertEqual(res_admin.status_code, 201)
        rajesh_data = res_admin.get_json()
        self.assertEqual(rajesh_data['user']['role'], 'admin')

        # 4. Duplicate checks
        res_dup_username = self.client.post('/api/admin/users', json={
            'role': 'student',
            'full_name': 'Duplicate User',
            'username': 'tanya_s',
            'password': 'Password@123'
        })
        self.assertEqual(res_dup_username.status_code, 400)

        res_dup_roll = self.client.post('/api/admin/users', json={
            'role': 'student',
            'full_name': 'Duplicate Roll',
            'username': 'unique_user_name',
            'roll_no': 'CS202688',
            'password': 'Password@123'
        })
        self.assertEqual(res_dup_roll.status_code, 400)

        res_dup_emp = self.client.post('/api/admin/users', json={
            'role': 'teacher',
            'full_name': 'Duplicate Emp',
            'username': 'unique_teacher_name',
            'employee_id': 'EMP-2088',
            'password': 'Password@123'
        })
        self.assertEqual(res_dup_emp.status_code, 400)

    def test_03_admin_user_editing_and_username_change(self):
        """Verify Admin can update user information and change institutional username."""
        # Ensure logged in as admin
        self.client.post('/api/auth/login', json={'login_id': 'admin', 'password': 'admin123'})

        with self.app.app_context():
            user = User.query.filter_by(username='tanya_s').first()
            self.assertIsNotNone(user)
            user_id = user.id

        # Update username, full_name, and phone
        res_update = self.client.put(f'/api/admin/users/{user_id}', json={
            'username': 'tanya_sharma_updated',
            'full_name': 'Tanya Sharma Ph.D.',
            'phone': '9988776655',
            'section': 'C'
        })
        self.assertEqual(res_update.status_code, 200)
        data = res_update.get_json()
        self.assertEqual(data['user']['username'], 'tanya_sharma_updated')
        self.assertEqual(data['user']['full_name'], 'Tanya Sharma Ph.D.')
        self.assertEqual(data['user']['student_profile']['section'], 'C')

        # Verify CHANGE_USERNAME audit log was created
        with self.app.app_context():
            log = AuditLog.query.filter_by(action='CHANGE_USERNAME', entity_id=str(user_id)).first()
            self.assertIsNotNone(log)
            self.assertIn('tanya_sharma_updated', log.details)

    def test_04_admin_password_reset(self):
        """Verify Admin can reset user passwords with PBKDF2 hashing."""
        self.client.post('/api/auth/login', json={'login_id': 'admin', 'password': 'admin123'})

        with self.app.app_context():
            user = User.query.filter_by(username='tanya_sharma_updated').first()
            user_id = user.id

        # Admin resets password to a custom password
        res_reset = self.client.post(f'/api/admin/users/{user_id}/reset-password', json={
            'password': 'NewSecurePass@2026'
        })
        self.assertEqual(res_reset.status_code, 200)

        # Logout admin and test login with the new password
        self.client.get('/api/auth/logout')
        res_login_new = self.client.post('/api/auth/login', json={
            'login_id': 'tanya_sharma_updated',
            'password': 'NewSecurePass@2026'
        })
        self.assertEqual(res_login_new.status_code, 200)

        # Verify old password fails
        self.client.get('/api/auth/logout')
        res_login_old = self.client.post('/api/auth/login', json={
            'login_id': 'tanya_sharma_updated',
            'password': 'Password@123'
        })
        self.assertEqual(res_login_old.status_code, 401)

    def test_05_admin_account_activation_and_deactivation(self):
        """Verify Admin can deactivate/activate account and deactivated accounts are denied login."""
        self.client.post('/api/auth/login', json={'login_id': 'admin', 'password': 'admin123'})

        with self.app.app_context():
            user = User.query.filter_by(username='tanya_sharma_updated').first()
            user_id = user.id
            admin_user = User.query.filter_by(username='admin').first()
            admin_id = admin_user.id

        # Admin cannot deactivate own account
        res_self = self.client.post(f'/api/admin/users/{admin_id}/toggle-status')
        self.assertEqual(res_self.status_code, 400)

        # Deactivate tanya
        res_deact = self.client.post(f'/api/admin/users/{user_id}/toggle-status')
        self.assertEqual(res_deact.status_code, 200)
        self.assertFalse(res_deact.get_json()['is_active'])

        # Tanya attempts to log in -> blocked with 403
        self.client.get('/api/auth/logout')
        res_login_blocked = self.client.post('/api/auth/login', json={
            'login_id': 'tanya_sharma_updated',
            'password': 'NewSecurePass@2026'
        })
        self.assertEqual(res_login_blocked.status_code, 403)
        self.assertIn('deactivated', res_login_blocked.get_json().get('error', '').lower())

        # Admin reactivates account
        self.client.post('/api/auth/login', json={'login_id': 'admin', 'password': 'admin123'})
        res_react = self.client.post(f'/api/admin/users/{user_id}/toggle-status')
        self.assertEqual(res_react.status_code, 200)
        self.assertTrue(res_react.get_json()['is_active'])

        # Tanya can log in again
        self.client.get('/api/auth/logout')
        res_login_ok = self.client.post('/api/auth/login', json={
            'login_id': 'tanya_sharma_updated',
            'password': 'NewSecurePass@2026'
        })
        self.assertEqual(res_login_ok.status_code, 200)

    def test_06_admin_user_deletion(self):
        """Verify Admin can delete accounts, cascading FKs safely, and cannot self-delete."""
        self.client.post('/api/auth/login', json={'login_id': 'admin', 'password': 'admin123'})

        with self.app.app_context():
            admin_user = User.query.filter_by(username='admin').first()
            user = User.query.filter_by(username='tanya_sharma_updated').first()
            user_id = user.id

        # Self-deletion blocked
        res_self_del = self.client.delete(f'/api/admin/users/{admin_user.id}')
        self.assertEqual(res_self_del.status_code, 400)

        # Delete user
        res_del = self.client.delete(f'/api/admin/users/{user_id}')
        self.assertEqual(res_del.status_code, 200)

        # Verify user is gone from DB
        with self.app.app_context():
            deleted_user = User.query.get(user_id)
            self.assertIsNone(deleted_user)
            # Student profile is also deleted
            deleted_prof = StudentProfile.query.filter_by(user_id=user_id).first()
            self.assertIsNone(deleted_prof)
            # Audit log is preserved
            del_log = AuditLog.query.filter_by(action='DELETE_USER', entity_id=str(user_id)).first()
            self.assertIsNotNone(del_log)

        # Cleanup teacher & sub-admin
        with self.app.app_context():
            alok = User.query.filter_by(username='prof_alok').first()
            if alok:
                self.client.delete(f'/api/admin/users/{alok.id}')
            rajesh = User.query.filter_by(username='admin_rajesh').first()
            if rajesh:
                self.client.delete(f'/api/admin/users/{rajesh.id}')

    def test_07_common_login_and_database_role_redirection(self):
        """Verify unified login without client-specified role and verify DB role redirection."""
        # Student login by Roll No
        res_stud = self.client.post('/api/auth/login', json={
            'login_id': 'CS202601',
            'password': 'student123'
        })
        self.assertEqual(res_stud.status_code, 200)
        self.assertEqual(res_stud.get_json()['user']['role'], 'student')
        self.assertIn('#student/overview', res_stud.get_json()['redirect_url'])
        self.client.get('/api/auth/logout')

        # Teacher login by Username
        res_teach = self.client.post('/api/auth/login', json={
            'login_id': 'prof_sharma',
            'password': 'teacher123'
        })
        self.assertEqual(res_teach.status_code, 200)
        self.assertEqual(res_teach.get_json()['user']['role'], 'teacher')
        self.assertIn('#teacher/overview', res_teach.get_json()['redirect_url'])
        self.client.get('/api/auth/logout')

        # Admin login by Username
        res_adm = self.client.post('/api/auth/login', json={
            'login_id': 'admin',
            'password': 'admin123'
        })
        self.assertEqual(res_adm.status_code, 200)
        self.assertEqual(res_adm.get_json()['user']['role'], 'admin')
        self.assertIn('#admin/overview', res_adm.get_json()['redirect_url'])
        self.client.get('/api/auth/logout')

if __name__ == '__main__':
    unittest.main()
