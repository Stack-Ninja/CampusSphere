import unittest
import json
import os
import io

from backend.app import create_app
from backend.database import db
from backend.models.user import User, StudentProfile, TeacherProfile
from backend.models.academic import Subject, Department
from backend.models.attendance import AttendanceSession, AttendanceRecord
from backend.models.assignment import Assignment, Submission
from backend.models.plagiarism import PlagiarismReport
from backend.services.ai_plagiarism_engine import AIPlagiarismEngine

class CampusSphereTestCase(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app()
        cls.client = cls.app.test_client()

    def test_01_health_and_options(self):
        """Test academic options API."""
        res = self.client.get('/api/common/academic-options')
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertIn('departments', data)
        self.assertIn('subjects', data)
        self.assertTrue(len(data['subjects']) >= 6)

    def test_02_student_authentication(self):
        """Test student login and session."""
        res = self.client.post('/api/auth/login', json={
            'login_id': 'CS202601',
            'password': 'student123',
            'role': 'student'
        })
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data['user']['role'], 'student')
        self.assertEqual(data['user']['student_profile']['roll_no'], 'CS202601')

    def test_03_student_attendance_summary(self):
        """Test student attendance calculation and shortage alert logic."""
        # Login as student CS202601
        self.client.post('/api/auth/login', json={
            'login_id': 'CS202601',
            'password': 'student123',
            'role': 'student'
        })
        res = self.client.get('/api/student/attendance')
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertIn('summary', data)
        self.assertIn('subject_summaries', data['summary'])
        self.assertTrue(len(data['summary']['subject_summaries']) > 0)
        
        # Test student with shortage (Aman Singh CS202603)
        self.client.post('/api/auth/login', json={
            'login_id': 'CS202603',
            'password': 'student123',
            'role': 'student'
        })
        res2 = self.client.get('/api/student/dashboard')
        self.assertEqual(res2.status_code, 200)
        data2 = res2.get_json()
        self.assertTrue(data2['metrics']['has_attendance_shortage'])
        self.assertLess(data2['metrics']['attendance_percentage'], 75.0)

    def test_04_teacher_attendance_marking_and_duplicate_prevention(self):
        """Test teacher marking attendance, duplicate constraint, and audit trail."""
        # Login as Dr. Rahul Sharma
        self.client.post('/api/auth/login', json={
            'login_id': 'prof_sharma',
            'password': 'teacher123',
            'role': 'teacher'
        })
        
        # Get subject
        with self.app.app_context():
            subj = Subject.query.filter_by(name='DATA STRUCTURE').first()
            self.assertIsNotNone(subj)
            subj_id = subj.id

            students = StudentProfile.query.filter_by(section='A').all()
            records_payload = [{'student_id': s.id, 'status': 'PRESENT', 'remarks': 'Test lecture'} for s in students]

        res = self.client.post('/api/teacher/attendance/save', json={
            'subject_id': subj_id,
            'section': 'A',
            'lecture_date': '2026-11-04',
            'time_slot': 'Period 1 (09:00 - 10:00)',
            'topic_covered': 'Test Advanced Graph Traversals',
            'records': records_payload
        })
        self.assertEqual(res.status_code, 200)

        # Modify attendance for one student to verify audit log
        with self.app.app_context():
            student1 = students[0]
            records_payload[0]['status'] = 'ABSENT'
            records_payload[0]['remarks'] = 'Late arrival changed to absent'

        res_update = self.client.post('/api/teacher/attendance/save', json={
            'subject_id': subj_id,
            'section': 'A',
            'lecture_date': '2026-11-04',
            'time_slot': 'Period 1 (09:00 - 10:00)',
            'topic_covered': 'Test Advanced Graph Traversals Updated',
            'records': records_payload
        })
        self.assertEqual(res_update.status_code, 200)
        
        # Verify audit record exists
        session_id = res_update.get_json()['session']['id']
        res_audit = self.client.get(f'/api/teacher/attendance/sessions/{session_id}')
        self.assertEqual(res_audit.status_code, 200)
        data_audit = res_audit.get_json()
        self.assertTrue(len(data_audit['audit_trail']) >= 1)
        self.assertEqual(data_audit['audit_trail'][0]['new_status'], 'ABSENT')

    def test_05_teacher_assignment_and_grading_flow(self):
        """Test teacher creating assignment and evaluating submission."""
        self.client.post('/api/auth/login', json={
            'login_id': 'prof_sharma',
            'password': 'teacher123',
            'role': 'teacher'
        })

        with self.app.app_context():
            subj = Subject.query.filter_by(name='DATA STRUCTURE').first()
            subj_id = subj.id

        # Create new assignment
        res = self.client.post('/api/teacher/assignments/create', data={
            'title': 'Automated Test Assignment',
            'subject_id': str(subj_id),
            'class_name': 'CSE',
            'year': '2nd Year',
            'section': 'A',
            'due_date': '2026-12-01',
            'description': 'Integration test assignment description'
        })
        self.assertEqual(res.status_code, 201)
        asg_id = res.get_json()['assignment']['id']

        # Student submits assignment
        self.client.post('/api/auth/login', json={
            'login_id': 'CS202601',
            'password': 'student123',
            'role': 'student'
        })
        test_file_content = b"Integration test code implementation of Graph algorithms."
        res_sub = self.client.post(f'/api/student/assignments/{asg_id}/submit', data={
            'file': (io.BytesIO(test_file_content), 'graph_solution.py'),
            'hide_after': 'false'
        }, content_type='multipart/form-data')
        self.assertEqual(res_sub.status_code, 201)
        sub_id = res_sub.get_json()['submission']['id']

        # Teacher evaluates submission
        self.client.post('/api/auth/login', json={
            'login_id': 'prof_sharma',
            'password': 'teacher123',
            'role': 'teacher'
        })
        res_eval = self.client.post(f'/api/teacher/submissions/{sub_id}/evaluate', json={
            'marks': 92,
            'grade_letter': 'A',
            'feedback': 'Excellent structure and clean code.'
        })
        self.assertEqual(res_eval.status_code, 200)

        # Student checks grade
        self.client.post('/api/auth/login', json={
            'login_id': 'CS202601',
            'password': 'student123',
            'role': 'student'
        })
        res_grades = self.client.get('/api/student/grades')
        self.assertEqual(res_grades.status_code, 200)
        grades = res_grades.get_json()['grades']
        graded_item = next((g for g in grades if g['id'] == sub_id), None)
        self.assertIsNotNone(graded_item)
        self.assertEqual(graded_item['grade']['grade_letter'], 'A')

    def test_06_ai_plagiarism_engine(self):
        """Test multi-tier AI plagiarism engine detection and reporting."""
        self.client.post('/api/auth/login', json={
            'login_id': 'prof_sharma',
            'password': 'teacher123',
            'role': 'teacher'
        })

        with self.app.app_context():
            rep = PlagiarismReport.query.first()
            self.assertIsNotNone(rep)
            rep_id = rep.id

        res = self.client.get(f'/api/plagiarism/reports/{rep_id}')
        self.assertEqual(res.status_code, 200)
        data = res.get_json()['report']
        self.assertGreaterEqual(data['overall_similarity_pct'], 80.0)
        self.assertGreaterEqual(data['tfidf_cosine_pct'], 80.0)
        self.assertTrue(len(data['matching_segments']) > 0)

        # Submit teacher review verdict
        res_review = self.client.post(f'/api/plagiarism/reports/{rep_id}/review', json={
            'status': 'flagged_plagiarized',
            'notes': 'Over 90% overlap confirmed in BST complexity analysis section.'
        })
        self.assertEqual(res_review.status_code, 200)
        self.assertEqual(res_review.get_json()['report']['teacher_review_status'], 'flagged_plagiarized')

    def test_07_admin_operations_and_future_module_toggles(self):
        """Test admin user provisioning, bulk CSV, and future module toggle."""
        import time
        self.client.post('/api/auth/login', json={
            'login_id': 'admin',
            'password': 'admin123',
            'role': 'admin'
        })

        # Test bulk import with unique roll numbers
        ts = int(time.time())
        roll_a = f"CS_BULK_{ts}_1"
        roll_b = f"CS_BULK_{ts}_2"
        csv_data = f"full_name,roll_no,section,year,password\nBulk Student A,{roll_a},A,1st Year,pass123\nBulk Student B,{roll_b},B,1st Year,pass123"
        res_bulk = self.client.post('/api/admin/users/bulk-import', json={'csv_data': csv_data})
        self.assertEqual(res_bulk.status_code, 200)
        self.assertEqual(res_bulk.get_json()['imported_count'], 2)

        # Test module toggle
        res_toggle = self.client.post('/api/admin/settings/toggle', json={'key': 'module_examination'})
        self.assertEqual(res_toggle.status_code, 200)

    def test_08_profile_avatar_and_grades_metadata(self):
        """Test profile avatar upload, deletion, validation, and student grades enrichment."""
        # Login as student CS202601
        self.client.post('/api/auth/login', json={
            'login_id': 'CS202601',
            'password': 'student123',
            'role': 'student'
        })

        # 1. Test invalid file extension
        bad_file = (io.BytesIO(b"fake executable content"), 'avatar.exe')
        res_bad = self.client.post('/api/auth/profile/avatar', data={'avatar': bad_file}, content_type='multipart/form-data')
        self.assertEqual(res_bad.status_code, 400)

        # 2. Test valid avatar upload (PNG)
        valid_png = (io.BytesIO(b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15c4\x00\x00\x00\nIDATx\x9cc\x00\x01\x00\x00\x05\x00\x01\r\n-\xb4\x00\x00\x00\x00IEND\xaeB`\x82"), 'test_avatar.png')
        res_upload = self.client.post('/api/auth/profile/avatar', data={'avatar': valid_png}, content_type='multipart/form-data')
        self.assertEqual(res_upload.status_code, 200)
        data = res_upload.get_json()
        self.assertIsNotNone(data['user']['avatar_url'])
        self.assertTrue(data['user']['avatar_url'].startswith('/uploads/avatars/avatar_'))

        # 3. Test static avatar file serving
        avatar_url = data['user']['avatar_url']
        res_serve = self.client.get(avatar_url)
        self.assertEqual(res_serve.status_code, 200)

        # 4. Test delete avatar
        res_delete = self.client.delete('/api/auth/profile/avatar')
        self.assertEqual(res_delete.status_code, 200)
        del_data = res_delete.get_json()
        self.assertIsNone(del_data['user']['avatar_url'])

        # 5. Test enriched student grades endpoint
        res_grades = self.client.get('/api/student/grades')
        self.assertEqual(res_grades.status_code, 200)
        grades_data = res_grades.get_json()
        self.assertIn('grades', grades_data)
        if len(grades_data['grades']) > 0:
            first_grade = grades_data['grades'][0]
            self.assertIn('subject_code', first_grade)
            self.assertIn('subject_name', first_grade)
            self.assertIn('max_marks', first_grade)

    def test_09_teacher_academic_performance_analytics(self):
        """Test teacher academic performance & assignment analytics."""
        self.client.post('/api/auth/login', json={
            'login_id': 'prof_sharma',
            'password': 'teacher123',
            'role': 'teacher'
        })
        res = self.client.get('/api/teacher/analytics')
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertIn('overview', data)
        self.assertIn('student_performance', data)
        self.assertIn('total_enrolled_students', data['overview'])
        self.assertIn('average_attendance', data['overview'])
        self.assertIn('total_assignments_published', data['overview'])
        self.assertIn('total_submissions_received', data['overview'])
        self.assertIn('pending_submissions', data['overview'])
        self.assertTrue(len(data['student_performance']) > 0)
        first_perf = data['student_performance'][0]
        self.assertIn('roll_no', first_perf)
        self.assertIn('attendance_pct', first_perf)
        self.assertIn('submission_pct', first_perf)
        self.assertIn('overall_standing', first_perf)

if __name__ == '__main__':
    unittest.main()
