from backend.database import db
from backend.models.user import User, StudentProfile, TeacherProfile, AuditLog
from backend.models.academic import Department, Course, AcademicSession, Subject, SubjectTeacher, Enrollment
from backend.models.attendance import AttendanceSession, AttendanceRecord, AttendanceAudit
from backend.models.assignment import Assignment, Submission, GradeFeedback
from backend.models.material import StudyMaterial
from backend.models.announcement import Announcement, Notification
from backend.models.plagiarism import PlagiarismReport
from backend.models.settings import SystemSetting

__all__ = [
    'db',
    'User', 'StudentProfile', 'TeacherProfile', 'AuditLog',
    'Department', 'Course', 'AcademicSession', 'Subject', 'SubjectTeacher', 'Enrollment',
    'AttendanceSession', 'AttendanceRecord', 'AttendanceAudit',
    'Assignment', 'Submission', 'GradeFeedback',
    'StudyMaterial',
    'Announcement', 'Notification',
    'PlagiarismReport',
    'SystemSetting'
]
