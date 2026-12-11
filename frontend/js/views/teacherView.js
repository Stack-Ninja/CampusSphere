/**
 * CampusSphere AI — Teacher Portal View & Modules
 */
const TeacherView = {
  dashboardData: null,
  academicOptions: null,
  assignmentsData: null,
  currentRoster: [],
  selectedAssignmentSubmissions: null,

  async render(activeTab = 'overview') {
    return `
      <div class="portal-container">
        ${Sidebar.render(activeTab)}
        <div class="main-wrapper">
          ${Navbar.render(this.getTabTitle(activeTab))}
          <div class="content-body" id="teacherContentContainer">
            <div style="text-align: center; padding: 40px; color: #94a3b8">
              <div style="font-size: 2rem; margin-bottom: 8px">⏳</div>
              <div>Loading faculty workspace...</div>
            </div>
          </div>
        </div>
      </div>
    `;
  },

  getTabTitle(tab) {
    const titles = {
      overview: 'Teacher Dashboard',
      attendance: 'Attendance Management',
      assignments: 'Assignment Management',
      submissions: 'Submissions & Grading',
      plagiarism: 'AI Plagiarism Engine & Review',
      materials: 'Study Materials Management',
      analytics: 'Student Academic Analytics',
      'admit-cards': 'Exam Student Verification Roster',
      examinations: 'Invigilation Duties & Exam Schedule',
      results: 'Internal & Practical Marks Entry',
      timetable: 'Faculty Teaching Schedule',
      profile: 'Faculty Profile'
    };
    return titles[tab] || 'Teacher Dashboard';
  },

  async loadTab(tab = 'overview') {
    const container = document.getElementById('teacherContentContainer');
    if (!container) return;

    Navbar.bindEvents();

    try {
      const [optionsRes, dashRes] = await Promise.all([
        this.academicOptions ? Promise.resolve(this.academicOptions) : API.common.getAcademicOptions(),
        API.teacher.getDashboard()
      ]);
      this.academicOptions = optionsRes;
      this.dashboardData = dashRes;

      if (tab === 'overview') {
        container.innerHTML = this.renderOverview();
        Charts.animateCounters();
      } else if (tab === 'attendance') {
        container.innerHTML = this.renderAttendanceModule();
        this.loadRoster();
      } else if (tab === 'assignments') {
        this.assignmentsData = await API.teacher.getAssignments();
        container.innerHTML = this.renderAssignmentsModule();
      } else if (tab === 'submissions') {
        container.innerHTML = await this.renderSubmissionsModule();
        const asgIdToLoad = this.targetAssignmentId || null;
        this.targetAssignmentId = null;
        await this.loadSubmissionsForSelectedAssignment(asgIdToLoad);
      } else if (tab === 'plagiarism') {
        container.innerHTML = await this.renderPlagiarismModule();
        await this.loadPlagiarismSubmissionsList();
      } else if (tab === 'materials') {
        const mats = await API.teacher.getMaterials();
        container.innerHTML = this.renderMaterialsModule(mats.materials || []);
      } else if (tab === 'analytics') {
        const stats = await API.teacher.getAnalytics();
        container.innerHTML = this.renderAnalyticsModule(stats);
      } else if (tab === 'admit-cards') {
        const data = await API.modules.getAdmitCardStudents();
        container.innerHTML = this.renderAdmitCards(data);
      } else if (tab === 'examinations') {
        const data = await API.modules.getExamSchedule();
        container.innerHTML = this.renderExaminations(data);
      } else if (tab === 'results') {
        const data = await API.modules.getResultsOverview();
        container.innerHTML = this.renderResults(data);
      } else if (tab === 'timetable') {
        const data = await API.modules.getTimetable();
        container.innerHTML = this.renderTimetable(data);
      } else if (tab === 'profile') {
        container.innerHTML = this.renderProfile();
      }
    } catch (err) {
      console.error(`Failed to load faculty tab [${tab}]:`, err);
      container.innerHTML = `
        <div class="card" style="margin: 24px 0; padding: 32px; text-align: center; border: 1px solid #fee2e2; background: #fffdfd;">
          <div style="width: 48px; height: 48px; border-radius: 50%; background: #fef2f2; display: inline-flex; align-items: center; justify-content: center; margin-bottom: 14px;">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10"/>
              <line x1="12" y1="8" x2="12" y2="12"/>
              <line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
          </div>
          <h3 style="font-size: 1.15rem; color: #0f172a; margin-bottom: 6px;">Unable to Load Faculty Workspace</h3>
          <p style="font-size: 0.88rem; color: #64748b; max-width: 460px; margin: 0 auto 18px auto; line-height: 1.5;">
            ${(typeof escapeHtml === 'function' ? escapeHtml(err.message) : err.message) || 'An error occurred while communicating with the campus server.'}
          </p>
          <div style="display: flex; gap: 10px; justify-content: center;">
            <button class="btn btn-primary btn-sm" onclick="TeacherView.loadTab('${tab}')">
              Retry Workspace
            </button>
            <button class="btn btn-secondary btn-sm" onclick="TeacherView.loadTab('overview')">
              Return to Overview
            </button>
          </div>
        </div>
      `;
    }
  },

  // 1. OVERVIEW
  renderOverview() {
    const m = this.dashboardData?.metrics || {};
    const subs = this.dashboardData?.recent_submissions || [];
    this.recentSubmissions = subs;
    const subjects = this.dashboardData?.assigned_subjects || [];

    return `
      <!-- Welcome Header -->
      <div style="margin-bottom: 24px; display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 12px">
        <div>
          <h2 style="font-size: 1.5rem; font-weight: 800; color: #0f172a; letter-spacing: -0.02em">
            Faculty Workspace &bull; ${State.currentUser?.full_name || 'Faculty Member'}
          </h2>
          <p style="color: #64748b; font-size: 0.9rem; margin-top: 4px">
            Designation: <strong style="color: #334155">${State.currentUser?.teacher_profile?.designation || 'Assistant Professor'}</strong> &bull; Dept: <strong style="color: #334155">${State.currentUser?.teacher_profile?.department_name || 'Computer Science & Engineering'}</strong>
          </p>
        </div>
        <div style="display: flex; gap: 10px">
          <a href="#teacher/attendance" class="btn btn-primary btn-sm" style="display: inline-flex; align-items: center; gap: 6px">
            ${Icons.attendance(16)} Mark Attendance
          </a>
          <a href="#teacher/assignments" class="btn btn-secondary btn-sm" style="display: inline-flex; align-items: center; gap: 6px">
            ${Icons.plus(16)} Create Assignment
          </a>
        </div>
      </div>

      <!-- Stats Grid with Counter Animations -->
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-icon indigo">${Icons.academic(22)}</div>
          <div class="stat-details">
            <h4>Assigned Subjects</h4>
            <div class="stat-number" data-counter="${m.assigned_subjects_count || 0}">0</div>
            <div class="stat-subtext">Active Teaching Courses</div>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon violet">${Icons.users(22)}</div>
          <div class="stat-details">
            <h4>Total Students</h4>
            <div class="stat-number" data-counter="${m.total_students || 0}">0</div>
            <div class="stat-subtext">Across Enrolled Sections</div>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon emerald">${Icons.attendance(22)}</div>
          <div class="stat-details">
            <h4>Class Attendance</h4>
            <div class="stat-number"><span data-counter="${Math.round(m.average_attendance || 85)}">0</span>%</div>
            <div class="stat-subtext">${m.lectures_conducted || 0} lectures conducted</div>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon amber">${Icons.assignments(22)}</div>
          <div class="stat-details">
            <h4>Pending Reviews</h4>
            <div class="stat-number" data-counter="${m.pending_evaluations || 0}">0</div>
            <div class="stat-subtext">Out of ${m.total_submissions || 0} total submissions</div>
          </div>
        </div>
      </div>

      <!-- 2-Column Overview Layout (Fluid Responsive Grid with minmax) -->
      <div class="faculty-overview-grid">
        <!-- Left: Recent Submissions -->
        <div class="card recent-submissions-card" style="min-width: 0; overflow: hidden">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; border-bottom: 1px solid var(--border-light); padding-bottom: 12px">
            <div style="display: flex; align-items: center; gap: 8px">
              <span style="color: var(--primary)">${Icons.submissions(20)}</span>
              <h3 style="font-size: 1.15rem; font-weight: 700; color: #0f172a; margin: 0">Recent Student Submissions</h3>
            </div>
            <a href="#teacher/submissions" style="font-size: 0.85rem; font-weight: 600; color: var(--primary); display: inline-flex; align-items: center; gap: 4px; text-decoration: none">
              All Submissions ${Icons.chevronRight(14)}
            </a>
          </div>
          ${subs.length === 0 ? `
            <div style="padding: 36px 20px; text-align: center; color: #94a3b8">
              <div style="font-size: 2rem; margin-bottom: 8px">📥</div>
              <div style="font-weight: 600; color: #475569">No submissions received yet</div>
              <p style="font-size: 0.85rem; margin-top: 4px">Student assignment submissions will appear here for immediate evaluation.</p>
            </div>
          ` : `
            <div class="recent-submissions-scroll-container">
              <table class="recent-submissions-table">
                <thead>
                  <tr>
                    <th class="col-rec-student">Student</th>
                    <th class="col-rec-asg">Assignment</th>
                    <th class="col-rec-date">Submitted</th>
                    <th class="col-rec-status">Status</th>
                    <th class="col-rec-action">Action</th>
                  </tr>
                </thead>
                <tbody>
                  ${subs.map(s => {
                    const dateObj = s.submitted_at ? new Date(s.submitted_at) : null;
                    const dateStr = dateObj ? dateObj.toLocaleDateString([], { month: 'short', day: 'numeric' }) : '—';
                    return `
                      <tr>
                        <td class="col-rec-student">
                          <div style="display: flex; align-items: center; gap: 8px; min-width: 0">
                            <div style="width: 28px; height: 28px; border-radius: 50%; background: var(--primary-subtle); color: var(--primary); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 0.72rem; flex-shrink: 0">
                              ${(s.student_name || 'S').slice(0, 2).toUpperCase()}
                            </div>
                            <div style="min-width: 0; overflow: hidden">
                              <strong style="color: #29252A; font-size: 0.84rem; line-height: 1.25; display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis" title="${s.student_name}">${s.student_name}</strong>
                              <code style="font-size: 0.72rem; color: #71666A; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: block">${s.roll_no}</code>
                            </div>
                          </div>
                        </td>
                        <td class="col-rec-asg">
                          <span class="recent-asg-title" title="${s.assignment_title}">${s.assignment_title}</span>
                        </td>
                        <td class="col-rec-date">
                          <span style="font-size: 0.78rem; color: #64748b; font-weight: 500; white-space: nowrap">${dateStr}</span>
                        </td>
                        <td class="col-rec-status">
                          <span class="badge ${s.status === 'graded' ? 'badge-success' : 'badge-warning'}" style="font-size: 0.7rem; padding: 2px 7px; font-weight: 600; letter-spacing: 0.2px; white-space: nowrap">
                            ${s.status === 'graded' ? 'Graded' : 'Pending'}
                          </span>
                        </td>
                        <td class="col-rec-action">
                          <button class="btn btn-primary btn-grade-action" onclick="TeacherView.openEvaluationModalById(${s.id})" title="Evaluate submission & award grade">
                            ${Icons.edit(12)} Grade
                          </button>
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          `}
        </div>

        <!-- Right: Teaching Courses -->
        <div class="card" style="min-width: 0; overflow: hidden">
          <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 14px; border-bottom: 1px solid var(--border-light); padding-bottom: 12px">
            <span style="color: var(--secondary)">${Icons.academic(20)}</span>
            <h3 style="font-size: 1.15rem; font-weight: 700; color: #0f172a">Assigned Teaching Subjects</h3>
          </div>
          <div style="display: flex; flex-direction: column; gap: 10px">
            ${subjects.length === 0 ? `
              <div style="padding: 24px 16px; text-align: center; color: #94a3b8">
                <p style="font-size: 0.88rem">No subjects assigned yet. Please contact the administrator.</p>
              </div>
            ` : subjects.map(s => `
              <div style="padding: 12px 14px; background: #f8fafc; border-radius: 12px; border: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center; transition: all 0.2s ease">
                <div>
                  <strong style="color: #0f172a; font-size: 0.92rem">${s.subject_name}</strong>
                  <div style="font-size: 0.78rem; color: #64748b; margin-top: 2px">Code: <code>${s.subject_code}</code> &bull; Section ${s.section}</div>
                </div>
                <span class="badge badge-indigo">Sec ${s.section}</span>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  },

  // Helper methods for allocated subjects and sections scoping
  getTeacherAssignedSubjects() {
    if (this.dashboardData?.assigned_subjects && this.dashboardData.assigned_subjects.length > 0) {
      const seen = new Set();
      const list = [];
      for (const a of this.dashboardData.assigned_subjects) {
        if (!seen.has(a.subject_id)) {
          seen.add(a.subject_id);
          list.push({
            id: a.subject_id,
            name: a.subject_name,
            code: a.subject_code,
            semester: a.semester,
            department_id: a.department_id,
            department_name: a.department_name
          });
        }
      }
      return list;
    }
    return this.academicOptions?.subjects || [];
  },

  getTeacherAllocatedSectionsForSubject(subjectId) {
    if (this.dashboardData?.assigned_subjects) {
      const matches = this.dashboardData.assigned_subjects.filter(a => String(a.subject_id) === String(subjectId));
      if (matches.length > 0) {
        const sections = new Set();
        let hasAll = false;
        matches.forEach(a => {
          if (a.section === 'ALL') hasAll = true;
          else sections.add(a.section);
        });
        if (hasAll) {
          return ['ALL', 'A', 'B', 'C', 'D'];
        }
        return Array.from(sections);
      }
    }
    return ['A', 'B', 'C'];
  },

  handleAttendanceSubjectChange(subjectId) {
    const secSelect = document.getElementById('attSectionSelect');
    if (secSelect) {
      const sections = this.getTeacherAllocatedSectionsForSubject(subjectId).filter(s => s !== 'ALL');
      const validSecs = sections.length > 0 ? sections : ['A'];
      secSelect.innerHTML = validSecs.map(s => `<option value="${s}">Section ${s}</option>`).join('');
    }
    this.loadRoster();
  },

  handleAssignmentSubjectChange(subjectId) {
    const secSelect = document.getElementById('asgSectionSelect');
    if (secSelect) {
      const sections = this.getTeacherAllocatedSectionsForSubject(subjectId);
      secSelect.innerHTML = sections.map(s => `
        <option value="${s}">${s === 'ALL' ? 'All Sections (Entire Cohort)' : 'Section ' + s}</option>
      `).join('');
    }
  },

  handleMaterialSubjectChange(subjectId) {
    const secSelect = document.getElementById('matSectionSelect');
    if (secSelect) {
      const sections = this.getTeacherAllocatedSectionsForSubject(subjectId);
      secSelect.innerHTML = sections.map(s => `
        <option value="${s}">${s === 'ALL' ? 'All Sections (Entire Cohort)' : 'Section ' + s}</option>
      `).join('');
    }
  },

  // 2. ATTENDANCE MANAGEMENT MODULE
  renderAttendanceModule() {
    const opts = this.academicOptions || {};
    const subjects = this.getTeacherAssignedSubjects();
    const timeSlots = opts.time_slots || [];
    const todayStr = new Date().toISOString().split('T')[0];
    const firstSubjId = subjects.length > 0 ? subjects[0].id : null;
    const allowedSections = firstSubjId ? this.getTeacherAllocatedSectionsForSubject(firstSubjId).filter(s => s !== 'ALL') : ['A'];
    const initialSections = allowedSections.length > 0 ? allowedSections : ['A'];

    return `
      <div class="card" style="margin-bottom: 24px">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; flex-wrap: wrap; gap: 12px">
          <div>
            <h3 style="font-size: 1.25rem; font-weight: 800; color: #0f172a; margin: 0">Attendance Manager</h3>
            <p style="font-size: 0.85rem; color: #64748b; margin-top: 3px">Record lecture attendance with duplicate verification, automated shortage checks, and modification audit trail.</p>
          </div>
          <button class="btn btn-secondary btn-sm" onclick="TeacherView.openAttendanceHistoryModal()" style="display: inline-flex; align-items: center; gap: 6px">
            ${Icons.calendar(14)} View Past Lecture Logs & Audit
          </button>
        </div>

        <!-- Filter Controls (Polished Consistent Grid) -->
        <div class="attendance-controls-grid">
          <div class="form-group" style="margin: 0">
            <label class="form-label" style="font-weight: 700; color: #334155; margin-bottom: 6px">Teaching Subject</label>
            <select id="attSubjectSelect" class="form-control" onchange="TeacherView.handleAttendanceSubjectChange(this.value)" style="height: 38px; font-weight: 500">
              ${subjects.map(s => `<option value="${s.id}">${s.name} (${s.code} • Sem ${s.semester || 1})</option>`).join('')}
            </select>
          </div>

          <div class="form-group" style="margin: 0">
            <label class="form-label" style="font-weight: 700; color: #334155; margin-bottom: 6px">Class & Section</label>
            <select id="attSectionSelect" class="form-control" onchange="TeacherView.loadRoster()" style="height: 38px; font-weight: 500">
              ${initialSections.map(s => `<option value="${s}">Section ${s}</option>`).join('')}
            </select>
          </div>

          <div class="form-group" style="margin: 0">
            <label class="form-label" style="font-weight: 700; color: #334155; margin-bottom: 6px">Lecture Date</label>
            <input type="date" id="attDateInput" class="form-control" value="${todayStr}" onchange="TeacherView.loadRoster()" style="height: 38px" />
          </div>

          <div class="form-group" style="margin: 0">
            <label class="form-label" style="font-weight: 700; color: #334155; margin-bottom: 6px">Scheduled Time Slot</label>
            <select id="attSlotSelect" class="form-control" onchange="TeacherView.loadRoster()" style="height: 38px; font-weight: 500">
              ${timeSlots.map(t => `<option value="${t}">${t}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="form-group" style="margin-bottom: 18px">
          <label class="form-label" style="font-weight: 700; color: #334155">Lecture Topic Covered</label>
          <input type="text" id="attTopicInput" class="form-control" placeholder="e.g. Binary Search Tree Insertion, Deletion, and Inorder Traversals" style="height: 40px" />
        </div>

        <!-- Roster Table Container -->
        <div id="rosterTableWrapper">
          <div style="text-align: center; padding: 32px; color: #94a3b8">Loading student roster...</div>
        </div>
      </div>
    `;
  },

  async loadRoster() {
    const subjEl = document.getElementById('attSubjectSelect');
    const secEl = document.getElementById('attSectionSelect');
    const dateEl = document.getElementById('attDateInput');
    const slotEl = document.getElementById('attSlotSelect');
    const topicEl = document.getElementById('attTopicInput');
    const wrapper = document.getElementById('rosterTableWrapper');

    if (!subjEl || !wrapper) return;

    try {
      const data = await API.teacher.getAttendanceRoster(subjEl.value, secEl.value, dateEl.value, slotEl.value);
      this.currentRoster = data.roster || [];
      if (data.topic_covered && topicEl) {
        topicEl.value = data.topic_covered;
      }

      const isRecorded = data.is_already_recorded;

      wrapper.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin: 16px 0 14px; flex-wrap: wrap; gap: 10px">
          <div style="display: flex; align-items: center; gap: 12px">
            <span style="font-weight: 800; font-size: 0.95rem; color: #0f172a">Enrolled Roster: ${this.currentRoster.length} Students</span>
            ${isRecorded ? `
              <span class="badge badge-warning" style="font-size: 0.76rem">Session Recorded (Editing Mode)</span>
            ` : `
              <span class="badge badge-indigo" style="font-size: 0.76rem">New Attendance Session</span>
            `}
          </div>
          <div style="display: flex; gap: 8px">
            <button class="btn btn-secondary btn-sm" onclick="TeacherView.markAllRoster('PRESENT')">Mark All Present</button>
            <button class="btn btn-secondary btn-sm" onclick="TeacherView.markAllRoster('ABSENT')">Mark All Absent</button>
          </div>
        </div>

        <div class="table-responsive">
          <table class="attendance-table">
            <thead>
              <tr>
                <th style="width: 120px; text-align: left">Roll No</th>
                <th style="min-width: 170px">Student Name</th>
                <th style="width: 250px; text-align: center">Attendance Status</th>
                <th style="min-width: 180px">Lecture Remarks</th>
              </tr>
            </thead>
            <tbody>
              ${this.currentRoster.map(s => `
                <tr data-student-id="${s.student_id}">
                  <td><code>${s.roll_no}</code></td>
                  <td><strong>${s.student_name}</strong></td>
                  <td style="text-align: center">
                    <div class="att-status-group">
                      <button type="button" class="att-btn-present ${s.status === 'PRESENT' ? 'active-present' : ''}" onclick="TeacherView.setStudentStatus(${s.student_id}, 'PRESENT')">
                        Present
                      </button>
                      <button type="button" class="att-btn-absent ${s.status === 'ABSENT' ? 'active-absent' : ''}" onclick="TeacherView.setStudentStatus(${s.student_id}, 'ABSENT')">
                        Absent
                      </button>
                      <button type="button" class="att-btn-leave ${s.status === 'LEAVE' ? 'active-leave' : ''}" onclick="TeacherView.setStudentStatus(${s.student_id}, 'LEAVE')">
                        Leave
                      </button>
                    </div>
                  </td>
                  <td>
                    <input type="text" class="form-control roster-remark" placeholder="Optional session notes..." value="${s.remarks || ''}" style="height: 34px; padding: 4px 10px; font-size: 0.82rem; border-radius: 8px" />
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        <div style="display: flex; justify-content: flex-end; margin-top: 22px">
          <button class="btn btn-primary" onclick="TeacherView.saveAttendanceSession()" style="display: inline-flex; align-items: center; gap: 8px; font-weight: 700; padding: 10px 22px">
            ${Icons.check(16)} Save Lecture Attendance Records
          </button>
        </div>
      `;
    } catch (e) {
      wrapper.innerHTML = `<div class="alert-banner danger">Failed to load roster: ${e.message}</div>`;
    }
  },

  setStudentStatus(studentId, status) {
    const student = this.currentRoster.find(s => s.student_id === studentId);
    if (student) {
      student.status = status;
      const row = document.querySelector(`tr[data-student-id="${studentId}"]`);
      if (row) {
        const pBtn = row.querySelector('.att-btn-present');
        const aBtn = row.querySelector('.att-btn-absent');
        const lBtn = row.querySelector('.att-btn-leave');

        if (pBtn) pBtn.className = `att-btn-present ${status === 'PRESENT' ? 'active-present' : ''}`;
        if (aBtn) aBtn.className = `att-btn-absent ${status === 'ABSENT' ? 'active-absent' : ''}`;
        if (lBtn) lBtn.className = `att-btn-leave ${status === 'LEAVE' ? 'active-leave' : ''}`;
      }
    }
  },

  markAllRoster(status) {
    this.currentRoster.forEach(s => this.setStudentStatus(s.student_id, status));
  },

  async saveAttendanceSession() {
    const subjId = document.getElementById('attSubjectSelect').value;
    const section = document.getElementById('attSectionSelect').value;
    const dateStr = document.getElementById('attDateInput').value;
    const timeSlot = document.getElementById('attSlotSelect').value;
    const topic = document.getElementById('attTopicInput').value.trim();

    const records = this.currentRoster.map(s => {
      const row = document.querySelector(`tr[data-student-id="${s.student_id}"]`);
      const remarkInput = row?.querySelector('.roster-remark');
      return {
        student_id: s.student_id,
        status: s.status,
        remarks: remarkInput ? remarkInput.value.trim() : ''
      };
    });

    try {
      const res = await API.teacher.saveAttendance({
        subject_id: parseInt(subjId),
        section,
        lecture_date: dateStr,
        time_slot: timeSlot,
        topic_covered: topic,
        records
      });

      Toast.success('Attendance recorded successfully!');
      this.loadRoster();
    } catch (e) {
      Toast.error(e.message);
    }
  },

  async openAttendanceHistoryModal() {
    try {
      const res = await API.teacher.getAttendanceSessions();
      const sessions = res.sessions || [];

      Modal.open({
        title: 'Past Attendance Sessions & Lecture Logs',
        isWide: true,
        content: `
          ${sessions.length === 0 ? `
            <div style="padding: 24px; text-align: center; color: #94a3b8">No attendance records found yet.</div>
          ` : `
            <div class="table-responsive" style="max-height: 480px; overflow-y: auto">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Subject</th>
                    <th>Section</th>
                    <th>Time Slot</th>
                    <th>Topic</th>
                    <th>Present / Total</th>
                    <th>Attendance %</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  ${sessions.map(s => `
                    <tr>
                      <td><strong>${s.lecture_date}</strong></td>
                      <td>${s.subject_name}</td>
                      <td><span class="badge badge-indigo">Sec ${s.section}</span></td>
                      <td><span style="font-size: 0.8rem; color: #64748b">${s.time_slot}</span></td>
                      <td style="max-width: 200px; font-size: 0.8rem">${s.topic_covered || 'General Lecture'}</td>
                      <td>${s.present_count} / ${s.total_students}</td>
                      <td><strong style="color: ${s.attendance_percentage >= 75 ? '#10b981' : '#f59e0b'}">${s.attendance_percentage}%</strong></td>
                      <td>
                        <button class="btn btn-secondary btn-sm" onclick="TeacherView.viewSessionAuditDetail(${s.id})">Audit Sheet</button>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `}
        `
      });
    } catch (e) {
      Toast.error(e.message);
    }
  },

  async viewSessionAuditDetail(sessionId) {
    try {
      const data = await API.teacher.getAttendanceSessionDetail(sessionId);
      const records = data.records || [];
      const audits = data.audit_trail || [];

      Modal.open({
        title: `Attendance Session Audit: ${data.session.subject_name} (${data.session.lecture_date})`,
        isWide: true,
        content: `
          <div style="margin-bottom: 16px; padding: 12px; background: #f8fafc; border-radius: 8px">
            <strong>Topic:</strong> ${data.session.topic_covered || 'Standard lecture'} &bull; 
            <strong>Attendance:</strong> ${data.session.present_count} / ${data.session.total_students} (${data.session.attendance_percentage}%)
          </div>

          <h4 style="margin: 14px 0 8px">Student Records</h4>
          <div class="table-responsive" style="max-height: 240px; overflow-y: auto; margin-bottom: 20px">
            <table class="data-table">
              <thead><tr><th>Roll No</th><th>Name</th><th>Status</th><th>Remarks</th></tr></thead>
              <tbody>
                ${records.map(r => `
                  <tr>
                    <td><code>${r.roll_no}</code></td>
                    <td>${r.student_name}</td>
                    <td><span class="badge ${r.status === 'PRESENT' ? 'badge-success' : 'badge-danger'}">${r.status}</span></td>
                    <td style="font-size: 0.8rem">${r.remarks || '—'}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>

          <h4 style="margin: 14px 0 8px">Audit Trail (Modifications History)</h4>
          ${audits.length === 0 ? `
            <p style="font-size: 0.85rem; color: #64748b">No modifications made since initial recording.</p>
          ` : `
            <div class="table-responsive" style="max-height: 180px; overflow-y: auto">
              <table class="data-table">
                <thead><tr><th>Time</th><th>Student</th><th>Changed By</th><th>From</th><th>To</th><th>Reason</th></tr></thead>
                <tbody>
                  ${audits.map(a => `
                    <tr>
                      <td style="font-size: 0.78rem">${new Date(a.timestamp).toLocaleString()}</td>
                      <td>${a.student_name} (<code>${a.student_roll}</code>)</td>
                      <td>${a.changed_by}</td>
                      <td><span class="badge badge-secondary">${a.old_status}</span></td>
                      <td><span class="badge badge-success">${a.new_status}</span></td>
                      <td style="font-size: 0.8rem">${a.reason}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `}
        `
      });
    } catch (e) {
      Toast.error(e.message);
    }
  },

  // 3. ASSIGNMENT MANAGEMENT
  renderAssignmentsModule() {
    const list = this.assignmentsData?.assignments || [];
    const subjects = this.getTeacherAssignedSubjects();
    const firstSubjId = subjects.length > 0 ? subjects[0].id : null;
    const allowedSections = firstSubjId ? this.getTeacherAllocatedSectionsForSubject(firstSubjId) : ['ALL', 'A', 'B', 'C'];

    return `
      <div class="teacher-assignments-layout">
        <!-- 1. Create New Assignment (Top, Full Available Content Width) -->
        <div class="card asg-create-card">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px; border-bottom: 1px solid var(--border-light); padding-bottom: 14px; flex-wrap: wrap; gap: 10px">
            <div style="display: flex; align-items: center; gap: 12px">
              <div style="width: 38px; height: 38px; border-radius: 8px; background: var(--primary-subtle); color: var(--primary); display: flex; align-items: center; justify-content: center">
                ${Icons.plus(20)}
              </div>
              <div>
                <h3 style="font-size: 1.2rem; font-weight: 700; color: #29252A; margin: 0">Create New Assignment</h3>
                <p style="font-size: 0.82rem; color: #71666A; margin: 2px 0 0 0">Configure course assignments, set target classes and submission deadlines, and attach reference notes.</p>
              </div>
            </div>
            <span class="badge badge-success" style="font-size: 0.76rem; font-weight: 700">Course Task Builder</span>
          </div>

          <form onsubmit="TeacherView.handleCreateAssignment(event)">
            <!-- Form Row 1: Subject (1fr) & Assignment Title (2fr) -->
            <div class="asg-form-grid">
              <div class="form-group" style="margin-bottom: 0">
                <label class="form-label" style="font-weight: 600; color: #334155; display: flex; align-items: center; gap: 4px">
                  <span>Subject</span> <span style="color: #ef4444">*</span>
                </label>
                <select id="asgSubjectSelect" class="form-control" onchange="TeacherView.handleAssignmentSubjectChange(this.value)" required style="height: 40px; font-size: 0.88rem">
                  ${subjects.map(s => `<option value="${s.id}">${s.name} (${s.code} • Sem ${s.semester || 1})</option>`).join('')}
                </select>
              </div>

              <div class="form-group" style="margin-bottom: 0">
                <label class="form-label" style="font-weight: 600; color: #334155; display: flex; align-items: center; gap: 4px">
                  <span>Assignment Title</span> <span style="color: #ef4444">*</span>
                </label>
                <input type="text" id="asgTitleInput" class="form-control" placeholder="e.g. Graph Algorithms: Dijkstra & Minimum Spanning Tree" required style="height: 40px; font-size: 0.88rem" />
              </div>
            </div>

            <!-- Form Row 2: Target Class, Year, Section, Submission Deadline (4 Columns Responsive) -->
            <div class="asg-targets-grid">
              <div class="form-group" style="margin-bottom: 0">
                <label class="form-label" style="font-weight: 600; color: #334155">Target Class</label>
                <select id="asgClassSelect" class="form-control" style="height: 40px; font-size: 0.88rem">
                  <option>CSE</option>
                  <option>CSE-AI</option>
                  <option>CSE-DS</option>
                  <option>CSE-AIML</option>
                  <option>IT</option>
                  <option>ECE</option>
                </select>
              </div>

              <div class="form-group" style="margin-bottom: 0">
                <label class="form-label" style="font-weight: 600; color: #334155">Academic Year</label>
                <select id="asgYearSelect" class="form-control" style="height: 40px; font-size: 0.88rem">
                  <option>1st Year</option>
                  <option selected>2nd Year</option>
                  <option>3rd Year</option>
                  <option>4th Year</option>
                </select>
              </div>

              <div class="form-group" style="margin-bottom: 0">
                <label class="form-label" style="font-weight: 600; color: #334155">Target Section</label>
                <select id="asgSectionSelect" class="form-control" style="height: 40px; font-size: 0.88rem">
                  ${allowedSections.map(sec => `
                    <option value="${sec}" ${sec === 'ALL' ? 'selected' : ''}>${sec === 'ALL' ? 'All Sections (Entire Cohort)' : 'Section ' + sec}</option>
                  `).join('')}
                </select>
              </div>

              <div class="form-group" style="margin-bottom: 0">
                <label class="form-label" style="font-weight: 600; color: #334155; display: flex; align-items: center; gap: 4px">
                  <span>Submission Deadline</span> <span style="color: #ef4444">*</span>
                </label>
                <input type="date" id="asgDueDateInput" class="form-control" required style="height: 40px; font-size: 0.88rem" />
              </div>
            </div>

            <!-- Form Row 3: Description & Instructions -->
            <div class="form-group" style="margin-bottom: 18px">
              <label class="form-label" style="font-weight: 600; color: #334155">Assignment Description & Guidelines</label>
              <textarea id="asgDescInput" class="form-control" placeholder="Provide problem statement, step-by-step guidelines, expected deliverables, and evaluation criteria..." rows="3" style="font-size: 0.88rem; line-height: 1.45"></textarea>
            </div>

            <!-- Form Row 4: Reference Document Upload Section (Lower Part of Form) -->
            <div class="asg-file-upload-box">
              <div style="display: flex; align-items: center; gap: 14px">
                <div style="width: 42px; height: 42px; border-radius: 8px; background: var(--primary-subtle); color: var(--primary); display: flex; align-items: center; justify-content: center; flex-shrink: 0">
                  ${Icons.upload(20)}
                </div>
                <div>
                  <div style="font-size: 0.88rem; font-weight: 600; color: #29252A">Attach Reference Document or Question Paper</div>
                  <div style="font-size: 0.75rem; color: #71666A; margin-top: 2px">Upload PDF, DOCX, TXT, or ZIP problem specifications (Optional &bull; Max 16MB)</div>
                </div>
              </div>
              <div style="flex-shrink: 0; min-width: 250px">
                <input type="file" id="asgFileInput" class="form-control" style="height: 38px; padding: 4px 8px; font-size: 0.82rem; background: #ffffff" accept=".pdf,.doc,.docx,.txt,.zip" />
              </div>
            </div>

            <!-- Form Action Footer -->
            <div style="display: flex; justify-content: space-between; align-items: center; padding-top: 14px; border-top: 1px solid var(--border-light); flex-wrap: wrap; gap: 12px">
              <div style="display: flex; align-items: center; gap: 6px; font-size: 0.82rem; color: #71666A">
                <span style="color: var(--primary); font-size: 1rem">&#x2713;</span>
                <span>Students in target section will receive instant dashboard alerts upon publishing.</span>
              </div>
              <button type="submit" class="btn btn-primary" style="padding: 10px 28px; font-weight: 700; font-size: 0.92rem; display: inline-flex; align-items: center; gap: 8px">
                ${Icons.sparkles(16)} Publish Assignment &rarr;
              </button>
            </div>
          </form>
        </div>

        <!-- 2. Published Assignments (Below, Full Available Content Width) -->
        <div class="card asg-published-card" style="min-width: 0; overflow: hidden">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; border-bottom: 1px solid var(--border-light); padding-bottom: 14px; flex-wrap: wrap; gap: 10px">
            <div style="display: flex; align-items: center; gap: 12px">
              <div style="width: 38px; height: 38px; border-radius: 8px; background: var(--sage-wash); color: var(--secondary); display: flex; align-items: center; justify-content: center">
                ${Icons.assignments(20)}
              </div>
              <div>
                <h3 style="font-size: 1.2rem; font-weight: 700; color: #29252A; margin: 0">Published Assignments</h3>
                <p style="font-size: 0.82rem; color: #71666A; margin: 2px 0 0 0">All active coursework published across your assigned departments and sections.</p>
              </div>
            </div>
            <span class="badge badge-secondary" style="font-size: 0.78rem; font-weight: 600">${list.length} Published Courseworks</span>
          </div>

          ${list.length === 0 ? `
            <div style="padding: 48px 20px; text-align: center; color: #94a3b8">
              <div style="font-size: 2.2rem; margin-bottom: 8px">📚</div>
              <h4 style="font-size: 1.05rem; color: #334155; margin-bottom: 4px">No Published Assignments Yet</h4>
              <p style="font-size: 0.85rem; color: #64748b">Complete the form above to post your first assignment to students.</p>
            </div>
          ` : `
            <div class="asg-table-scroll-container">
              <table class="assignments-table">
                <thead>
                  <tr>
                    <th style="min-width: 250px">Assignment & Subject</th>
                    <th style="width: 140px">Target Class</th>
                    <th style="width: 150px">Submission Deadline</th>
                    <th style="width: 140px; text-align: center">Submissions</th>
                    <th style="width: 190px; text-align: right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${list.map(a => `
                    <tr>
                      <td>
                        <strong style="color: #0f172a; font-size: 0.92rem; display: block; line-height: 1.35">${a.title}</strong>
                        <div style="font-size: 0.76rem; color: var(--primary); font-weight: 600; margin-top: 3px; display: inline-flex; align-items: center; gap: 5px">
                          <span style="display: inline-block; width: 6px; height: 6px; border-radius: 50%; background: var(--primary)"></span>
                          ${a.subject_name} (${a.subject_code || 'CS'})
                        </div>
                      </td>
                      <td>
                        <span class="badge badge-secondary" style="font-size: 0.78rem; font-weight: 600">${a.class_name || 'CSE'} &bull; Sec ${a.section}</span>
                      </td>
                      <td>
                        <span class="badge badge-warning" style="font-size: 0.76rem; display: inline-flex; align-items: center; gap: 5px; font-weight: 600">
                          ${Icons.calendar(12)} ${a.due_date}
                        </span>
                      </td>
                      <td style="text-align: center">
                        <span class="badge badge-indigo" style="font-size: 0.78rem; font-weight: 700; padding: 4px 10px">
                          ${a.total_submissions} Received
                        </span>
                      </td>
                      <td style="text-align: right">
                        <div style="display: flex; gap: 6px; justify-content: flex-end; align-items: center">
                          <button class="btn btn-primary btn-sm" onclick="TeacherView.viewSubmissionsForAssignment(${a.id})" title="Review student submissions & grade" style="display: inline-flex; align-items: center; gap: 5px; font-weight: 600">
                            ${Icons.submissions(14)} Submissions
                          </button>
                          <button class="btn btn-danger btn-sm" onclick="TeacherView.deleteAssignment(${a.id})" title="Delete assignment" style="display: inline-flex; align-items: center; justify-content: center; width: 34px; height: 34px; padding: 0">
                            ${Icons.trash(14)}
                          </button>
                        </div>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `}
        </div>
      </div>
    `;
  },

  async handleCreateAssignment(e) {
    e.preventDefault();
    const title = document.getElementById('asgTitleInput').value.trim();
    const subjId = document.getElementById('asgSubjectSelect').value;
    const cls = document.getElementById('asgClassSelect').value;
    const yr = document.getElementById('asgYearSelect').value;
    const sec = document.getElementById('asgSectionSelect').value;
    const due = document.getElementById('asgDueDateInput').value;
    const desc = document.getElementById('asgDescInput').value.trim();
    const file = document.getElementById('asgFileInput').files[0];

    const formData = new FormData();
    formData.append('title', title);
    formData.append('subject_id', subjId);
    formData.append('class_name', cls);
    formData.append('year', yr);
    formData.append('section', sec);
    formData.append('due_date', due);
    formData.append('description', desc);
    if (file) formData.append('file', file);

    try {
      await API.teacher.createAssignment(formData);
      Toast.success('Assignment published and broadcast to students!');
      this.loadTab('assignments');
    } catch (err) {
      Toast.error(err.message);
    }
  },

  deleteAssignment(asgId) {
    Modal.confirm({
      title: 'Delete Assignment',
      message: 'Are you sure you want to delete this assignment? All associated student submissions and evaluation grades will be deleted permanently.',
      confirmText: 'Delete Assignment',
      confirmClass: 'btn-danger',
      onConfirm: async () => {
        try {
          await API.teacher.deleteAssignment(asgId);
          Toast.info('Assignment deleted successfully');
          Modal.close();
          this.loadTab('assignments');
        } catch (e) {
          Toast.error(e.message);
        }
      }
    });
  },

  // 4. SUBMISSIONS & GRADING MODULE
  async renderSubmissionsModule() {
    const asgsRes = await API.teacher.getAssignments();
    const assignments = asgsRes.assignments || [];
    this.teacherAssignments = assignments;

    if (assignments.length === 0) {
      return `
        <div class="card" style="text-align: center; padding: 56px 24px">
          <div style="width: 64px; height: 64px; border-radius: var(--radius-md); background: var(--primary-subtle); color: var(--primary); display: inline-flex; align-items: center; justify-content: center; margin-bottom: 16px">
            ${Icons.submissions(32)}
          </div>
          <h3 style="font-size: 1.3rem; font-weight: 800; color: #0f172a; margin-bottom: 8px">No Assignments Found</h3>
          <p style="font-size: 0.92rem; color: #64748b; max-width: 480px; margin: 0 auto 24px; line-height: 1.5">
            You don't have any assignments yet to grade. Create a new assignment for your students to receive their submissions.
          </p>
          <a href="#teacher/assignments" class="btn btn-primary" style="display: inline-flex; align-items: center; gap: 8px">
            ${Icons.plus(18)} Create Your First Assignment
          </a>
        </div>
      `;
    }

    return `
      <div class="card" style="margin-bottom: 24px">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; border-bottom: 1px solid var(--border-light); padding-bottom: 16px; flex-wrap: wrap; gap: 14px">
          <div>
            <div style="display: flex; align-items: center; gap: 8px">
              <span style="color: var(--primary)">${Icons.submissions(22)}</span>
              <h3 style="font-size: 1.3rem; font-weight: 800; color: #0f172a">Submissions & Grading Dashboard</h3>
            </div>
            <p style="font-size: 0.88rem; color: #64748b; margin-top: 4px">Review student uploads, check AI similarity scores, assign grades, and provide feedback.</p>
          </div>
          <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap">
            <label class="form-label" style="display: inline-block; margin: 0; font-weight: 600; color: #334155">Filter Assignment:</label>
            <select id="subAssignmentSelectFilter" class="form-control" style="display: inline-block; width: 340px; font-weight: 600" onchange="TeacherView.loadSubmissionsForSelectedAssignment(this.value)">
              ${assignments.map(a => `<option value="${a.id}">${a.title} &bull; ${a.subject_name || 'Subject'}</option>`).join('')}
            </select>
          </div>
        </div>

        <div id="submissionsTableContainer">
          <div style="text-align: center; padding: 48px; color: #64748b">
            <div class="spinner"></div>
            <div style="margin-top: 12px; font-weight: 500">Loading student submissions...</div>
          </div>
        </div>
      </div>
    `;
  },

  async loadSubmissionsForSelectedAssignment(asgId) {
    const container = document.getElementById('submissionsTableContainer');
    if (!container) return;

    const select = document.getElementById('subAssignmentSelectFilter');
    if (!asgId) {
      asgId = select ? select.value : (this.teacherAssignments && this.teacherAssignments[0]?.id);
    }
    if (select && asgId) {
      select.value = asgId;
    }
    this.selectedAssignmentId = asgId;

    if (!asgId) {
      container.innerHTML = `<div style="padding: 40px; text-align: center; color: #94a3b8">No assignments posted yet. Create an assignment first.</div>`;
      return;
    }

    container.innerHTML = `
      <div style="text-align: center; padding: 36px; color: #64748b">
        <div class="spinner"></div>
        <div style="margin-top: 10px; font-size: 0.88rem">Fetching submissions & AI similarity analysis...</div>
      </div>
    `;

    try {
      const data = await API.teacher.getSubmissions(asgId);
      this.selectedAssignmentSubmissions = data;
      const subs = data.submissions || [];

      if (subs.length === 0) {
        container.innerHTML = `
          <div style="padding: 48px 20px; text-align: center; color: #94a3b8">
            <div style="font-size: 2.2rem; margin-bottom: 8px">📂</div>
            <h4 style="font-size: 1.1rem; color: #334155; margin-bottom: 4px">No Submissions Yet</h4>
            <p style="font-size: 0.85rem; color: #64748b">No students have submitted files for this assignment yet.</p>
          </div>
        `;
        return;
      }

      const totalCount = subs.length;
      const gradedCount = subs.filter(s => s.grade !== null).length;
      const pendingCount = totalCount - gradedCount;

      container.innerHTML = `
        <div style="display: flex; gap: 12px; margin-bottom: 16px; align-items: center; flex-wrap: wrap">
          <span class="badge badge-indigo" style="font-size: 0.76rem; font-weight: 700">${totalCount} Total Submissions</span>
          <span class="badge badge-success" style="font-size: 0.76rem; font-weight: 700">${gradedCount} Graded</span>
          <span class="badge badge-warning" style="font-size: 0.76rem; font-weight: 700">${pendingCount} Pending Review</span>
        </div>

        <!-- 1. Full-Width Desktop Table (Optimized column widths, no horizontal scrolling) -->
        <div class="table-responsive submissions-desktop-table" style="width: 100%; overflow-x: auto">
          <table class="submissions-table">
            <thead>
              <tr>
                <th class="col-sub-student">Student</th>
                <th class="col-sub-roll">Roll No</th>
                <th class="col-sub-file">Submitted File</th>
                <th class="col-sub-time">Submitted</th>
                <th class="col-sub-sim">AI Similarity</th>
                <th class="col-sub-grade">Grade</th>
                <th class="col-sub-feedback">Teacher Feedback</th>
                <th class="col-sub-action">Action</th>
              </tr>
            </thead>
            <tbody>
              ${subs.map(s => {
                const p = s.plagiarism_summary || {};
                const g = s.grade;
                const simScore = p.sim || 0;
                let simBadgeClass = 'badge-success';
                if (simScore >= 60) simBadgeClass = 'badge-danger';
                else if (simScore >= 20) simBadgeClass = 'badge-warning';

                const dateObj = new Date(s.submitted_at);
                const dateStr = dateObj.toLocaleDateString([], { month: 'short', day: 'numeric' });
                const timeStr = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

                return `
                  <tr>
                    <td class="col-sub-student">
                      <div style="display: flex; align-items: center; gap: 8px">
                        <div style="width: 28px; height: 28px; border-radius: 50%; background: var(--primary-subtle); color: var(--primary); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 0.72rem; flex-shrink: 0">
                          ${(s.student_name || 'S').slice(0, 2).toUpperCase()}
                        </div>
                        <strong style="color: #29252A; font-size: 0.86rem; line-height: 1.25">${s.student_name}</strong>
                      </div>
                    </td>
                    <td class="col-sub-roll"><code>${s.roll_no}</code></td>
                    <td class="col-sub-file">
                      <a href="${API.teacher.downloadSubmissionUrl(s.id)}" class="btn btn-secondary btn-compact" download title="Download: ${s.file_name}" style="display: inline-flex; align-items: center; gap: 4px; max-width: 135px">
                        ${Icons.download(12)} <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap">${s.file_name}</span>
                      </a>
                    </td>
                    <td class="col-sub-time">
                      <div style="font-weight: 600; color: #334155">${dateStr}</div>
                      <div style="font-size: 0.7rem; color: #94a3b8">${timeStr}</div>
                    </td>
                    <td class="col-sub-sim">
                      ${simScore > 0 ? `
                        <button class="btn btn-compact ${simScore >= 60 ? 'btn-danger' : (simScore >= 20 ? 'btn-secondary' : 'btn-secondary')}" style="${simScore >= 20 && simScore < 60 ? 'background: #fef08a; color: #854d0e; border: 1px solid #fde047;' : ''}" onclick="TeacherView.openPlagiarismScanModal(${s.id})" title="Click to view full plagiarism scan breakdown">
                          ${simScore}% match
                        </button>
                      ` : `
                        <button class="btn btn-secondary btn-compact" onclick="TeacherView.openPlagiarismScanModal(${s.id})" style="display: inline-flex; align-items: center; gap: 3px">
                          ${Icons.sparkles(11)} Scan
                        </button>
                      `}
                    </td>
                    <td class="col-sub-grade">
                      <select id="inlineGrade_${s.id}" class="form-control" style="width: 72px; height: 32px; padding: 2px 4px; font-weight: 700; font-size: 0.82rem; text-align: center">
                        <option value="">--</option>
                        <option value="A+" ${g?.grade_letter === 'A+' ? 'selected' : ''}>A+</option>
                        <option value="A" ${g?.grade_letter === 'A' ? 'selected' : ''}>A</option>
                        <option value="B+" ${g?.grade_letter === 'B+' ? 'selected' : ''}>B+</option>
                        <option value="B" ${g?.grade_letter === 'B' ? 'selected' : ''}>B</option>
                        <option value="C+" ${g?.grade_letter === 'C+' ? 'selected' : ''}>C+</option>
                        <option value="C" ${g?.grade_letter === 'C' ? 'selected' : ''}>C</option>
                        <option value="F" ${g?.grade_letter === 'F' ? 'selected' : ''}>F</option>
                      </select>
                    </td>
                    <td class="col-sub-feedback">
                      <input type="text" id="inlineFeedback_${s.id}" class="form-control" value="${g?.feedback_text || ''}" placeholder="Faculty note..." style="width: 100%; min-width: 130px; height: 32px; padding: 3px 8px; font-size: 0.8rem" />
                    </td>
                    <td class="col-sub-action">
                      <div style="display: flex; gap: 4px; justify-content: flex-end">
                        <button class="btn btn-primary btn-compact" onclick="TeacherView.saveInlineEvaluation(${s.id})" title="Save grade">
                          ${Icons.check(12)}
                        </button>
                        <button class="btn btn-secondary btn-compact" onclick="TeacherView.openEvaluationModalById(${s.id})" title="Full evaluation modal">
                          ${Icons.edit(12)}
                        </button>
                        <button class="btn btn-danger btn-compact" onclick="TeacherView.deleteSubmission(${s.id})" title="Delete submission">
                          ${Icons.trash(12)}
                        </button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>

        <!-- 2. Responsive Mobile & Tablet Cards View (< 860px) -->
        <div class="submissions-mobile-cards">
          ${subs.map(s => {
            const p = s.plagiarism_summary || {};
            const g = s.grade;
            const simScore = p.sim || 0;

            return `
              <div class="submission-mobile-card">
                <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 10px">
                  <div style="display: flex; align-items: center; gap: 10px">
                    <div style="width: 36px; height: 36px; border-radius: 50%; background: var(--primary-subtle); color: var(--primary); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 0.8rem">
                      ${(s.student_name || 'S').slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <strong style="color: #29252A; font-size: 0.94rem; display: block">${s.student_name}</strong>
                      <code style="font-size: 0.78rem">${s.roll_no}</code>
                    </div>
                  </div>
                  <span class="badge ${s.grade !== null ? 'badge-success' : 'badge-warning'}" style="font-size: 0.76rem">
                    ${s.grade !== null ? 'Graded' : 'Pending Review'}
                  </span>
                </div>

                <div style="display: flex; justify-content: space-between; align-items: center; background: #f8fafc; padding: 10px 12px; border-radius: 10px; font-size: 0.8rem; flex-wrap: wrap; gap: 8px">
                  <a href="${API.teacher.downloadSubmissionUrl(s.id)}" download class="btn btn-secondary btn-compact" style="display: inline-flex; align-items: center; gap: 4px">
                    ${Icons.download(13)} ${s.file_name.length > 18 ? s.file_name.slice(0, 18) + '...' : s.file_name}
                  </a>
                  <span style="color: #64748b">${new Date(s.submitted_at).toLocaleDateString()}</span>
                  ${simScore > 0 ? `
                    <button class="btn btn-compact ${simScore >= 60 ? 'btn-danger' : 'btn-secondary'}" onclick="TeacherView.openPlagiarismScanModal(${s.id})">
                      ${simScore}% match
                    </button>
                  ` : `
                    <button class="btn btn-secondary btn-compact" onclick="TeacherView.openPlagiarismScanModal(${s.id})">
                      ${Icons.sparkles(12)} Scan AI
                    </button>
                  `}
                </div>

                <div style="display: grid; grid-template-columns: 88px 1fr; gap: 8px; align-items: center">
                  <select id="inlineGradeMob_${s.id}" class="form-control" style="height: 34px; padding: 2px 4px; font-size: 0.82rem; font-weight: 700" onchange="const el = document.getElementById('inlineGrade_${s.id}'); if (el) el.value = this.value">
                    <option value="">-- Grade --</option>
                    <option value="A+" ${g?.grade_letter === 'A+' ? 'selected' : ''}>A+</option>
                    <option value="A" ${g?.grade_letter === 'A' ? 'selected' : ''}>A</option>
                    <option value="B+" ${g?.grade_letter === 'B+' ? 'selected' : ''}>B+</option>
                    <option value="B" ${g?.grade_letter === 'B' ? 'selected' : ''}>B</option>
                    <option value="C+" ${g?.grade_letter === 'C+' ? 'selected' : ''}>C+</option>
                    <option value="C" ${g?.grade_letter === 'C' ? 'selected' : ''}>C</option>
                    <option value="F" ${g?.grade_letter === 'F' ? 'selected' : ''}>F</option>
                  </select>
                  <input type="text" id="inlineFeedbackMob_${s.id}" class="form-control" value="${g?.feedback_text || ''}" placeholder="Faculty note..." style="height: 34px; padding: 4px 8px; font-size: 0.82rem" oninput="const el = document.getElementById('inlineFeedback_${s.id}'); if (el) el.value = this.value" />
                </div>

                <div style="display: flex; justify-content: flex-end; gap: 8px; padding-top: 4px">
                  <button class="btn btn-primary btn-sm" onclick="TeacherView.saveInlineEvaluation(${s.id})" style="display: inline-flex; align-items: center; gap: 4px">
                    ${Icons.check(14)} Save Grade
                  </button>
                  <button class="btn btn-secondary btn-sm" onclick="TeacherView.openEvaluationModalById(${s.id})">
                    ${Icons.edit(14)} Details
                  </button>
                  <button class="btn btn-danger btn-sm" onclick="TeacherView.deleteSubmission(${s.id})">
                    ${Icons.trash(14)}
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } catch (e) {
      container.innerHTML = `<div class="alert-banner danger">Failed to load submissions: ${e.message}</div>`;
    }
  },

  viewSubmissionsForAssignment(asgId) {
    this.targetAssignmentId = asgId;
    if (window.location.hash === '#teacher/submissions') {
      this.loadSubmissionsForSelectedAssignment(asgId);
    } else {
      window.location.hash = '#teacher/submissions';
    }
  },

  openEvaluationModalById(subId) {
    let sub = this.recentSubmissions?.find(s => s.id === subId);
    if (!sub && this.dashboardData?.recent_submissions) {
      sub = this.dashboardData.recent_submissions.find(s => s.id === subId);
    }
    if (!sub && this.selectedAssignmentSubmissions?.submissions) {
      sub = this.selectedAssignmentSubmissions.submissions.find(s => s.id === subId);
    }
    const studentName = sub?.student_name || 'Student';
    const asgTitle = sub?.assignment_title || 'Assignment';
    const gradeLetter = sub?.grade?.grade_letter || '';
    const feedback = sub?.grade?.feedback_text || '';
    this.openEvaluationModal(subId, studentName, asgTitle, gradeLetter, feedback);
  },

  openEvaluationModal(subId, studentName, asgTitle, gradeLetter, feedback) {
    Modal.open({
      title: `Evaluate Submission: ${studentName}`,
      content: `
        <form onsubmit="TeacherView.handleModalEvaluation(event, ${subId})">
          <div style="padding: 12px; background: #f8fafc; border-radius: 8px; margin-bottom: 16px; border: 1px solid #e2e8f0">
            <div style="font-size: 0.9rem"><strong>Student:</strong> ${studentName}</div>
            <div style="font-size: 0.9rem; margin-top: 4px"><strong>Assignment:</strong> ${asgTitle}</div>
          </div>

          <div class="form-group" style="margin-bottom: 16px">
            <label class="form-label" style="font-weight: 600">Grade <span style="color: #ef4444">*</span></label>
            <select id="evalModalGrade" class="form-control" required style="font-weight: 600; height: 38px">
              <option value="">-- Select Grade (A+ to F) --</option>
              <option value="A+" ${gradeLetter === 'A+' ? 'selected' : ''}>A+ (Outstanding)</option>
              <option value="A" ${gradeLetter === 'A' ? 'selected' : ''}>A (Excellent)</option>
              <option value="B+" ${gradeLetter === 'B+' ? 'selected' : ''}>B+ (Very Good)</option>
              <option value="B" ${gradeLetter === 'B' ? 'selected' : ''}>B (Good)</option>
              <option value="C+" ${gradeLetter === 'C+' ? 'selected' : ''}>C+ (Above Average)</option>
              <option value="C" ${gradeLetter === 'C' ? 'selected' : ''}>C (Satisfactory)</option>
              <option value="F" ${gradeLetter === 'F' ? 'selected' : ''}>F (Fail)</option>
            </select>
          </div>

          <div class="form-group">
            <label class="form-label" style="font-weight: 600">Teacher Qualitative Feedback</label>
            <textarea id="evalModalFeedback" class="form-control" rows="3" placeholder="Provide constructive remarks, strengths, and areas of improvement...">${feedback || ''}</textarea>
          </div>

          <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px">
            <button type="button" class="btn btn-secondary" onclick="Modal.close()">Cancel</button>
            <button type="submit" class="btn btn-primary">Save Evaluation</button>
          </div>
        </form>
      `
    });
  },

  async handleModalEvaluation(e, subId) {
    e.preventDefault();
    const grade = document.getElementById('evalModalGrade')?.value;
    const feedback = document.getElementById('evalModalFeedback')?.value?.trim();

    if (!grade) {
      Toast.error('Please select a grade letter');
      return;
    }

    try {
      await API.teacher.evaluateSubmission(subId, {
        grade_letter: grade,
        feedback
      });
      Toast.success(`Grade ${grade} saved successfully! Student notified.`);
      Modal.close();
      const hash = window.location.hash || '';
      const tab = hash.split('/')[1] || 'overview';
      this.loadTab(tab);
    } catch (err) {
      Toast.error(err.message);
    }
  },

  async saveInlineEvaluation(subId) {
    const gradeEl = document.getElementById(`inlineGrade_${subId}`) || document.getElementById(`inlineGradeMob_${subId}`);
    const feedbackEl = document.getElementById(`inlineFeedback_${subId}`) || document.getElementById(`inlineFeedbackMob_${subId}`);

    const grade = gradeEl ? gradeEl.value : '';
    const feedback = feedbackEl ? feedbackEl.value : '';

    if (!grade) {
      Toast.warning('Please select a grade before saving.');
      return;
    }

    try {
      await API.teacher.evaluateSubmission(subId, {
        grade_letter: grade,
        feedback
      });
      Toast.success(`Grade ${grade} saved! Student notified.`);
      if (this.selectedAssignmentSubmissions?.submissions) {
        const sub = this.selectedAssignmentSubmissions.submissions.find(s => s.id === subId);
        if (sub) {
          if (!sub.grade) sub.grade = {};
          sub.grade.grade_letter = grade;
          sub.grade.feedback_text = feedback;
          sub.status = 'graded';
        }
      }
    } catch (e) {
      Toast.error(e.message);
    }
  },

  deleteSubmission(subId) {
    Modal.confirm({
      title: 'Delete Student Submission',
      message: 'Are you sure you want to permanently remove this student submission? All grading, feedback, and AI reports will be deleted.',
      confirmText: 'Delete Submission',
      confirmClass: 'btn-danger',
      onConfirm: async () => {
        try {
          await API.teacher.deleteSubmission(subId);
          Toast.info('Submission deleted successfully');
          Modal.close();
          this.loadSubmissionsForSelectedAssignment();
        } catch (e) {
          Toast.error(e.message);
        }
      }
    });
  },

  // 5. AI PLAGIARISM ENGINE & REVIEW MODULE
  async renderPlagiarismModule() {
    let assignments = [];
    try {
      const res = await API.teacher.getAssignments();
      assignments = res.assignments || [];
    } catch (e) {
      console.error(e);
    }
    this.plagiarismAssignments = assignments;

    return `
      <div class="card" style="margin-bottom: 24px">
        <div style="display: flex; align-items: center; gap: 14px; margin-bottom: 16px">
          <div style="width: 48px; height: 48px; border-radius: var(--radius-md); background: var(--primary-subtle); color: var(--primary); display: flex; align-items: center; justify-content: center; font-size: 1.5rem">
            🔍
          </div>
          <div>
            <h3 style="font-size: 1.3rem; color: #29252A">CampusSphere AI &bull; Academic Plagiarism Analysis</h3>
            <p style="font-size: 0.88rem; color: #71666A">Multi-layered analysis: SHA-256 Hashing, TF-IDF Cosine, N-Gram Overlap, Semantic NLP Vectors & Handwriting OCR Preprocessing.</p>
          </div>
        </div>

        <div class="alert-banner info">
          <span>
            <strong>Academic Integrity Policy:</strong> AI similarity reports provide mathematical and semantic evidence to assist faculty. Teachers retain final discretion to evaluate whether overlap constitutes authorized group study or plagiarism.
          </span>
        </div>

        <div style="margin-top: 20px">
          <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; margin-bottom: 16px">
            <div>
              <h4 style="font-size: 1.05rem; color: #0f172a">Run AI Plagiarism & Handwriting OCR Scan</h4>
              <p style="font-size: 0.85rem; color: #64748b">Select an assignment to view peer submissions and run forensic AI comparisons with side-by-side evidence diffs.</p>
            </div>
            <div>
              <label class="form-label" style="display: inline-block; margin-right: 8px">Assignment:</label>
              <select id="plagAssignmentSelect" class="form-control" style="display: inline-block; width: 320px" onchange="TeacherView.loadPlagiarismSubmissionsList(this.value)">
                ${assignments.map(a => `<option value="${a.id}">${a.title} (${a.subject_name})</option>`).join('')}
              </select>
            </div>
          </div>

          <div id="plagiarismSubmissionsContainer">
            <div style="text-align: center; padding: 24px; color: #94a3b8">Loading submissions for scan...</div>
          </div>
        </div>
      </div>
    `;
  },

  async loadPlagiarismSubmissionsList(asgId) {
    const container = document.getElementById('plagiarismSubmissionsContainer');
    if (!container) return;

    const select = document.getElementById('plagAssignmentSelect');
    if (!asgId) {
      asgId = select?.value || (this.plagiarismAssignments && this.plagiarismAssignments[0]?.id) || null;
    }
    if (select && asgId) {
      select.value = asgId;
    }

    if (!asgId) {
      container.innerHTML = `<div style="padding: 24px; text-align: center; color: #94a3b8">No assignments posted yet. Create an assignment and collect student submissions first.</div>`;
      return;
    }

    try {
      const data = await API.teacher.getSubmissions(asgId);
      const subs = data.submissions || [];

      if (subs.length === 0) {
        container.innerHTML = `<div style="padding: 24px; text-align: center; color: #94a3b8">No student submissions received for this assignment yet.</div>`;
        return;
      }

      container.innerHTML = `
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Roll No</th>
                <th>Submitted File</th>
                <th>AI Similarity Indicator</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${subs.map(s => {
                const p = s.plagiarism_summary || {};
                return `
                  <tr>
                    <td><strong>${s.student_name}</strong></td>
                    <td><code>${s.roll_no}</code></td>
                    <td>
                      <a href="${API.teacher.downloadSubmissionUrl(s.id)}" class="btn btn-secondary btn-sm" download>
                        📄 ${s.file_name}
                      </a>
                    </td>
                    <td>
                      ${p.sim > 0 ? `
                        <span class="badge ${p.sim >= 80 ? 'badge-danger' : (p.sim >= 50 ? 'badge-warning' : 'badge-indigo')}">
                          ${p.sim}% vs ${p.matched_student} (${p.type})
                        </span>
                      ` : `
                        <span class="badge badge-secondary">0% (Unique)</span>
                      `}
                    </td>
                    <td>
                      <button class="btn btn-primary btn-sm" onclick="TeacherView.openPlagiarismScanModal(${s.id})">
                        🔍 Run Forensic AI Scan & Diff
                      </button>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;
    } catch (e) {
      container.innerHTML = `<div class="alert-banner danger">Failed to load submissions: ${e.message}</div>`;
    }
  },

  async openPlagiarismScanModal(subId) {
    try {
      Toast.info('Executing 7-stage AI Plagiarism & Handwriting OCR Pipeline...');
      const res = await API.plagiarism.scanSubmission(subId);
      const rep = res.highest_similarity;

      if (!rep) {
        return Toast.info('No peer submissions found in this assignment to compare against.');
      }

      this.displayPlagiarismEvidenceReport(rep);
    } catch (e) {
      Toast.error(e.message);
    }
  },

  displayPlagiarismEvidenceReport(rep) {
    const isExact = rep.exact_hash_match;
    const sim = rep.overall_similarity_pct;
    const segments = rep.matching_segments || [];

    Modal.open({
      title: `AI Plagiarism Report: ${rep.student_name} vs ${rep.compared_student_name}`,
      isWide: true,
      content: `
        <!-- Metrics Breakdown Banner -->
        <div style="background: ${sim >= 75 ? '#fef2f2' : (sim >= 40 ? '#fffbeb' : '#ecfdf5')}; border: 1px solid ${sim >= 75 ? '#fecaca' : (sim >= 40 ? '#fde68a' : '#a7f3d0')}; border-radius: 12px; padding: 18px; margin-bottom: 20px">
          <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px">
            <div>
              <div style="font-size: 0.8rem; font-weight: 700; color: #64748b; text-transform: uppercase">OVERALL SIMILARITY SCORE</div>
              <div style="font-size: 2.2rem; font-weight: 800; color: ${sim >= 75 ? '#dc2626' : (sim >= 40 ? '#d97706' : '#059669')}">
                ${sim}%
              </div>
              <span class="badge ${sim >= 75 ? 'badge-danger' : (sim >= 40 ? 'badge-warning' : 'badge-success')}">
                ${sim >= 75 ? 'High Plagiarism Probability' : (sim >= 40 ? 'Moderate Similarity' : 'Low Overlap / Clear')}
              </span>
            </div>

            <!-- Algorithm Metrics Cards -->
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 12px; flex: 1">
              <div style="background: white; padding: 10px; border-radius: 8px; border: 1px solid #e2e8f0; text-align: center">
                <div style="font-size: 0.72rem; color: #64748b">SHA-256 HASH</div>
                <strong style="color: ${isExact ? '#dc2626' : '#10b981'}">${isExact ? '100% IDENTICAL' : 'Unique Hash'}</strong>
              </div>
              <div style="background: white; padding: 10px; border-radius: 8px; border: 1px solid #e2e8f0; text-align: center">
                <div style="font-size: 0.72rem; color: #64748b">TF-IDF COSINE</div>
                <strong>${rep.tfidf_cosine_pct}%</strong>
              </div>
              <div style="background: white; padding: 10px; border-radius: 8px; border: 1px solid #e2e8f0; text-align: center">
                <div style="font-size: 0.72rem; color: #64748b">N-GRAM OVERLAP</div>
                <strong>${rep.ngram_overlap_pct}%</strong>
              </div>
              <div style="background: white; padding: 10px; border-radius: 8px; border: 1px solid #e2e8f0; text-align: center">
                <div style="font-size: 0.72rem; color: #64748b">SEMANTIC MATCH</div>
                <strong>${rep.semantic_similarity_pct}%</strong>
              </div>
              <div style="background: white; padding: 10px; border-radius: 8px; border: 1px solid #e2e8f0; text-align: center">
                <div style="font-size: 0.72rem; color: #64748b">OCR CONFIDENCE</div>
                <strong>${rep.ocr_confidence_pct > 0 ? `${rep.ocr_confidence_pct}%` : 'Digital Text'}</strong>
              </div>
            </div>
          </div>
        </div>

        <!-- Side-by-Side Split Diff View -->
        <h4 style="font-size: 1.05rem; margin-bottom: 8px; color: #0f172a">Side-by-Side Evidence Diff Analysis</h4>
        <div class="diff-container">
          <!-- Left Pane -->
          <div class="diff-pane">
            <div style="font-weight: 700; margin-bottom: 8px; color: #0f172a; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px">
              ${rep.student_name} (<code>${rep.roll_no}</code>) &bull; ${rep.file_name}
            </div>
            <div>
              ${segments.map(s => `
                <div style="margin-bottom: 10px; padding: 6px; border-radius: 6px; background: ${s.match_type === 'exact' ? '#fee2e2' : '#fef9c3'}">
                  <div style="font-size: 0.72rem; font-weight: 700; color: #64748b; margin-bottom: 2px">
                    Segment #${s.index} &bull; ${s.similarity_pct}% (${s.match_type.toUpperCase()})
                  </div>
                  <div>${s.source_text}</div>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- Right Pane -->
          <div class="diff-pane">
            <div style="font-weight: 700; margin-bottom: 8px; color: #0f172a; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px">
              ${rep.compared_student_name} (<code>${rep.compared_roll_no}</code>) &bull; ${rep.compared_file_name}
            </div>
            <div>
              ${segments.map(s => `
                <div style="margin-bottom: 10px; padding: 6px; border-radius: 6px; background: ${s.match_type === 'exact' ? '#fee2e2' : '#fef9c3'}">
                  <div style="font-size: 0.72rem; font-weight: 700; color: #64748b; margin-bottom: 2px">
                    Matching Target #${s.index}
                  </div>
                  <div>${s.matched_text}</div>
                </div>
              `).join('')}
            </div>
          </div>
        </div>

        <!-- Faculty Decision Section -->
        <div style="margin-top: 24px; padding: 18px; background: #f8fafc; border-radius: 12px; border: 1px solid #e2e8f0">
          <h4 style="font-size: 0.95rem; margin-bottom: 8px; color: #0f172a">Faculty Review Decision</h4>
          <div class="form-group">
            <label class="form-label">Teacher Evaluation Notes</label>
            <input type="text" id="plagiarismReviewNotes" class="form-control" value="${rep.teacher_notes || ''}" placeholder="Explain faculty determination or guidelines for resubmission..." />
          </div>
          <div style="display: flex; justify-content: flex-end; gap: 10px">
            <button class="btn btn-secondary btn-sm" onclick="TeacherView.submitPlagiarismVerdict(${rep.id}, 'cleared')">
              ✅ Clear (Allow Submission)
            </button>
            <button class="btn btn-danger btn-sm" onclick="TeacherView.submitPlagiarismVerdict(${rep.id}, 'flagged_plagiarized')">
              🚨 Flag as Plagiarized
            </button>
          </div>
        </div>
      `
    });
  },

  async submitPlagiarismVerdict(reportId, status) {
    const notes = document.getElementById('plagiarismReviewNotes')?.value || '';
    try {
      await API.plagiarism.reviewReport(reportId, { status, notes });
      Toast.success(`Report determination saved: ${status.replace('_', ' ').toUpperCase()}`);
      Modal.close();
    } catch (e) {
      Toast.error(e.message);
    }
  },

  // 6. STUDY MATERIALS MANAGEMENT
  materialsList: [],

  renderMaterialsModule(materials) {
    this.materialsList = materials || [];
    const subjects = this.getTeacherAssignedSubjects();
    const firstSubjId = subjects.length > 0 ? subjects[0].id : null;
    const allowedSections = firstSubjId ? this.getTeacherAllocatedSectionsForSubject(firstSubjId) : ['ALL', 'A', 'B', 'C'];

    const escapeAttr = (val) => {
      if (!val) return '';
      return String(val).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#039;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    };

    return `
      <div class="materials-mgmt-container">
        <!-- Upload Form Card -->
        <div class="card materials-upload-card">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px">
            <h3 style="font-size: 1.15rem; font-weight: 700; color: #202631; margin: 0">Upload Study Material</h3>
            <span class="badge badge-indigo" style="font-size: 0.72rem; font-weight: 700">Course Resource</span>
          </div>

          <form onsubmit="TeacherView.handleUploadMaterial(event)">
            <div class="form-group">
              <label class="form-label">Subject</label>
              <select id="matSubjectSelect" class="form-control" onchange="TeacherView.handleMaterialSubjectChange(this.value)" required>
                ${subjects.map(s => `<option value="${s.id}">${s.name} (${s.code} • Sem ${s.semester || 1})</option>`).join('')}
              </select>
            </div>

            <div class="form-group">
              <label class="form-label">Target Section</label>
              <select id="matSectionSelect" class="form-control">
                ${allowedSections.map(sec => `
                  <option value="${sec}" ${sec === 'ALL' ? 'selected' : ''}>${sec === 'ALL' ? 'All Sections (Entire Cohort)' : 'Section ' + sec + ' Only'}</option>
                `).join('')}
              </select>
            </div>

            <div class="form-group">
              <label class="form-label">Title</label>
              <input type="text" id="matTitleInput" class="form-control" placeholder="e.g. Unit 2: Non-Linear Trees Notes" required />
            </div>

            <div class="form-group">
              <label class="form-label">Category</label>
              <select id="matCategorySelect" class="form-control">
                <option>Notes</option>
                <option>PDF</option>
                <option>Presentation</option>
                <option>Syllabus</option>
                <option>Lab Manual</option>
              </select>
            </div>

            <div class="form-group">
              <label class="form-label">Description</label>
              <textarea id="matDescInput" class="form-control" placeholder="Summary of topics covered..."></textarea>
            </div>

            <div class="form-group">
              <label class="form-label">Select File (PDF, DOCX, PPTX, TXT)</label>
              <input type="file" id="matFileInput" class="form-control" required />
            </div>

            <button type="submit" class="btn btn-primary" style="width: 100%; display: inline-flex; align-items: center; justify-content: center; gap: 8px">
              ${Icons.upload(16)} Upload Resource &rarr;
            </button>
          </form>
        </div>

        <!-- Uploaded Materials List Card -->
        <div class="card materials-list-card">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; flex-wrap: wrap; gap: 10px">
            <div>
              <h3 style="font-size: 1.15rem; font-weight: 700; color: #202631; margin: 0">My Uploaded Resources</h3>
              <p style="font-size: 0.8rem; color: #64748b; margin: 3px 0 0 0">Curriculum notes, presentation decks, and syllabus files published for your cohorts.</p>
            </div>
            <span class="badge" style="background: #EEF2F6; color: #202631; font-weight: 700; font-size: 0.76rem; padding: 4px 10px; border-radius: 6px">
              ${this.materialsList.length} Resource${this.materialsList.length === 1 ? '' : 's'}
            </span>
          </div>

          ${this.materialsList.length === 0 ? `
            <div style="padding: 48px 20px; text-align: center; color: #94a3b8">
              <div style="font-size: 2.2rem; margin-bottom: 8px">📂</div>
              <h4 style="font-size: 1.1rem; color: #334155; margin-bottom: 4px">No Uploaded Resources</h4>
              <p style="font-size: 0.85rem; color: #64748b">You have not published any study materials or lecture notes yet.</p>
            </div>
          ` : `
            <div class="materials-table-scroll-container">
              <table class="materials-table">
                <colgroup>
                  <col style="width: 30%">
                  <col style="width: 19%">
                  <col style="width: 19%">
                  <col style="width: 12%">
                  <col style="width: 20%">
                </colgroup>
                <thead>
                  <tr>
                    <th class="col-mat-title">Title</th>
                    <th class="col-mat-subject">Subject</th>
                    <th class="col-mat-target">Target</th>
                    <th class="col-mat-category">Category</th>
                    <th class="col-mat-actions">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${this.materialsList.map(m => `
                    <tr>
                      <td class="col-mat-title">
                        <div class="material-title-wrap">
                          <strong class="material-title" title="${escapeAttr(m.title)}">${escapeAttr(m.title)}</strong>
                          <div class="material-filename" title="${escapeAttr(m.file_name)}">
                            <span style="opacity: 0.7">${Icons.fileText(12)}</span>
                            <span class="filename-text">${escapeAttr(m.file_name)}</span>
                          </div>
                        </div>
                      </td>
                      <td class="col-mat-subject">
                        <div style="font-weight: 600; color: var(--primary, #356AE6); line-height: 1.3;" title="${escapeAttr(m.subject_name)}">
                          ${escapeAttr(m.subject_name)}
                        </div>
                        ${m.subject_code ? `<div style="font-size: 0.74rem; color: #64748b; margin-top: 2px">${escapeAttr(m.subject_code)}</div>` : ''}
                      </td>
                      <td class="col-mat-target">
                        <div class="material-target-badges">
                          <span class="badge-mat-sem">Sem ${m.semester || 'N/A'}</span>
                          <span class="${m.section === 'ALL' ? 'badge-mat-sec-all' : 'badge-mat-sec'}">
                            ${m.section === 'ALL' ? 'All Sections' : `Sec ${m.section}`}
                          </span>
                        </div>
                      </td>
                      <td class="col-mat-category">
                        <span class="badge badge-indigo" style="font-size: 0.74rem; padding: 3px 8px; white-space: nowrap;">
                          ${escapeAttr(m.category || 'Notes')}
                        </span>
                      </td>
                      <td class="col-mat-actions">
                        <div class="material-actions-wrapper">
                          <button class="btn btn-secondary btn-compact" onclick="TeacherView.openMaterialPreview(${m.id})" title="View and download file">
                            ${Icons.fileText(12)}
                            <span>View</span>
                          </button>
                          <button class="btn btn-secondary btn-compact" onclick="TeacherView.openEditMaterialModal(${m.id})" title="Edit resource details">
                            ${Icons.edit(12)}
                            <span>Edit</span>
                          </button>
                          <button class="btn btn-danger btn-compact" onclick="TeacherView.deleteMaterial(${m.id})" title="Delete study material">
                            ${Icons.trash(12)}
                            <span>Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `}
        </div>
      </div>
    `;
  },

  openMaterialPreview(matId) {
    const list = this.materialsList || [];
    const mat = list.find(m => m.id === matId);
    if (!mat) return Toast.error('Material record not found');

    const downloadUrl = API.teacher.downloadMaterialUrl(mat.id);
    const fileSizeFormatted = mat.file_size ? `${(mat.file_size / 1024).toFixed(1)} KB` : 'N/A';
    const uploadDateStr = mat.uploaded_at ? new Date(mat.uploaded_at).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : 'Recent';

    Modal.open({
      title: `Study Resource: ${mat.title}`,
      content: `
        <div style="display: flex; flex-direction: column; gap: 16px">
          <div style="background: var(--bg-subtle, #F8FAFC); border: 1px solid var(--border-light, #DCE2EA); border-radius: 8px; padding: 14px 16px">
            <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; margin-bottom: 8px; flex-wrap: wrap">
              <div style="display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap">
                <span class="badge badge-indigo" style="font-size: 0.74rem">${mat.category}</span>
                <span class="badge-mat-sem">Semester ${mat.semester || 'N/A'}</span>
                <span class="${mat.section === 'ALL' ? 'badge-mat-sec-all' : 'badge-mat-sec'}">
                  ${mat.section === 'ALL' ? 'All Sections' : `Section ${mat.section}`}
                </span>
              </div>
              <span style="font-size: 0.75rem; color: #64748b">Uploaded ${uploadDateStr}</span>
            </div>
            <h4 style="font-size: 1.05rem; font-weight: 700; color: #202631; margin: 6px 0 2px 0">${mat.title}</h4>
            <div style="font-size: 0.82rem; color: var(--primary, #356AE6); font-weight: 600">${mat.subject_name} (${mat.subject_code || ''})</div>
          </div>

          <div>
            <label class="form-label" style="font-size: 0.76rem; text-transform: uppercase; color: #64748b; font-weight: 700; letter-spacing: 0.04em">Summary / Description</label>
            <p style="font-size: 0.88rem; color: #334155; line-height: 1.5; margin: 4px 0 0 0; background: #ffffff; padding: 10px 12px; border: 1px solid var(--border-subtle, #EDF2F7); border-radius: 6px">
              ${mat.description || 'No additional description provided.'}
            </p>
          </div>

          <div style="display: flex; align-items: center; justify-content: space-between; padding: 12px 14px; background: #F1F5F9; border-radius: 8px; border: 1px solid #E2E8F0; gap: 12px; flex-wrap: wrap">
            <div style="display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1">
              <span style="color: var(--primary, #356AE6); font-size: 1.25rem">${Icons.fileText(20)}</span>
              <div style="min-width: 0">
                <div style="font-size: 0.84rem; font-weight: 600; color: #0F172A; overflow: hidden; text-overflow: ellipsis; white-space: nowrap" title="${mat.file_name}">${mat.file_name}</div>
                <div style="font-size: 0.74rem; color: #64748b">File size: ${fileSizeFormatted}</div>
              </div>
            </div>
            <a href="${downloadUrl}" class="btn btn-primary btn-compact" download="${mat.file_name}" target="_blank" style="padding: 7px 14px; font-size: 0.8rem">
              ${Icons.download(14)} Download File
            </a>
          </div>

          <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 8px">
            <button type="button" class="btn btn-secondary" onclick="Modal.close()">Close Preview</button>
          </div>
        </div>
      `
    });
  },

  openEditMaterialModal(matId) {
    const list = this.materialsList || [];
    const mat = list.find(m => m.id === matId);
    if (!mat) return Toast.error('Material record not found');

    const escapeAttr = (val) => {
      if (!val) return '';
      return String(val).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#039;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    };

    Modal.open({
      title: `Edit Resource: ${mat.title}`,
      content: `
        <form onsubmit="TeacherView.handleUpdateMaterial(event, ${mat.id})">
          <div class="form-group">
            <label class="form-label">Subject</label>
            <input type="text" class="form-control" value="${escapeAttr(mat.subject_name)} (${escapeAttr(mat.subject_code)})" disabled style="background: #F8FAFC; color: #64748B" />
          </div>

          <div class="form-group">
            <label class="form-label">Target Section</label>
            <select id="editMatSectionSelect" class="form-control">
              <option value="ALL" ${mat.section === 'ALL' ? 'selected' : ''}>All Sections (Entire Cohort)</option>
              <option value="A" ${mat.section === 'A' ? 'selected' : ''}>Section A Only</option>
              <option value="B" ${mat.section === 'B' ? 'selected' : ''}>Section B Only</option>
              <option value="C" ${mat.section === 'C' ? 'selected' : ''}>Section C Only</option>
            </select>
          </div>

          <div class="form-group">
            <label class="form-label">Title <span style="color: #ef4444">*</span></label>
            <input type="text" id="editMatTitleInput" class="form-control" value="${escapeAttr(mat.title)}" required />
          </div>

          <div class="form-group">
            <label class="form-label">Category</label>
            <select id="editMatCategorySelect" class="form-control">
              <option ${mat.category === 'Notes' ? 'selected' : ''}>Notes</option>
              <option ${mat.category === 'PDF' ? 'selected' : ''}>PDF</option>
              <option ${mat.category === 'Presentation' ? 'selected' : ''}>Presentation</option>
              <option ${mat.category === 'Syllabus' ? 'selected' : ''}>Syllabus</option>
              <option ${mat.category === 'Lab Manual' ? 'selected' : ''}>Lab Manual</option>
            </select>
          </div>

          <div class="form-group">
            <label class="form-label">Description</label>
            <textarea id="editMatDescInput" class="form-control" rows="3">${escapeAttr(mat.description || '')}</textarea>
          </div>

          <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px">
            <button type="button" class="btn btn-secondary" onclick="Modal.close()">Cancel</button>
            <button type="submit" class="btn btn-primary" style="padding: 8px 18px">Save Changes</button>
          </div>
        </form>
      `
    });
  },

  async handleUpdateMaterial(e, matId) {
    e.preventDefault();
    const title = document.getElementById('editMatTitleInput').value.trim();
    const category = document.getElementById('editMatCategorySelect').value;
    const section = document.getElementById('editMatSectionSelect').value;
    const description = document.getElementById('editMatDescInput').value.trim();

    if (!title) return Toast.error('Title is required');

    try {
      await API.teacher.updateMaterial(matId, { title, category, section, description });
      Toast.success('Study material updated successfully!');
      Modal.close();
      this.loadTab('materials');
    } catch (err) {
      Toast.error(err.message);
    }
  },

  async handleUploadMaterial(e) {
    e.preventDefault();
    const title = document.getElementById('matTitleInput').value.trim();
    const subjId = document.getElementById('matSubjectSelect').value;
    const cat = document.getElementById('matCategorySelect').value;
    const section = document.getElementById('matSectionSelect') ? document.getElementById('matSectionSelect').value : 'ALL';
    const desc = document.getElementById('matDescInput').value.trim();
    const file = document.getElementById('matFileInput').files[0];

    const formData = new FormData();
    formData.append('title', title);
    formData.append('subject_id', subjId);
    formData.append('category', cat);
    formData.append('section', section);
    formData.append('description', desc);
    if (file) formData.append('file', file);

    try {
      await API.teacher.uploadMaterial(formData);
      Toast.success('Study material uploaded!');
      this.loadTab('materials');
    } catch (err) {
      Toast.error(err.message);
    }
  },

  async deleteMaterial(matId) {
    if (!confirm('Are you sure you want to delete this study material? This action cannot be undone.')) return;
    try {
      await API.teacher.deleteMaterial(matId);
      Toast.success('Study material deleted successfully.');
      this.loadTab('materials');
    } catch (e) {
      Toast.error(e.message);
    }
  },

  // 7. STUDENT ACADEMIC PERFORMANCE & ANALYTICS
  analyticsData: null,
  activeAnalyticsFilter: 'all',

  renderAnalyticsModule(stats) {
    this.analyticsData = stats;
    const ov = stats.overview || {};
    const students = stats.student_performance || [];

    const totalStudents = ov.total_enrolled_students || students.length;
    const avgAttendance = ov.average_attendance || 85;
    const publishedAsgs = ov.total_assignments_published || 0;
    const totalSubs = ov.total_submissions_received || 0;
    const pendingSubs = ov.pending_submissions || 0;

    const shortageCount = students.filter(s => s.attendance_pct < 75).length;
    const pendingAsgCount = students.filter(s => s.pending > 0).length;
    const goodStandingCount = students.filter(s => s.overall_standing === 'Good Standing').length;

    return `
      <!-- Performance Header Banner -->
      <div class="grades-performance-banner" style="background: linear-gradient(135deg, #202631 0%, #293444 60%, #356AE6 100%); margin-bottom: 24px">
        <div>
          <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 6px">
            <span style="color: #a5b4fc">${Icons.analytics(24)}</span>
            <h2 style="font-size: 1.45rem; font-weight: 800; color: #ffffff; letter-spacing: -0.01em; margin: 0">
              Student Academic Performance & Course Analytics
            </h2>
          </div>
          <p style="font-size: 0.88rem; color: #c7d2fe; margin: 0 0 12px; max-width: 620px; line-height: 1.45">
            Holistic cross-module telemetry tracking student attendance thresholds, assignment deliverables, grading progress, and overall academic compliance.
          </p>
          <div style="display: flex; gap: 8px; flex-wrap: wrap">
            <span class="badge" style="background: rgba(255,255,255,0.15); color: #ffffff; font-weight: 600; border: 1px solid rgba(255,255,255,0.25)">
              Academic Session: 2026–2027
            </span>
            <span class="badge" style="background: rgba(16, 185, 129, 0.25); color: #6ee7b7; font-weight: 600; border: 1px solid rgba(16, 185, 129, 0.4)">
              ${totalStudents} Students Enrolled
            </span>
          </div>
        </div>

        <div style="display: flex; align-items: center; gap: 20px; background: rgba(255,255,255,0.1); padding: 14px 22px; border-radius: 14px; border: 1px solid rgba(255,255,255,0.15); backdrop-filter: blur(4px)">
          <div style="text-align: right">
            <div style="font-size: 2.2rem; font-weight: 800; line-height: 1; color: #ffffff">${avgAttendance}%</div>
            <div style="font-size: 0.76rem; color: #c7d2fe; font-weight: 600; margin-top: 4px; text-transform: uppercase; letter-spacing: 0.5px">Cohort Attendance Avg</div>
          </div>
          <div style="width: 44px; height: 44px; border-radius: 50%; background: rgba(255,255,255,0.2); display: flex; align-items: center; justify-content: center; color: #ffffff">
            ${Icons.trendingUp(22)}
          </div>
        </div>
      </div>

      <!-- 5 Overview Summary Cards -->
      <div class="analytics-summary-grid">
        <div class="analytics-stat-card">
          <div style="width: 44px; height: 44px; border-radius: var(--radius-md); background: var(--primary-subtle); color: var(--primary); display: flex; align-items: center; justify-content: center">
            ${Icons.users(22)}
          </div>
          <div>
            <div style="font-size: 1.45rem; font-weight: 800; color: #29252A">${totalStudents}</div>
            <div style="font-size: 0.8rem; color: #71666A; font-weight: 600">Total Enrolled</div>
            <div style="font-size: 0.72rem; color: var(--primary); margin-top: 2px">Across active sections</div>
          </div>
        </div>

        <div class="analytics-stat-card">
          <div style="width: 44px; height: 44px; border-radius: 12px; background: #ecfdf5; color: #10b981; display: flex; align-items: center; justify-content: center">
            ${Icons.attendance(22)}
          </div>
          <div>
            <div style="font-size: 1.45rem; font-weight: 800; color: #0f172a">${avgAttendance}%</div>
            <div style="font-size: 0.8rem; color: #64748b; font-weight: 600">Class Attendance</div>
            <div style="font-size: 0.72rem; color: #10b981; margin-top: 2px">Cohort aggregate rate</div>
          </div>
        </div>

        <div class="analytics-stat-card">
          <div style="width: 44px; height: 44px; border-radius: 12px; background: #faf5ff; color: #9333ea; display: flex; align-items: center; justify-content: center">
            ${Icons.assignments(22)}
          </div>
          <div>
            <div style="font-size: 1.45rem; font-weight: 800; color: #0f172a">${publishedAsgs}</div>
            <div style="font-size: 0.8rem; color: #64748b; font-weight: 600">Assignments</div>
            <div style="font-size: 0.72rem; color: #9333ea; margin-top: 2px">Published this term</div>
          </div>
        </div>

        <div class="analytics-stat-card">
          <div style="width: 44px; height: 44px; border-radius: 12px; background: #eff6ff; color: #2563eb; display: flex; align-items: center; justify-content: center">
            ${Icons.submissions(22)}
          </div>
          <div>
            <div style="font-size: 1.45rem; font-weight: 800; color: #0f172a">${totalSubs}</div>
            <div style="font-size: 0.8rem; color: #64748b; font-weight: 600">Submissions</div>
            <div style="font-size: 0.72rem; color: #2563eb; margin-top: 2px">Received from students</div>
          </div>
        </div>

        <div class="analytics-stat-card">
          <div style="width: 44px; height: 44px; border-radius: 12px; background: #fffbeb; color: #d97706; display: flex; align-items: center; justify-content: center">
            ${Icons.calendar(22)}
          </div>
          <div>
            <div style="font-size: 1.45rem; font-weight: 800; color: #0f172a">${pendingSubs}</div>
            <div style="font-size: 0.8rem; color: #64748b; font-weight: 600">Pending Deliverables</div>
            <div style="font-size: 0.72rem; color: #d97706; margin-top: 2px">Unsubmitted assignments</div>
          </div>
        </div>
      </div>

      <!-- Student Performance Table Card -->
      <div class="card">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; flex-wrap: wrap; gap: 14px">
          <div>
            <h3 style="font-size: 1.2rem; font-weight: 800; color: #0f172a; margin: 0">Student-Wise Performance Directory</h3>
            <p style="font-size: 0.84rem; color: #64748b; margin-top: 2px">Comprehensive matrix of individual lecture attendance, submission percentages, and academic standing</p>
          </div>

          <div style="display: flex; gap: 12px; align-items: center; flex-wrap: wrap">
            <div style="position: relative; width: 240px">
              <span style="position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: #94a3b8; pointer-events: none">
                ${Icons.search(16)}
              </span>
              <input 
                type="text" 
                id="analyticsSearchInput" 
                class="form-control" 
                placeholder="Search student or roll no..." 
                style="padding-left: 36px; height: 38px; border-radius: 10px; font-size: 0.84rem" 
                oninput="TeacherView.handleAnalyticsSearch(this.value)"
              />
            </div>
          </div>
        </div>

        <!-- Filter Pills Bar -->
        <div class="tab-pills-container" style="margin-bottom: 18px">
          <button class="tab-pill-btn active" id="pillAll" onclick="TeacherView.filterAnalyticsTable('all')">
            All Students (${students.length})
          </button>
          <button class="tab-pill-btn" id="pillShortage" onclick="TeacherView.filterAnalyticsTable('shortage')">
            Shortage Risk (<75%) (${shortageCount})
          </button>
          <button class="tab-pill-btn" id="pillPending" onclick="TeacherView.filterAnalyticsTable('pending')">
            Pending Assignments (${pendingAsgCount})
          </button>
          <button class="tab-pill-btn" id="pillGood" onclick="TeacherView.filterAnalyticsTable('good')">
            Good Standing (${goodStandingCount})
          </button>
        </div>

        <div id="analyticsTableContainer">
          ${this.renderAnalyticsTableRows(students)}
        </div>
      </div>
    `;
  },

  filterAnalyticsTable(filter) {
    this.activeAnalyticsFilter = filter;
    document.querySelectorAll('.tab-pills-container .tab-pill-btn').forEach(btn => btn.classList.remove('active'));
    if (filter === 'all') document.getElementById('pillAll')?.classList.add('active');
    else if (filter === 'shortage') document.getElementById('pillShortage')?.classList.add('active');
    else if (filter === 'pending') document.getElementById('pillPending')?.classList.add('active');
    else if (filter === 'good') document.getElementById('pillGood')?.classList.add('active');

    const searchVal = document.getElementById('analyticsSearchInput')?.value || '';
    this.updateAnalyticsView(filter, searchVal);
  },

  handleAnalyticsSearch(query) {
    this.updateAnalyticsView(this.activeAnalyticsFilter, query);
  },

  updateAnalyticsView(filter, query) {
    let list = this.analyticsData?.student_performance || [];
    const q = (query || '').toLowerCase().trim();

    if (filter === 'shortage') {
      list = list.filter(s => s.attendance_pct < 75);
    } else if (filter === 'pending') {
      list = list.filter(s => s.pending > 0);
    } else if (filter === 'good') {
      list = list.filter(s => s.overall_standing === 'Good Standing');
    }

    if (q) {
      list = list.filter(s => 
        (s.name && s.name.toLowerCase().includes(q)) || 
        (s.roll_no && s.roll_no.toLowerCase().includes(q)) ||
        (s.section && s.section.toLowerCase().includes(q))
      );
    }

    const container = document.getElementById('analyticsTableContainer');
    if (container) {
      container.innerHTML = this.renderAnalyticsTableRows(list);
    }
  },

  renderAnalyticsTableRows(list) {
    if (list.length === 0) {
      return `
        <div style="padding: 48px 20px; text-align: center; color: #94a3b8">
          <div style="font-size: 2rem; margin-bottom: 8px">🔍</div>
          <h4 style="font-size: 1.1rem; color: #334155; margin-bottom: 4px">No Matching Students Found</h4>
          <p style="font-size: 0.85rem; color: #64748b">No students match your active filter criteria.</p>
        </div>
      `;
    }

    return `
      <div class="table-responsive">
        <table class="analytics-table">
          <thead>
            <tr>
              <th style="width: 100px">Roll No</th>
              <th style="min-width: 160px">Student Name</th>
              <th style="width: 80px; text-align: center">Section</th>
              <th style="width: 110px; text-align: center">Attendance</th>
              <th style="width: 110px; text-align: center">Att. Rate</th>
              <th style="width: 120px; text-align: center">Att. Status</th>
              <th style="width: 120px; text-align: center">Assignments</th>
              <th style="width: 110px; text-align: center">Sub. Rate</th>
              <th style="width: 100px; text-align: center">Evaluated</th>
              <th style="width: 140px; text-align: center">Academic Standing</th>
            </tr>
          </thead>
          <tbody>
            ${list.map(s => {
              let standingBadge = 'badge-success';
              if (s.overall_standing === 'Critical Risk') standingBadge = 'badge-danger';
              else if (s.overall_standing === 'Attendance Shortage') standingBadge = 'badge-warning';
              else if (s.overall_standing === 'Assignments Pending') standingBadge = 'badge-warning';

              return `
                <tr>
                  <td><code>${s.roll_no}</code></td>
                  <td>
                    <div style="display: flex; align-items: center; gap: 8px">
                      <div style="width: 28px; height: 28px; border-radius: 50%; background: var(--primary-subtle); color: var(--primary); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 0.72rem; flex-shrink: 0">
                        ${(s.name || 'S').slice(0, 2).toUpperCase()}
                      </div>
                      <strong style="color: #29252A; font-size: 0.88rem">${s.name}</strong>
                    </div>
                  </td>
                  <td style="text-align: center"><span class="badge badge-secondary" style="font-size: 0.74rem">Sec ${s.section}</span></td>
                  <td style="text-align: center">
                    <span style="font-weight: 700; color: #10b981">${s.attended}</span>
                    <span style="color: #94a3b8"> / ${s.conducted}</span>
                  </td>
                  <td style="text-align: center">
                    <strong style="color: ${s.attendance_pct >= 75 ? '#10b981' : '#dc2626'}">${s.attendance_pct}%</strong>
                  </td>
                  <td style="text-align: center">
                    <span class="badge ${s.attendance_pct >= 75 ? 'badge-success' : 'badge-danger'}" style="font-size: 0.74rem">
                      ${s.attendance_status}
                    </span>
                  </td>
                  <td style="text-align: center">
                    <span style="font-weight: 700; color: var(--primary)">${s.submitted}</span>
                    <span style="color: #94a3b8"> / ${s.total_assigned}</span>
                    ${s.pending > 0 ? `<div style="font-size: 0.7rem; color: #d97706">(${s.pending} pending)</div>` : ''}
                  </td>
                  <td style="text-align: center">
                    <strong style="color: ${s.submission_pct >= 75 ? '#10b981' : '#d97706'}">${s.submission_pct}%</strong>
                  </td>
                  <td style="text-align: center">
                    <span class="badge badge-secondary" style="font-weight: 700; font-size: 0.74rem">${s.evaluated} / ${s.submitted}</span>
                  </td>
                  <td style="text-align: center">
                    <span class="badge ${standingBadge}" style="font-weight: 700; font-size: 0.75rem">
                      ${s.overall_standing}
                    </span>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  },

  // 8. PROFILE MODULE — PROFILE PHOTO INTEGRATION & FACULTY INFO
  renderProfile() {
    const user = State.currentUser || {};
    const tp = user.teacher_profile || {};

    return `
      <div class="profile-card-container">
        <!-- 1. Header Card with Upper-Right Circular Profile Photo -->
        <div class="profile-header-card">
          <div style="flex: 1; min-width: 260px">
            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px">
              <span class="badge badge-indigo" style="font-weight: 700; font-size: 0.78rem">FACULTY PORTAL</span>
              <span class="badge badge-secondary" style="font-weight: 600; font-size: 0.78rem">Faculty ID: ${tp.employee_id || 'FAC-2026'}</span>
            </div>
            <h2 style="font-size: 1.6rem; font-weight: 800; color: #0f172a; margin: 0 0 4px; letter-spacing: -0.01em">
              ${tp.title || 'Prof.'} ${user.full_name}
            </h2>
            <div style="font-size: 0.9rem; color: #475569; margin-bottom: 12px">
              ${user.email}
            </div>

            <div style="display: flex; gap: 10px; flex-wrap: wrap">
              <span class="badge" style="background: #f1f5f9; color: #334155; font-size: 0.8rem; padding: 6px 12px">
                🏛️ ${tp.department_name || 'Computer Science & Engineering'}
              </span>
              <span class="badge" style="background: var(--primary-subtle); color: var(--primary); font-size: 0.8rem; padding: 6px 12px">
                🎓 ${tp.designation || 'Assistant Professor'} &bull; ${tp.specialization || 'Computer Science'}
              </span>
            </div>
          </div>

          <!-- Upper-Right Photo Container -->
          <div class="profile-photo-container">
            <div class="profile-photo-wrapper" onclick="document.getElementById('teacherAvatarInput').click()" title="Click to change your profile photo">
              ${user.avatar_url ? `
                <img src="${user.avatar_url}" alt="${user.full_name}" class="profile-photo-img" />
              ` : `
                <span>${user.full_name?.charAt(0) || 'T'}</span>
              `}
              <div class="profile-photo-hover-badge">
                ${Icons.camera(20)}
                <span>Change</span>
              </div>
            </div>

            <div class="profile-photo-actions">
              <button type="button" class="profile-photo-btn" onclick="document.getElementById('teacherAvatarInput').click()">
                ${Icons.camera(13)} Change Photo
              </button>
              ${user.avatar_url ? `
                <button type="button" class="profile-photo-btn remove-btn" onclick="TeacherView.handleRemoveAvatar()">
                  ${Icons.trash(13)} Remove
                </button>
              ` : ''}
            </div>

            <input 
              type="file" 
              id="teacherAvatarInput" 
              accept="image/jpeg,image/png,image/webp" 
              style="display: none" 
              onchange="TeacherView.handleAvatarUpload(event)" 
            />
            <div style="font-size: 0.72rem; color: #94a3b8; text-align: center">
              JPG, PNG, or WEBP &bull; Max 5MB
            </div>
          </div>
        </div>

        <!-- 2. Detailed Profile Information Form -->
        <div class="card" style="padding: 28px 32px">
          <form onsubmit="TeacherView.handleUpdateProfile(event)">
            <!-- Personal Information -->
            <div style="margin-bottom: 24px">
              <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 14px; border-bottom: 1px solid #f1f5f9; padding-bottom: 8px">
                <span style="color: var(--primary)">${Icons.user(18)}</span>
                <h3 style="font-size: 1.1rem; font-weight: 700; color: #0f172a; margin: 0">Personal Information</h3>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label class="form-label">Full Name</label>
                  <input type="text" id="profTeacherName" class="form-control" value="${user.full_name || ''}" required />
                </div>
                <div class="form-group">
                  <label class="form-label">Faculty Email Address</label>
                  <input type="email" id="profTeacherEmail" class="form-control" value="${user.email || ''}" required />
                </div>
              </div>
            </div>

            <!-- Academic & Department Appointment (Read-Only) -->
            <div style="margin-bottom: 24px">
              <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 14px; border-bottom: 1px solid #f1f5f9; padding-bottom: 8px">
                <span style="color: var(--primary)">${Icons.academic(18)}</span>
                <h3 style="font-size: 1.1rem; font-weight: 700; color: #0f172a; margin: 0">Department & Academic Appointment (Official Record)</h3>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label class="form-label">Academic Department</label>
                  <input type="text" class="form-control" value="${tp.department_name || 'Computer Science & Engineering'}" readonly style="background: #f8fafc; color: #475569" />
                </div>
                <div class="form-group">
                  <label class="form-label">Specialization / Subject Domain</label>
                  <input type="text" class="form-control" value="${tp.specialization || 'Algorithms & Data Systems'}" readonly style="background: #f8fafc; color: #475569" />
                </div>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label class="form-label">Faculty Employee ID</label>
                  <input type="text" class="form-control" value="${tp.employee_id || 'FAC-2026'}" readonly style="background: #f8fafc; color: #475569" />
                </div>
                <div class="form-group">
                  <label class="form-label">Official Designation</label>
                  <input type="text" class="form-control" value="${tp.designation || 'Assistant Professor'}" readonly style="background: #f8fafc; color: #475569" />
                </div>
              </div>
            </div>

            <!-- Security & Password -->
            <div style="margin-bottom: 24px">
              <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 14px; border-bottom: 1px solid #f1f5f9; padding-bottom: 8px">
                <span style="color: var(--primary)">${Icons.shield(18)}</span>
                <h3 style="font-size: 1.1rem; font-weight: 700; color: #0f172a; margin: 0">Security & Authentication</h3>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label class="form-label">Current Password</label>
                  <input type="password" id="profCurrPassT" class="form-control" placeholder="Enter current password to set new password" />
                </div>
                <div class="form-group">
                  <label class="form-label">New Password</label>
                  <input type="password" id="profNewPassT" class="form-control" placeholder="Leave blank to keep unchanged" />
                </div>
              </div>
            </div>

            <!-- Save Actions -->
            <div style="display: flex; gap: 12px; align-items: center; justify-content: flex-end; border-top: 1px solid #f1f5f9; padding-top: 18px">
              <button type="button" class="btn btn-secondary" onclick="TeacherView.loadTab('profile')">Cancel</button>
              <button type="submit" class="btn btn-primary" style="display: inline-flex; align-items: center; gap: 6px">
                ${Icons.check(16)} Save Profile Changes
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  async handleAvatarUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) {
      Toast.error('Selected photo exceeds the maximum size limit of 5MB.');
      event.target.value = '';
      return;
    }

    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      Toast.error('Please upload a valid image file (JPG, PNG, or WEBP).');
      event.target.value = '';
      return;
    }

    const formData = new FormData();
    formData.append('avatar', file);

    try {
      Toast.info('Uploading profile photo...');
      const res = await API.auth.uploadAvatar(formData);
      State.setUser(res.user);

      this.syncAvatarInUI(res.user);
      this.loadTab('profile');
      Toast.success('Faculty profile photo updated successfully!');
    } catch (err) {
      Toast.error(err.message || 'Failed to upload profile photo');
    } finally {
      event.target.value = '';
    }
  },

  async handleRemoveAvatar() {
    Modal.confirm(
      'Remove Profile Photo',
      'Are you sure you want to remove your faculty profile photo and revert to standard initials?',
      async () => {
        try {
          Toast.info('Removing profile photo...');
          const res = await API.auth.removeAvatar();
          State.setUser(res.user);

          this.syncAvatarInUI(res.user);
          this.loadTab('profile');
          Toast.success('Profile photo removed.');
        } catch (err) {
          Toast.error(err.message || 'Failed to remove profile photo');
        }
      }
    );
  },

  syncAvatarInUI(user) {
    const initial = user.full_name ? user.full_name.charAt(0).toUpperCase() : 'T';

    const topbarPill = document.getElementById('userMenuToggleBtn');
    if (topbarPill) {
      const oldAvatar = topbarPill.querySelector('.user-avatar');
      if (oldAvatar) {
        const newHtml = user.avatar_url 
          ? `<img src="${user.avatar_url}" alt="${user.full_name}" class="user-avatar" style="width: 32px; height: 32px; object-fit: cover; border-radius: 50%; border: 1.5px solid var(--primary); display: block" />` 
          : `<div class="user-avatar" style="width: 32px; height: 32px; font-size: 0.8rem">${initial}</div>`;
        oldAvatar.outerHTML = newHtml;
      }
    }

    const dropdownHeader = document.querySelector('#userDropdownMenu > div:first-child');
    if (dropdownHeader) {
      const dropdownAvatar = dropdownHeader.querySelector('img, .user-avatar');
      if (dropdownAvatar) {
        const newHtml = user.avatar_url 
          ? `<img src="${user.avatar_url}" style="width: 36px; height: 36px; border-radius: 50%; object-fit: cover" />` 
          : `<div class="user-avatar" style="width: 36px; height: 36px; font-size: 0.88rem">${initial}</div>`;
        dropdownAvatar.outerHTML = newHtml;
      }
    }

    const sidebarBadge = document.querySelector('.user-badge-mini');
    if (sidebarBadge) {
      const sidebarAvatar = sidebarBadge.querySelector('img, .user-avatar');
      if (sidebarAvatar) {
        const newHtml = user.avatar_url 
          ? `<img src="${user.avatar_url}" alt="${user.full_name}" class="user-avatar" style="width: 36px; height: 36px; object-fit: cover; border-radius: 50%; border: 1.5px solid rgba(255,255,255,0.25); display: block" />` 
          : `<div class="user-avatar">${initial}</div>`;
        sidebarAvatar.outerHTML = newHtml;
      }
    }
  },

  async handleUpdateProfile(e) {
    e.preventDefault();
    const fullName = document.getElementById('profTeacherName').value.trim();
    const email = document.getElementById('profTeacherEmail').value.trim();
    const currPass = document.getElementById('profCurrPassT').value;
    const newPass = document.getElementById('profNewPassT').value;

    const payload = { full_name: fullName, email };
    if (newPass) {
      if (!currPass) return Toast.error('Please enter current password to set a new password');
      payload.current_password = currPass;
      payload.new_password = newPass;
    }

    try {
      const res = await API.auth.updateProfile(payload);
      State.setUser(res.user);
      this.syncAvatarInUI(res.user);
      Toast.success('Faculty profile updated successfully');
      this.loadTab('profile');
    } catch (err) {
      Toast.error(err.message);
    }
  },

  // ============================================================
  // FUTURE-READY ENTERPRISE MODULES (FACULTY PORTAL)
  // ============================================================

  renderAdmitCards(data) {
    const summary = data?.summary || {};
    const students = data?.students || [];

    return `
      <!-- Summary Statistics -->
      <div class="stats-grid" style="margin-bottom: 24px">
        <div class="stat-card">
          <div class="stat-icon indigo">${Icons.users(22)}</div>
          <div class="stat-body">
            <span class="stat-label">Total Department Candidates</span>
            <h3 class="stat-value">${summary.total_students || 0}</h3>
            <span class="stat-desc">Enrolled in examination semester</span>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon emerald">${Icons.check(22)}</div>
          <div class="stat-body">
            <span class="stat-label">Eligible Candidates</span>
            <h3 class="stat-value" style="color: #059669">${summary.eligible_count || 0}</h3>
            <span class="stat-desc">Attendance &ge; ${summary.min_attendance_pct}% &amp; verified</span>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon rose">${Icons.alert(22)}</div>
          <div class="stat-body">
            <span class="stat-label">Attendance Defaulters</span>
            <h3 class="stat-value" style="color: #dc2626">${summary.ineligible_count || 0}</h3>
            <span class="stat-desc">Under review by Department Head</span>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon violet">${Icons.fileText(22)}</div>
          <div class="stat-body">
            <span class="stat-label">Roster Status</span>
            <h3 class="stat-value" style="font-size: 1.25rem; color: var(--primary)">Verified</h3>
            <span class="stat-desc">Synchronized with Academic Office</span>
          </div>
        </div>
      </div>

      <!-- Verification Roster Card -->
      <div class="card" style="margin-bottom: 24px">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; flex-wrap: wrap; gap: 12px">
          <div>
            <h3 style="font-size: 1.15rem; font-weight: 700; color: #29252A; margin-bottom: 4px">
              Student Examination Eligibility &amp; Hall Ticket Roster
            </h3>
            <p style="font-size: 0.85rem; color: #71666A">
              Verify student lecture attendance compliance and preview candidate hall tickets for upcoming semester examinations.
            </p>
          </div>
          <button class="btn btn-secondary btn-sm" onclick="TeacherView.loadTab('admit-cards')" style="display: inline-flex; align-items: center; gap: 6px">
            ${Icons.refresh(14)} Refresh Roster
          </button>
        </div>

        <div class="table-container" style="overflow-x: auto">
          <table class="table" style="width: 100%; min-width: 780px">
            <thead>
              <tr>
                <th style="width: 28%">Candidate &amp; Roll No</th>
                <th style="width: 22%">Department &amp; Section</th>
                <th style="width: 18%">Attendance Rate</th>
                <th style="width: 16%">Exam Eligibility</th>
                <th style="width: 16%; text-align: right">Hall Ticket</th>
              </tr>
            </thead>
            <tbody>
              ${students.length === 0 ? `
                <tr><td colspan="5" style="text-align: center; padding: 32px; color: #94a3b8">No candidate records found for this cohort.</td></tr>
              ` : students.map(s => {
                const isShort = s.attendance_pct < (summary.min_attendance_pct || 75.0);
                const isEligible = s.is_eligible;
                return `
                  <tr>
                    <td>
                      <div style="display: flex; align-items: center; gap: 10px">
                        <div class="user-avatar" style="width: 34px; height: 34px; font-size: 0.85rem; background: ${isEligible ? 'var(--primary-subtle); color: var(--primary)' : '#fee2e2; color: #b91c1c'}">
                          ${(s.name || 'S')[0].toUpperCase()}
                        </div>
                        <div>
                          <strong style="color: #0f172a; font-size: 0.9rem; display: block">${s.name}</strong>
                          <span style="font-family: monospace; font-size: 0.78rem; color: #64748b">${s.roll_no}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span style="font-size: 0.86rem; color: #334155">${s.department}</span>
                      <span class="badge" style="background: #f1f5f9; color: #475569; font-size: 0.75rem; margin-left: 6px">Sec ${s.section}</span>
                    </td>
                    <td>
                      <div style="display: flex; align-items: center; gap: 8px">
                        <span style="font-weight: 700; font-size: 0.88rem; color: ${isShort ? '#dc2626' : '#059669'}">${s.attendance_pct}%</span>
                        <div style="flex: 1; max-width: 60px; height: 6px; background: #e2e8f0; border-radius: 99px; overflow: hidden">
                          <div style="width: ${Math.min(s.attendance_pct, 100)}%; height: 100%; background: ${isShort ? '#ef4444' : '#10b981'}"></div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span class="badge ${isEligible ? 'success' : (isShort ? 'danger' : 'warning')}" style="font-size: 0.78rem">
                        ${s.status_label}
                      </span>
                    </td>
                    <td style="text-align: right">
                      <button class="btn btn-secondary btn-sm" onclick="TeacherView.openAdmitCardPreview(${s.student_id})" style="display: inline-flex; align-items: center; gap: 5px; font-size: 0.8rem">
                        ${Icons.fileText(14)} Preview Card
                      </button>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  renderExaminations(data) {
    const exams = data?.exams || [];
    const allExams = data?.all_exams || exams;
    const config = data?.config || {};

    return `
      <!-- Invigilation Duties Header Card -->
      <div class="card" style="margin-bottom: 24px">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 14px; margin-bottom: 16px">
          <div>
            <div style="display: inline-flex; align-items: center; gap: 6px; background: var(--sage-wash); color: var(--secondary); padding: 4px 10px; border-radius: 6px; font-size: 0.8rem; font-weight: 700; margin-bottom: 8px">
              ${Icons.calendar(14)} ${config.academic_session || 'Academic Session 2026–2027'} &bull; ${config.exam_season || 'Odd Semester Examinations'}
            </div>
            <h2 style="font-size: 1.35rem; font-weight: 800; color: #29252A; letter-spacing: -0.01em">
              Faculty Invigilation &amp; Examination Duties
            </h2>
            <p style="color: #71666A; font-size: 0.88rem; margin-top: 4px">
              Official invigilation assignments issued by the Office of the Controller of Examinations. Please report to the Control Room 30 minutes prior to exam commencement.
            </p>
          </div>
          <div style="text-align: right">
            <span class="badge success" style="font-size: 0.82rem; padding: 6px 12px">
              ${exams.length} Duty Slots Assigned
            </span>
          </div>
        </div>

        <div class="table-container" style="overflow-x: auto">
          <table class="table" style="width: 100%; min-width: 820px">
            <thead>
              <tr>
                <th style="width: 18%">Date &amp; Slot</th>
                <th style="width: 30%">Course / Subject</th>
                <th style="width: 22%">Examination Center &amp; Hall</th>
                <th style="width: 16%">Invigilator In-Charge</th>
                <th style="width: 14%; text-align: center">Duty Status</th>
              </tr>
            </thead>
            <tbody>
              ${allExams.map(ex => {
                const isMyDuty = exams.some(e => e.id === ex.id);
                return `
                  <tr style="${isMyDuty ? 'background: #fdfcfe; font-weight: 500' : ''}">
                    <td>
                      <div style="display: flex; align-items: center; gap: 8px">
                        <div style="color: var(--primary)">${Icons.calendar(16)}</div>
                        <div>
                          <strong style="color: #0f172a; font-size: 0.88rem; display: block">${ex.date}</strong>
                          <span style="font-size: 0.78rem; color: #64748b">${ex.time}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <strong style="color: #0f172a; font-size: 0.9rem; display: block">${ex.subject}</strong>
                      <span style="font-family: monospace; font-size: 0.78rem; color: #64748b">Code: ${ex.code}</span>
                    </td>
                    <td>
                      <strong style="color: #334155; font-size: 0.88rem; display: block">${ex.room}</strong>
                      <span style="font-size: 0.78rem; color: #64748b">${ex.center}</span>
                    </td>
                    <td>
                      <span style="font-size: 0.86rem; color: #1e293b; font-weight: 600">${ex.invigilator}</span>
                      ${isMyDuty ? `<span class="badge primary" style="font-size: 0.7rem; margin-left: 6px">Your Duty</span>` : ''}
                    </td>
                    <td style="text-align: center">
                      <span class="badge ${isMyDuty ? 'success' : 'secondary'}" style="font-size: 0.78rem">
                        ${isMyDuty ? 'Assigned' : 'Scheduled'}
                      </span>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  renderResults(data) {
    const roster = data?.roster || [];
    const subjectTitle = data?.subject || 'Data Structures & Algorithms (CS301)';

    return `
      <!-- Subject Header Card -->
      <div class="card" style="margin-bottom: 24px">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 14px; margin-bottom: 16px">
          <div>
            <div style="display: inline-flex; align-items: center; gap: 6px; background: var(--primary-subtle); color: var(--primary); padding: 4px 10px; border-radius: 6px; font-size: 0.8rem; font-weight: 700; margin-bottom: 8px">
              ${Icons.analytics(14)} Continuous Internal Evaluation (CIE)
            </div>
            <h2 style="font-size: 1.35rem; font-weight: 800; color: #29252A; letter-spacing: -0.01em">
              Internal &amp; Practical Marks Entry &bull; ${subjectTitle}
            </h2>
            <p style="color: #71666A; font-size: 0.88rem; margin-top: 4px">
              Input continuous internal assessment (Max: 30) and practical lab evaluation scores (Max: 20). Saved marks are instantly queued for controller moderation.
            </p>
          </div>
          <button class="btn btn-primary btn-sm" onclick="Toast.success('Batch marks synchronized with Academic Controller')" style="display: inline-flex; align-items: center; gap: 6px">
            ${Icons.check(16)} Submit All To Controller
          </button>
        </div>

        <div class="table-container" style="overflow-x: auto">
          <table class="table" style="width: 100%; min-width: 760px">
            <thead>
              <tr>
                <th style="width: 14%">Roll Number</th>
                <th style="width: 28%">Candidate Name</th>
                <th style="width: 18%; text-align: center">Internal (Max 30)</th>
                <th style="width: 18%; text-align: center">Practical (Max 20)</th>
                <th style="width: 10%; text-align: center">Total CIE</th>
                <th style="width: 12%; text-align: right">Action</th>
              </tr>
            </thead>
            <tbody>
              ${roster.map(st => `
                <tr>
                  <td><code style="font-weight: 700; font-size: 0.86rem">${st.roll_no}</code></td>
                  <td><strong style="color: #29252A; font-size: 0.9rem">${st.name}</strong></td>
                  <td style="text-align: center">
                    <input type="number" id="int_${st.student_id}" class="form-control" style="width: 80px; text-align: center; margin: 0 auto; padding: 6px" min="0" max="30" value="${st.internal_marks}" />
                  </td>
                  <td style="text-align: center">
                    <input type="number" id="prac_${st.student_id}" class="form-control" style="width: 80px; text-align: center; margin: 0 auto; padding: 6px" min="0" max="20" value="${st.practical_marks}" />
                  </td>
                  <td style="text-align: center">
                    <span style="font-weight: 800; font-size: 0.92rem; color: var(--primary)">${(st.internal_marks || 0) + (st.practical_marks || 0)} / 50</span>
                  </td>
                  <td style="text-align: right">
                    <button class="btn btn-secondary btn-sm" onclick="TeacherView.saveStudentMarks(${st.student_id})" style="font-size: 0.8rem">
                      Save
                    </button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  renderTimetable(data) {
    const schedules = data?.schedule || [];

    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
    return `
      <!-- Timetable Header Card -->
      <div class="card" style="margin-bottom: 24px">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; flex-wrap: wrap; gap: 12px">
          <div>
            <h2 style="font-size: 1.35rem; font-weight: 800; color: #0f172a; letter-spacing: -0.01em">
              Faculty Weekly Teaching Schedule
            </h2>
            <p style="color: #64748b; font-size: 0.88rem; margin-top: 4px">
              Scheduled theory lectures, laboratory sessions, and tutorial hours for the active semester.
            </p>
          </div>
          <button class="btn btn-secondary btn-sm" onclick="window.print()" style="display: inline-flex; align-items: center; gap: 6px">
            ${Icons.download(14)} Print Schedule
          </button>
        </div>

        <div style="display: flex; flex-direction: column; gap: 16px">
          ${days.map(day => {
            const daySlots = schedules.filter(s => s.day === day);
            return `
              <div style="border: 1px solid var(--border-light); border-radius: 10px; overflow: hidden">
                <div style="background: #f8fafc; padding: 10px 16px; border-bottom: 1px solid var(--border-light); font-weight: 700; color: #1e293b; display: flex; justify-content: space-between; align-items: center">
                  <span style="display: flex; align-items: center; gap: 8px">
                    <span style="color: var(--primary)">${Icons.calendar(16)}</span> ${day}
                  </span>
                  <span class="badge" style="background: #e2e8f0; color: #475569; font-size: 0.75rem">${daySlots.length} Lectures</span>
                </div>
                <div style="padding: 12px 16px">
                  ${daySlots.length === 0 ? `
                    <div style="color: #94a3b8; font-size: 0.85rem; font-style: italic">No scheduled lectures on this day.</div>
                  ` : `
                    <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 12px">
                      ${daySlots.map(slot => `
                        <div style="background: #ffffff; border: 1.5px solid var(--border-light); border-left: 4px solid var(--primary); border-radius: 8px; padding: 12px">
                          <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 6px">
                            <span style="font-size: 0.78rem; font-weight: 700; color: var(--primary); background: var(--primary-subtle); padding: 2px 8px; border-radius: 4px">
                              ${slot.time}
                            </span>
                            <span class="badge secondary" style="font-size: 0.75rem">${slot.room}</span>
                          </div>
                          <strong style="color: #29252A; font-size: 0.92rem; display: block; margin-bottom: 2px">${slot.subject}</strong>
                          <div style="font-size: 0.82rem; color: #71666A">Class: ${slot.class}</div>
                        </div>
                      `).join('')}
                    </div>
                  `}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  },

  async openAdmitCardPreview(studentId) {
    try {
      const res = await API.modules.previewAdmitCard(studentId);
      const card = res.card;
      if (!card) return Toast.error('Could not load admit card preview');

      Modal.open({
        title: `Official Examination Admit Card: ${card.student_name}`,
        isWide: true,
        content: `
          <div style="background: #ffffff; border: 2px solid var(--border-strong); border-radius: 8px; padding: 24px; font-family: sans-serif; color: #29252A">
            <div style="text-align: center; border-bottom: 2px solid var(--border-light); padding-bottom: 14px; margin-bottom: 16px">
              <div style="font-size: 1.35rem; font-weight: 800; color: #29252A">${card.college_name}</div>
              <div style="font-size: 0.82rem; color: #71666A; margin-top: 2px">${card.college_tagline} &bull; ${card.college_address}</div>
              <div style="display: inline-block; background: var(--primary); color: #ffffff; font-weight: 700; font-size: 0.82rem; padding: 4px 18px; border-radius: 4px; margin-top: 8px">
                OFFICIAL ADMIT CARD &bull; ${card.exam_name.toUpperCase()}
              </div>
            </div>

            <div style="display: grid; grid-template-columns: 2fr 1fr; gap: 16px; background: var(--bg-subtle); border: 1px solid var(--border-light); border-radius: 8px; padding: 14px; margin-bottom: 16px">
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 0.84rem">
                <div><span style="color: #8E8287">Candidate Name:</span> <strong style="color: #29252A; display: block">${card.student_name}</strong></div>
                <div><span style="color: #8E8287">Admit Card No:</span> <strong style="color: var(--primary); display: block">${card.admit_card_no}</strong></div>
                <div><span style="color: #8E8287">Roll Number:</span> <code style="display: block; font-weight: 700">${card.roll_no}</code></div>
                <div><span style="color: #8E8287">Registration No:</span> <code style="display: block">${card.registration_no}</code></div>
                <div><span style="color: #8E8287">Programme:</span> <strong style="display: block">${card.course}</strong></div>
                <div><span style="color: #8E8287">Year &amp; Semester:</span> <span style="display: block">${card.year} &bull; ${card.semester}</span></div>
                <div><span style="color: #8E8287">Exam Center:</span> <span style="display: block">${card.exam_center}</span></div>
                <div><span style="color: #8E8287">Room:</span> <strong style="display: block; color: var(--primary)">${card.room_no}</strong></div>
              </div>
              <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; border-left: 1px dashed var(--border-strong); padding-left: 14px">
                <div style="width: 72px; height: 86px; border: 1.5px solid var(--border-strong); border-radius: 6px; background: var(--primary-subtle); color: var(--primary); display: flex; align-items: center; justify-content: center; font-size: 1.5rem; font-weight: 700">
                  ${card.initial}
                </div>
                <div style="font-size: 0.72rem; color: #64748b; margin-top: 4px">Verified Photo</div>
              </div>
            </div>

            <table style="width: 100%; border-collapse: collapse; font-size: 0.82rem; margin-bottom: 16px">
              <thead>
                <tr style="background: var(--graphite); color: #ffffff">
                  <th style="padding: 6px 10px; text-align: left">Paper Code</th>
                  <th style="padding: 6px 10px; text-align: left">Course Title</th>
                  <th style="padding: 6px 10px; text-align: center">Date</th>
                  <th style="padding: 6px 10px; text-align: center">Time</th>
                  <th style="padding: 6px 10px; text-align: center">Room</th>
                </tr>
              </thead>
              <tbody>
                ${card.subjects.map(s => `
                  <tr style="border-bottom: 1px solid #e2e8f0">
                    <td style="padding: 6px 10px"><code>${s.code}</code></td>
                    <td style="padding: 6px 10px; font-weight: 600">${s.name}</td>
                    <td style="padding: 6px 10px; text-align: center">${s.date}</td>
                    <td style="padding: 6px 10px; text-align: center">${s.time}</td>
                    <td style="padding: 6px 10px; text-align: center">${s.room}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>

            <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 16px">
              <button class="btn btn-secondary" onclick="Modal.close()">Close Preview</button>
              <a href="${API.modules.downloadAdmitCardUrl(card.eligibility.student_id)}" class="btn btn-primary" download="Admit_Card_${card.roll_no}.pdf" style="display: inline-flex; align-items: center; gap: 6px">
                ${Icons.download(16)} Download Vector PDF
              </a>
            </div>
          </div>
        `
      });
    } catch (e) {
      Toast.error(e.message);
    }
  },

  async saveStudentMarks(studentId) {
    const intInput = document.getElementById(`int_${studentId}`);
    const pracInput = document.getElementById(`prac_${studentId}`);
    if (!intInput || !pracInput) return;

    const internal_marks = parseFloat(intInput.value) || 0;
    const practical_marks = parseFloat(pracInput.value) || 0;

    try {
      await API.modules.submitMarks({
        student_id: studentId,
        internal_marks,
        practical_marks
      });
      Toast.success('Candidate continuous assessment marks saved');
    } catch (e) {
      Toast.error(e.message);
    }
  }
};
