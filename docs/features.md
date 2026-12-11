# CampusSphere Feature Guide

This document describes the features currently implemented and verified in CampusSphere.

---

## 1. Admin Portal

### Executive Overview & Analytics
- Institutional KPI dashboard showing total students, faculty, departments, subjects, and attendance analytics.
- System audit feed tracking administrative and academic actions.

### Advanced User Management (`#admin/users`)
- **Single & Bulk Provisioning**: Create, edit, reset passwords, activate/deactivate, and delete Student, Teacher, and Admin accounts, plus CSV bulk student import (`POST /api/admin/users/bulk-import`).
- **Dynamic Role-Aware Filters**: Filter simultaneously by search query (name, roll number, employee ID, email), Role, Department/Branch, Academic Year (`1st`–`4th Year`), dynamically constrained Semester (`1–8`), Section (`A`, `B`, `C`), and Account Status (`Active`, `Inactive`, `Suspended`, `Pending`), with removable active filter chips.
- **Bulk Operations & Selection**:
  - Select individual rows, all rows on the current page, or all filtered records across pages.
  - Execute transactional **Bulk Activate**, **Bulk Deactivate**, **Bulk Delete** (with self-protection and last-active-admin protection), and **Bulk CSV Export** (excluding sensitive credentials/hashes).

### Faculty Workload & Subject Allocation (`#admin/faculty-allocation`)
- **5 KPI Summary Cards**: Total Faculty Members, Total Subject Allocations, Faculty with Multiple Subjects, Faculty Without Allocations, and High Workload Teachers.
- **5-Column Compact Directory**: Displays Faculty Details (avatar, name, email, employee ID badge), Department (including cross-department tags), stacked Teaching Assignments (with `+N more` progressive disclosure), Workload summary metrics, and `Manage Allocation` action.
- **Multi-Subject & Multi-Session Management**: Assign multiple subjects across departments, semesters, sections (`A`, `B`, `C`, or `ALL`), and academic sessions (`2025-2026`, `2026-2027`, `2027-2028`) with live conflict detection (`POST /api/admin/academic/allocations/check-conflict`) and Add/Edit Teacher synchronization.
- **Non-Destructive Editing**: Removing an allocation preserves historical attendance, assignments, submissions, grades, and study materials.

### Academic Setup & Attendance Analytics
- Manage Departments, Courses, Subjects (by department and semester), and college-wide attendance analytics (`#admin/academic`, `#admin/attendance`).

### Platform & Module Toggles (`#admin/settings`)
- Toggle optional institutional ERP modules dynamically:
  - Admit Card Generation
  - Examination Management
  - Result & Gradebook Management
  - Fee & Dues Management
  - Timetable & Room Scheduling

---

## 2. Teacher Portal

### Allocation-Scoped Academic Operations
All Teacher Portal features are restricted at the backend API level to the teacher's active subject, branch, semester, and section allocations:
- **Faculty Dashboard (`#teacher/overview`)**: Assigned subjects, pending submission grading metrics, and class attendance summaries.
- **Attendance Manager (`#teacher/attendance`)**: Load enrolled student rosters by subject, section, date, and period slot; batch "Mark All Present"; duplicate lecture session prevention; edit history with audit reasons.
- **Assignments & Submissions (`#teacher/assignments`, `#teacher/submissions`)**: Publish assignments with optional attachments, download student submissions, and award marks, letter grades (`A+` to `F`), and qualitative feedback.
- **Study Materials (`#teacher/materials`)**: Upload, edit, and delete categorized resources (Notes, PDFs, Presentations, Lab Manuals).
- **Student Performance & Shortage Analytics (`#teacher/analytics`)**: Identify enrolled students below the 75% attendance threshold.
- **AI Plagiarism & Handwriting Review (`#teacher/plagiarism`)**: Run similarity scans (`POST /api/plagiarism/scan/<sub_id>`), inspect side-by-side matched segments, and record review status (`cleared` / `flagged_plagiarized`).

---

## 3. Student Portal

- **Personalized Dashboard (`#student/overview`)**: Subject-wise enrollment cards, upcoming assignment deadlines, automated **<75% Attendance Shortage Alerts**, and pinned notices.
- **Attendance Tracker (`#student/attendance`)**: Overall and subject-wise lecture percentages with date-wise session history.
- **Assignments & Submissions (`#student/assignments`)**: View authorized assignments for enrolled branch/semester/section, upload coursework (`.pdf`, `.docx`, `.txt`, code files, images), hide/unhide completed tasks, and review SHA-256 verified submission status.
- **Grades & Feedback (`#student/grades`)**: View evaluated marks, grade letters, and faculty comments.
- **Study Materials & Announcements (`#student/materials`, `#student/announcements`)**: Browse and download authorized lecture notes and institutional circulars.

---

## 4. Multi-Layer AI Plagiarism Engine

Implemented in `backend/services/ai_plagiarism_engine.py`:
1. **SHA-256 Cryptographic Hash Check**: Instant binary duplicate detection.
2. **Text Extraction & Normalization**: Extracts content from plain text, source code, `.docx`, and `.pdf` via `pdfplumber` / `pdfminer.six`.
3. **TF-IDF + Cosine Similarity**: Vectorizes submissions with `scikit-learn` (`TfidfVectorizer` unigrams/bigrams).
4. **N-Gram Overlap Analysis**: Computes containment and Jaccard similarity over 3-gram windows.
5. **Semantic Sentence Alignment**: Evaluates sentence-level overlap across documents.
6. **Handwritten Image / OCR Preprocessing**: Uses `Pillow` and `NumPy` for grayscale normalization, adaptive thresholding, stroke density estimation, and OCR confidence scoring.
7. **Interactive Evidence Report**: Exposes exact and paraphrased matched segments via `/api/plagiarism/reports/<id>`.
