"""
Regression and Integration Test Suite: Post-Login Dashboard Rendering & Portal Verification
Verifies that:
1. All frontend JavaScript files compile cleanly with zero syntax errors.
2. Static assets (index.html, adminView.js, app.js, etc.) are served with HTTP 200.
3. Admin login successfully resolves to /#admin/overview and admin dashboard APIs respond with HTTP 200.
4. Teacher login successfully resolves to /#teacher/overview and teacher dashboard APIs respond with HTTP 200.
5. Student login successfully resolves to /#student/overview and student dashboard APIs respond with HTTP 200.
6. Faculty Workload, Subject Allocation, and User Management endpoints succeed for Admin.
7. Session persistence (/api/auth/me) preserves authenticated user state across refreshes.
8. Role-based authorization blocks unauthorized portal access.
"""

import unittest
import subprocess
import os
from backend.app import create_app
from backend.models import db, User

class TestPostLoginDashboardRegression(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app()
        cls.app.config['TESTING'] = True
        cls.client = cls.app.test_client()

    def test_01_all_frontend_js_syntax_clean(self):
        """Verify that Node.js syntax check passes on every single frontend JS file."""
        js_files = [
            'frontend/js/state.js',
            'frontend/js/api.js',
            'frontend/js/components/icons.js',
            'frontend/js/components/charts.js',
            'frontend/js/components/toast.js',
            'frontend/js/components/modal.js',
            'frontend/js/components/navbar.js',
            'frontend/js/components/sidebar.js',
            'frontend/js/views/landingView.js',
            'frontend/js/views/authView.js',
            'frontend/js/views/studentView.js',
            'frontend/js/views/teacherView.js',
            'frontend/js/views/adminView.js',
            'frontend/js/app.js'
        ]
        for js_file in js_files:
            self.assertTrue(os.path.exists(js_file), f"File {js_file} does not exist")
            res = subprocess.run(['node', '-c', js_file], capture_output=True, text=True)
            self.assertEqual(res.returncode, 0, f"Syntax error in {js_file}:\n{res.stderr}")

    def test_02_static_frontend_assets_served(self):
        """Verify Flask serves index.html, adminView.js, app.js with HTTP 200."""
        routes = [
            '/',
            '/index.html',
            '/js/views/adminView.js',
            '/js/views/teacherView.js',
            '/js/views/studentView.js',
            '/js/app.js',
            '/css/app.css'
        ]
        for route in routes:
            res = self.client.get(route)
            self.assertEqual(res.status_code, 200, f"Failed to serve {route}")

    def test_03_admin_login_and_dashboard_render_api(self):
        """Verify Admin login redirects to /#admin/overview and returns complete dashboard data."""
        with self.app.app_context():
            # 1. Login
            res = self.client.post('/api/auth/login', json={
                'login_id': 'admin',
                'password': 'admin123'
            })
            self.assertEqual(res.status_code, 200)
            data = res.get_json()
            self.assertEqual(data['user']['role'], 'admin')
            self.assertEqual(data.get('redirect_url'), '/#admin/overview')

            # 2. Session verification
            me_res = self.client.get('/api/auth/me')
            self.assertEqual(me_res.status_code, 200)
            me_data = me_res.get_json()
            self.assertTrue(me_data['authenticated'])
            self.assertEqual(me_data['user']['role'], 'admin')

            # 3. Admin dashboard endpoint
            dash_res = self.client.get('/api/admin/dashboard')
            self.assertEqual(dash_res.status_code, 200)
            dash_data = dash_res.get_json()
            self.assertIn('metrics', dash_data)
            self.assertIn('analytics', dash_data)
            self.assertIn('recent_logs', dash_data)
            self.assertIn('optional_modules', dash_data)

            # Metrics sanity check
            metrics = dash_data['metrics']
            self.assertGreaterEqual(metrics.get('total_students', 0), 1)
            self.assertGreaterEqual(metrics.get('total_teachers', 0), 1)

    def test_04_teacher_login_and_dashboard_render_api(self):
        """Verify Teacher login redirects to /#teacher/overview and returns complete dashboard data."""
        with self.app.app_context():
            res = self.client.post('/api/auth/login', json={
                'login_id': 'prof_sharma',
                'password': 'teacher123'
            })
            self.assertEqual(res.status_code, 200)
            data = res.get_json()
            self.assertEqual(data['user']['role'], 'teacher')
            self.assertEqual(data.get('redirect_url'), '/#teacher/overview')

            # Teacher dashboard
            dash_res = self.client.get('/api/teacher/dashboard')
            self.assertEqual(dash_res.status_code, 200)
            dash_data = dash_res.get_json()
            self.assertIn('metrics', dash_data)
            self.assertIn('assigned_subjects', dash_data)

    def test_05_student_login_and_dashboard_render_api(self):
        """Verify Student login redirects to /#student/overview and returns complete dashboard data."""
        with self.app.app_context():
            res = self.client.post('/api/auth/login', json={
                'login_id': 'CS202601',
                'password': 'student123'
            })
            self.assertEqual(res.status_code, 200)
            data = res.get_json()
            self.assertEqual(data['user']['role'], 'student')
            self.assertEqual(data.get('redirect_url'), '/#student/overview')

            # Student dashboard
            dash_res = self.client.get('/api/student/dashboard')
            self.assertEqual(dash_res.status_code, 200)
            dash_data = dash_res.get_json()
            self.assertIn('metrics', dash_data)
            self.assertIn('student', dash_data)

    def test_06_admin_submodules_available(self):
        """Verify that Admin sub-modules required by AdminView navigation work properly."""
        with self.app.app_context():
            # Login as admin
            self.client.post('/api/auth/login', json={
                'login_id': 'admin',
                'password': 'admin123'
            })

            # 1. Faculty Allocations
            alloc_res = self.client.get('/api/admin/academic/allocations')
            self.assertEqual(alloc_res.status_code, 200)

            # 2. Users list
            users_res = self.client.get('/api/admin/users')
            self.assertEqual(users_res.status_code, 200)
            self.assertIn('users', users_res.get_json())

            # 3. Academic options
            opts_res = self.client.get('/api/common/academic-options')
            self.assertEqual(opts_res.status_code, 200)

            # 4. Settings
            settings_res = self.client.get('/api/admin/settings')
            self.assertEqual(settings_res.status_code, 200)

    def test_07_unauthorized_dashboard_access_blocked(self):
        """Verify non-admin users cannot access admin dashboard."""
        with self.app.app_context():
            # Login as student
            self.client.post('/api/auth/login', json={
                'login_id': 'CS202601',
                'password': 'student123'
            })
            res = self.client.get('/api/admin/dashboard')
            self.assertEqual(res.status_code, 403)

    def test_08_single_unified_faculty_allocation_sidebar_and_redirect(self):
        """Verify sidebar has exactly ONE unified allocation/workload item with label 'Faculty Workload' and app.js redirects old route."""
        # 1. Verify sidebar.js contains single item labeled 'Faculty Workload' and no duplicate
        with open('frontend/js/components/sidebar.js', 'r', encoding='utf-8') as f:
            sidebar_content = f.read()

        self.assertIn("Faculty Workload", sidebar_content)
        self.assertNotIn("Faculty Academic Allocation & Workload Management", sidebar_content)
        self.assertIn("'#admin/faculty-allocation'", sidebar_content)
        self.assertNotIn("'#admin/workload'", sidebar_content)

        # 2. Verify app.js redirects #admin/workload to #admin/faculty-allocation
        with open('frontend/js/app.js', 'r', encoding='utf-8') as f:
            app_content = f.read()

        self.assertIn("tab === 'workload'", app_content)
        self.assertIn("window.location.hash = '#admin/faculty-allocation'", app_content)

        # 3. Verify adminView.js has unified tab title 'Faculty Workload' and 5 KPIs in renderFacultyAllocation
        with open('frontend/js/views/adminView.js', 'r', encoding='utf-8') as f:
            admin_view_content = f.read()

        self.assertIn("'faculty-allocation': 'Faculty Workload'", admin_view_content)
        self.assertIn("workload: 'Faculty Workload'", admin_view_content)
        self.assertIn("Total Faculty Members", admin_view_content)
        self.assertIn("Total Subject Allocations", admin_view_content)
        self.assertIn("Faculty with Multiple Subjects", admin_view_content)
        self.assertIn("Faculty Without Allocations", admin_view_content)
        self.assertIn("High Workload Teachers", admin_view_content)
        self.assertIn("<!-- Section Filter -->", admin_view_content)

        # 4. Verify navbar.js has compact session badge logic and breadcrumb structure
        with open('frontend/js/components/navbar.js', 'r', encoding='utf-8') as f:
            navbar_content = f.read()

        self.assertIn("formatSessionCompact", navbar_content)
        self.assertIn("getSessionLabel", navbar_content)
        self.assertIn("topbar-session-pill", navbar_content)
        self.assertIn("topbar-breadcrumb", navbar_content)

    def test_09_allocation_filtering_by_section_and_dept(self):
        """Verify backend allocation endpoint handles section and department filters correctly."""
        with self.app.app_context():
            self.client.post('/api/auth/login', json={
                'login_id': 'admin',
                'password': 'admin123'
            })
            # Test section filter
            res_sec = self.client.get('/api/admin/academic/allocations?section=A')
            self.assertEqual(res_sec.status_code, 200)
            data_sec = res_sec.get_json()
            self.assertIn('workload', data_sec)
            self.assertIn('allocations', data_sec)
            for a in data_sec['allocations']:
                self.assertIn(a.get('section'), ['A', 'ALL'])

if __name__ == '__main__':
    unittest.main()
