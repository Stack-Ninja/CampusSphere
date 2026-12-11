from datetime import datetime, date
from backend.database import db
from backend.models.attendance import AttendanceSession, AttendanceRecord, AttendanceAudit
from backend.models.academic import Subject, Enrollment, Department
from backend.models.user import StudentProfile, User
from backend.models.announcement import Notification
from backend.config import Config

class AttendanceService:
    
    @staticmethod
    def get_student_attendance_summary(student_id):
        """Calculates subject-wise and overall attendance for a student."""
        student = StudentProfile.query.get(student_id)
        if not student:
            return {'subjects': [], 'overall': {'conducted': 0, 'attended': 0, 'percentage': 100.0}}
            
        # Get all enrollments
        enrollments = Enrollment.query.filter_by(student_id=student.id).all()
        subject_ids = [e.subject_id for e in enrollments]
        
        # If student has no explicit enrollments, look up subjects by department & semester
        if not subject_ids and student.department_id:
            subjects = Subject.query.filter_by(
                department_id=student.department_id,
                semester=student.current_semester
            ).all()
        else:
            subjects = Subject.query.filter(Subject.id.in_(subject_ids)).all() if subject_ids else []

        subject_summaries = []
        total_conducted = 0
        total_attended = 0
        total_absent = 0
        total_leave = 0
        
        for subj in subjects:
            # All attendance sessions for this subject & section
            records = AttendanceRecord.query.join(AttendanceSession).filter(
                AttendanceRecord.student_id == student.id,
                AttendanceSession.subject_id == subj.id
            ).all()
            
            conducted = len(records)
            present = sum(1 for r in records if r.status == 'PRESENT')
            absent = sum(1 for r in records if r.status == 'ABSENT')
            leave = sum(1 for r in records if r.status == 'LEAVE')
            pct = round((present / conducted * 100), 1) if conducted > 0 else 100.0
            
            is_shortage = pct < Config.ATTENDANCE_SHORTAGE_THRESHOLD and conducted >= 3
            
            subject_summaries.append({
                'subject_id': subj.id,
                'subject_code': subj.code,
                'subject_name': subj.name,
                'total_lectures': conducted,
                'present': present,
                'absent': absent,
                'leave': leave,
                'attendance_percentage': pct,
                'has_shortage_warning': is_shortage,
                'credits': subj.credits
            })
            
            total_conducted += conducted
            total_attended += present
            total_absent += absent
            total_leave += leave

        overall_pct = round((total_attended / total_conducted * 100), 1) if total_conducted > 0 else 100.0
        overall_shortage = overall_pct < Config.ATTENDANCE_SHORTAGE_THRESHOLD and total_conducted >= 5
        
        return {
            'student_info': student.to_dict(),
            'overall': {
                'total_conducted': total_conducted,
                'total_attended': total_attended,
                'total_absent': total_absent,
                'total_leave': total_leave,
                'attendance_percentage': overall_pct,
                'has_shortage_warning': overall_shortage
            },
            'subject_summaries': subject_summaries
        }

    @staticmethod
    def get_student_datewise_history(student_id, subject_id=None):
        """Returns date-wise breakdown of attendance records for a student."""
        query = AttendanceRecord.query.join(AttendanceSession).filter(
            AttendanceRecord.student_id == student_id
        )
        if subject_id:
            query = query.filter(AttendanceSession.subject_id == subject_id)
            
        records = query.order_by(AttendanceSession.lecture_date.desc()).all()
        history = []
        for r in records:
            history.append({
                'record_id': r.id,
                'session_id': r.session_id,
                'subject_name': r.session.subject.name if r.session and r.session.subject else 'Subject',
                'subject_code': r.session.subject.code if r.session and r.session.subject else '',
                'lecture_date': str(r.session.lecture_date),
                'time_slot': r.session.time_slot,
                'topic': r.session.topic_covered,
                'status': r.status,
                'remarks': r.remarks
            })
        return history

    @staticmethod
    def record_attendance_session(teacher_id, subject_id, section, lecture_date, time_slot, topic_covered, attendance_data, changer_user_id):
        """Creates or updates an attendance session and logs audit entries for modifications."""
        # 1. Check for existing session
        existing = AttendanceSession.query.filter_by(
            subject_id=subject_id,
            section=section,
            lecture_date=lecture_date,
            time_slot=time_slot
        ).first()
        
        is_new = False
        if not existing:
            is_new = True
            session_obj = AttendanceSession(
                teacher_id=teacher_id,
                subject_id=subject_id,
                section=section,
                lecture_date=lecture_date,
                time_slot=time_slot,
                topic_covered=topic_covered
            )
            db.session.add(session_obj)
            db.session.flush()
        else:
            session_obj = existing
            session_obj.topic_covered = topic_covered
            
        # 2. Record each student's status
        for item in attendance_data:
            student_id = item.get('student_id')
            status = item.get('status', 'PRESENT').upper()
            remarks = item.get('remarks', '')
            
            rec = AttendanceRecord.query.filter_by(session_id=session_obj.id, student_id=student_id).first()
            if not rec:
                rec = AttendanceRecord(
                    session_id=session_obj.id,
                    student_id=student_id,
                    status=status,
                    remarks=remarks
                )
                db.session.add(rec)
            else:
                if rec.status != status:
                    # Log audit trail!
                    audit = AttendanceAudit(
                        session_id=session_obj.id,
                        student_id=student_id,
                        changed_by_user_id=changer_user_id,
                        old_status=rec.status,
                        new_status=status,
                        reason=remarks or "Updated by teacher"
                    )
                    db.session.add(audit)
                    rec.status = status
                    rec.remarks = remarks

        db.session.commit()
        return session_obj
