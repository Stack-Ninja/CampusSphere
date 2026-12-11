# CampusSphere

**A Smart Academic Management & Campus ERP Platform.**

CampusSphere is a full-stack academic management and campus ERP platform built with **Flask**, **SQLAlchemy**, **SQLite / PostgreSQL**, and a **Swiss Minimalist Vanilla JavaScript SPA**. It unifies **Administrators**, **Teachers**, and **Students** into dedicated role-based portals with granular faculty workload allocation, attendance auditing, assignment lifecycles, study material management, smart notifications, and an integrated multi-layer AI plagiarism detection engine.

---

## The Problem CampusSphere Solves

Educational institutions frequently rely on disconnected spreadsheets, manual attendance registers, and fragmented portals for faculty coordination and coursework evaluation. CampusSphere centralizes institutional operations into one cohesive platform:

- **Eliminates Role & Allocation Mismatches**: Strictly scopes teacher and student access to assigned departments, semesters, sections, and academic sessions at the API level.
- **Streamlines Faculty Workload Governance**: Gives administrators a centralized directory to manage multi-subject, cross-branch, and multi-session faculty teaching assignments without overwriting academic history.
- **Prevents Attendance Discrepancies**: Enforces database-level duplicate lecture checks, maintains modification audit logs, and flags students below the 75% threshold automatically.
- **Automates Coursework & Integrity Screening**: Combines assignment submission tracking, grading, and multi-layer document similarity / handwritten OCR screening in one workflow.

---

## Intended Users

- **Administrators**: Provision and bulk-manage user accounts, structure departments/subjects/sessions, allocate faculty teaching workloads, review institutional analytics, and toggle enterprise ERP modules.
- **Teachers (Faculty)**: Manage assigned subject rosters, record and audit lecture attendance, publish assignments, grade submissions, screen plagiarism reports, and share study materials.
- **Students**: Monitor real-time subject-wise attendance and shortage alerts, submit assignments, view grades and feedback, download study materials, and receive automated deadline reminders.

---

## Key Features

### Admin Portal
- **Role-Based User Management**: Provision, edit, activate/deactivate, reset passwords, and delete Student, Teacher, and Admin accounts, plus CSV bulk student import.
- **Advanced Filters & Bulk Operations**: Combine search with Role, Department, Academic Year, dynamic Semester (`1–8`), Section, and Account Status filters; perform transactional Bulk Activate, Bulk Deactivate, Bulk Delete (with self and last-admin safeguards), and Bulk CSV Export.
- **Faculty Subject Allocation & Workload Management**: 5-KPI workload dashboard and compact 5-column directory with expandable multi-assignment cards, live conflict detection, multi-session support (`2025-2026`, `2026-2027`, `2027-2028`), and non-destructive editing synced with Add/Edit Teacher forms.
- **Academic Structure Management**: Configure departments, degree courses, curriculum subjects, and enrollments.
- **College-Wide Attendance Oversight**: Department- and subject-wise attendance analytics and system audit logs.
- **Enterprise Module Toggles & Governance**: Dynamically enable/disable Admit Card Generation (with ReportLab PDF generation), Examinations, Result & Gradebook, Fees & Dues, and Master Timetables.
- **Smart Notifications**: Broadcast role-targeted notices and automated alerts.

### Teacher Portal
- **Allocation-Scoped Access**: Automatically scopes dashboards, rosters, assignments, materials, grading, and analytics to the teacher's actual subject, branch, semester, and section allocations.
- **Attendance Manager**: Date/slot-based student roster, "Mark All Present" batch action, duplicate lecture session prevention, and full modification audit log (`AttendanceAudit`).
- **Assignment Creation & Evaluation**: Create assignments with reference attachments, review student submissions, and award marks, letter grades (`A+` to `F`), and feedback.
- **Study Material Uploads**: Upload, organize, update, and remove categorized course resources (Notes, Presentations, Lab Manuals, Syllabus).
- **Student Performance & Plagiarism Review**: Monitor low-attendance student watchlists (< 75%) and run 7-layer AI similarity & handwritten OCR scans on submissions.

### Student Portal
- **Personalized Dashboard**: Enrolled subject summaries, upcoming deadlines, pinned notices, and automated **< 75% Attendance Shortage Alerts**.
- **Attendance Tracking**: Subject-wise percentages and date-by-date lecture logs.
- **Assignments & Submissions**: Submit files (`.pdf`, `.docx`, `.txt`, source code, images) with SHA-256 verification and hide/show completed assignments.
- **Grades & Study Materials**: Access marks, teacher feedback, and downloadable subject notes/materials.
- **Notifications & Academic Updates**: Priority-categorized bell notifications (automated deadline milestones, grading updates, and campus announcements).

For a complete breakdown, see [`docs/features.md`](docs/features.md).

---

## Technology Stack

| Layer | Technologies & Libraries |
|---|---|
| **Backend Framework** | Python 3.10+, Flask `2.3.2`, Flask-CORS `6.0.1`, Werkzeug `2.3.4` |
| **ORM & Database** | Flask-SQLAlchemy `3.0.3`, SQLAlchemy `2.0.43`, SQLite (default) / PostgreSQL (via `DATABASE_URL`) |
| **Authentication & Security** | HTTP Cookie Sessions, Werkzeug PBKDF2 password hashing, RBAC decorators (`@require_auth`, `@require_role`), audit logging |
| **Frontend SPA** | HTML5, CSS3 (Graphite & Cobalt Swiss Minimalist UI), Vanilla ES6+ JavaScript (Hash Router, State Store, Fetch API Client), Chart.js `4.4.1` |
| **AI Plagiarism & Document Processing** | `scikit-learn 1.9.0` (TF-IDF & Cosine Similarity), `numpy 2.3.2`, `Pillow 12.3.0` (image/OCR preprocessing), `pdfplumber 0.11.10`, `pdfminer.six 20260107` |
| **PDF Generation** | `reportlab 5.0.0` (Admit Card PDFs) |
| **Testing** | Python standard library `unittest` + Flask `test_client()` |

---

## Repository Structure

```text
CampusSphere/
├── backend/
│   ├── app.py                      # Flask factory, SPA/API router, startup schema & seed hooks
│   ├── config.py                   # Env loader (.env), database URI, upload paths, security config
│   ├── database.py                 # SQLAlchemy instance
│   ├── seed_data.py                # Idempotent fictional demo dataset for first-time initialization
│   ├── models/                     # 20 SQLAlchemy relational models across 8 domain modules
│   ├── routes/                     # 7 modular REST blueprints (/api/auth, /admin, /teacher, /student, /common, /plagiarism, /modules)
│   ├── services/                   # Business services (AcademicService, AttendanceService, AIPlagiarismEngine, NotificationService, etc.)
│   └── uploads/                    # Runtime upload directory skeleton (.gitkeep tracked; user uploads gitignored)
├── frontend/
│   ├── index.html                  # Main SPA shell
│   ├── css/app.css                 # Graphite + Cobalt Swiss Minimalist styles & responsive layouts
│   ├── assets/                     # Static frontend assets
│   └── js/                         # app.js (router), api.js, state.js, components/, views/
├── docs/
│   ├── architecture.md             # System architecture, DB schema, and security model
│   ├── features.md                 # Detailed portal and module documentation
│   └── screenshots/                # Directory for visual documentation assets
├── legacy_backup/                  # Preserved original 3-file client-side prototype (accessible at /legacy)
├── tests/                          # Automated unittest integration & regression suites (67 tests)
├── .env.example                    # Environment variable template
├── .gitignore                      # Excludes .env, local DBs, user uploads, caches, and temp artifacts
├── LICENSE                         # MIT License
├── requirements.txt                # Pinned Python dependencies
└── run.py                          # Application entry point
```

---

## Installation & Setup

### Prerequisites
- **Python 3.10+** (tested on Python 3.13)
- `pip` and `git`

### 1. Clone the Repository
```bash
git clone https://github.com/<your-username>/CampusSphere.git
cd CampusSphere
```

### 2. Create & Activate a Virtual Environment
**Windows (PowerShell):**
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

**macOS / Linux:**
```bash
python3 -m venv .venv
source .venv/bin/activate
```

### 3. Install Dependencies
```bash
pip install -r requirements.txt
```

### 4. Configure Environment Variables
Copy `.env.example` to `.env` and set a strong random `SECRET_KEY`:
```bash
cp .env.example .env
```
You can generate a secure `SECRET_KEY` with:
```bash
python -c "import secrets; print(secrets.token_hex(32))"
```
> **Note:** On local development runs without a `.env` file, `backend/config.py` automatically falls back to a freshly generated per-process ephemeral key and a local SQLite database at `backend/campussphere.db`.

### 5. Initialize Database & Seed Demo Data
The SQLite schema and fictional demo dataset (`backend/seed_data.py`) are initialized automatically when the app starts if the database does not yet exist:
```bash
python -c "from backend.app import create_app; create_app()"
```

### 6. Start the Application
```bash
python run.py
```
Open **`http://127.0.0.1:5000/`** in your browser.

#### Demo Credentials (Fictional Seed Data)
| Role | Username / Roll No | Password |
|---|---|---|
| **Administrator** | `admin` | `admin123` |
| **Teacher** | `prof_sharma` | `teacher123` |
| **Student** | `CS202601` | `student123` |

### 7. Run Automated Tests
Run the complete `unittest` integration and regression suite:
```bash
python -m unittest discover tests
```

---

## Architecture Highlights

CampusSphere separates client routing/UI rendering (`frontend/`) from authenticated JSON REST APIs (`backend/routes/`), service-layer authorization/analytics (`backend/services/`), and 20 SQLAlchemy models (`backend/models/`). All faculty, student, and administrative routes enforce server-side authentication and role/allocation validation rather than relying solely on frontend visibility checks.

Read [`docs/architecture.md`](docs/architecture.md) for diagrams, database entity details, and security enforcement workflows.

---

## Screenshots

> Add verified UI screenshots to [`docs/screenshots/`](docs/screenshots/) and update the image paths below once captured on a clean demo instance.

| Portal View | Preview Placeholder |
|---|---|
| **Admin Overview & Analytics** | `docs/screenshots/admin-overview.png` *(Pending upload)* |
| **Admin User Management (Filters & Bulk Actions)** | `docs/screenshots/admin-user-management.png` *(Pending upload)* |
| **Faculty Workload & Subject Allocation Directory** | `docs/screenshots/faculty-workload-directory.png` *(Pending upload)* |
| **Teacher Attendance & AI Plagiarism Review** | `docs/screenshots/teacher-portal.png` *(Pending upload)* |
| **Student Dashboard & Shortage Alerts** | `docs/screenshots/student-portal.png` *(Pending upload)* |

---

## Future Enhancements

The following capabilities are planned or partially scaffolded for future institutional expansion:
- Dedicated Library Catalog & Book Issue workflow
- Training & Placement recruitment portal
- Parent / Guardian read-only academic progress portal
- Interactive CampusSphere AI Academic Assistant module
- Full Alembic database migration versioning alongside PostgreSQL deployment profiles

---

## License

This project is licensed under the **MIT License** — see the [`LICENSE`](LICENSE) file for details.
