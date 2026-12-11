import os
from datetime import datetime, date, timedelta
from backend.database import db
from backend.models.user import User, StudentProfile, TeacherProfile, AuditLog
from backend.models.academic import Department, Course, AcademicSession, Subject, SubjectTeacher, Enrollment
from backend.models.attendance import AttendanceSession, AttendanceRecord
from backend.models.assignment import Assignment, Submission, GradeFeedback
from backend.models.material import StudyMaterial
from backend.models.announcement import Announcement, Notification
from backend.models.plagiarism import PlagiarismReport
from backend.models.settings import SystemSetting
from backend.services.ai_plagiarism_engine import AIPlagiarismEngine
from backend.config import Config

def seed_database():
    """Initializes tables and seeds demo academic data if empty."""
    db.create_all()

    # Check if already seeded
    if User.query.filter_by(username='admin').first():
        print("Database already seeded. Skipping initial seeding.")
        return

    print("Seeding CampusSphere AI database with realistic academic data...")

    # 1. Academic Session
    curr_session = AcademicSession.query.filter_by(session_name='2026-2027').first()
    if not curr_session:
        curr_session = AcademicSession(
            session_name='2026-2027',
            is_current=True,
            start_date=date(2026, 7, 15),
            end_date=date(2027, 6, 30)
        )
        db.session.add(curr_session)
        db.session.flush()

    # 2. Departments
    dept_cse = Department(code='CSE', name='Computer Science & Engineering')
    dept_it = Department(code='IT', name='Information Technology')
    dept_aids = Department(code='AI-DS', name='Artificial Intelligence & Data Science')
    db.session.add_all([dept_cse, dept_it, dept_aids])
    db.session.flush()

    # 3. Courses
    course_cse = Course(department_id=dept_cse.id, code='BTECH-CSE', name='B.Tech in Computer Science & Engineering', duration_years=4)
    course_ai = Course(department_id=dept_cse.id, code='CSE-AI', name='B.Tech CSE (Artificial Intelligence)', duration_years=4)
    course_ds = Course(department_id=dept_cse.id, code='CSE-DS', name='B.Tech CSE (Data Science)', duration_years=4)
    course_aiml = Course(department_id=dept_cse.id, code='CSE-AIML', name='B.Tech CSE (AI & Machine Learning)', duration_years=4)
    db.session.add_all([course_cse, course_ai, course_ds, course_aiml])
    db.session.flush()

    # 4. Subjects (preserving existing subjects + adding details)
    s_ds = Subject(code='CS301', name='DATA STRUCTURE', department_id=dept_cse.id, semester=3, credits=4)
    s_coa = Subject(code='CS302', name='COA', department_id=dept_cse.id, semester=3, credits=4)
    s_maths = Subject(code='CS303', name='MATHS', department_id=dept_cse.id, semester=3, credits=4)
    s_dstl = Subject(code='CS304', name='DSTL', department_id=dept_cse.id, semester=3, credits=3)
    s_python = Subject(code='CS305', name='PYTHON', department_id=dept_cse.id, semester=3, credits=3)
    s_tc = Subject(code='CS306', name='TC', department_id=dept_cse.id, semester=3, credits=2)
    s_dbms = Subject(code='CS307', name='DBMS', department_id=dept_cse.id, semester=4, credits=4)
    db.session.add_all([s_ds, s_coa, s_maths, s_dstl, s_python, s_tc, s_dbms])
    db.session.flush()

    # 5. Users: Admin
    admin_user = User(
        username='admin',
        email='admin@campussphere.edu',
        role='admin',
        full_name='Dr. Rajesh Verma'
    )
    admin_user.set_password('admin123')
    db.session.add(admin_user)
    db.session.flush()

    # 6. Users: Teachers
    # Teacher 1: Dr. Rahul Sharma
    t1_user = User(username='prof_sharma', email='rsharma@campussphere.edu', role='teacher', full_name='Rahul Sharma')
    t1_user.set_password('teacher123')
    db.session.add(t1_user)
    db.session.flush()
    t1_prof = TeacherProfile(
        user_id=t1_user.id,
        employee_id='EMP-0101',
        title='Dr.',
        department_id=dept_cse.id,
        designation='Associate Professor',
        specialization='Data Structures & Algorithm Design'
    )
    db.session.add(t1_prof)

    # Teacher 2: Prof. Anita Mehta
    t2_user = User(username='prof_mehta', email='amehta@campussphere.edu', role='teacher', full_name='Anita Mehta')
    t2_user.set_password('teacher123')
    db.session.add(t2_user)
    db.session.flush()
    t2_prof = TeacherProfile(
        user_id=t2_user.id,
        employee_id='EMP-0102',
        title='Prof.',
        department_id=dept_cse.id,
        designation='Assistant Professor',
        specialization='Computer Organization & Architecture'
    )
    db.session.add(t2_prof)

    # Teacher 3: Dr. Sunil Gupta
    t3_user = User(username='prof_gupta', email='sgupta@campussphere.edu', role='teacher', full_name='Sunil Gupta')
    t3_user.set_password('teacher123')
    db.session.add(t3_user)
    db.session.flush()
    t3_prof = TeacherProfile(
        user_id=t3_user.id,
        employee_id='EMP-0103',
        title='Dr.',
        department_id=dept_cse.id,
        designation='Professor & HOD',
        specialization='Python & Machine Learning'
    )
    db.session.add(t3_prof)
    db.session.flush()

    # Assign subjects to teachers
    st1 = SubjectTeacher(subject_id=s_ds.id, teacher_id=t1_prof.id, section='A', academic_session_id=curr_session.id)
    st2 = SubjectTeacher(subject_id=s_coa.id, teacher_id=t2_prof.id, section='A', academic_session_id=curr_session.id)
    st3 = SubjectTeacher(subject_id=s_python.id, teacher_id=t3_prof.id, section='A', academic_session_id=curr_session.id)
    st4 = SubjectTeacher(subject_id=s_dbms.id, teacher_id=t1_prof.id, section='A', academic_session_id=curr_session.id)
    db.session.add_all([st1, st2, st3, st4])

    # 7. Users: Students
    student_specs = [
        ('CS202601', 'Krishna Gupta', 'krishna@campussphere.edu', 'A', '2nd Year'),
        ('CS202602', 'Pooja Verma', 'pooja@campussphere.edu', 'A', '2nd Year'),
        ('CS202603', 'Aman Singh', 'aman@campussphere.edu', 'A', '2nd Year'),
        ('CS202604', 'Rohan Patel', 'rohan@campussphere.edu', 'B', '2nd Year'),
        ('CS202605', 'Sneha Reddy', 'sneha@campussphere.edu', 'B', '2nd Year')
    ]

    student_objs = []
    for roll, name, email, sec, yr in student_specs:
        u = User(username=roll.lower(), email=email, role='student', full_name=name)
        u.set_password('student123')
        db.session.add(u)
        db.session.flush()
        
        sp = StudentProfile(
            user_id=u.id,
            roll_no=roll,
            department_id=dept_cse.id,
            course_id=course_cse.id,
            current_semester=3,
            section=sec,
            academic_year=yr,
            batch_year='2024-2028'
        )
        db.session.add(sp)
        db.session.flush()
        student_objs.append(sp)

        # Enroll in subjects
        for sub in [s_ds, s_coa, s_maths, s_dstl, s_python, s_tc]:
            enr = Enrollment(student_id=sp.id, subject_id=sub.id, academic_session_id=curr_session.id)
            db.session.add(enr)

    db.session.flush()

    # 8. Seed Attendance History (past 10 lectures for Data Structures)
    today = date.today()
    for i in range(10, 0, -1):
        lec_date = today - timedelta(days=i * 2)
        sess = AttendanceSession(
            subject_id=s_ds.id,
            teacher_id=t1_prof.id,
            section='A',
            lecture_date=lec_date,
            time_slot='Period 1 (09:00 - 10:00)',
            topic_covered=f'Data Structures Lecture #{11-i}: Module {((11-i)//3)+1} Analysis',
            academic_session_id=curr_session.id
        )
        db.session.add(sess)
        db.session.flush()

        for sp in student_objs:
            if sp.section != 'A':
                continue
            # Aman Singh has attendance shortage (<75%)
            if sp.roll_no == 'CS202603':
                status = 'PRESENT' if i in [1, 3, 5, 8] else 'ABSENT'  # 4 out of 10 = 40%
            else:
                status = 'ABSENT' if i == 6 and sp.roll_no == 'CS202602' else 'PRESENT'
                
            rec = AttendanceRecord(
                session_id=sess.id,
                student_id=sp.id,
                status=status,
                remarks='Verified' if status == 'PRESENT' else 'Unexcused Absence'
            )
            db.session.add(rec)

    # Past 8 lectures for COA
    for i in range(8, 0, -1):
        lec_date = today - timedelta(days=i * 3)
        sess_coa = AttendanceSession(
            subject_id=s_coa.id,
            teacher_id=t2_prof.id,
            section='A',
            lecture_date=lec_date,
            time_slot='Period 2 (10:00 - 11:00)',
            topic_covered=f'COA Lecture #{9-i}: CPU Architecture & ALU Design',
            academic_session_id=curr_session.id
        )
        db.session.add(sess_coa)
        db.session.flush()

        for sp in student_objs:
            if sp.section != 'A':
                continue
            rec_coa = AttendanceRecord(
                session_id=sess_coa.id,
                student_id=sp.id,
                status='PRESENT' if (i != 4 or sp.roll_no != 'CS202603') else 'ABSENT',
                remarks='Standard lecture attendance'
            )
            db.session.add(rec_coa)

    # 9. Seed Assignments
    asg1 = Assignment(
        title='Binary Search Tree Implementation & Traversals',
        description='Implement a complete Binary Search Tree in Python or C++ supporting insertion, deletion, and preorder/inorder/postorder traversals. Calculate time complexity for balanced and skewed trees.',
        subject_id=s_ds.id,
        teacher_id=t1_prof.id,
        class_name='CSE 2nd Year',
        section='A',
        due_date=today + timedelta(days=5),
        max_marks=100
    )
    asg2 = Assignment(
        title='Direct vs Set-Associative Cache Mapping Simulator',
        description='Write a technical report comparing Direct Mapping, Fully Associative, and Set-Associative Cache architectures. Include block replacement algorithms (LRU, FIFO).',
        subject_id=s_coa.id,
        teacher_id=t2_prof.id,
        class_name='CSE 2nd Year',
        section='A',
        due_date=today + timedelta(days=8),
        max_marks=50
    )
    asg3 = Assignment(
        title='Python Matrix Multiplication & Asymptotic Analysis',
        description='Design and optimize a matrix multiplication program using Strassen algorithm and NumPy vectorization. Plot comparative execution benchmarks.',
        subject_id=s_python.id,
        teacher_id=t3_prof.id,
        class_name='CSE 2nd Year',
        section='A',
        due_date=today + timedelta(days=12),
        max_marks=100
    )
    db.session.add_all([asg1, asg2, asg3])
    db.session.flush()

    # 10. Seed Submissions with realistic text to enable AI Plagiarism detection demo!
    os.makedirs(Config.SUBMISSION_UPLOADS, exist_ok=True)

    text_krishna = """
Binary Search Tree Implementation in Python by Krishna Gupta (CS202601)

A Binary Search Tree (BST) is a node-based binary tree data structure which has the following properties:
The left subtree of a node contains only nodes with keys lesser than the node's key.
The right subtree of a node contains only nodes with keys greater than the node's key.
Both the left and right subtrees must also be binary search trees.

Key algorithms implemented:
1. Insertion: Traverses recursively from the root comparing keys until a null child is reached, inserting the new node in O(log n) average time.
2. Search: Compares target value with current node value. If key matches, returns node. If target is smaller, branches left; otherwise branches right.
3. Inorder Traversal: Visits left subtree, root node, and then right subtree. Produces sorted numerical output.
4. Deletion: Handles three cases: leaf node removal, single child splicing, and two children replacement with inorder successor.

Complexity Analysis:
In the best and average case of a balanced BST, tree height is O(log n), providing O(log n) time complexity for search, insertion, and deletion.
In the worst case when elements are inserted in sorted order, the BST degenerates into a linear linked list with height O(n), resulting in O(n) worst-case time complexity.
    """.strip()

    text_pooja_plagiarized = """
Binary Search Tree Program and Traversals by Pooja Verma (CS202602)

A Binary Search Tree (BST) is a node-based binary tree data structure with special hierarchical properties:
The left subtree of a node contains only nodes with keys lesser than the node's key.
The right subtree of a node contains only nodes with keys greater than the node's key.
Both the left and right subtrees must also be binary search trees.

Key algorithms implemented in this solution:
1. Insertion: Traverses recursively from root comparing keys until a null child is reached, inserting the new node in O(log n) average time.
2. Search: Compares target value with current node value. If key matches, returns node. If target is smaller, branches left; otherwise branches right.
3. Inorder Traversal: Visits left subtree, root node, and then right subtree. Produces sorted numerical output.
4. Deletion: Handles three cases: leaf node removal, single child splicing, and two children replacement with inorder successor.

Computational Complexity:
In the best and average case of a balanced BST, tree height is O(log n), providing O(log n) time complexity for search, insertion, and deletion.
In the worst case when elements are inserted in sorted order, the BST degenerates into a linear linked list with height O(n), resulting in O(n) worst-case time complexity.
    """.strip()

    # Save mock submission files
    path_k = os.path.join(Config.SUBMISSION_UPLOADS, 'sub_asg1_CS202601_bst_solution.txt')
    path_p = os.path.join(Config.SUBMISSION_UPLOADS, 'sub_asg1_CS202602_bst_report.txt')

    with open(path_k, 'w', encoding='utf-8') as f:
        f.write(text_krishna)
    with open(path_p, 'w', encoding='utf-8') as f:
        f.write(text_pooja_plagiarized)

    import hashlib
    hash_k = hashlib.sha256(text_krishna.encode('utf-8')).hexdigest()
    hash_p = hashlib.sha256(text_pooja_plagiarized.encode('utf-8')).hexdigest()

    sub_k = Submission(
        assignment_id=asg1.id,
        student_id=student_objs[0].id,  # Krishna
        file_name='bst_solution.txt',
        file_path=path_k,
        file_type='text/plain',
        file_size=len(text_krishna),
        sha256_hash=hash_k,
        extracted_text=text_krishna,
        status='graded'
    )
    db.session.add(sub_k)
    db.session.flush()

    grade_k = GradeFeedback(
        submission_id=sub_k.id,
        teacher_id=t1_prof.id,
        marks_obtained=95.0,
        grade_letter='A+',
        feedback_text='Excellent analytical rigor and correct traversal implementations.'
    )
    db.session.add(grade_k)

    sub_p = Submission(
        assignment_id=asg1.id,
        student_id=student_objs[1].id,  # Pooja
        file_name='bst_report.txt',
        file_path=path_p,
        file_type='text/plain',
        file_size=len(text_pooja_plagiarized),
        sha256_hash=hash_p,
        extracted_text=text_pooja_plagiarized,
        status='submitted'
    )
    db.session.add(sub_p)
    db.session.flush()

    # Run AI Plagiarism engine between Krishna and Pooja's submissions
    analysis = AIPlagiarismEngine.analyze_submissions(sub_p, sub_k)
    import json
    rep = PlagiarismReport(
        submission_id=sub_p.id,
        compared_submission_id=sub_k.id,
        overall_similarity_pct=analysis['overall_similarity_pct'],
        exact_hash_match=analysis['exact_hash_match'],
        exact_match_pct=analysis['exact_match_pct'],
        tfidf_cosine_pct=analysis['tfidf_cosine_pct'],
        ngram_overlap_pct=analysis['ngram_overlap_pct'],
        semantic_similarity_pct=analysis['semantic_similarity_pct'],
        ocr_confidence_pct=analysis['ocr_confidence_pct'],
        matching_segments_json=json.dumps(analysis['matching_segments']),
        analysis_details_json=json.dumps(analysis['analysis_details']),
        teacher_review_status='pending',
        teacher_notes='High textual overlap detected in BST complexity analysis section.'
    )
    db.session.add(rep)

    # 11. Study Materials
    os.makedirs(Config.MATERIAL_UPLOADS, exist_ok=True)
    m1_path = os.path.join(Config.MATERIAL_UPLOADS, 'DS_Unit1_Trees_Graphs.txt')
    with open(m1_path, 'w', encoding='utf-8') as f:
        f.write("CampusSphere AI Study Notes: Unit 1 Non-Linear Data Structures, Tree Rotations, and AVL Trees.")

    mat1 = StudyMaterial(
        title='Unit 1: Non-Linear Data Structures & AVL Rotations',
        description='Comprehensive lecture notes covering Binary Trees, Self-Balancing AVL Trees, and Graph Traversal Algorithms.',
        subject_id=s_ds.id,
        teacher_id=t1_prof.id,
        category='Notes',
        file_name='DS_Unit1_Trees_Graphs.pdf',
        file_path=m1_path,
        file_size=2048,
        download_count=42
    )
    mat2 = StudyMaterial(
        title='COA Memory Hierarchy & Cache Design Slides',
        description='Lecture presentation explaining L1, L2, L3 caching, cache hit-miss formulas, and associativity calculations.',
        subject_id=s_coa.id,
        teacher_id=t2_prof.id,
        category='Presentation',
        file_name='COA_Memory_Hierarchy.pptx',
        file_path=m1_path,
        file_size=4096,
        download_count=28
    )
    mat3 = StudyMaterial(
        title='Python Scientific Computing Lab Manual',
        description='Laboratory exercises for NumPy, Pandas data structures, Matplotlib charting, and asymptotic curve plotting.',
        subject_id=s_python.id,
        teacher_id=t3_prof.id,
        category='Lab Manual',
        file_name='Python_Lab_Manual_2026.pdf',
        file_path=m1_path,
        file_size=3120,
        download_count=57
    )
    db.session.add_all([mat1, mat2, mat3])

    # 12. Announcements
    a1 = Announcement(
        title='Mid-Semester Examination Schedule & Code of Conduct 2026-27',
        content='The Mid-Semester Theory and Practical examinations commence from next month. All students must ensure minimum 75% attendance to obtain Hall Tickets without administrative clearance.',
        category='Exam',
        target_role='ALL',
        published_by_user_id=admin_user.id,
        is_pinned=True
    )
    a2 = Announcement(
        title='Notice: Mandatory 75% Attendance Compliance',
        content='University regulations mandate 75% attendance in each registered theory and laboratory subject. Students with low attendance should consult their respective academic advisors immediately.',
        category='College',
        target_role='STUDENT',
        published_by_user_id=admin_user.id,
        is_pinned=True
    )
    a3 = Announcement(
        title='Data Structures Lab Evaluation Date Postponed',
        content='Due to the upcoming Inter-College Technical Fest, the DS Tree Traversal Lab Evaluation is rescheduled to Friday. Please complete all pending submissions on CampusSphere AI.',
        category='Assignment',
        target_role='STUDENT',
        published_by_user_id=t1_user.id,
        is_pinned=False
    )
    db.session.add_all([a1, a2, a3])

    # 13. System Settings / Future Module Toggles
    modules = [
        ('module_admit_card', 'false', 'module_toggle', 'Admit Card Generation'),
        ('module_examination', 'false', 'module_toggle', 'Examination Management'),
        ('module_results', 'false', 'module_toggle', 'Result & Gradebook Management'),
        ('module_fees', 'false', 'module_toggle', 'Fee & Dues Management'),
        ('module_timetable', 'false', 'module_toggle', 'Timetable & Room Scheduling'),
        ('module_library', 'false', 'module_toggle', 'Library Catalog & Issue System'),
        ('module_placements', 'false', 'module_toggle', 'Training & Placement Portal'),
        ('module_parents', 'false', 'module_toggle', 'Parent & Guardian Portal'),
        ('module_ai_assistant', 'true', 'module_toggle', 'CampusSphere AI Academic Assistant')
    ]
    for key, val, cat, desc in modules:
        s = SystemSetting(key=key, value=val, category=cat, description=desc, is_enabled=(val == 'true'))
        db.session.add(s)

    db.session.commit()
    print("Database seeding completed successfully!")
