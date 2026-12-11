# CampusSphere Architecture Overview

CampusSphere is a modular full-stack web application built with a **Flask REST API backend** and a **single-page Vanilla JavaScript frontend** connected via JSON endpoints and HTTP cookie sessions.

---

## 1. High-Level System Architecture

```text
+-------------------------------------------------------------------+
|                   Client Browser (SPA Frontend)                   |
|  frontend/index.html + css/app.css + js/{app,api,state,views}     |
|  - Hash Router (#landing, #login, #admin/*, #teacher/*, #student/*)|
|  - Chart.js 4.4.1 Visualizations & Custom Lucide-style SVG Icons  |
+---------------------------------+---------------------------------+
                                  | Fetch API (Credentials: Include)
                                  v
+-------------------------------------------------------------------+
|                   Flask Application (backend/app.py)              |
|  - Static Asset & SPA Fallback Server                             |
|  - CORS + Session Cookie Authentication                           |
|  - Blueprints:                                                    |
|      /api/auth        /api/admin      /api/teacher                |
|      /api/student     /api/common     /api/plagiarism             |
|      /api/modules                                                 |
+---------------------------------+---------------------------------+
                                  |
         +------------------------+------------------------+
         v                        v                        v
+------------------+   +---------------------+   +------------------+
| Service Layer    |   | AI Plagiarism       |   | Admit Card PDF   |
| - auth_service   |   | Engine              |   | Generator        |
| - academic_svc   |   | - SHA-256 Hash      |   | - ReportLab PDF  |
| - attendance_svc |   | - TF-IDF + Cosine   |   | - Eligibility    |
| - notification   |   | - N-Gram Overlap    |   |   Check          |
| - module_service |   | - Semantic Match    |   +------------------+
| - file_service   |   | - Image/OCR Checks  |
+--------+---------+   +----------+----------+
         |                        |
         v                        v
+-------------------------------------------------------------------+
|              SQLAlchemy ORM (20 Relational Models)                |
|            Default: SQLite (backend/campussphere.db)              |
|            Production-ready: PostgreSQL via DATABASE_URL          |
+-------------------------------------------------------------------+
```

---

## 2. Backend Layering (`backend/`)

### Application Bootstrap (`backend/app.py` & `run.py`)
- `create_app()` initializes Flask, CORS (`supports_credentials=True`), SQLAlchemy (`db.init_app(app)`), upload directories (`assignments/`, `submissions/`, `materials/`, `avatars/`), and all 7 API blueprints.
- On startup inside `app.app_context()`, it executes:
  1. `AcademicService.ensure_academic_schema()` — safely creates missing tables/columns for schema evolution without wiping existing SQLite data, and guarantees core `AcademicSession` records (`2025-2026`, `2026-2027`, `2027-2028`).
  2. `seed_database()` — idempotently populates fictional demo data only when the database is empty (no `admin` account present).
- Serves the SPA from `frontend/` and preserves `/legacy` pointing to `legacy_backup/`.

### Configuration (`backend/config.py`)
- Automatically loads an optional local `.env` file at the repository root.
- Reads `SECRET_KEY` from the environment (falling back to an ephemeral `secrets.token_hex(32)` token in local development so no static secret is stored in source control).
- Reads `DATABASE_URL` (defaulting to `sqlite:///backend/campussphere.db`).
- Configures upload limits (`MAX_CONTENT_LENGTH = 32 MB`, `MAX_AVATAR_SIZE = 5 MB`), allowed extensions, and the attendance alert threshold (`ATTENDANCE_SHORTAGE_THRESHOLD = 75.0`).

### Authentication & Role-Based Access Control (RBAC)
- **Session-Based Auth**: Uses Flask signed HTTP session cookies (`session['user_id']`) and Werkzeug PBKDF2 password hashing (`generate_password_hash` / `check_password_hash`).
- **Route Guards**: Decorators `@login_required` (`@require_auth`) and `@role_required(['admin' | 'teacher' | 'student'])` (`@require_role`) validate both session activity and `user.is_active`.
- **Admin-Only Account Provisioning**: Public `/api/auth/register` self-registration is blocked; only authenticated administrators can create user accounts.
- **Account Safeguards**: Bulk and individual admin operations prevent administrators from deactivating or deleting their own active session or removing the last active administrator.
- **Audit Trail**: Sensitive mutations (registrations, role/status updates, bulk operations, attendance edits, module config updates) persist entries to `AuditLog` and `AttendanceAudit`.

### Allocation & Academic Authorization (`backend/services/academic_service.py`)
- **Year-to-Semester Mapping**: Strictly maps `1st Year` -> Semesters `1–2`, `2nd Year` -> `3–4`, `3rd Year` -> `5–6`, `4th Year` -> `7–8`.
- **SubjectTeacher Many-to-Many Allocations**: Stores `(teacher_id, subject_id, section, academic_session_id)` independently so one teacher can handle multiple subjects across branches, semesters, sections (`A`, `B`, `C`, or `ALL`), and academic sessions.
- **Teacher Enforcement**: `can_teacher_manage_subject()` and `get_teacher_allocated_students()` enforce that faculty endpoints (dashboard, attendance rosters, assignments, study materials, grading, student performance, admit card rosters) only access authorized allocations.
- **Student Enforcement**: `can_student_access_assignment()` and `can_student_access_material()` validate department, semester, section, and enrollment alignment.

---

## 3. Database Schema (20 Models)

| Domain | Models | Responsibility |
|---|---|---|
| **Identity & Auditing** | `User`, `StudentProfile`, `TeacherProfile`, `AuditLog` | Unified auth, student/faculty profiles, activity logging |
| **Academic Structure** | `Department`, `Course`, `AcademicSession`, `Subject`, `SubjectTeacher`, `Enrollment` | Organizational hierarchy, session tracking, teacher allocations, student enrollments |
| **Attendance** | `AttendanceSession`, `AttendanceRecord`, `AttendanceAudit` | Duplicate-protected lecture sessions `(subject_id, section, lecture_date, time_slot)`, status records, edit audit log |
| **Coursework & Grading** | `Assignment`, `Submission`, `GradeFeedback` | Assignment briefs, SHA-256 hashed submissions, marks, letter grades, qualitative feedback |
| **Learning Resources** | `StudyMaterial` | Categorized notes/PDFs/slides/manuals with download counters |
| **Communication** | `Announcement`, `Notification` | Pinned campus notices and categorized priority alerts (`Critical Alerts`, `Important Notifications`, `General`) |
| **Integrity Analysis** | `PlagiarismReport` | Multi-metric similarity scores, matched segment JSON, faculty review state |
| **Platform Governance** | `SystemSetting` | Persistent toggle flags and JSON configurations for institutional ERP modules |

---

## 4. Frontend SPA Architecture (`frontend/`)

- **Zero-Build Vanilla ES6+ Architecture**: Runs directly via Flask without webpack/npm bundling overhead, styled with a Graphite + Cobalt Swiss Minimalist design system in `frontend/css/app.css`.
- **Core Modules**:
  - `js/state.js`: Shared client state store for authenticated user, active module catalog, and notifications.
  - `js/api.js`: Centralized `fetch` API wrapper with `credentials: 'include'` and structured error propagation.
  - `js/app.js`: Hash-based client router (`#landing`, `#login`, `#admin/<tab>`, `#teacher/<tab>`, `#student/<tab>`) enforcing role redirects.
  - `js/components/`: Reusable UI components (`sidebar.js`, `navbar.js`, `modal.js`, `toast.js`, `charts.js`, `icons.js` with resilient Proxy fallback).
  - `js/views/`: Role-specific workspace views (`adminView.js`, `teacherView.js`, `studentView.js`, `authView.js`, `landingView.js`).
