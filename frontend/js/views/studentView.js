/**
 * CampusSphere AI — Student Portal View & Modules
 */
const StudentView = {
  data: null,
  attendanceData: null,
  assignmentsData: null,
  gradesData: null,
  materialsData: null,

  async render(activeTab = 'overview') {
    return `
      <div class="portal-container">
        ${Sidebar.render(activeTab)}
        <div class="main-wrapper">
          ${Navbar.render(this.getTabTitle(activeTab))}
          <div class="content-body" id="studentContentContainer">
            <div style="text-align: center; padding: 40px; color: #94a3b8">
              <div style="font-size: 2rem; margin-bottom: 8px">⏳</div>
              <div>Loading student workspace...</div>
            </div>
          </div>
        </div>
      </div>
    `;
  },

  getTabTitle(tab) {
    const titles = {
      overview: 'Student Overview',
      attendance: 'My Attendance & Lecture Records',
      assignments: 'Subject Assignments',
      grades: 'My Grades & Performance Feedback',
      materials: 'Study Materials & Academic Resources',
      announcements: 'Campus Notices & Announcements',
      'admit-card': 'Official Examination Admit Card (Hall Ticket)',
      examinations: 'End-Semester Examination Schedule',
      results: 'Semester Gradebook & Performance Results',
      fees: 'Fee Statement & Financial Dues Clearance',
      timetable: 'Class Lecture Timetable & Room Allocations',
      profile: 'My Student Profile'
    };
    return titles[tab] || 'Student Dashboard';
  },

  async loadTab(tab = 'overview') {
    const container = document.getElementById('studentContentContainer');
    if (!container) return;

    Navbar.bindEvents();

    try {
      if (tab === 'overview') {
        this.data = await API.student.getDashboard();
        container.innerHTML = this.renderOverview();
        Charts.animateCounters();
      } else if (tab === 'attendance') {
        this.attendanceData = await API.student.getAttendance();
        container.innerHTML = this.renderAttendance();
      } else if (tab === 'assignments') {
        this.assignmentsData = await API.student.getAssignments();
        container.innerHTML = this.renderAssignments();
      } else if (tab === 'grades') {
        this.gradesData = await API.student.getGrades();
        container.innerHTML = this.renderGrades();
      } else if (tab === 'materials') {
        this.materialsData = await API.student.getMaterials();
        container.innerHTML = this.renderMaterials();
      } else if (tab === 'announcements') {
        const notices = await API.common.getAnnouncements();
        container.innerHTML = this.renderAnnouncements(notices.announcements || []);
      } else if (tab === 'admit-card') {
        const data = await API.modules.getMyAdmitCard();
        container.innerHTML = this.renderAdmitCard(data);
      } else if (tab === 'examinations') {
        const data = await API.modules.getExamSchedule();
        container.innerHTML = this.renderExaminations(data);
      } else if (tab === 'results') {
        const data = await API.modules.getResultsOverview();
        container.innerHTML = this.renderResults(data);
      } else if (tab === 'fees') {
        const data = await API.modules.getFeesOverview();
        container.innerHTML = this.renderFees(data);
      } else if (tab === 'timetable') {
        const data = await API.modules.getTimetable();
        container.innerHTML = this.renderTimetable(data);
      } else if (tab === 'profile') {
        container.innerHTML = this.renderProfile();
      }
    } catch (err) {
      console.error(`Failed to load student tab [${tab}]:`, err);
      container.innerHTML = `
        <div class="card" style="margin: 24px 0; padding: 32px; text-align: center; border: 1px solid #fee2e2; background: #fffdfd;">
          <div style="width: 48px; height: 48px; border-radius: 50%; background: #fef2f2; display: inline-flex; align-items: center; justify-content: center; margin-bottom: 14px;">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10"/>
              <line x1="12" y1="8" x2="12" y2="12"/>
              <line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
          </div>
          <h3 style="font-size: 1.15rem; color: #0f172a; margin-bottom: 6px;">Unable to Load Student Workspace</h3>
          <p style="font-size: 0.88rem; color: #64748b; max-width: 460px; margin: 0 auto 18px auto; line-height: 1.5;">
            ${(typeof escapeHtml === 'function' ? escapeHtml(err.message) : err.message) || 'An error occurred while communicating with the campus server.'}
          </p>
          <div style="display: flex; gap: 10px; justify-content: center;">
            <button class="btn btn-primary btn-sm" onclick="StudentView.loadTab('${tab}')">
              Retry Workspace
            </button>
            <button class="btn btn-secondary btn-sm" onclick="StudentView.loadTab('overview')">
              Return to Overview
            </button>
          </div>
        </div>
      `;
    }
  },

  // 1. OVERVIEW MODULE
  renderOverview() {
    const m = this.data?.metrics || {};
    const student = this.data?.student || {};
    const deadlines = this.data?.upcoming_deadlines || [];
    const notices = this.data?.recent_announcements || [];
    const materials = this.data?.latest_materials || [];

    const isShortage = m.has_attendance_shortage;

    return `
      <!-- Attendance Warning Banner if < 75% -->
      ${isShortage ? `
        <div class="alert-banner warning" style="margin-bottom: 24px">
          <div style="font-size: 1.5rem">${Icons.alert(24)}</div>
          <div style="flex: 1">
            <strong style="font-size: 0.95rem; color: #9a3412">ATTENDANCE SHORTAGE WARNING: Below 75% Threshold</strong>
            <p style="margin-top: 2px; color: #7c2d12; font-size: 0.88rem">
              Your current aggregate attendance is <strong>${m.attendance_percentage}%</strong>. Academic guidelines require a minimum of 75% attendance to qualify for semester examinations. Please attend upcoming lectures and consult your faculty advisor.
            </p>
          </div>
        </div>
      ` : ''}

      <!-- Top Welcome Header -->
      <div style="margin-bottom: 24px; display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 12px">
        <div>
          <h2 style="font-size: 1.5rem; font-weight: 800; color: #0f172a; letter-spacing: -0.02em">
            Welcome back, ${State.currentUser.full_name} 👋
          </h2>
          <p style="color: #64748b; font-size: 0.9rem; margin-top: 4px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap">
            <span>Roll No: <strong style="color: #334155">${student.roll_no || 'N/A'}</strong></span>
            <span>&bull;</span>
            <span>Branch: <strong style="color: #334155">${student.department_name || student.course_code || 'CSE'}</strong></span>
            <span>&bull;</span>
            <span class="badge" style="background: #e0e7ff; color: #3730a3; font-weight: 700; font-size: 0.8rem">Semester ${student.current_semester || 1}</span>
            <span>&bull;</span>
            <span>Sec: <strong style="color: #334155">${student.section || 'A'}</strong></span>
          </p>
        </div>
        <a href="#student/assignments" class="btn btn-primary btn-sm" style="display: inline-flex; align-items: center; gap: 6px">
          ${Icons.assignments(16)} Submit Assignment &rarr;
        </a>
      </div>

      <!-- Stats Grid with Smooth Number Count-Up -->
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-icon indigo">${Icons.academic(22)}</div>
          <div class="stat-details">
            <h4>Enrolled Subjects</h4>
            <div class="stat-number" data-counter="${m.enrolled_subjects || 0}">0</div>
            <div class="stat-subtext">Active Curriculum</div>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon ${m.attendance_percentage >= 75 ? 'emerald' : 'amber'}">${Icons.attendance(22)}</div>
          <div class="stat-details">
            <h4>Attendance</h4>
            <div class="stat-number" style="color: ${m.attendance_percentage >= 75 ? '#10b981' : '#f59e0b'}">
              <span data-counter="${Math.round(m.attendance_percentage || 0)}">0</span>%
            </div>
            <div class="stat-subtext">${m.attendance_percentage >= 75 ? 'Eligible for Exams' : 'Shortage Alert (<75%)'}</div>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon amber">${Icons.assignments(22)}</div>
          <div class="stat-details">
            <h4>Pending Tasks</h4>
            <div class="stat-number" data-counter="${m.pending_assignments || 0}">0</div>
            <div class="stat-subtext">Assignments due soon</div>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon violet">${Icons.check(22)}</div>
          <div class="stat-details">
            <h4>Submitted</h4>
            <div class="stat-number" data-counter="${m.submitted_assignments || 0}">0</div>
            <div class="stat-subtext">Completed assignments</div>
          </div>
        </div>
      </div>

      <!-- 2-Column Dashboard Layout -->
      <div style="display: grid; grid-template-columns: 1fr 380px; gap: 24px; align-items: start">
        <!-- Left: Upcoming Deadlines & Recent Materials -->
        <div style="display: flex; flex-direction: column; gap: 24px">
          <!-- Upcoming Deadlines -->
          <div class="card">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px">
              <h3 style="font-size: 1.1rem">Upcoming Assignment Deadlines</h3>
              <a href="#student/assignments" style="font-size: 0.82rem; font-weight: 600">View All</a>
            </div>
            ${deadlines.length === 0 ? `
              <div style="padding: 24px; text-align: center; color: #94a3b8; font-size: 0.9rem">No pending assignment deadlines! Great job.</div>
            ` : `
              <div class="table-responsive">
                <table class="data-table">
                  <thead>
                    <tr><th>Subject</th><th>Assignment Title</th><th>Due Date</th><th>Action</th></tr>
                  </thead>
                  <tbody>
                    ${deadlines.map(d => `
                      <tr>
                        <td><strong>${d.subject_name}</strong></td>
                        <td>${d.title}</td>
                        <td><span class="badge badge-warning">Due ${d.due_date}</span></td>
                        <td>
                          <button class="btn btn-primary btn-sm" onclick="StudentView.openSubmitModal(${d.id}, '${d.title}')">Submit</button>
                        </td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            `}
          </div>

          <!-- Latest Study Materials -->
          <div class="card">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px">
              <h3 style="font-size: 1.1rem">Latest Uploaded Study Materials</h3>
              <a href="#student/materials" style="font-size: 0.82rem; font-weight: 600">Browse All</a>
            </div>
            ${materials.length === 0 ? `
              <div style="padding: 20px; text-align: center; color: #94a3b8; font-size: 0.9rem">No study resources uploaded yet.</div>
            ` : `
              <div style="display: flex; flex-direction: column; gap: 10px">
                ${materials.map(m => `
                  <div style="padding: 12px 16px; background: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center">
                    <div>
                      <div style="display: flex; align-items: center; gap: 8px">
                        <span class="badge badge-indigo">${m.category}</span>
                        <strong style="font-size: 0.88rem; color: #0f172a">${m.title}</strong>
                      </div>
                      <div style="font-size: 0.78rem; color: #64748b; margin-top: 3px">${m.subject_name} &bull; Uploaded by ${m.teacher_name}</div>
                    </div>
                    <a href="${API.student.downloadMaterialUrl(m.id)}" class="btn btn-secondary btn-sm" download>Download</a>
                  </div>
                `).join('')}
              </div>
            `}
          </div>
        </div>

        <!-- Right: Recent Announcements -->
        <div class="card">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px">
            <h3 style="font-size: 1.1rem">Recent Notices</h3>
            <a href="#student/announcements" style="font-size: 0.82rem; font-weight: 600">All Notices</a>
          </div>
          <div style="display: flex; flex-direction: column; gap: 12px">
            ${notices.length === 0 ? `
              <div style="padding: 20px; text-align: center; color: #94a3b8; font-size: 0.85rem">No announcements posted yet.</div>
            ` : notices.map(n => `
              <div style="padding: 12px 14px; border-radius: 10px; background: ${n.is_pinned ? '#fffbeb' : '#f8fafc'}; border: 1px solid ${n.is_pinned ? '#fde68a' : '#e2e8f0'}">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px">
                  <span class="badge ${n.category === 'Exam' ? 'badge-danger' : 'badge-indigo'}">${n.category}</span>
                  <span style="font-size: 0.72rem; color: #94a3b8">${new Date(n.created_at).toLocaleDateString()}</span>
                </div>
                <h4 style="font-size: 0.88rem; margin: 4px 0">${n.title}</h4>
                <p style="font-size: 0.8rem; color: #475569; margin: 0; line-height: 1.4">${n.content.slice(0, 110)}...</p>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  },

  // 2. MY ATTENDANCE MODULE
  renderAttendance() {
    const data = this.attendanceData || {};
    const overall = data.summary?.overall || {};
    const subjects = data.summary?.subject_summaries || [];
    const history = data.datewise_history || [];

    const pct = overall.attendance_percentage || 0;
    const isShortage = overall.has_shortage_warning;

    return `
      <!-- Shortage warning if applicable -->
      ${isShortage ? `
        <div class="alert-banner warning">
          <div style="font-size: 1.5rem">⚠️</div>
          <div>
            <strong>Attendance Shortage Alert (< 75%)</strong>
            <p>Your aggregate attendance of ${pct}% is below the mandatory university threshold. Please ensure regular attendance to avoid examination debarment.</p>
          </div>
        </div>
      ` : `
        <div class="alert-banner success">
          <div style="font-size: 1.5rem">✅</div>
          <div>
            <strong>Good Standing: Attendance Satisfactory</strong>
            <p>Your aggregate attendance is ${pct}%, exceeding the 75% minimum threshold required for final semester examinations.</p>
          </div>
        </div>
      `}

      <!-- Top Stats Card with Visual Progress Ring -->
      <div class="card" style="margin-bottom: 24px; display: flex; align-items: center; justify-content: space-around; flex-wrap: wrap; gap: 24px">
        <div style="display: flex; align-items: center; gap: 20px">
          <div class="progress-ring-container">
            <svg width="120" height="120">
              <circle cx="60" cy="60" r="48" stroke="#e2e8f0" stroke-width="10" fill="transparent"></circle>
              <circle cx="60" cy="60" r="48" stroke="${pct >= 75 ? '#10b981' : '#f59e0b'}" stroke-width="10" fill="transparent"
                stroke-dasharray="301.59"
                stroke-dashoffset="${301.59 - (301.59 * pct / 100)}"
                class="progress-ring-circle"></circle>
            </svg>
            <div class="progress-ring-text">${pct}%</div>
          </div>
          <div>
            <h3 style="font-size: 1.25rem; margin-bottom: 4px">Overall Attendance</h3>
            <p style="font-size: 0.88rem; color: #64748b">Cumulative across all registered subjects</p>
            <span class="badge ${pct >= 75 ? 'badge-success' : 'badge-warning'}" style="margin-top: 6px">
              ${pct >= 75 ? 'Qualified (>=75%)' : 'Shortage Alert (<75%)'}
            </span>
          </div>
        </div>

        <div style="display: flex; gap: 32px">
          <div>
            <div style="font-size: 0.8rem; color: #64748b; font-weight: 600">TOTAL LECTURES</div>
            <div style="font-size: 1.6rem; font-weight: 800; color: #0f172a">${overall.total_conducted || 0}</div>
          </div>
          <div>
            <div style="font-size: 0.8rem; color: #10b981; font-weight: 600">ATTENDED</div>
            <div style="font-size: 1.6rem; font-weight: 800; color: #10b981">${overall.total_attended || 0}</div>
          </div>
          <div>
            <div style="font-size: 0.8rem; color: #ef4444; font-weight: 600">ABSENT</div>
            <div style="font-size: 1.6rem; font-weight: 800; color: #ef4444">${overall.total_absent || 0}</div>
          </div>
        </div>
      </div>

      <!-- Subject-Wise Attendance Breakdown Table (Compact & Optimized to eliminate horizontal scroll) -->
      <div class="card" style="margin-bottom: 24px">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 10px">
          <div>
            <h3 style="font-size: 1.15rem; font-weight: 700; color: #0f172a; margin: 0">Subject-Wise Attendance Breakdown</h3>
            <p style="font-size: 0.82rem; color: #64748b; margin-top: 2px">Course-level lecture tracking and minimum qualification metrics</p>
          </div>
          <span class="badge badge-secondary" style="font-weight: 600">${subjects.length} Courses Tracked</span>
        </div>

        <!-- Desktop & Laptop Table View -->
        <div class="attendance-table-wrapper" style="width: 100%; overflow-x: auto">
          <table class="attendance-table">
            <thead>
              <tr>
                <th class="col-sub-code">Subject Code</th>
                <th class="col-sub-name">Subject Name</th>
                <th class="col-num">Total</th>
                <th class="col-num">Present</th>
                <th class="col-num">Absent</th>
                <th class="col-pct">Attendance %</th>
                <th class="col-progress">Progress</th>
                <th class="col-status">Status</th>
              </tr>
            </thead>
            <tbody>
              ${subjects.map(s => `
                <tr>
                  <td class="col-sub-code"><code>${s.subject_code}</code></td>
                  <td class="col-sub-name"><strong>${s.subject_name}</strong></td>
                  <td class="col-num">${s.total_lectures}</td>
                  <td class="col-num" style="color: #10b981; font-weight: 600">${s.present}</td>
                  <td class="col-num" style="color: #ef4444; font-weight: 600">${s.absent}</td>
                  <td class="col-pct" style="font-weight: 700; color: ${s.attendance_percentage >= 75 ? '#10b981' : '#f59e0b'}">
                    ${s.attendance_percentage}%
                  </td>
                  <td class="col-progress">
                    <div class="attendance-progress-bar-bg" title="${s.attendance_percentage}% attended">
                      <div class="attendance-progress-bar-fill" style="width: ${Math.min(100, s.attendance_percentage)}%; background: ${s.attendance_percentage >= 75 ? '#10b981' : '#f59e0b'}"></div>
                    </div>
                  </td>
                  <td class="col-status">
                    ${s.has_shortage_warning ? `
                      <span class="badge badge-warning" style="font-size: 0.74rem">Shortage</span>
                    ` : `
                      <span class="badge badge-success" style="font-size: 0.74rem">Sufficient</span>
                    `}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        <!-- Mobile Adaptive Cards View (< 768px) -->
        <div class="attendance-mobile-cards">
          ${subjects.map(s => `
            <div class="attendance-sub-card">
              <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px">
                <div>
                  <span class="badge badge-secondary" style="font-size: 0.75rem">${s.subject_code}</span>
                  <h4 style="font-size: 1rem; margin: 4px 0 0; color: #0f172a; font-weight: 700">${s.subject_name}</h4>
                </div>
                ${s.has_shortage_warning ? '<span class="badge badge-warning">Shortage</span>' : '<span class="badge badge-success">Sufficient</span>'}
              </div>
              <div style="display: flex; justify-content: space-between; align-items: center; background: var(--bg-subtle); padding: 10px 14px; border-radius: 8px; font-size: 0.82rem">
                <div><span style="color: #8E8287">Total:</span> <strong>${s.total_lectures}</strong></div>
                <div><span style="color: var(--primary)">Present:</span> <strong>${s.present}</strong></div>
                <div><span style="color: #ef4444">Absent:</span> <strong>${s.absent}</strong></div>
                <div><span style="color: var(--primary)">Rate:</span> <strong>${s.attendance_percentage}%</strong></div>
              </div>
              <div class="attendance-progress-bar-bg">
                <div class="attendance-progress-bar-fill" style="width: ${Math.min(100, s.attendance_percentage)}%; background: ${s.attendance_percentage >= 75 ? '#10b981' : '#f59e0b'}"></div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- Date-Wise Attendance Log -->
      <div class="card">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 8px">
          <div>
            <h3 style="font-size: 1.15rem; font-weight: 700; color: #0f172a; margin: 0">Date-Wise Lecture History</h3>
            <p style="font-size: 0.82rem; color: #64748b; margin-top: 2px">Chronological audit of conducted lectures and your marked attendance</p>
          </div>
          <span class="badge badge-secondary">${history.length} Sessions Logged</span>
        </div>
        ${history.length === 0 ? `
          <div style="padding: 24px; text-align: center; color: #94a3b8">No lecture sessions recorded yet.</div>
        ` : `
          <div class="table-responsive" style="max-height: 400px; overflow-y: auto">
            <table class="attendance-table">
              <thead>
                <tr>
                  <th style="width: 110px">Date</th>
                  <th>Subject</th>
                  <th style="width: 140px">Time Slot</th>
                  <th>Topic Covered</th>
                  <th style="width: 100px; text-align: center">Status</th>
                </tr>
              </thead>
              <tbody>
                ${history.map(h => `
                  <tr>
                    <td><strong>${h.lecture_date}</strong></td>
                    <td><strong>${h.subject_name}</strong></td>
                    <td><span style="font-size: 0.8rem; color: #64748b">${h.time_slot}</span></td>
                    <td style="max-width: 280px; font-size: 0.84rem; color: #334155">${h.topic || 'General Lecture'}</td>
                    <td style="text-align: center">
                      <span class="badge ${h.status === 'PRESENT' ? 'badge-success' : (h.status === 'ABSENT' ? 'badge-danger' : 'badge-warning')}" style="font-size: 0.74rem">
                        ${h.status}
                      </span>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `}
      </div>
    `;
  },

  // 3. ASSIGNMENTS MODULE
  activeAssignmentFilter: 'all', // 'all', 'pending', 'completed'

  renderAssignments() {
    const grouped = this.assignmentsData?.grouped_by_subject || {};
    const allAssignments = this.assignmentsData?.all_assignments || [];
    const subjects = Object.keys(grouped);
    const student = this.data?.student || State.currentUser?.student_profile || {};

    const totalCount = allAssignments.length;
    const submittedCount = allAssignments.filter(a => a.is_submitted).length;
    const pendingCount = totalCount - submittedCount;

    return `
      <!-- Module Header -->
      <div style="margin-bottom: 24px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px">
        <div>
          <div style="display: flex; align-items: center; gap: 8px">
            <span style="color: var(--primary)">${Icons.assignments(24)}</span>
            <h2 style="font-size: 1.45rem; font-weight: 800; color: #0f172a; letter-spacing: -0.02em">
              Academic Assignments
            </h2>
          </div>
          <p style="font-size: 0.88rem; color: #64748b; margin-top: 3px">
            Browse course assignments, download reference materials, upload your solutions, and check marks.
          </p>
          <div style="margin-top: 6px; display: inline-flex; align-items: center; gap: 8px">
            <span class="badge" style="background: #e0e7ff; color: #3730a3; font-weight: 700; font-size: 0.78rem">
              Curriculum: ${student.department_name || 'CSE'} &bull; Semester ${student.current_semester || 1} &bull; Section ${student.section || 'A'}
            </span>
          </div>
        </div>
        <div style="display: flex; gap: 10px; align-items: center">
          <button class="btn btn-primary btn-sm" onclick="StudentView.openMySubmissionsModal()" style="display: inline-flex; align-items: center; gap: 6px">
            ${Icons.submissions(16)} View All Completed Submissions (${submittedCount})
          </button>
        </div>
      </div>

      <!-- Segmented Filter Pills & Live Search -->
      <div style="margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px">
        <div class="tab-pills-container" style="margin: 0">
          <button class="tab-pill-btn ${this.activeAssignmentFilter === 'all' ? 'active' : ''}" onclick="StudentView.filterAssignmentsTab('all')">
            All Active (${totalCount})
          </button>
          <button class="tab-pill-btn ${this.activeAssignmentFilter === 'pending' ? 'active' : ''}" onclick="StudentView.filterAssignmentsTab('pending')">
            Pending (${pendingCount})
          </button>
          <button class="tab-pill-btn ${this.activeAssignmentFilter === 'completed' ? 'active' : ''}" onclick="StudentView.filterAssignmentsTab('completed')">
            Completed (${submittedCount})
          </button>
        </div>
        <div style="position: relative; width: 280px">
          <span style="position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: #94a3b8; pointer-events: none">
            ${Icons.search(16)}
          </span>
          <input 
            type="text" 
            id="asgSearchInput" 
            class="form-control" 
            placeholder="Search assignments or subjects..." 
            style="padding-left: 36px; height: 38px; border-radius: 10px; font-size: 0.85rem" 
            oninput="StudentView.handleAssignmentSearch(this.value)"
          />
        </div>
      </div>

      <div id="assignmentsListContainer">
        ${this.renderAssignmentsList(this.activeAssignmentFilter, '')}
      </div>
    `;
  },

  filterAssignmentsTab(filter) {
    this.activeAssignmentFilter = filter;
    const searchVal = document.getElementById('asgSearchInput')?.value || '';
    const container = document.getElementById('assignmentsListContainer');
    if (container) {
      container.innerHTML = this.renderAssignmentsList(filter, searchVal);
    }
    // Update pill classes
    document.querySelectorAll('.tab-pills-container .tab-pill-btn').forEach(btn => btn.classList.remove('active'));
    event?.target?.classList.add('active');
  },

  handleAssignmentSearch(query) {
    const container = document.getElementById('assignmentsListContainer');
    if (container) {
      container.innerHTML = this.renderAssignmentsList(this.activeAssignmentFilter, query);
    }
  },

  renderAssignmentsList(filter = 'all', searchQuery = '') {
    let all = this.assignmentsData?.all_assignments || [];
    const q = searchQuery.toLowerCase().trim();

    if (filter === 'pending') {
      all = all.filter(a => !a.is_submitted);
    } else if (filter === 'completed') {
      all = all.filter(a => a.is_submitted);
    }

    if (q) {
      all = all.filter(a => 
        (a.title && a.title.toLowerCase().includes(q)) || 
        (a.subject_name && a.subject_name.toLowerCase().includes(q)) ||
        (a.teacher_name && a.teacher_name.toLowerCase().includes(q))
      );
    }

    if (all.length === 0) {
      return `
        <div class="card" style="text-align: center; padding: 56px 20px; color: #94a3b8">
          <div style="font-size: 2.2rem; margin-bottom: 8px">📂</div>
          <h4 style="font-size: 1.15rem; color: #334155; margin-bottom: 4px">No Matching Assignments</h4>
          <p style="font-size: 0.88rem; color: #64748b">No assignments match your current filter criteria.</p>
        </div>
      `;
    }

    // Group by subject
    const grouped = {};
    all.forEach(a => {
      const subj = a.subject_name || 'General';
      if (!grouped[subj]) grouped[subj] = [];
      grouped[subj].append ? grouped[subj].append(a) : grouped[subj].push(a);
    });

    return Object.keys(grouped).map(subj => `
      <div class="card" style="margin-bottom: 24px">
        <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid var(--border-light); padding-bottom: 14px; margin-bottom: 16px">
          <div style="display: flex; align-items: center; gap: 10px">
            <span style="width: 10px; height: 10px; border-radius: 50%; background: var(--primary)"></span>
            <h3 style="font-size: 1.15rem; font-weight: 700; color: #0f172a">${subj}</h3>
          </div>
          <span class="badge badge-indigo">${grouped[subj].length} Assignment(s)</span>
        </div>

        <div class="table-responsive">
          <table class="assignments-table">
            <thead>
              <tr>
                <th style="min-width: 220px">Assignment Details</th>
                <th style="width: 130px">Class / Section</th>
                <th style="width: 140px">Deadline</th>
                <th style="width: 110px">Reference</th>
                <th style="width: 110px">Status</th>
                <th style="width: 165px; text-align: right">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${grouped[subj].map(a => `
                <tr>
                  <td style="max-width: 260px">
                    <strong style="color: #0f172a; font-size: 0.9rem; display: block; line-height: 1.3">${a.title}</strong>
                    <p style="font-size: 0.78rem; color: #64748b; margin-top: 3px; line-height: 1.35; white-space: normal">
                      ${a.description ? (a.description.length > 80 ? a.description.slice(0, 80) + '...' : a.description) : 'No detailed description.'}
                    </p>
                    <div style="font-size: 0.74rem; color: var(--primary); font-weight: 600; margin-top: 3px">Prof. ${a.teacher_name}</div>
                  </td>
                  <td><span class="badge badge-secondary" style="font-size: 0.75rem">${a.class_name || 'CSE'} (Sec ${a.section || 'A'})</span></td>
                  <td>
                    <span class="badge badge-warning" style="display: inline-flex; align-items: center; gap: 4px; font-size: 0.75rem">
                      ${Icons.calendar(12)} Due ${a.due_date}
                    </span>
                  </td>
                  <td>
                    ${a.has_attachment ? `
                      <a href="${API.student.downloadAssignmentRefUrl(a.id)}" class="btn btn-secondary btn-compact" download style="display: inline-flex; align-items: center; gap: 4px">
                        ${Icons.download(12)} Ref
                      </a>
                    ` : '<span style="color: #94a3b8; font-size: 0.78rem">None</span>'}
                  </td>
                  <td>
                    ${a.is_submitted ? `
                      <span class="badge badge-success" style="display: inline-flex; align-items: center; gap: 4px; font-size: 0.75rem">
                        ${Icons.check(12)} Submitted
                      </span>
                    ` : `
                      <span class="badge badge-warning" style="font-size: 0.75rem">Pending</span>
                    `}
                  </td>
                  <td style="text-align: right">
                    <div class="assignment-action-group">
                      ${a.is_submitted ? `
                        <button class="btn btn-secondary btn-compact" onclick="StudentView.openSubmissionDetailModal(${a.id})" title="View submission details">
                          ${Icons.eye(12)} Details
                        </button>
                      ` : `
                        <button class="btn btn-primary btn-compact" onclick="StudentView.openSubmitModal(${a.id}, '${a.title.replace(/'/g, "\\'")}')" title="Upload solution">
                          ${Icons.upload(12)} Submit
                        </button>
                      `}
                      <button class="btn btn-secondary btn-compact" title="${a.is_hidden_by_me ? 'Unhide assignment' : 'Hide from view'}" onclick="StudentView.toggleHideAssignment(${a.id})">
                        ${a.is_hidden_by_me ? Icons.eye(12) + ' Unhide' : Icons.eyeOff(12) + ' Hide'}
                      </button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `).join('');
  },

  openSubmitModal(asgId, title) {
    const student = State.currentUser?.student_profile || {};
    Modal.open({
      title: `Submit Assignment: ${title}`,
      content: `
        <form id="studentSubmitForm" onsubmit="StudentView.handleSubmitAssignment(event, ${asgId})">
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Student Name</label>
              <input type="text" class="form-control" value="${State.currentUser.full_name}" readonly style="background: #f8fafc" />
            </div>
            <div class="form-group">
              <label class="form-label">Roll Number</label>
              <input type="text" class="form-control" value="${student.roll_no || ''}" readonly style="background: #f8fafc" />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Select Assignment File (PDF, DOCX, Image, or Code)</label>
            <input type="file" id="submitFileInput" class="form-control" required accept=".pdf,.docx,.doc,.txt,.png,.jpg,.jpeg" />
            <p style="font-size: 0.78rem; color: #64748b; margin-top: 4px">
              Supported formats: PDF, Word (DOCX), Text files, or Handwritten Image uploads (PNG/JPG). Max size: 32MB.
            </p>
          </div>

          <div style="margin: 16px 0; display: flex; align-items: center; gap: 8px">
            <input type="checkbox" id="subHideAfterCheck" style="width: 16px; height: 16px; cursor: pointer" />
            <label for="subHideAfterCheck" style="font-size: 0.85rem; color: #475569; cursor: pointer">
              Remove assignment from active list after submission (hide for me)
            </label>
          </div>

          <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px">
            <button type="button" class="btn btn-secondary" onclick="Modal.close()">Cancel</button>
            <button type="submit" class="btn btn-primary" id="submitBtnSpinner">Submit Assignment</button>
          </div>
        </form>
      `
    });
  },

  async handleSubmitAssignment(e, asgId) {
    e.preventDefault();
    const fileInput = document.getElementById('submitFileInput');
    const hideAfter = document.getElementById('subHideAfterCheck')?.checked;

    if (!fileInput.files || !fileInput.files[0]) {
      return Toast.error('Please select a file to submit');
    }

    const formData = new FormData();
    formData.append('file', fileInput.files[0]);
    formData.append('hide_after', hideAfter ? 'true' : 'false');

    const btn = document.getElementById('submitBtnSpinner');
    if (btn) { btn.disabled = true; btn.innerText = 'Uploading & Scanning...'; }

    try {
      await API.student.submitAssignment(asgId, formData);
      Modal.close();
      Toast.success('Assignment submitted successfully! Plagiarism verification queued.');
      this.loadTab('assignments');
    } catch (err) {
      Toast.error(err.message);
      if (btn) { btn.disabled = false; btn.innerText = 'Submit Assignment'; }
    }
  },

  async toggleHideAssignment(asgId) {
    try {
      const res = await API.student.toggleHideAssignment(asgId);
      Toast.info(res.message);
      this.loadTab('assignments');
    } catch (e) {
      Toast.error(e.message);
    }
  },

  async openMySubmissionsModal() {
    try {
      const res = await API.student.getCompletedSubmissions();
      const subs = res.submissions || [];
      this.cachedCompletedSubmissions = subs;

      if (subs.length === 0) {
        Modal.open({
          title: 'Completed Assignments & Submissions',
          content: `
            <div style="text-align: center; padding: 48px 20px; color: #64748b">
              <div style="width: 60px; height: 60px; border-radius: 20px; background: #f1f5f9; color: #64748b; display: inline-flex; align-items: center; justify-content: center; margin-bottom: 16px">
                ${Icons.assignments(28)}
              </div>
              <h3 style="font-size: 1.2rem; font-weight: 700; color: #0f172a; margin-bottom: 6px">No Completed Assignments Yet</h3>
              <p style="font-size: 0.9rem; max-width: 440px; margin: 0 auto 20px; line-height: 1.5">
                You have not submitted any assignments yet. Choose an available course assignment from the list and click "Submit" to upload your files.
              </p>
              <button class="btn btn-primary btn-sm" onclick="Modal.close()">Browse Active Assignments</button>
            </div>
          `
        });
        return;
      }

      Modal.open({
        title: `My Completed Assignments & Submissions (${subs.length})`,
        isWide: true,
        content: `
          <div style="margin-bottom: 16px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px">
            <div>
              <span style="font-size: 0.88rem; color: #64748b">Review submitted files, faculty evaluation, marks, and feedback remarks.</span>
            </div>
            <div style="display: flex; gap: 8px; align-items: center">
              <div style="position: relative; width: 240px">
                <span style="position: absolute; left: 10px; top: 50%; transform: translateY(-50%); color: #94a3b8; pointer-events: none">
                  ${Icons.search(14)}
                </span>
                <input 
                  type="text" 
                  id="completedSubSearchInput" 
                  class="form-control" 
                  placeholder="Filter submissions..." 
                  style="padding-left: 32px; height: 34px; font-size: 0.82rem; border-radius: 8px" 
                  oninput="StudentView.filterCompletedSubmissionsModal(this.value)"
                />
              </div>
              <span class="badge badge-indigo">${subs.length} Submissions</span>
            </div>
          </div>

          <div class="table-responsive" style="max-height: 500px; overflow-y: auto">
            <table class="data-table" id="completedSubmissionsTable">
              <thead>
                <tr>
                  <th>Assignment & Subject</th>
                  <th>Submitted File</th>
                  <th>Submitted Date</th>
                  <th>Evaluation</th>
                  <th>Marks & Grade</th>
                  <th>Teacher Feedback</th>
                  <th>List Status</th>
                  <th style="text-align: right">Action</th>
                </tr>
              </thead>
              <tbody id="completedSubsTableBody">
                ${this.renderCompletedSubmissionsRows(subs)}
              </tbody>
            </table>
          </div>
        `
      });
    } catch (err) {
      Toast.error('Failed to load completed assignments: ' + err.message);
    }
  },

  renderCompletedSubmissionsRows(subs) {
    return subs.map(s => {
      const g = s.grade;
      const isHidden = s.is_hidden_by_student;
      return `
        <tr>
          <td style="max-width: 240px">
            <strong style="color: #0f172a; font-size: 0.9rem">${s.assignment_title || 'Assignment'}</strong>
            <div style="font-size: 0.78rem; color: var(--primary); font-weight: 600; margin-top: 2px">
              ${s.subject_name || 'Subject'} &bull; ${s.class_name || 'CSE'}
            </div>
          </td>
          <td>
            <a href="${API.student.downloadSubmissionUrl(s.id)}" class="btn btn-secondary btn-sm" download title="Download your submitted file" style="display: inline-flex; align-items: center; gap: 6px">
              ${Icons.download(13)} <span style="max-width: 120px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap">${s.file_name || 'Solution'}</span>
            </a>
          </td>
          <td>
            <span style="font-size: 0.8rem; color: #64748b; white-space: nowrap">
              ${s.submitted_at ? new Date(s.submitted_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) : 'N/A'}
            </span>
          </td>
          <td>
            <span class="badge ${s.status === 'graded' ? 'badge-success' : 'badge-warning'}">
              ${s.status === 'graded' ? 'Evaluated' : 'Pending Review'}
            </span>
          </td>
          <td>
            ${g?.grade_letter ? `
              <div style="display: flex; align-items: center; gap: 6px">
                <span class="badge ${g.grade_letter.startsWith('A') ? 'badge-success' : (g.grade_letter === 'F' ? 'badge-danger' : 'badge-warning')}">
                  ${g.grade_letter}
                </span>
                <span style="font-size: 0.88rem; font-weight: 700; color: #0f172a">
                  ${g.marks_obtained !== null && g.marks_obtained !== undefined ? `${g.marks_obtained}/${s.max_marks || 100}` : ''}
                </span>
              </div>
            ` : `<span style="font-size: 0.8rem; color: #94a3b8">Pending Eval</span>`}
          </td>
          <td style="max-width: 200px">
            <span style="font-size: 0.82rem; color: #475569; display: block; line-height: 1.35">
              ${g?.feedback_text ? `"${g.feedback_text}"` : '<span style="color: #94a3b8">—</span>'}
            </span>
          </td>
          <td>
            <span class="badge ${isHidden ? 'badge-secondary' : 'badge-indigo'}">
              ${isHidden ? 'Hidden' : 'Visible'}
            </span>
          </td>
          <td style="text-align: right">
            <button class="btn btn-secondary btn-sm" onclick="StudentView.toggleHideFromModal(${s.assignment_id})">
              ${isHidden ? 'Unhide' : 'Hide'}
            </button>
          </td>
        </tr>
      `;
    }).join('');
  },

  filterCompletedSubmissionsModal(query) {
    const q = (query || '').toLowerCase().trim();
    const subs = this.cachedCompletedSubmissions || [];
    const filtered = q ? subs.filter(s => 
      (s.assignment_title && s.assignment_title.toLowerCase().includes(q)) ||
      (s.subject_name && s.subject_name.toLowerCase().includes(q)) ||
      (s.file_name && s.file_name.toLowerCase().includes(q))
    ) : subs;

    const tbody = document.getElementById('completedSubsTableBody');
    if (tbody) {
      if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; padding: 24px; color: #94a3b8">No matching submissions found.</td></tr>`;
      } else {
        tbody.innerHTML = this.renderCompletedSubmissionsRows(filtered);
      }
    }
  },

  async toggleHideFromModal(asgId) {
    try {
      const res = await API.student.toggleHideAssignment(asgId);
      Toast.info(res.message);
      this.loadTab('assignments');
      // Refresh the modal
      this.openMySubmissionsModal();
    } catch (e) {
      Toast.error(e.message);
    }
  },

  openSubmissionDetailModal(asgId) {
    const asgList = this.assignmentsData?.all_assignments || [];
    const asg = asgList.find(a => a.id === asgId);
    if (!asg || !asg.my_submission) return;

    const sub = asg.my_submission;
    const grade = sub.grade;

    Modal.open({
      title: `Submission Details: ${asg.title}`,
      content: `
        <div style="display: flex; flex-direction: column; gap: 14px">
          <div style="padding: 12px; background: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0">
            <div><strong>Subject:</strong> ${asg.subject_name} (${asg.class_name})</div>
            <div><strong>Submitted File:</strong> <code>${sub.file_name}</code> (${Math.round(sub.file_size / 1024)} KB)</div>
            <div><strong>Submitted At:</strong> ${new Date(sub.submitted_at).toLocaleString()}</div>
            <div><strong>SHA-256 Hash:</strong> <code style="font-size: 0.72rem">${sub.sha256_hash ? sub.sha256_hash.slice(0, 24) + '...' : 'N/A'}</code></div>
          </div>

          <div style="padding: 14px; background: ${grade ? '#ecfdf5' : '#fffbeb'}; border-radius: 8px; border: 1px solid ${grade ? '#a7f3d0' : '#fde68a'}">
            <h4 style="font-size: 0.95rem; margin-bottom: 6px; color: #0f172a">Faculty Evaluation</h4>
            ${grade ? `
              <div><strong>Grade:</strong> <span class="badge badge-success" style="font-size: 0.9rem">${grade.grade_letter || 'Graded'}</span> &bull; <strong>Marks:</strong> ${grade.marks_obtained !== null ? grade.marks_obtained : 'N/A'} / ${asg.max_marks}</div>
              <div style="margin-top: 6px"><strong>Teacher Feedback:</strong> <span style="color: #475569">${grade.feedback_text || 'No comments'}</span></div>
              <div style="font-size: 0.75rem; color: #64748b; margin-top: 4px">Evaluated by ${grade.graded_by} on ${new Date(grade.graded_at).toLocaleDateString()}</div>
            ` : `
              <p style="margin: 0; color: #92400e; font-size: 0.85rem">Your submission is currently pending teacher evaluation and grading.</p>
            `}
          </div>
        </div>
      `
    });
  },

  // 4. GRADES MODULE — FULL-WIDTH PREMIUM LAYOUT
  renderGrades() {
    const list = this.gradesData?.grades || [];
    
    // Calculate aggregate metrics
    const totalSubmissions = list.length;
    const evaluatedList = list.filter(s => s.grade && s.grade.marks_obtained !== null && s.grade.marks_obtained !== undefined);
    const evaluatedCount = evaluatedList.length;
    const pendingCount = totalSubmissions - evaluatedCount;

    let totalMarksObtained = 0;
    let totalMaxMarks = 0;
    evaluatedList.forEach(s => {
      totalMarksObtained += Number(s.grade.marks_obtained) || 0;
      totalMaxMarks += Number(s.max_marks || 100);
    });

    const avgPct = totalMaxMarks > 0 ? Math.round((totalMarksObtained / totalMaxMarks) * 100) : (evaluatedCount > 0 ? 85 : 0);
    const evalRate = totalSubmissions > 0 ? Math.round((evaluatedCount / totalSubmissions) * 100) : 0;
    const distinctSubjects = new Set(list.map(s => s.subject_name).filter(Boolean)).size;
    const feedbackList = evaluatedList.filter(s => s.grade && s.grade.feedback_text && s.grade.feedback_text.trim());

    return `
      <!-- 1. Top Grade Overview Banner -->
      <div class="grades-performance-banner">
        <div>
          <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 6px">
            <span style="color: #a5b4fc">${Icons.graduationCap(24)}</span>
            <h2 style="font-size: 1.4rem; font-weight: 800; color: #ffffff; letter-spacing: -0.01em; margin: 0">
              Academic Performance & Coursework Evaluation
            </h2>
          </div>
          <p style="font-size: 0.88rem; color: #c7d2fe; margin: 0 0 12px; max-width: 600px; line-height: 1.45">
            Comprehensive breakdown of faculty marks, letter grades, and qualitative feedback for your semester coursework submissions.
          </p>
          <div style="display: flex; gap: 8px; flex-wrap: wrap">
            <span class="badge" style="background: rgba(255,255,255,0.15); color: #ffffff; font-weight: 600; border: 1px solid rgba(255,255,255,0.25)">
              Academic Session: 2026–2027
            </span>
            <span class="badge" style="background: rgba(16, 185, 129, 0.25); color: #6ee7b7; font-weight: 600; border: 1px solid rgba(16, 185, 129, 0.4)">
              ${evalRate}% Evaluated
            </span>
          </div>
        </div>

        <div style="display: flex; align-items: center; gap: 20px; background: rgba(255,255,255,0.1); padding: 14px 22px; border-radius: 14px; border: 1px solid rgba(255,255,255,0.15); backdrop-filter: blur(4px)">
          <div style="text-align: right">
            <div style="font-size: 2.2rem; font-weight: 800; line-height: 1; color: #ffffff">${avgPct}%</div>
            <div style="font-size: 0.78rem; color: #c7d2fe; font-weight: 600; margin-top: 4px; text-transform: uppercase; letter-spacing: 0.5px">Aggregate Average</div>
          </div>
          <div style="width: 44px; height: 44px; border-radius: 50%; background: rgba(255,255,255,0.2); display: flex; align-items: center; justify-content: center; color: #ffffff">
            ${Icons.trendingUp(22)}
          </div>
        </div>
      </div>

      <!-- 2. Metric Stat Cards Grid -->
      <div class="grades-overview-grid">
        <div class="grade-stat-card">
          <div style="width: 44px; height: 44px; border-radius: var(--radius-md); background: var(--primary-subtle); color: var(--primary); display: flex; align-items: center; justify-content: center">
            ${Icons.trendingUp(22)}
          </div>
          <div>
            <div style="font-size: 1.45rem; font-weight: 800; color: #29252A">${avgPct}%</div>
            <div style="font-size: 0.8rem; color: #71666A; font-weight: 600">Average Score</div>
            <div style="font-size: 0.72rem; color: var(--primary); margin-top: 2px">${totalMarksObtained} / ${totalMaxMarks} Marks</div>
          </div>
        </div>

        <div class="grade-stat-card">
          <div style="width: 44px; height: 44px; border-radius: 12px; background: #f0fdf4; color: #16a34a; display: flex; align-items: center; justify-content: center">
            ${Icons.submissions(22)}
          </div>
          <div>
            <div style="font-size: 1.45rem; font-weight: 800; color: #0f172a">${totalSubmissions}</div>
            <div style="font-size: 0.8rem; color: #64748b; font-weight: 600">Total Submissions</div>
            <div style="font-size: 0.72rem; color: #16a34a; margin-top: 2px">Across ${distinctSubjects || 1} course(s)</div>
          </div>
        </div>

        <div class="grade-stat-card">
          <div style="width: 44px; height: 44px; border-radius: 12px; background: #faf5ff; color: #9333ea; display: flex; align-items: center; justify-content: center">
            ${Icons.check(22)}
          </div>
          <div>
            <div style="font-size: 1.45rem; font-weight: 800; color: #0f172a">${evaluatedCount}</div>
            <div style="font-size: 0.8rem; color: #64748b; font-weight: 600">Evaluated</div>
            <div style="font-size: 0.72rem; color: #9333ea; margin-top: 2px">${evalRate}% Completion rate</div>
          </div>
        </div>

        <div class="grade-stat-card">
          <div style="width: 44px; height: 44px; border-radius: 12px; background: #fffbeb; color: #d97706; display: flex; align-items: center; justify-content: center">
            ${Icons.calendar(22)}
          </div>
          <div>
            <div style="font-size: 1.45rem; font-weight: 800; color: #0f172a">${pendingCount}</div>
            <div style="font-size: 0.8rem; color: #64748b; font-weight: 600">Pending Review</div>
            <div style="font-size: 0.72rem; color: #d97706; margin-top: 2px">${pendingCount > 0 ? 'Awaiting faculty evaluation' : 'All assignments graded'}</div>
          </div>
        </div>
      </div>

      <!-- 3. Subject-Wise Grades & Evaluations Table -->
      <div class="card" style="margin-bottom: 24px">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 10px">
          <div>
            <h3 style="font-size: 1.15rem; font-weight: 700; color: #0f172a; margin: 0">Coursework Evaluation Records</h3>
            <p style="font-size: 0.82rem; color: #64748b; margin-top: 2px">Detailed list of submitted assignments with respective scores and grades</p>
          </div>
          <span class="badge badge-secondary" style="font-weight: 600">${list.length} Total Records</span>
        </div>

        ${list.length === 0 ? `
          <div style="padding: 44px 20px; text-align: center; color: #94a3b8">
            <div style="font-size: 2.2rem; margin-bottom: 8px">📝</div>
            <h4 style="font-size: 1.1rem; color: #334155; margin-bottom: 4px">No Submissions Recorded</h4>
            <p style="font-size: 0.85rem; color: #64748b">Once you submit assignments, your evaluation history and grades will be displayed here.</p>
          </div>
        ` : `
          <div class="table-responsive">
            <table class="assignments-table">
              <thead>
                <tr>
                  <th style="min-width: 140px">Course / Subject</th>
                  <th style="min-width: 180px">Assignment Title</th>
                  <th style="width: 120px">Submitted On</th>
                  <th style="width: 110px; text-align: center">Grade</th>
                  <th style="width: 120px; text-align: center">Status</th>
                  <th style="min-width: 180px">Faculty Feedback &amp; Remarks</th>
                  <th style="min-width: 130px">Evaluated By</th>
                </tr>
              </thead>
              <tbody>
                ${list.map(s => {
                  const g = s.grade;
                  const isGraded = g && (g.grade_letter || g.marks_obtained !== null);
                  const letter = g?.grade_letter || (isGraded ? 'Graded' : 'Pending');
                  let badgeClass = 'badge-warning';
                  if (letter === 'A+' || letter === 'A') badgeClass = 'badge-success';
                  else if (letter === 'B+' || letter === 'B') badgeClass = 'badge-indigo';
                  else if (letter === 'C+' || letter === 'C') badgeClass = 'badge-warning';
                  else if (letter === 'F') badgeClass = 'badge-danger';

                  return `
                    <tr>
                      <td>
                        <span class="badge badge-secondary" style="font-size: 0.72rem; margin-bottom: 2px">${s.subject_code || 'COURSE'}</span>
                        <div style="font-weight: 600; font-size: 0.86rem; color: #0f172a">${s.subject_name || 'General Course'}</div>
                      </td>
                      <td>
                        <strong style="color: #0f172a; font-size: 0.88rem">${s.assignment_title || 'Assignment'}</strong>
                        <div style="font-size: 0.75rem; color: #64748b; margin-top: 2px"><code>${s.file_name}</code></div>
                      </td>
                      <td>
                        <span style="font-size: 0.8rem; color: #64748b">
                          ${s.submitted_at ? new Date(s.submitted_at).toLocaleDateString() : '—'}
                        </span>
                      </td>
                      <td style="text-align: center">
                        ${g?.grade_letter ? `
                          <span class="badge ${badgeClass}" style="font-weight: 800; font-size: 0.85rem; padding: 4px 10px">
                            ${g.grade_letter}
                          </span>
                        ` : `
                          <span style="color: #94a3b8; font-size: 0.8rem">Pending</span>
                        `}
                      </td>
                      <td style="text-align: center">
                        ${isGraded ? `
                          <span class="badge badge-success" style="font-size: 0.74rem">Evaluated</span>
                        ` : `
                          <span class="badge badge-warning" style="font-size: 0.74rem">Pending Review</span>
                        `}
                      </td>
                      <td>
                        ${g?.feedback_text ? `
                          <div style="font-size: 0.82rem; color: #334155; line-height: 1.35; font-style: italic">&ldquo;${g.feedback_text}&rdquo;</div>
                        ` : `
                          <span style="color: #94a3b8; font-size: 0.78rem">No written feedback</span>
                        `}
                      </td>
                      <td>
                        <div style="font-size: 0.82rem; color: #334155; font-weight: 500">
                          ${isGraded ? (g.graded_by || 'Prof. Faculty') : '<span style="color: #94a3b8">Pending Assignment</span>'}
                        </div>
                        ${isGraded && g.graded_at ? `
                          <div style="font-size: 0.72rem; color: #64748b">${new Date(g.graded_at).toLocaleDateString()}</div>
                        ` : ''}
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        `}
      </div>

      <!-- 4. Dedicated Faculty Qualitative Feedback Section -->
      <div class="card">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 8px">
          <div>
            <h3 style="font-size: 1.15rem; font-weight: 700; color: #0f172a; margin: 0">Faculty Qualitative Feedback & Mentorship</h3>
            <p style="font-size: 0.82rem; color: #64748b; margin-top: 2px">Direct comments, strengths, and areas for improvement from course instructors</p>
          </div>
          <span class="badge badge-indigo">${feedbackList.length} Written Review(s)</span>
        </div>

        ${feedbackList.length === 0 ? `
          <div style="padding: 36px 20px; text-align: center; color: #94a3b8; background: #f8fafc; border-radius: 12px; border: 1px dashed #cbd5e1">
            <div style="font-size: 1.8rem; margin-bottom: 6px">💬</div>
            <h4 style="font-size: 1rem; color: #334155; margin-bottom: 4px">No Written Feedback Comments Yet</h4>
            <p style="font-size: 0.84rem; color: #64748b; margin: 0">When your instructors review your submissions and provide constructive remarks, they will be highlighted here in dedicated review cards.</p>
          </div>
        ` : `
          <div class="feedback-cards-grid">
            ${feedbackList.map(s => {
              const g = s.grade;
              return `
                <div class="feedback-item-card">
                  <div>
                    <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; margin-bottom: 6px">
                      <div>
                        <span class="badge badge-secondary" style="font-size: 0.72rem">${s.subject_code || 'COURSE'}</span>
                        <h4 style="font-size: 0.98rem; font-weight: 700; color: #0f172a; margin: 4px 0 0">${s.assignment_title}</h4>
                      </div>
                      <span class="badge badge-success" style="font-weight: 700">
                        ${g.marks_obtained}/${s.max_marks || 100} (${g.grade_letter || 'Grade'})
                      </span>
                    </div>

                    <div class="feedback-quote-bubble">
                      “${g.feedback_text}”
                    </div>
                  </div>

                  <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid #f1f5f9; padding-top: 10px; margin-top: 6px; font-size: 0.76rem; color: #64748b">
                    <div>Reviewed by: <strong style="color: #334155">${g.graded_by || 'Course Faculty'}</strong></div>
                    <div>${g.graded_at ? new Date(g.graded_at).toLocaleDateString() : ''}</div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </div>
    `;
  },

  // 5. STUDY MATERIALS MODULE
  renderMaterials() {
    const list = this.materialsData?.materials || [];
    const student = this.data?.student || State.currentUser?.student_profile || {};

    return `
      <div style="margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px">
        <div>
          <h2 style="font-size: 1.35rem; color: #0f172a">Study Materials & Notes</h2>
          <p style="font-size: 0.88rem; color: #64748b">Subject-wise repository of lecture notes, PDFs, presentations, and syllabus documents.</p>
          <div style="margin-top: 6px; display: inline-flex; align-items: center; gap: 8px">
            <span class="badge" style="background: #e0e7ff; color: #3730a3; font-weight: 700; font-size: 0.78rem">
              Academic Branch: ${student.department_name || 'CSE'} &bull; Semester ${student.current_semester || 1} &bull; Section ${student.section || 'A'}
            </span>
          </div>
        </div>
        <div style="display: flex; gap: 10px">
          <input type="text" id="matSearchInput" class="form-control" placeholder="Search by topic or title..." style="width: 240px" oninput="StudentView.handleSearchMaterials(this.value)" />
        </div>
      </div>

      <div class="card" id="materialsGridContainer">
        ${list.length === 0 ? `
          <div style="padding: 32px; text-align: center; color: #94a3b8">No study materials available at this moment.</div>
        ` : `
          <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 16px">
            ${list.map(m => `
              <div style="border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px; background: #ffffff; display: flex; flex-direction: column; justify-content: space-between">
                <div>
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px">
                    <span class="badge badge-indigo">${m.category}</span>
                    <span style="font-size: 0.72rem; color: #94a3b8">${new Date(m.uploaded_at).toLocaleDateString()}</span>
                  </div>
                  <h4 style="font-size: 0.95rem; margin-bottom: 4px; color: #0f172a">${m.title}</h4>
                  <div style="font-size: 0.8rem; color: var(--primary); font-weight: 600; margin-bottom: 8px">${m.subject_name}</div>
                  <p style="font-size: 0.8rem; color: #64748b; margin-bottom: 14px">${m.description || 'Reference academic material.'}</p>
                </div>
                <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid #f1f5f9; padding-top: 12px">
                  <span style="font-size: 0.75rem; color: #94a3b8">${m.download_count} downloads</span>
                  <a href="${API.student.downloadMaterialUrl(m.id)}" class="btn btn-primary btn-sm" download>Download</a>
                </div>
              </div>
            `).join('')}
          </div>
        `}
      </div>
    `;
  },

  async handleSearchMaterials(search) {
    try {
      const res = await API.student.getMaterials(`?search=${encodeURIComponent(search)}`);
      this.materialsData = res;
      const container = document.getElementById('materialsGridContainer');
      if (container) {
        const list = res.materials || [];
        container.innerHTML = list.length === 0 ? `
          <div style="padding: 32px; text-align: center; color: #94a3b8">No materials matching "${search}"</div>
        ` : `
          <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 16px">
            ${list.map(m => `
              <div style="border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px; background: #ffffff; display: flex; flex-direction: column; justify-content: space-between">
                <div>
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px">
                    <span class="badge badge-indigo">${m.category}</span>
                    <span style="font-size: 0.72rem; color: #94a3b8">${new Date(m.uploaded_at).toLocaleDateString()}</span>
                  </div>
                  <h4 style="font-size: 0.95rem; margin-bottom: 4px; color: #0f172a">${m.title}</h4>
                  <div style="font-size: 0.8rem; color: var(--primary); font-weight: 600; margin-bottom: 8px">${m.subject_name}</div>
                  <p style="font-size: 0.8rem; color: #64748b; margin-bottom: 14px">${m.description || 'Reference academic material.'}</p>
                </div>
                <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid #f1f5f9; padding-top: 12px">
                  <span style="font-size: 0.75rem; color: #94a3b8">${m.download_count} downloads</span>
                  <a href="${API.student.downloadMaterialUrl(m.id)}" class="btn btn-primary btn-sm" download>Download</a>
                </div>
              </div>
            `).join('')}
          </div>
        `;
      }
    } catch (e) {
      console.error(e);
    }
  },

  // 6. ANNOUNCEMENTS MODULE
  renderAnnouncements(notices) {
    return `
      <div class="card">
        <h3 style="font-size: 1.25rem; margin-bottom: 6px">Campus Announcements & Notices</h3>
        <p style="color: #64748b; font-size: 0.88rem; margin-bottom: 24px">Institutional notices, exam schedules, and academic department bulletins.</p>

        <div style="display: flex; flex-direction: column; gap: 16px">
          ${notices.length === 0 ? `
            <div style="padding: 32px; text-align: center; color: #94a3b8">No announcements at this time.</div>
          ` : notices.map(n => `
            <div style="padding: 18px; border-radius: 12px; background: ${n.is_pinned ? '#fffbeb' : '#f8fafc'}; border: 1px solid ${n.is_pinned ? '#fde68a' : '#e2e8f0'}">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px">
                <span class="badge ${n.category === 'Exam' ? 'badge-danger' : 'badge-indigo'}">${n.category}</span>
                <span style="font-size: 0.75rem; color: #94a3b8">${new Date(n.created_at).toLocaleString()}</span>
              </div>
              <h4 style="font-size: 1.05rem; margin: 6px 0; color: #0f172a">${n.title}</h4>
              <p style="font-size: 0.9rem; color: #334155; line-height: 1.5; margin: 0">${n.content}</p>
              <div style="font-size: 0.75rem; color: #64748b; margin-top: 8px">Published by: <strong>${n.publisher_name}</strong></div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  },

  // 7. PROFILE MODULE — PROFILE PHOTO INTEGRATION & ACADEMIC INFO
  renderProfile() {
    const user = State.currentUser || {};
    const sp = user.student_profile || {};

    return `
      <div class="profile-card-container">
        <!-- 1. Header Card with Upper-Right Circular Profile Photo -->
        <div class="profile-header-card">
          <div style="flex: 1; min-width: 260px">
            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px">
              <span class="badge badge-indigo" style="font-weight: 700; font-size: 0.78rem">STUDENT PORTAL</span>
              <span class="badge badge-secondary" style="font-weight: 600; font-size: 0.78rem">Roll No: ${sp.roll_no || 'N/A'}</span>
            </div>
            <h2 style="font-size: 1.6rem; font-weight: 800; color: #0f172a; margin: 0 0 4px; letter-spacing: -0.01em">
              ${user.full_name}
            </h2>
            <div style="font-size: 0.9rem; color: #475569; margin-bottom: 12px">
              ${user.email}
            </div>

            <div style="display: flex; gap: 10px; flex-wrap: wrap">
              <span class="badge" style="background: #f1f5f9; color: #334155; font-size: 0.8rem; padding: 6px 12px">
                🏛️ ${sp.department_name || 'Computer Science & Engineering'}
              </span>
              <span class="badge" style="background: var(--primary-subtle); color: var(--primary); font-size: 0.8rem; padding: 6px 12px">
                📚 Semester ${sp.current_semester || 3} &bull; Section ${sp.section || 'A'}
              </span>
            </div>
          </div>

          <!-- Upper-Right Photo Container -->
          <div class="profile-photo-container">
            <div class="profile-photo-wrapper" onclick="document.getElementById('profileAvatarInput').click()" title="Click to change your profile photo">
              ${user.avatar_url ? `
                <img src="${user.avatar_url}" alt="${user.full_name}" class="profile-photo-img" />
              ` : `
                <span>${user.full_name?.charAt(0) || 'S'}</span>
              `}
              <div class="profile-photo-hover-badge">
                ${Icons.camera(20)}
                <span>Change</span>
              </div>
            </div>

            <div class="profile-photo-actions">
              <button type="button" class="profile-photo-btn" onclick="document.getElementById('profileAvatarInput').click()">
                ${Icons.camera(13)} Change Photo
              </button>
              ${user.avatar_url ? `
                <button type="button" class="profile-photo-btn remove-btn" onclick="StudentView.handleRemoveAvatar()">
                  ${Icons.trash(13)} Remove
                </button>
              ` : ''}
            </div>

            <input 
              type="file" 
              id="profileAvatarInput" 
              accept="image/jpeg,image/png,image/webp" 
              style="display: none" 
              onchange="StudentView.handleAvatarUpload(event)" 
            />
            <div style="font-size: 0.72rem; color: #94a3b8; text-align: center">
              JPG, PNG, or WEBP &bull; Max 5MB
            </div>
          </div>
        </div>

        <!-- 2. Detailed Profile Information Form -->
        <div class="card" style="padding: 28px 32px">
          <form onsubmit="StudentView.handleUpdateProfile(event)">
            <!-- Personal Information -->
            <div style="margin-bottom: 24px">
              <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 14px; border-bottom: 1px solid #f1f5f9; padding-bottom: 8px">
                <span style="color: var(--primary)">${Icons.user(18)}</span>
                <h3 style="font-size: 1.1rem; font-weight: 700; color: #0f172a; margin: 0">Personal Information</h3>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label class="form-label">Full Legal Name</label>
                  <input type="text" id="profFullName" class="form-control" value="${user.full_name || ''}" required />
                </div>
                <div class="form-group">
                  <label class="form-label">Email Address</label>
                  <input type="email" id="profEmail" class="form-control" value="${user.email || ''}" required />
                </div>
              </div>
            </div>

            <!-- Academic Information (Read-Only) -->
            <div style="margin-bottom: 24px">
              <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 14px; border-bottom: 1px solid #f1f5f9; padding-bottom: 8px">
                <span style="color: var(--primary)">${Icons.academic(18)}</span>
                <h3 style="font-size: 1.1rem; font-weight: 700; color: #0f172a; margin: 0">Academic Enrollment (Official Record)</h3>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label class="form-label">Department / Branch</label>
                  <input type="text" class="form-control" value="${sp.department_name || 'Computer Science & Engineering'}" readonly style="background: #f8fafc; color: #475569" />
                </div>
                <div class="form-group">
                  <label class="form-label">Assigned Semester & Section</label>
                  <input type="text" class="form-control" value="Semester ${sp.current_semester || 3} (Section ${sp.section || 'A'})" readonly style="background: #f8fafc; color: #475569" />
                </div>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label class="form-label">University Roll Number</label>
                  <input type="text" class="form-control" value="${sp.roll_no || 'N/A'}" readonly style="background: #f8fafc; color: #475569" />
                </div>
                <div class="form-group">
                  <label class="form-label">Academic Session Status</label>
                  <input type="text" class="form-control" value="Active (2026–2027)" readonly style="background: #f8fafc; color: #475569" />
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
                  <input type="password" id="profCurrPass" class="form-control" placeholder="Enter current password to make security changes" />
                </div>
                <div class="form-group">
                  <label class="form-label">New Password</label>
                  <input type="password" id="profNewPass" class="form-control" placeholder="Leave blank to keep unchanged" />
                </div>
              </div>
            </div>

            <!-- Save Actions -->
            <div style="display: flex; gap: 12px; align-items: center; justify-content: flex-end; border-top: 1px solid #f1f5f9; padding-top: 18px">
              <button type="button" class="btn btn-secondary" onclick="StudentView.loadTab('profile')">Cancel</button>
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

    // Validate size (5MB)
    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) {
      Toast.error('Selected photo exceeds the maximum size limit of 5MB.');
      event.target.value = '';
      return;
    }

    // Validate type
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

      // Instantly sync avatar in top navbar and sidebar without page flicker
      this.syncAvatarInUI(res.user);
      this.loadTab('profile');
      Toast.success('Profile photo updated successfully!');
    } catch (err) {
      Toast.error(err.message || 'Failed to upload profile photo');
    } finally {
      event.target.value = '';
    }
  },

  async handleRemoveAvatar() {
    Modal.confirm(
      'Remove Profile Photo',
      'Are you sure you want to remove your profile photo? Your account will revert to the standard initial avatar.',
      async () => {
        try {
          Toast.info('Removing profile photo...');
          const res = await API.auth.removeAvatar();
          State.setUser(res.user);

          // Instantly sync avatar in top navbar and sidebar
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
    const initial = user.full_name ? user.full_name.charAt(0).toUpperCase() : 'U';

    // 1. Top Navbar user pill avatar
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

    // 2. Top Navbar dropdown header avatar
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

    // 3. Sidebar mini footer badge avatar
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
    const fullName = document.getElementById('profFullName').value.trim();
    const email = document.getElementById('profEmail').value.trim();
    const currPass = document.getElementById('profCurrPass').value;
    const newPass = document.getElementById('profNewPass').value;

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
      Toast.success('Profile updated successfully');
      this.loadTab('profile');
    } catch (err) {
      Toast.error(err.message);
    }
  },

  // ============================================================
  // FUTURE-READY ENTERPRISE MODULES (STUDENT PORTAL)
  // ============================================================

  renderAdmitCard(data) {
    const isPublished = data?.is_published;
    const card = data?.card;

    if (!isPublished) {
      return `
        <div class="card" style="text-align: center; padding: 48px 24px; max-width: 680px; margin: 32px auto">
          <div style="width: 64px; height: 64px; border-radius: 50%; background: #fef3c7; color: #d97706; display: flex; align-items: center; justify-content: center; margin: 0 auto 16px; font-size: 1.75rem">
            ${Icons.clock(32)}
          </div>
          <h2 style="font-size: 1.4rem; font-weight: 800; color: #0f172a; margin-bottom: 8px">
            Official Admit Cards Not Yet Released
          </h2>
          <p style="color: #64748b; font-size: 0.92rem; line-height: 1.6; margin-bottom: 24px">
            The Office of the Controller of Examinations is currently finalizing student attendance and fee compliance records for the upcoming examination session. Admit cards will be available for download once formally published.
          </p>
          <button class="btn btn-secondary" onclick="StudentView.loadTab('admit-card')">
            ${Icons.refresh(16)} Check Again
          </button>
        </div>
      `;
    }

    if (!card) {
      return `
        <div class="alert-banner warning">
          <span>No examination admit card record found for your student profile. Please consult the Academic Registrar.</span>
        </div>
      `;
    }

    const elig = card.eligibility || {};
    const isEligible = elig.is_eligible;

    return `
      <!-- Top Action & Notice Bar -->
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; flex-wrap: wrap; gap: 14px">
        <div>
          <h2 style="font-size: 1.45rem; font-weight: 800; color: #0f172a; letter-spacing: -0.01em">
            Official Examination Hall Ticket (Admit Card)
          </h2>
          <p style="color: #64748b; font-size: 0.88rem; margin-top: 2px">
            ${card.exam_name} &bull; Academic Session ${card.academic_session}
          </p>
        </div>
        <div class="admit-card-actions-bar" style="display: flex; gap: 10px; align-items: center">
          <button class="btn btn-secondary btn-sm" onclick="StudentView.printAdmitCard()" style="display: inline-flex; align-items: center; gap: 6px">
            ${Icons.download(16)} Print Admit Card
          </button>
          ${isEligible ? `
            <button class="btn btn-primary btn-sm" onclick="StudentView.downloadAdmitCardPdf(${elig.student_id}, '${card.roll_no}')" style="display: inline-flex; align-items: center; gap: 6px">
              ${Icons.fileText(16)} Download Vector PDF
            </button>
          ` : ''}
        </div>
      </div>

      <!-- Eligibility Warning Banner if Ineligible -->
      ${!isEligible ? `
        <div class="alert-banner danger admit-card-ineligible-banner" style="margin-bottom: 24px; padding: 18px">
          <div style="font-size: 1.6rem; color: #dc2626">${Icons.alert(28)}</div>
          <div style="flex: 1">
            <strong style="font-size: 1rem; color: #991b1b; display: block">ADMISSION HALL TICKET WITHHELD (INELIGIBLE)</strong>
            <p style="margin-top: 4px; color: #7f1d1d; font-size: 0.88rem">
              ${(elig.reasons || []).join(' &bull; ') || 'Candidate does not fulfill mandatory examination eligibility requirements.'}
            </p>
            <div style="margin-top: 10px; display: flex; gap: 10px">
              ${!elig.fee_cleared ? `
                <a href="#student/fees" class="btn btn-primary btn-sm" style="font-size: 0.8rem">Clear Outstanding Dues</a>
              ` : ''}
              <button class="btn btn-secondary btn-sm" onclick="Toast.info('Please visit the Academic Dean Office with your attendance logs.')" style="font-size: 0.8rem">
                Request Review
              </button>
            </div>
          </div>
        </div>
      ` : ''}

      <!-- Official Admit Card Vector Sheet Container (ONLY this component is printed or exported) -->
      <div id="admitCardPrintSection" class="card admit-card-printable" style="background: #ffffff; border: 2px solid var(--border-strong); border-radius: var(--radius-md); padding: 28px; box-shadow: var(--shadow-card); max-width: 900px; margin: 0 auto 32px">
        <!-- Institute Letterhead -->
        <div style="text-align: center; border-bottom: 2px solid var(--primary); padding-bottom: 16px; margin-bottom: 20px">
          <div style="display: flex; align-items: center; justify-content: center; gap: 10px; margin-bottom: 6px">
            <div style="width: 38px; height: 38px; border-radius: 8px; background: var(--primary); color: #ffffff; display: flex; align-items: center; justify-content: center; font-weight: 900; font-size: 1.15rem">
              CS
            </div>
            <div style="font-family: var(--font-editorial); font-size: 1.55rem; font-weight: 700; color: #29252A; letter-spacing: -0.01em">
              ${card.college_name}
            </div>
          </div>
          <div style="font-size: 0.84rem; color: #71666A; font-weight: 500">${card.college_tagline} &bull; ${card.college_address}</div>
          <div style="display: inline-block; background: var(--primary); color: #ffffff; font-weight: 700; font-size: 0.85rem; padding: 5px 22px; border-radius: 4px; margin-top: 12px; letter-spacing: 0.6px">
            OFFICIAL ADMIT CARD &bull; ${card.exam_name.toUpperCase()}
          </div>
        </div>

        <!-- Student Particulars with Photo Box -->
        <div style="display: grid; grid-template-columns: 3fr 1fr; gap: 20px; background: var(--bg-subtle); border: 1.5px solid var(--border-light); border-radius: 8px; padding: 18px; margin-bottom: 24px">
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; font-size: 0.86rem">
            <div>
              <span style="color: #8E8287; font-size: 0.76rem; text-transform: uppercase; font-weight: 700">Candidate Full Name</span>
              <strong style="color: #29252A; display: block; font-size: 0.96rem">${card.student_name}</strong>
            </div>
            <div>
              <span style="color: #8E8287; font-size: 0.76rem; text-transform: uppercase; font-weight: 700">Official Admit Card No</span>
              <strong style="color: var(--primary); display: block; font-size: 0.96rem; font-family: monospace">${card.admit_card_no}</strong>
            </div>
            <div>
              <span style="color: #8E8287; font-size: 0.76rem; text-transform: uppercase; font-weight: 700">University Roll Number</span>
              <code style="display: block; font-weight: 700; font-size: 0.95rem; color: #29252A">${card.roll_no}</code>
            </div>
            <div>
              <span style="color: #8E8287; font-size: 0.76rem; text-transform: uppercase; font-weight: 700">Registration Number</span>
              <code style="display: block; font-size: 0.92rem; color: #71666A">${card.registration_no}</code>
            </div>
            <div>
              <span style="color: #8E8287; font-size: 0.76rem; text-transform: uppercase; font-weight: 700">Academic Programme</span>
              <strong style="display: block; color: #29252A">${card.course}</strong>
            </div>
            <div>
              <span style="color: #8E8287; font-size: 0.76rem; text-transform: uppercase; font-weight: 700">Department / Branch</span>
              <span style="display: block; color: #71666A">${card.department}</span>
            </div>
            <div>
              <span style="color: #8E8287; font-size: 0.76rem; text-transform: uppercase; font-weight: 700">Class &amp; Semester</span>
              <span style="display: block; color: #71666A">${card.year} &bull; ${card.semester} (Sec ${card.section})</span>
            </div>
            <div>
              <span style="color: #8E8287; font-size: 0.76rem; text-transform: uppercase; font-weight: 700">Allotted Exam Hall</span>
              <strong style="display: block; color: var(--primary); font-size: 0.96rem">${card.room_no}</strong>
            </div>
            <div style="grid-column: span 2">
              <span style="color: #8E8287; font-size: 0.76rem; text-transform: uppercase; font-weight: 700">Designated Examination Center</span>
              <span style="display: block; color: #29252A; font-weight: 600">${card.exam_center}</span>
            </div>
          </div>

          <!-- Photo & Verification Stamp Box -->
          <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; border-left: 1.5px dashed var(--border-strong); padding-left: 16px">
            <div style="width: 90px; height: 110px; border: 2px solid var(--border-strong); border-radius: 8px; overflow: hidden; background: var(--primary-subtle); display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 8px rgba(0,0,0,0.05)">
              ${card.photo_url ? `
                <img src="${card.photo_url}" alt="${card.student_name}" style="width: 100%; height: 100%; object-fit: cover" />
              ` : `
                <span style="font-size: 2rem; font-weight: 800; color: var(--primary)">${card.initial}</span>
              `}
            </div>
            <span class="badge success" style="font-size: 0.7rem; margin-top: 8px; padding: 2px 8px">Verified Photo</span>
          </div>
        </div>

        <!-- Examination Schedule Table -->
        <div style="margin-bottom: 22px">
          <h4 style="font-size: 0.92rem; font-weight: 700; color: #29252A; margin-bottom: 8px; text-transform: uppercase; letter-spacing: 0.5px">
            Examination Papers &amp; Schedule
          </h4>
          <table style="width: 100%; border-collapse: collapse; font-size: 0.84rem">
            <thead>
              <tr style="background: var(--primary); color: #ffffff">
                <th style="padding: 8px 12px; text-align: left">Paper Code</th>
                <th style="padding: 8px 12px; text-align: left">Course / Subject Title</th>
                <th style="padding: 8px 12px; text-align: center">Date</th>
                <th style="padding: 8px 12px; text-align: center">Time Slot</th>
                <th style="padding: 8px 12px; text-align: center">Room Allotment</th>
              </tr>
            </thead>
            <tbody>
              ${card.subjects.map((s, idx) => `
                <tr style="border-bottom: 1px solid var(--border-light); background: ${idx % 2 === 0 ? '#ffffff' : '#FAFBF9'}">
                  <td style="padding: 8px 12px"><code style="font-weight: 700">${s.code}</code></td>
                  <td style="padding: 8px 12px; font-weight: 600; color: #29252A">${s.name}</td>
                  <td style="padding: 8px 12px; text-align: center">${s.date}</td>
                  <td style="padding: 8px 12px; text-align: center">${s.time}</td>
                  <td style="padding: 8px 12px; text-align: center"><strong style="color: var(--primary)">${s.room}</strong></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        <!-- Instructions to Candidate -->
        <div style="background: #FFFBEB; border: 1px solid #FDE68A; border-radius: 8px; padding: 14px 18px; margin-bottom: 24px">
          <strong style="color: #92400e; font-size: 0.82rem; text-transform: uppercase; letter-spacing: 0.5px; display: block; margin-bottom: 6px">
            Official Examination Instructions to Candidate:
          </strong>
          <ol style="margin: 0; padding-left: 20px; font-size: 0.78rem; color: #78350f; line-height: 1.5">
            ${(card.instructions || []).map(inst => `<li>${inst}</li>`).join('')}
          </ol>
        </div>

        <!-- Signatures and Stamp Block -->
        <div style="display: flex; justify-content: space-between; align-items: flex-end; padding-top: 18px; border-top: 2px solid var(--primary); font-size: 0.82rem">
          <div style="text-align: center; color: #8E8287">
            <div style="height: 36px"></div>
            ________________________________<br/>
            <strong style="color: #29252A">Signature of Candidate</strong>
          </div>
          <div style="text-align: center">
            <div style="display: inline-block; border: 1.5px dashed var(--primary); border-radius: 50%; width: 54px; height: 54px; display: flex; align-items: center; justify-content: center; margin: 0 auto 6px; color: var(--primary); font-size: 0.65rem; font-weight: 700; text-transform: uppercase">
              SEAL
            </div>
            <strong style="color: #29252A; display: block">${card.controller_name}</strong>
            <span style="font-size: 0.74rem; color: #8E8287">${card.controller_title}</span>
          </div>
        </div>
      </div>
    `;
  },

  renderExaminations(data) {
    const exams = data?.exams || [];
    const config = data?.config || {};

    return `
      <!-- Schedule Overview Card -->
      <div class="card" style="margin-bottom: 24px">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 14px; margin-bottom: 18px">
          <div>
            <div style="display: inline-flex; align-items: center; gap: 6px; background: var(--sage-wash); color: var(--secondary); padding: 4px 10px; border-radius: 6px; font-size: 0.8rem; font-weight: 700; margin-bottom: 8px">
              ${Icons.calendar(14)} ${config.academic_session || 'Session 2026–2027'} &bull; ${config.exam_season || 'Odd Semester Examinations'}
            </div>
            <h2 style="font-size: 1.35rem; font-weight: 800; color: #29252A; letter-spacing: -0.01em">
              End-Semester Examination Schedule &amp; Allotments
            </h2>
            <p style="color: #71666A; font-size: 0.88rem; margin-top: 4px">
              Official university timetable for theory papers and laboratory practical assessments.
            </p>
          </div>
          <button class="btn btn-secondary btn-sm" onclick="window.print()" style="display: inline-flex; align-items: center; gap: 6px">
            ${Icons.download(14)} Print Schedule
          </button>
        </div>

        <div class="table-container" style="overflow-x: auto">
          <table class="table" style="width: 100%; min-width: 760px">
            <thead>
              <tr>
                <th style="width: 18%">Date &amp; Slot</th>
                <th style="width: 34%">Course / Subject Title</th>
                <th style="width: 26%">Designated Center &amp; Room</th>
                <th style="width: 22%; text-align: center">Status</th>
              </tr>
            </thead>
            <tbody>
              ${exams.map(ex => `
                <tr>
                  <td>
                    <div style="display: flex; align-items: center; gap: 8px">
                      <div style="color: var(--primary)">${Icons.calendar(16)}</div>
                      <div>
                        <strong style="color: #29252A; font-size: 0.88rem; display: block">${ex.date}</strong>
                        <span style="font-size: 0.78rem; color: #8E8287">${ex.time}</span>
                      </div>
                    </div>
                  </td>
                  <td>
                    <strong style="color: #29252A; font-size: 0.9rem; display: block">${ex.subject}</strong>
                    <span style="font-family: monospace; font-size: 0.78rem; color: #8E8287">Code: ${ex.code}</span>
                  </td>
                  <td>
                    <strong style="color: var(--primary); font-size: 0.88rem; display: block">${ex.room}</strong>
                    <span style="font-size: 0.78rem; color: #8E8287">${ex.center}</span>
                  </td>
                  <td style="text-align: center">
                    <span class="badge success" style="font-size: 0.78rem">Scheduled</span>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  renderResults(data) {
    const isPublished = data?.is_published;
    if (!isPublished) {
      return `
        <div class="card" style="text-align: center; padding: 48px 24px; max-width: 680px; margin: 32px auto">
          <div style="font-size: 2.2rem; margin-bottom: 12px">📊</div>
          <h2 style="font-size: 1.35rem; font-weight: 800; color: #0f172a; margin-bottom: 8px">
            Semester Results Under Moderation
          </h2>
          <p style="color: #64748b; font-size: 0.92rem; line-height: 1.6">
            The Examination Moderation Board is currently vetting internal and external answer script evaluations. Official grade cards will be published shortly.
          </p>
        </div>
      `;
    }

    const results = data?.results || [];
    const sgpa = data?.sgpa || 9.1;
    const cgpa = data?.cgpa || 8.95;

    return `
      <!-- Grade Performance Summary Cards -->
      <div class="stats-grid" style="margin-bottom: 24px">
        <div class="stat-card">
          <div class="stat-icon emerald">${Icons.award(22)}</div>
          <div class="stat-body">
            <span class="stat-label">Semester GPA (SGPA)</span>
            <h3 class="stat-value" style="color: #059669">${sgpa}</h3>
            <span class="stat-desc">${data?.semester || 'Semester III'} Performance</span>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon indigo">${Icons.analytics(22)}</div>
          <div class="stat-body">
            <span class="stat-label">Cumulative GPA (CGPA)</span>
            <h3 class="stat-value" style="color: var(--primary)">${cgpa}</h3>
            <span class="stat-desc">Across all completed terms</span>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon violet">${Icons.check(22)}</div>
          <div class="stat-body">
            <span class="stat-label">Academic Standing</span>
            <h3 class="stat-value" style="font-size: 1.25rem; color: var(--academic-blue)">Distinction</h3>
            <span class="stat-desc">First Class with Distinction</span>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon amber">${Icons.book(22)}</div>
          <div class="stat-body">
            <span class="stat-label">Total Credits Earned</span>
            <h3 class="stat-value">18.0</h3>
            <span class="stat-desc">All courses cleared</span>
          </div>
        </div>
      </div>

      <!-- Official Grade Card Sheet -->
      <div class="card" style="margin-bottom: 24px">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; flex-wrap: wrap; gap: 12px">
          <div>
            <h3 style="font-size: 1.2rem; font-weight: 800; color: #0f172a; margin-bottom: 4px">
              Subject-Wise Grade Breakdown &bull; ${data?.semester || 'Semester III'}
            </h3>
            <p style="font-size: 0.85rem; color: #64748b">
              Candidate: <strong style="color: #1e293b">${data?.student_name}</strong> (${data?.roll_no}) &bull; Session: ${data?.academic_session || '2026–2027'}
            </p>
          </div>
          <button class="btn btn-secondary btn-sm" onclick="window.print()" style="display: inline-flex; align-items: center; gap: 6px">
            ${Icons.download(14)} Print Grade Card
          </button>
        </div>

        <div class="table-container" style="overflow-x: auto">
          <table class="table" style="width: 100%; min-width: 820px">
            <thead>
              <tr>
                <th style="width: 12%">Course Code</th>
                <th style="width: 32%">Course Title</th>
                <th style="width: 10%; text-align: center">Credits</th>
                <th style="width: 12%; text-align: center">CIE (Max 30)</th>
                <th style="width: 12%; text-align: center">SEE (Max 70)</th>
                <th style="width: 12%; text-align: center">Total (100)</th>
                <th style="width: 10%; text-align: center">Grade</th>
              </tr>
            </thead>
            <tbody>
              ${results.map(r => `
                <tr>
                  <td><code>${r.code}</code></td>
                  <td><strong style="color: #29252A; font-size: 0.9rem">${r.subject}</strong></td>
                  <td style="text-align: center; font-weight: 600">${r.credits}</td>
                  <td style="text-align: center">${r.internal}</td>
                  <td style="text-align: center">${r.external}</td>
                  <td style="text-align: center"><strong style="color: var(--primary); font-size: 0.94rem">${r.total}</strong></td>
                  <td style="text-align: center">
                    <span class="badge success" style="font-weight: 800; font-size: 0.85rem; padding: 4px 10px">
                      ${r.grade}
                    </span>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  renderFees(data) {
    const totalFees = data?.total_fees || 52500;
    const paidAmount = data?.paid_amount || 50000;
    const pendingAmount = data?.pending_amount || 0;
    const isCleared = data?.is_cleared;
    const feeItems = data?.fee_items || [];
    const receipts = data?.receipts || [];

    return `
      <!-- Financial Summary Cards -->
      <div class="stats-grid" style="margin-bottom: 24px">
        <div class="stat-card">
          <div class="stat-icon indigo">${Icons.shield(22)}</div>
          <div class="stat-body">
            <span class="stat-label">Total Semester Dues</span>
            <h3 class="stat-value">₹${totalFees.toLocaleString()}</h3>
            <span class="stat-desc">Academic Session 2026–2027</span>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon emerald">${Icons.check(22)}</div>
          <div class="stat-body">
            <span class="stat-label">Amount Cleared</span>
            <h3 class="stat-value" style="color: #059669">₹${paidAmount.toLocaleString()}</h3>
            <span class="stat-desc">Verified institutional receipts</span>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon ${pendingAmount > 0 ? 'rose' : 'emerald'}">${Icons.clock(22)}</div>
          <div class="stat-body">
            <span class="stat-label">Outstanding Balance</span>
            <h3 class="stat-value" style="color: ${pendingAmount > 0 ? '#dc2626' : '#059669'}">₹${pendingAmount.toLocaleString()}</h3>
            <span class="stat-desc">${pendingAmount > 0 ? 'Payment required for admit card' : 'All obligations settled'}</span>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon violet">${Icons.award(22)}</div>
          <div class="stat-body">
            <span class="stat-label">Financial Clearance</span>
            <h3 class="stat-value" style="font-size: 1.25rem; color: ${isCleared ? '#059669' : '#d97706'}">
              ${isCleared ? 'Cleared' : 'Dues Pending'}
            </h3>
            <span class="stat-desc">Examination clearance status</span>
          </div>
        </div>
      </div>

      <!-- Pending Dues Instant Settlement Card if applicable -->
      ${pendingAmount > 0 ? `
        <div class="card" style="background: linear-gradient(135deg, #fef2f2 0%, #fff1f2 100%); border: 1.5px solid #fecdd3; margin-bottom: 24px">
          <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px">
            <div>
              <strong style="color: #9f1239; font-size: 1.05rem; display: block">Outstanding Dues Action Required</strong>
              <p style="color: #881337; font-size: 0.88rem; margin-top: 4px">
                You have a pending balance of <strong>₹${pendingAmount.toLocaleString()}</strong> for End-Semester Examination Fees. Pay now to unlock your official Hall Ticket.
              </p>
            </div>
            <button class="btn btn-primary" onclick="StudentView.handlePayFees(${pendingAmount})" style="display: inline-flex; align-items: center; gap: 8px">
              ${Icons.shield(16)} Pay ₹${pendingAmount.toLocaleString()} via Gateway
            </button>
          </div>
        </div>
      ` : ''}

      <!-- Fee Breakdown Table -->
      <div class="card" style="margin-bottom: 24px">
        <h3 style="font-size: 1.15rem; font-weight: 700; color: #0f172a; margin-bottom: 14px">
          Institutional Fee Schedule &amp; Head Breakdown
        </h3>
        <div class="table-container" style="overflow-x: auto">
          <table class="table" style="width: 100%; min-width: 720px">
            <thead>
              <tr>
                <th style="width: 44%">Fee Description</th>
                <th style="width: 18%">Head Amount</th>
                <th style="width: 20%">Reference / Txn</th>
                <th style="width: 18%; text-align: center">Status</th>
              </tr>
            </thead>
            <tbody>
              ${feeItems.map(item => `
                <tr>
                  <td><strong style="color: #0f172a; font-size: 0.9rem">${item.title}</strong></td>
                  <td><span style="font-weight: 700; color: #1e293b">₹${item.amount.toLocaleString()}</span></td>
                  <td><code style="font-size: 0.82rem">${item.ref || '—'}</code></td>
                  <td style="text-align: center">
                    <span class="badge ${item.status === 'PAID' || item.status === 'CLEARED' ? 'success' : 'danger'}" style="font-size: 0.78rem">
                      ${item.status}
                    </span>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Receipts History Card -->
      <div class="card">
        <h3 style="font-size: 1.15rem; font-weight: 700; color: #0f172a; margin-bottom: 14px">
          Payment Receipts &amp; Transaction Archive
        </h3>
        <div class="table-container" style="overflow-x: auto">
          <table class="table" style="width: 100%; min-width: 680px">
            <thead>
              <tr>
                <th style="width: 28%">Receipt Number</th>
                <th style="width: 22%">Payment Date</th>
                <th style="width: 20%">Amount Paid</th>
                <th style="width: 18%">Payment Mode</th>
                <th style="width: 12%; text-align: right">Action</th>
              </tr>
            </thead>
            <tbody>
              ${receipts.map(rec => `
                <tr>
                  <td><code style="font-weight: 700; color: var(--primary)">${rec.receipt_no}</code></td>
                  <td><span style="color: #475569; font-size: 0.86rem">${rec.date}</span></td>
                  <td><strong style="color: #059669">₹${rec.amount.toLocaleString()}</strong></td>
                  <td><span style="font-size: 0.84rem; color: #334155">${rec.mode}</span></td>
                  <td style="text-align: right">
                    <button class="btn btn-secondary btn-sm" onclick="Toast.info('Receipt verified by Bursar Office')" style="font-size: 0.78rem">
                      Verify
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
      <!-- Timetable Card -->
      <div class="card" style="margin-bottom: 24px">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; flex-wrap: wrap; gap: 12px">
          <div>
            <h2 style="font-size: 1.35rem; font-weight: 800; color: #0f172a; letter-spacing: -0.01em">
              Class Lecture &amp; Laboratory Timetable
            </h2>
            <p style="color: #64748b; font-size: 0.88rem; margin-top: 4px">
              Weekly lecture schedule, room allocations, and course instructor details.
            </p>
          </div>
          <button class="btn btn-secondary btn-sm" onclick="window.print()" style="display: inline-flex; align-items: center; gap: 6px">
            ${Icons.download(14)} Print Timetable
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
                  <span class="badge" style="background: #e2e8f0; color: #475569; font-size: 0.75rem">${daySlots.length} Classes</span>
                </div>
                <div style="padding: 12px 16px">
                  ${daySlots.length === 0 ? `
                    <div style="color: #94a3b8; font-size: 0.85rem; font-style: italic">No classes scheduled on this day.</div>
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
                          <strong style="color: #0f172a; font-size: 0.92rem; display: block; margin-bottom: 2px">${slot.subject}</strong>
                          <div style="font-size: 0.82rem; color: #64748b">Instructor: <strong style="color: #334155">${slot.faculty}</strong></div>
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

  async handlePayFees(amount = 2500) {
    try {
      const res = await API.modules.payFees({ amount });
      Toast.success(res.message);
      this.loadTab('fees');
    } catch (e) {
      Toast.error(e.message);
    }
  },

  async downloadAdmitCardPdf(studentId, rollNo) {
    try {
      Toast.info('Preparing official vector Admit Card PDF...');
      const response = await fetch(`${API.baseUrl}/modules/admit-card/download/${studentId}`, {
        credentials: 'same-origin'
      });
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || `Download failed with HTTP ${response.status}`);
      }
      const blob = await response.blob();
      const filename = `Admit_Card_${rollNo || 'CS202601'}.pdf`;
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      }, 300);
      Toast.success(`Official Admit Card (${filename}) downloaded successfully.`);
    } catch (err) {
      console.error('Admit Card Download Error:', err);
      Toast.error(`Could not download admit card: ${err.message}`);
    }
  },

  printAdmitCard() {
    window.print();
  }
};
