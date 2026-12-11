/**
 * CampusSphere AI — Enterprise Admin Portal View & Modules
 */
const AdminView = {
  dashboardData: null,
  usersData: null,
  masterUserCounts: null,
  academicOptions: null,
  academicActiveTab: 'subjects',
  userFilterRole: '',
  userSearchTerm: '',
  subjectSearchTerm: '',
  subjectDeptFilter: '',
  selectedUserIds: new Set(),
  workloadData: null,
  workloadFilters: {
    department_id: '',
    semester: '',
    subject_id: '',
    section: '',
    session_id: ''
  },
  workloadSearchTerm: '',
  allocationRows: [],
  advancedFilters: {
    role: '',
    department_id: '',
    academic_year: '',
    semester: '',
    section: '',
    status: ''
  },
  isFiltersExpanded: false,

  async render(activeTab = 'overview') {
    return `
      <div class="portal-container">
        ${Sidebar.render(activeTab)}
        <div class="main-wrapper">
          ${Navbar.render(this.getTabTitle(activeTab))}
          <div class="content-body" id="adminContentContainer">
            <div style="text-align: center; padding: 60px 20px; color: #64748b">
              <div style="font-size: 2.2rem; margin-bottom: 12px; animation: pulseDot 1.5s infinite">⚡</div>
              <div style="font-size: 1rem; font-weight: 600; color: #0f172a">Loading CampusSphere Admin Console...</div>
            </div>
          </div>
        </div>
      </div>
    `;
  },

  getTabTitle(tab) {
    const titles = {
      overview: 'Institutional Dashboard & Analytics',
      users: 'User Management (Students & Faculty)',
      'faculty-allocation': 'Faculty Workload',
      workload: 'Faculty Workload',
      academic: 'Academic Structure & Curriculum',
      attendance: 'Campus Attendance Analytics',
      'admit-cards': 'Admit Card Generation & Screening Console',
      examinations: 'Examination Schedule & Room Allocations',
      results: 'Result & Gradebook Management',
      fees: 'Institutional Fee & Dues Management',
      timetables: 'Master Institutional Room Schedules',
      settings: 'Platform Configuration & Feature Modules',
      profile: 'Admin Profile & Security'
    };
    return titles[tab] || 'Admin Portal';
  },

  formatSessionCompact(raw) {
    if (typeof Navbar !== 'undefined' && Navbar.formatSessionCompact) {
      return Navbar.formatSessionCompact(raw);
    }
    if (!raw) return '2026–27';
    const str = String(raw).trim();
    const match = str.match(/(\d{4})\s*[-–/]\s*(\d{2,4})/);
    if (match) {
      const start = match[1];
      const end = match[2].length === 4 ? match[2].slice(2) : match[2];
      return `${start}–${end}`;
    }
    const cleaned = str.replace(/^Academic\s+(Term|Session)\s*/i, '').trim();
    return cleaned || '2026–27';
  },

  async loadTab(tab = 'overview') {
    const container = document.getElementById('adminContentContainer');
    if (!container) return;

    Navbar.bindEvents();

    try {
      if (tab === 'overview') {
        this.dashboardData = await API.admin.getDashboard();
        container.innerHTML = this.renderOverview();
        Charts.animateCounters();
        this.initializeOverviewCharts();
      } else if (tab === 'users') {
        const queryParams = {
          role: this.advancedFilters?.role || this.userFilterRole || '',
          search: this.userSearchTerm || '',
          department_id: this.advancedFilters?.department_id || '',
          academic_year: this.advancedFilters?.academic_year || '',
          semester: this.advancedFilters?.semester || '',
          section: this.advancedFilters?.section || '',
          status: this.advancedFilters?.status || ''
        };
        const [usersRes, deptsRes] = await Promise.all([
          API.admin.getUsers(queryParams),
          this.departments ? Promise.resolve({ departments: this.departments }) : API.admin.getDepartments().catch(() => ({ departments: [] }))
        ]);
        this.usersData = usersRes;
        if (deptsRes && deptsRes.departments) {
          this.departments = deptsRes.departments;
        }
        if (this.usersData?.counts) {
          this.masterUserCounts = this.usersData.counts;
        }
        container.innerHTML = this.renderUsers();
      } else if (tab === 'faculty-allocation' || tab === 'workload') {
        const queryParams = {
          department_id: this.workloadFilters?.department_id || '',
          semester: this.workloadFilters?.semester || '',
          subject_id: this.workloadFilters?.subject_id || '',
          section: this.workloadFilters?.section || '',
          session_id: this.workloadFilters?.session_id || '',
          search: this.workloadSearchTerm || ''
        };
        const [workloadRes, optionsRes] = await Promise.all([
          API.admin.getFacultyAllocations(queryParams),
          this.academicOptions ? Promise.resolve(this.academicOptions) : API.common.getAcademicOptions()
        ]);
        this.workloadData = workloadRes;
        this.academicOptions = optionsRes;
        if (typeof State !== 'undefined' && optionsRes) State.academicOptions = optionsRes;
        if (typeof Navbar !== 'undefined' && Navbar.updateSessionBadge) Navbar.updateSessionBadge();
        container.innerHTML = this.renderFacultyAllocation();
      } else if (tab === 'academic') {
        this.academicOptions = await API.common.getAcademicOptions();
        container.innerHTML = this.renderAcademic();
      } else if (tab === 'attendance') {
        const attStats = await API.admin.getAttendanceOverview();
        container.innerHTML = this.renderAttendance(attStats);
      } else if (tab === 'admit-cards') {
        const data = await API.modules.getAdmitCardStudents();
        container.innerHTML = this.renderAdmitCards(data);
      } else if (tab === 'examinations') {
        const data = await API.modules.getExamSchedule();
        container.innerHTML = this.renderExaminations(data);
      } else if (tab === 'results') {
        const data = await API.modules.getResultsOverview();
        container.innerHTML = this.renderResults(data);
      } else if (tab === 'fees') {
        const data = await API.modules.getFeesOverview();
        container.innerHTML = this.renderFees(data);
      } else if (tab === 'timetables') {
        const data = await API.modules.getTimetable();
        container.innerHTML = this.renderTimetables(data);
      } else if (tab === 'settings') {
        const settingsRes = await API.admin.getSettings();
        container.innerHTML = this.renderSettings(settingsRes.settings || []);
      } else if (tab === 'profile') {
        container.innerHTML = this.renderProfile();
      }
    } catch (err) {
      console.error(`Failed to load admin tab [${tab}]:`, err);
      container.innerHTML = `
        <div class="card" style="margin: 24px 0; padding: 32px; text-align: center; border: 1px solid #fee2e2; background: #fffdfd;">
          <div style="width: 48px; height: 48px; border-radius: 50%; background: #fef2f2; display: inline-flex; align-items: center; justify-content: center; margin-bottom: 14px;">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10"/>
              <line x1="12" y1="8" x2="12" y2="12"/>
              <line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
          </div>
          <h3 style="font-size: 1.15rem; color: #0f172a; margin-bottom: 6px;">Unable to Load Module Data</h3>
          <p style="font-size: 0.88rem; color: #64748b; max-width: 460px; margin: 0 auto 18px auto; line-height: 1.5;">
            ${(typeof escapeHtml === 'function' ? escapeHtml(err.message) : err.message) || 'An error occurred while communicating with the campus server.'}
          </p>
          <div style="display: flex; gap: 10px; justify-content: center;">
            <button class="btn btn-primary btn-sm" onclick="AdminView.loadTab('${tab}')">
              Retry Module
            </button>
            <button class="btn btn-secondary btn-sm" onclick="AdminView.loadTab('overview')">
              Return to Overview
            </button>
          </div>
        </div>
      `;
    }
  },

  // ============================================================
  // 1. INSTITUTIONAL DASHBOARD & ANALYTICS
  // ============================================================
  renderOverview() {
    const m = this.dashboardData?.metrics || {};
    const analytics = this.dashboardData?.analytics || {};
    const logs = this.dashboardData?.recent_logs || [];
    const modules = this.dashboardData?.optional_modules || [];

    return `
      <!-- Dashboard Header Toolbar -->
      <div style="margin-bottom: 24px; display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 14px">
        <div>
          <h2 style="font-size: 1.55rem; color: #0f172a; margin-bottom: 4px; letter-spacing: -0.02em">
            Institutional Dashboard
          </h2>
          <p style="color: #64748b; font-size: 0.92rem; margin: 0">
            Real-time campus metrics &bull; Session <strong>2026–2027</strong> &bull; Superuser: <strong>${State.currentUser?.full_name || 'Administrator'}</strong>
          </p>
        </div>
        <div style="display: flex; gap: 10px; flex-wrap: wrap">
          <button class="btn btn-primary btn-sm" onclick="AdminView.openCreateUserModal()">
            ${Icons.plus(16)} Add New User
          </button>
          <button class="btn btn-secondary btn-sm" onclick="AdminView.openBulkImportModal()">
            ${Icons.upload(16)} Bulk Import CSV
          </button>
          <button class="btn btn-secondary btn-sm" onclick="AdminView.loadTab('overview')">
            ${Icons.trendingUp(16)} Refresh
          </button>
        </div>
      </div>

      <!-- 6 Hero Statistic Cards with Count-Up Animations -->
      <div class="stats-grid">
        <!-- 1. Students -->
        <div class="stat-card">
          <div class="stat-icon indigo">${Icons.graduationCap(26)}</div>
          <div class="stat-details">
            <h4>Total Students</h4>
            <div class="stat-number" data-counter="${m.total_students || 0}">0</div>
            <div class="stat-subtext">
              <span class="badge badge-success" style="padding: 2px 6px; font-size: 0.7rem">+100% active</span>
              <span>across sections</span>
            </div>
          </div>
        </div>

        <!-- 2. Faculty -->
        <div class="stat-card">
          <div class="stat-icon violet">${Icons.teacher(26)}</div>
          <div class="stat-details">
            <h4>Faculty Members</h4>
            <div class="stat-number" data-counter="${m.total_teachers || 0}">0</div>
            <div class="stat-subtext">Active teaching staff</div>
          </div>
        </div>

        <!-- 3. Attendance Compliance -->
        <div class="stat-card">
          <div class="stat-icon emerald">${Icons.attendance(26)}</div>
          <div class="stat-details">
            <h4>College Attendance</h4>
            <div class="stat-number" data-counter="${m.college_attendance_percentage || 0}" data-counter-suffix="%">0%</div>
            <div class="stat-subtext">
              <span class="badge ${m.college_attendance_percentage >= 75 ? 'badge-success' : 'badge-warning'}" style="padding: 2px 6px; font-size: 0.7rem">
                ${m.college_attendance_percentage >= 75 ? 'Compliant' : 'Shortage'}
              </span>
              <span>institutional aggregate</span>
            </div>
          </div>
        </div>

        <!-- 4. Departments & Subjects -->
        <div class="stat-card">
          <div class="stat-icon amber">${Icons.academic(26)}</div>
          <div class="stat-details">
            <h4>Departments</h4>
            <div class="stat-number" data-counter="${m.total_departments || 0}">0</div>
            <div class="stat-subtext">${m.total_subjects || 0} registered subjects</div>
          </div>
        </div>

        <!-- 5. Assignments & Submissions -->
        <div class="stat-card">
          <div class="stat-icon indigo">${Icons.assignments(26)}</div>
          <div class="stat-details">
            <h4>Assignments</h4>
            <div class="stat-number" data-counter="${m.total_assignments || 0}">0</div>
            <div class="stat-subtext">${m.total_submissions || 0} student submissions</div>
          </div>
        </div>

        <!-- 6. Academic Session -->
        <div class="stat-card">
          <div class="stat-icon emerald">${Icons.calendar(26)}</div>
          <div class="stat-details">
            <h4>Academic Session</h4>
            <div class="stat-number" style="font-size: 1.65rem">2026–27</div>
            <div class="stat-subtext">
              <span style="width: 7px; height: 7px; border-radius: 50%; background: #10b981; display: inline-block"></span>
              <span>Semester 3 Active</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 2-Column Analytics Visualizations -->
      <div style="display: grid; grid-template-columns: 1.4fr 1fr; gap: 24px; margin-bottom: 28px; align-items: start">
        <!-- Chart 1: Department Enrollment -->
        <div class="card">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px">
            <div>
              <h3 style="font-size: 1.15rem; color: #0f172a; margin-bottom: 2px">Department-Wise Student Enrollment</h3>
              <p style="font-size: 0.8rem; color: #64748b; margin: 0">Student count distribution mapped by academic departments</p>
            </div>
            <span class="badge badge-indigo">Live DB Data</span>
          </div>
          <div style="height: 240px; position: relative">
            <canvas id="deptDistributionChart"></canvas>
          </div>
        </div>

        <!-- Chart 2: Year-wise Student Distribution -->
        <div class="card">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px">
            <div>
              <h3 style="font-size: 1.15rem; color: #0f172a; margin-bottom: 2px">Academic Year Breakdown</h3>
              <p style="font-size: 0.8rem; color: #64748b; margin: 0">Distribution across 1st to 4th year batches</p>
            </div>
            <span class="badge badge-indigo">Cohort View</span>
          </div>
          <div style="height: 240px; position: relative">
            <canvas id="yearDistributionChart"></canvas>
          </div>
        </div>
      </div>

      <!-- Bottom Grid: Audit Trail & Modular Features -->
      <div style="display: grid; grid-template-columns: 1.3fr 1fr; gap: 24px; align-items: start">
        <!-- System Audit Trail -->
        <div class="card">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px">
            <div>
              <h3 style="font-size: 1.15rem; color: #0f172a; margin-bottom: 2px">System Audit Trail & Academic Activity</h3>
              <p style="font-size: 0.8rem; color: #64748b; margin: 0">Immutable record of campus management actions</p>
            </div>
            <span class="badge badge-secondary">${logs.length} Recent Events</span>
          </div>

          ${logs.length === 0 ? `
            <div style="padding: 32px; text-align: center; color: #94a3b8">No audit logs recorded yet.</div>
          ` : `
            <div class="table-responsive">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>User</th>
                    <th>Action</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  ${logs.map(l => `
                    <tr>
                      <td style="font-size: 0.78rem; color: #64748b; white-space: nowrap">
                        ${l.timestamp ? new Date(l.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                      </td>
                      <td><strong>${l.user_name || 'System'}</strong></td>
                      <td><span class="badge badge-indigo">${l.action}</span></td>
                      <td style="font-size: 0.82rem; color: #475569; max-width: 240px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap">
                        ${l.details || '—'}
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `}
        </div>

        <!-- Optional Future Modules -->
        <div class="card">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px">
            <div>
              <h3 style="font-size: 1.15rem; color: #0f172a; margin-bottom: 2px">Future-Ready Modules</h3>
              <p style="font-size: 0.8rem; color: #64748b; margin: 0">Toggle upcoming campus capabilities</p>
            </div>
            <a href="#admin/settings" class="btn btn-secondary btn-sm" style="font-size: 0.75rem">Manage All</a>
          </div>

          <div style="display: flex; flex-direction: column; gap: 10px">
            ${modules.slice(0, 5).map(m => `
              <div style="padding: 12px 14px; background: #f8fafc; border-radius: 10px; border: 1px solid var(--border-light); display: flex; justify-content: space-between; align-items: center">
                <div>
                  <strong style="font-size: 0.88rem; color: #0f172a">${m.description}</strong>
                  <div style="font-size: 0.72rem; color: #64748b">Key: <code>${m.key}</code></div>
                </div>
                <button 
                  class="btn ${m.is_enabled ? 'btn-success' : 'btn-secondary'} btn-sm" 
                  style="font-size: 0.72rem; padding: 4px 10px" 
                  onclick="AdminView.toggleSetting('${m.key}')"
                >
                  ${m.is_enabled ? 'Active' : 'Enable'}
                </button>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  },

  initializeOverviewCharts() {
    const analytics = this.dashboardData?.analytics || {};
    const depts = analytics.department_distribution || [];
    const years = analytics.year_distribution || [];

    // Render Department Bar Chart
    if (depts.length > 0) {
      Charts.renderDepartmentDistribution('deptDistributionChart', depts);
    }
    // Render Year Doughnut Chart
    if (years.length > 0) {
      Charts.renderYearDistribution('yearDistributionChart', years);
    }
  },

  // ============================================================
  // 2. USER MANAGEMENT (ADVANCED FILTERS & BULK ACTIONS)
  // ============================================================
  renderUsers() {
    const users = this.usersData?.users || [];
    const counts = this.masterUserCounts || {
      total: users.length,
      student: users.filter(u => u.role === 'student').length,
      teacher: users.filter(u => u.role === 'teacher').length,
      admin: users.filter(u => u.role === 'admin').length
    };

    if (!this.selectedUserIds) {
      this.selectedUserIds = new Set();
    }
    if (!this.advancedFilters) {
      this.advancedFilters = {
        role: this.userFilterRole || '',
        department_id: '',
        academic_year: '',
        semester: '',
        section: '',
        status: ''
      };
    }

    const af = this.advancedFilters;
    const currentRole = af.role || this.userFilterRole || '';
    const isAcademicApplicable = (!currentRole || currentRole === 'student');

    // Count active non-empty filters
    let activeFilterCount = 0;
    if (af.department_id) activeFilterCount++;
    if (af.academic_year) activeFilterCount++;
    if (af.semester) activeFilterCount++;
    if (af.section) activeFilterCount++;
    if (af.status) activeFilterCount++;

    const depts = (this.departments && this.departments.length > 0) ? this.departments : [
      { id: 1, name: 'Computer Science & Engineering', code: 'CSE' },
      { id: 2, name: 'Information Technology', code: 'IT' },
      { id: 3, name: 'Electronics & Communication Engineering', code: 'ECE' },
      { id: 4, name: 'Electrical Engineering', code: 'EE' },
      { id: 5, name: 'Mechanical Engineering', code: 'ME' }
    ];

    const deptOptions = depts.map(d => `
      <option value="${d.id}" ${String(af.department_id) === String(d.id) ? 'selected' : ''}>
        ${d.name} (${d.code || 'DEPT'})
      </option>
    `).join('');

    // Semester options based on selected Academic Year
    let validSems = [1, 2, 3, 4, 5, 6, 7, 8];
    if (af.academic_year && this.YEAR_SEMESTER_MAP[af.academic_year]) {
      validSems = this.YEAR_SEMESTER_MAP[af.academic_year];
    }
    const curSemInt = af.semester ? parseInt(af.semester, 10) : null;
    const semOptions = validSems.map(s => `
      <option value="${s}" ${curSemInt === s ? 'selected' : ''}>Semester ${s}</option>
    `).join('');

    const isFiltered = (
      currentRole !== '' ||
      af.department_id !== '' ||
      af.academic_year !== '' ||
      af.semester !== '' ||
      af.section !== '' ||
      af.status !== '' ||
      (this.userSearchTerm || '').trim() !== ''
    );

    return `
      <div class="card" style="margin-bottom: 24px">
        <!-- Top Toolbar -->
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; flex-wrap: wrap; gap: 14px">
          <div>
            <h3 style="font-size: 1.3rem; color: #0f172a; margin-bottom: 2px">User Management</h3>
            <p style="font-size: 0.88rem; color: #64748b; margin: 0">
              Directory of Students, Faculty, and System Administrators.
            </p>
          </div>
          <div style="display: flex; gap: 10px; flex-wrap: wrap">
            <button class="btn btn-primary btn-sm" onclick="AdminView.openCreateUserModal()">
              ${Icons.plus(16)} Add User
            </button>
            <button class="btn btn-secondary btn-sm" onclick="AdminView.openBulkImportModal()">
              ${Icons.upload(16)} Bulk Import CSV
            </button>
            <button class="btn btn-secondary btn-sm" onclick="AdminView.handleExportFilteredUsers()" title="Export all users matching active filters to CSV">
              ${Icons.download(16)} Export CSV
            </button>
          </div>
        </div>

        <!-- Filter & Search Bar -->
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 12px; background: #f8fafc; padding: 12px 16px; border-radius: 12px; border: 1px solid var(--border-light)">
          <!-- Role Filter Tabs (Counts reflect master unfiltered dataset) -->
          <div style="display: flex; gap: 6px; flex-wrap: wrap">
            <button class="btn btn-sm ${currentRole === '' ? 'btn-primary' : 'btn-secondary'}" onclick="AdminView.filterByRole('')">
              All (${counts.total})
            </button>
            <button class="btn btn-sm ${currentRole === 'student' ? 'btn-primary' : 'btn-secondary'}" onclick="AdminView.filterByRole('student')">
              Students (${counts.student})
            </button>
            <button class="btn btn-sm ${currentRole === 'teacher' ? 'btn-primary' : 'btn-secondary'}" onclick="AdminView.filterByRole('teacher')">
              Teachers (${counts.teacher})
            </button>
            <button class="btn btn-sm ${currentRole === 'admin' ? 'btn-primary' : 'btn-secondary'}" onclick="AdminView.filterByRole('admin')">
              Admins (${counts.admin})
            </button>
          </div>

          <!-- Live Search Input + Advanced Filter Toggle -->
          <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap">
            <div style="position: relative; width: 260px">
              <span style="position: absolute; left: 12px; top: 11px; color: #94a3b8">${Icons.search(16)}</span>
              <input 
                type="text" 
                id="userSearchInput" 
                class="form-control" 
                placeholder="Search by name, roll, email..." 
                value="${this.userSearchTerm || ''}"
                style="padding-left: 36px; height: 38px; border-radius: 10px" 
                oninput="AdminView.handleSearchUsers(this.value)" 
              />
            </div>
            <button 
              class="btn btn-sm ${activeFilterCount > 0 ? 'btn-primary' : 'btn-secondary'}" 
              id="toggleFiltersBtn"
              onclick="AdminView.toggleAdvancedFilters()"
              style="height: 38px; border-radius: 10px; display: inline-flex; align-items: center; gap: 6px"
              title="Expand/collapse advanced filters"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon></svg>
              <span>Filters</span>
              ${activeFilterCount > 0 ? `<span class="badge" style="background: rgba(255,255,255,0.25); color: inherit; padding: 2px 6px; font-size: 0.72rem; border-radius: 9999px">${activeFilterCount}</span>` : ''}
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="transform: ${this.isFiltersExpanded ? 'rotate(180deg)' : 'none'}; transition: transform 0.2s"><polyline points="6 9 12 15 18 9"></polyline></svg>
            </button>
          </div>
        </div>

        <!-- Expandable Advanced Filters Panel -->
        ${this.isFiltersExpanded ? `
          <div class="advanced-filters-panel" id="advancedFiltersPanel">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; border-bottom: 1px solid var(--border-light); padding-bottom: 8px">
              <span style="font-size: 0.82rem; font-weight: 700; color: #1e293b; text-transform: uppercase; letter-spacing: 0.04em">
                Advanced Directory Filters
              </span>
              <button class="clear-all-filters-btn" onclick="AdminView.clearAllFilters()" style="margin: 0">
                Reset All Filters
              </button>
            </div>
            <div class="filters-grid">
              <!-- 1. Role Filter -->
              <div class="filter-field">
                <label class="filter-label">Role</label>
                <select id="filterUserRole" class="form-control" onchange="AdminView.handleFilterChange('role', this.value)">
                  <option value="" ${!af.role ? 'selected' : ''}>All Roles</option>
                  <option value="student" ${af.role === 'student' ? 'selected' : ''}>Student</option>
                  <option value="teacher" ${af.role === 'teacher' ? 'selected' : ''}>Teacher (Faculty)</option>
                  <option value="admin" ${af.role === 'admin' ? 'selected' : ''}>Administrator</option>
                </select>
              </div>

              <!-- 2. Department Filter -->
              <div class="filter-field">
                <label class="filter-label">Department / Branch</label>
                <select id="filterUserDept" class="form-control" onchange="AdminView.handleFilterChange('department_id', this.value)">
                  <option value="" ${!af.department_id ? 'selected' : ''}>All Departments</option>
                  ${deptOptions}
                </select>
              </div>

              <!-- 3. Academic Year Filter (Contextual) -->
              <div class="filter-field academic-filter-field" style="${isAcademicApplicable ? '' : 'display: none'}">
                <label class="filter-label">Academic Year</label>
                <select id="filterUserYear" class="form-control" onchange="AdminView.handleFilterYearChange(this.value)">
                  <option value="" ${!af.academic_year ? 'selected' : ''}>All Academic Years</option>
                  <option value="1st Year" ${af.academic_year === '1st Year' ? 'selected' : ''}>1st Year</option>
                  <option value="2nd Year" ${af.academic_year === '2nd Year' ? 'selected' : ''}>2nd Year</option>
                  <option value="3rd Year" ${af.academic_year === '3rd Year' ? 'selected' : ''}>3rd Year</option>
                  <option value="4th Year" ${af.academic_year === '4th Year' ? 'selected' : ''}>4th Year</option>
                </select>
              </div>

              <!-- 4. Dynamic Semester Filter (Contextual) -->
              <div class="filter-field academic-filter-field" style="${isAcademicApplicable ? '' : 'display: none'}">
                <label class="filter-label">Current Semester</label>
                <select id="filterUserSem" class="form-control" onchange="AdminView.handleFilterChange('semester', this.value)">
                  <option value="" ${!af.semester ? 'selected' : ''}>${af.academic_year ? `All Semesters (${af.academic_year})` : 'All Semesters'}</option>
                  ${semOptions}
                </select>
              </div>

              <!-- 5. Section Filter (Contextual) -->
              <div class="filter-field academic-filter-field" style="${isAcademicApplicable ? '' : 'display: none'}">
                <label class="filter-label">Section</label>
                <select id="filterUserSection" class="form-control" onchange="AdminView.handleFilterChange('section', this.value)">
                  <option value="" ${!af.section ? 'selected' : ''}>All Sections</option>
                  <option value="A" ${af.section === 'A' ? 'selected' : ''}>Section A</option>
                  <option value="B" ${af.section === 'B' ? 'selected' : ''}>Section B</option>
                  <option value="C" ${af.section === 'C' ? 'selected' : ''}>Section C</option>
                </select>
              </div>

              <!-- 6. Account Status Filter -->
              <div class="filter-field">
                <label class="filter-label">Account Status</label>
                <select id="filterUserStatus" class="form-control" onchange="AdminView.handleFilterChange('status', this.value)">
                  <option value="" ${!af.status ? 'selected' : ''}>All Statuses</option>
                  <option value="active" ${af.status === 'active' ? 'selected' : ''}>Active</option>
                  <option value="inactive" ${af.status === 'inactive' ? 'selected' : ''}>Inactive / Deactivated</option>
                  <option value="suspended" ${af.status === 'suspended' ? 'selected' : ''}>Suspended</option>
                  <option value="pending" ${af.status === 'pending' ? 'selected' : ''}>Pending</option>
                </select>
              </div>
            </div>
          </div>
        ` : ''}

        <!-- Active Filter Chips Bar -->
        <div id="activeFilterChipsContainer">
          ${this.renderActiveFilterChips()}
        </div>

        <!-- Bulk Actions Floating/Sticky Toolbar (Shown when >= 1 user selected) -->
        <div id="bulkActionsToolbarContainer">
          ${this.renderBulkActionsToolbar()}
        </div>

        <!-- Live Results Count & Summary Bar -->
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; font-size: 0.82rem; color: #64748b" id="usersSummaryBar">
          <div>
            Showing <strong style="color: #0f172a">${users.length}</strong> ${users.length === 1 ? 'user' : 'users'}${isFiltered ? ` (filtered from ${counts.total} total)` : ''}
          </div>
          ${this.selectedUserIds && this.selectedUserIds.size > 0 ? `
            <div style="color: var(--academic-blue, #356ae6); font-weight: 600">
              ${this.selectedUserIds.size} user${this.selectedUserIds.size > 1 ? 's' : ''} currently selected
            </div>
          ` : ''}
        </div>

        <!-- Table Container (Desktop Compact Table + Mobile Adaptive Cards) -->
        <div id="usersTableContainer" style="width: 100%">
          ${this.renderUsersTable(users)}
        </div>
      </div>
    `;
  },

  renderActiveFilterChips() {
    const chips = [];
    const af = this.advancedFilters || {};

    if (af.role || this.userFilterRole) {
      const r = af.role || this.userFilterRole;
      const roleName = r.charAt(0).toUpperCase() + r.slice(1);
      chips.push({ key: 'role', label: 'Role', value: roleName });
    }

    if (af.department_id) {
      const depts = this.departments || [];
      const deptObj = depts.find(d => String(d.id) === String(af.department_id));
      const deptName = deptObj ? (deptObj.code || deptObj.name) : `Dept #${af.department_id}`;
      chips.push({ key: 'department_id', label: 'Dept', value: deptName });
    }

    if (af.academic_year) {
      chips.push({ key: 'academic_year', label: 'Year', value: af.academic_year });
    }

    if (af.semester) {
      chips.push({ key: 'semester', label: 'Sem', value: `Semester ${af.semester}` });
    }

    if (af.section) {
      chips.push({ key: 'section', label: 'Sec', value: `Sec ${af.section}` });
    }

    if (af.status) {
      const statusNames = {
        active: 'Active',
        inactive: 'Inactive',
        suspended: 'Suspended',
        pending: 'Pending'
      };
      chips.push({ key: 'status', label: 'Status', value: statusNames[af.status] || af.status });
    }

    if ((this.userSearchTerm || '').trim()) {
      chips.push({ key: 'search', label: 'Search', value: `"${this.userSearchTerm.trim()}"` });
    }

    if (chips.length === 0) return '';

    return `
      <div class="active-filters-chips-bar">
        <span class="active-filters-title">Active Filters (${chips.length}):</span>
        ${chips.map(c => `
          <span class="filter-chip">
            <span class="chip-label">${c.label}: <strong>${c.value}</strong></span>
            <button class="filter-chip-remove" onclick="AdminView.removeFilter('${c.key}')" title="Remove ${c.label} filter">&times;</button>
          </span>
        `).join('')}
        <button class="clear-all-filters-btn" onclick="AdminView.clearAllFilters()" title="Reset all active filters">
          Clear All Filters
        </button>
      </div>
    `;
  },

  renderBulkActionsToolbar() {
    const count = this.selectedUserIds ? this.selectedUserIds.size : 0;
    if (count === 0) return '';
    return `
      <div class="bulk-actions-toolbar" id="bulkActionsToolbar">
        <div class="bulk-toolbar-info">
          <span class="bulk-selected-badge">${count} Selected</span>
          <span class="bulk-selected-summary">${count} user${count > 1 ? 's' : ''} selected across directory</span>
        </div>
        <div class="bulk-toolbar-actions">
          <button class="btn btn-sm btn-success bulk-btn" onclick="AdminView.handleBulkActivate()" title="Activate selected accounts">
            ${Icons.power(13)} Activate (${count})
          </button>
          <button class="btn btn-sm btn-secondary bulk-btn" onclick="AdminView.confirmBulkDeactivate()" title="Deactivate selected accounts" style="color: #f59e0b">
            ${Icons.power(13)} Deactivate (${count})
          </button>
          <button class="btn btn-sm btn-danger bulk-btn" onclick="AdminView.confirmBulkDelete()" title="Permanently delete selected accounts">
            ${Icons.trash(13)} Delete (${count})
          </button>
          <button class="btn btn-sm btn-secondary bulk-btn" onclick="AdminView.handleBulkExportSelected()" title="Export selected accounts to CSV">
            ${Icons.download(13)} Export CSV
          </button>
          <button class="btn btn-sm btn-secondary bulk-btn-close" onclick="AdminView.deselectAllUsers()" title="Clear selection">
            &times; Deselect
          </button>
        </div>
      </div>
    `;
  },

  renderUsersTable(users) {
    if (!users || users.length === 0) {
      return `
        <div style="padding: 48px 16px; text-align: center; color: #64748b; background: #ffffff; border-radius: 12px; border: 1px solid var(--border-light)">
          <div style="font-size: 2.2rem; margin-bottom: 8px">🔍</div>
          <h4 style="font-size: 1.05rem; color: #0f172a; margin-bottom: 4px">No users found matching criteria</h4>
          <p style="font-size: 0.85rem; margin-bottom: 16px">No user records matched your active filter selections or search keywords.</p>
          <button class="btn btn-primary btn-sm" onclick="AdminView.clearAllFilters()">
            Reset All Filters
          </button>
        </div>
      `;
    }

    const allVisibleSelected = users.length > 0 && users.every(u => this.selectedUserIds && this.selectedUserIds.has(u.id));

    return `
      <!-- Desktop Table (Fits within viewport with controlled horizontal scroll) -->
      <div class="users-table-scroll-container users-desktop-table">
        <table class="users-table">
          <colgroup>
            <col class="col-u-select" style="width: 4%;">
            <col class="col-u-user" style="width: 22%;">
            <col class="col-u-role" style="width: 9%;">
            <col class="col-u-dept" style="width: 20%;">
            <col class="col-u-email" style="width: 16%;">
            <col class="col-u-status" style="width: 12%;">
            <col class="col-u-action" style="width: 17%;">
          </colgroup>
          <thead>
            <tr>
              <th class="col-u-select">
                <input 
                  type="checkbox" 
                  id="selectAllUsersCheckbox" 
                  class="user-checkbox" 
                  ${allVisibleSelected ? 'checked' : ''} 
                  onchange="AdminView.handleSelectAllUsers(this.checked)" 
                  title="Select / deselect all visible users" 
                />
              </th>
              <th class="col-u-user">User &amp; Identifier</th>
              <th class="col-u-role">Role</th>
              <th class="col-u-dept">Department / Section</th>
              <th class="col-u-email">Email Address</th>
              <th class="col-u-status">Account Status</th>
              <th class="col-u-action">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${users.map(u => {
              const isSelected = this.selectedUserIds && this.selectedUserIds.has(u.id);
              const isStudent = u.role === 'student';
              const initial = u.full_name ? u.full_name.charAt(0).toUpperCase() : 'U';
              const subtext = isStudent && u.student_profile 
                ? `Roll: ${u.student_profile.roll_no} &bull; Sec ${u.student_profile.section || 'A'}` 
                : (u.teacher_profile?.employee_id || u.username);
              const dept = isStudent ? u.student_profile?.department_name : u.teacher_profile?.department_name;

              // Status label calculation
              const statusLabel = u.status || (u.is_active ? 'Active' : 'Deactivated');
              let badgeClass = 'badge-success';
              if (statusLabel === 'Active') {
                badgeClass = 'badge-success';
              } else if (statusLabel === 'Inactive' || statusLabel === 'Deactivated') {
                badgeClass = 'badge-danger';
              } else if (statusLabel === 'Suspended') {
                badgeClass = 'badge-warning';
              } else if (statusLabel === 'Pending') {
                badgeClass = 'badge-info';
              }

              return `
                <tr class="${isSelected ? 'row-selected' : ''}">
                  <td class="col-u-select">
                    <input 
                      type="checkbox" 
                      class="user-checkbox user-row-checkbox" 
                      data-user-id="${u.id}" 
                      ${isSelected ? 'checked' : ''} 
                      onchange="AdminView.handleToggleUserSelection(${u.id}, this.checked)" 
                    />
                  </td>
                  <td class="col-u-user">
                    <div style="display: flex; align-items: center; gap: 10px">
                      <div class="user-avatar" style="width: 32px; height: 32px; font-size: 0.8rem; flex-shrink: 0">${initial}</div>
                      <div style="min-width: 0">
                        <strong style="color: #0f172a; font-size: 0.88rem; display: block; line-height: 1.25">${u.full_name}</strong>
                        <div style="font-size: 0.74rem; color: #64748b">${subtext}</div>
                      </div>
                    </div>
                  </td>
                  <td class="col-u-role">
                    <span class="badge ${u.role === 'student' ? 'badge-indigo' : (u.role === 'teacher' ? 'badge-success' : 'badge-secondary')}" style="font-size: 0.72rem; padding: 3px 8px">
                      ${u.role.toUpperCase()}
                    </span>
                  </td>
                  <td class="col-u-dept">
                    <span style="font-size: 0.84rem; color: #334155; line-height: 1.35; display: block; word-break: break-word">${dept || 'Computer Science & Engineering'}</span>
                  </td>
                  <td class="col-u-email">
                    <span style="font-size: 0.82rem; color: #475569; word-break: break-all">${u.email || '—'}</span>
                  </td>
                  <td class="col-u-status">
                    <div class="user-status-wrapper">
                      <span 
                        class="badge ${badgeClass} status-clickable-badge" 
                        onclick="AdminView.handleToggleUserStatus(${u.id})"
                        title="Status: ${statusLabel}. Click to ${u.is_active ? 'deactivate' : 'activate'} account"
                      >
                        ${statusLabel}
                      </span>
                    </div>
                  </td>
                  <td class="col-u-action">
                    <div class="user-actions-group">
                      <button class="btn btn-secondary btn-compact" onclick="AdminView.openEditUserModal(${u.id})" title="Edit user profile & credentials" style="padding: 4px 8px; font-size: 0.76rem">
                        ${Icons.edit(12)} Edit
                      </button>
                      <button class="btn btn-secondary btn-compact" onclick="AdminView.openResetPasswordModal(${u.id})" title="Reset user password" style="padding: 4px 7px; font-size: 0.76rem">
                        ${Icons.key(12)}
                      </button>
                      <button class="btn ${u.is_active ? 'btn-secondary' : 'btn-success'} btn-compact" onclick="AdminView.handleToggleUserStatus(${u.id})" title="${u.is_active ? 'Deactivate account' : 'Activate account'}" style="padding: 4px 7px; font-size: 0.76rem; ${u.is_active ? 'color: #ef4444' : ''}">
                        ${Icons.power(12)}
                      </button>
                      <button class="btn btn-danger btn-compact" onclick="AdminView.confirmDeleteUser(${u.id})" title="Delete account" style="padding: 4px 7px; font-size: 0.76rem">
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

      <!-- Mobile & Tablet Adaptive Cards (< 860px) -->
      <div class="users-mobile-cards">
        ${users.map(u => {
          const isSelected = this.selectedUserIds && this.selectedUserIds.has(u.id);
          const isStudent = u.role === 'student';
          const initial = u.full_name ? u.full_name.charAt(0).toUpperCase() : 'U';
          const subtext = isStudent && u.student_profile 
            ? `Roll: ${u.student_profile.roll_no} &bull; Sec ${u.student_profile.section || 'A'}` 
            : (u.teacher_profile?.employee_id || u.username);
          const dept = isStudent ? u.student_profile?.department_name : u.teacher_profile?.department_name;

          const statusLabel = u.status || (u.is_active ? 'Active' : 'Deactivated');
          let badgeClass = 'badge-success';
          if (statusLabel === 'Active') {
            badgeClass = 'badge-success';
          } else if (statusLabel === 'Inactive' || statusLabel === 'Deactivated') {
            badgeClass = 'badge-danger';
          } else if (statusLabel === 'Suspended') {
            badgeClass = 'badge-warning';
          } else if (statusLabel === 'Pending') {
            badgeClass = 'badge-info';
          }

          return `
            <div class="user-mobile-card ${isSelected ? 'row-selected' : ''}">
              <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 10px">
                <div style="display: flex; align-items: center; gap: 10px">
                  <input 
                    type="checkbox" 
                    class="user-checkbox user-row-checkbox" 
                    data-user-id="${u.id}" 
                    ${isSelected ? 'checked' : ''} 
                    onchange="AdminView.handleToggleUserSelection(${u.id}, this.checked)" 
                  />
                  <div class="user-avatar" style="width: 36px; height: 36px; font-size: 0.85rem">${initial}</div>
                  <div>
                    <strong style="color: #0f172a; font-size: 0.92rem; display: block">${u.full_name}</strong>
                    <div style="font-size: 0.74rem; color: #64748b">${subtext}</div>
                  </div>
                </div>
                <span class="badge ${u.role === 'student' ? 'badge-indigo' : (u.role === 'teacher' ? 'badge-success' : 'badge-secondary')}">
                  ${u.role.toUpperCase()}
                </span>
              </div>
              <div style="display: flex; flex-direction: column; gap: 4px; font-size: 0.82rem; background: #f8fafc; padding: 10px 12px; border-radius: 8px">
                <div><strong style="color: #334155">Dept:</strong> ${dept || 'Computer Science & Engineering'}</div>
                <div><strong style="color: #334155">Email:</strong> ${u.email || '—'}</div>
                <div style="display: flex; align-items: center; justify-content: space-between">
                  <div><strong style="color: #334155">Status:</strong></div>
                  <span class="badge ${badgeClass} status-clickable-badge" onclick="AdminView.handleToggleUserStatus(${u.id})" style="font-size: 0.72rem; padding: 3px 8px; cursor: pointer" title="Status: ${statusLabel}. Click to toggle status">
                    ${statusLabel}
                  </span>
                </div>
              </div>
              <div style="display: flex; justify-content: flex-end; gap: 6px; flex-wrap: wrap">
                <button class="btn btn-secondary btn-sm" onclick="AdminView.openEditUserModal(${u.id})">
                  ${Icons.edit(14)} Edit
                </button>
                <button class="btn btn-secondary btn-sm" onclick="AdminView.openResetPasswordModal(${u.id})" title="Reset Password">
                  ${Icons.key(14)} Reset PW
                </button>
                <button class="btn ${u.is_active ? 'btn-secondary' : 'btn-success'} btn-sm" onclick="AdminView.handleToggleUserStatus(${u.id})" style="${u.is_active ? 'color: #ef4444' : ''}">
                  ${Icons.power(14)} ${u.is_active ? 'Deactivate' : 'Activate'}
                </button>
                <button class="btn btn-danger btn-sm" onclick="AdminView.confirmDeleteUser(${u.id})">
                  ${Icons.trash(14)} Delete
                </button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  },

  toggleAdvancedFilters() {
    this.isFiltersExpanded = !this.isFiltersExpanded;
    const container = document.getElementById('adminContentContainer');
    if (container) container.innerHTML = this.renderUsers();
  },

  async handleFilterChange(field, value) {
    if (!this.advancedFilters) this.advancedFilters = {};
    this.advancedFilters[field] = value;
    if (field === 'role') {
      this.userFilterRole = value;
      if (value && value !== 'student') {
        this.advancedFilters.academic_year = '';
        this.advancedFilters.semester = '';
        this.advancedFilters.section = '';
      }
    }
    await this.applyFilters();
  },

  async handleFilterYearChange(yearValue) {
    if (!this.advancedFilters) this.advancedFilters = {};
    this.advancedFilters.academic_year = yearValue;

    if (this.advancedFilters.semester) {
      const curSemInt = parseInt(this.advancedFilters.semester, 10);
      const validSems = yearValue ? (this.YEAR_SEMESTER_MAP[yearValue] || []) : [1, 2, 3, 4, 5, 6, 7, 8];
      if (!validSems.includes(curSemInt)) {
        this.advancedFilters.semester = '';
      }
    }
    await this.applyFilters();
  },

  async filterByRole(role) {
    this.userFilterRole = role;
    if (!this.advancedFilters) this.advancedFilters = {};
    this.advancedFilters.role = role;
    if (role && role !== 'student') {
      this.advancedFilters.academic_year = '';
      this.advancedFilters.semester = '';
      this.advancedFilters.section = '';
    }
    await this.applyFilters();
  },

  handleSearchUsers(value) {
    this.userSearchTerm = value || '';
    clearTimeout(this._searchDebounceTimer);
    this._searchDebounceTimer = setTimeout(async () => {
      await this.applyFilters(true);
    }, 250);
  },

  async handleFilterUsers() {
    const val = document.getElementById('userSearchInput')?.value || '';
    this.handleSearchUsers(val);
  },

  async removeFilter(key) {
    if (!this.advancedFilters) this.advancedFilters = {};
    if (key === 'search') {
      this.userSearchTerm = '';
      const input = document.getElementById('userSearchInput');
      if (input) input.value = '';
    } else if (key === 'role') {
      this.advancedFilters.role = '';
      this.userFilterRole = '';
    } else {
      this.advancedFilters[key] = '';
    }
    await this.applyFilters();
  },

  async clearAllFilters() {
    this.userSearchTerm = '';
    this.userFilterRole = '';
    this.advancedFilters = {
      role: '',
      department_id: '',
      academic_year: '',
      semester: '',
      section: '',
      status: ''
    };
    const input = document.getElementById('userSearchInput');
    if (input) input.value = '';
    await this.applyFilters();
  },

  async applyFilters(preserveFocus = false) {
    const af = this.advancedFilters || {};
    const queryParams = {
      role: af.role || this.userFilterRole || '',
      search: this.userSearchTerm || '',
      department_id: af.department_id || '',
      academic_year: af.academic_year || '',
      semester: af.semester || '',
      section: af.section || '',
      status: af.status || ''
    };

    try {
      const res = await API.admin.getUsers(queryParams);
      this.usersData = res;
      if (res.counts) this.masterUserCounts = res.counts;

      if (preserveFocus) {
        const tableContainer = document.getElementById('usersTableContainer');
        if (tableContainer) tableContainer.innerHTML = this.renderUsersTable(res.users || []);

        const chipsContainer = document.getElementById('activeFilterChipsContainer');
        if (chipsContainer) chipsContainer.innerHTML = this.renderActiveFilterChips();

        const bulkContainer = document.getElementById('bulkActionsToolbarContainer');
        if (bulkContainer) bulkContainer.innerHTML = this.renderBulkActionsToolbar();

        const summaryBar = document.getElementById('usersSummaryBar');
        if (summaryBar) {
          const counts = this.masterUserCounts || { total: res.users.length };
          const isFiltered = (
            queryParams.role !== '' ||
            queryParams.department_id !== '' ||
            queryParams.academic_year !== '' ||
            queryParams.semester !== '' ||
            queryParams.section !== '' ||
            queryParams.status !== '' ||
            (this.userSearchTerm || '').trim() !== ''
          );
          summaryBar.innerHTML = `
            <div>
              Showing <strong style="color: #0f172a">${(res.users || []).length}</strong> ${(res.users || []).length === 1 ? 'user' : 'users'}${isFiltered ? ` (filtered from ${counts.total} total)` : ''}
            </div>
            ${this.selectedUserIds && this.selectedUserIds.size > 0 ? `
              <div style="color: var(--academic-blue, #356ae6); font-weight: 600">
                ${this.selectedUserIds.size} user${this.selectedUserIds.size > 1 ? 's' : ''} currently selected
              </div>
            ` : ''}
          `;
        }
      } else {
        const container = document.getElementById('adminContentContainer');
        if (container) container.innerHTML = this.renderUsers();
      }
    } catch (err) {
      console.error('Filter application error:', err);
      Toast.error('Failed to filter users: ' + err.message);
    }
  },

  handleToggleUserSelection(userId, isChecked) {
    if (!this.selectedUserIds) this.selectedUserIds = new Set();
    const uid = parseInt(userId, 10);
    if (isChecked) {
      this.selectedUserIds.add(uid);
    } else {
      this.selectedUserIds.delete(uid);
    }
    this.syncSelectionUI();
  },

  handleSelectAllUsers(isChecked) {
    if (!this.selectedUserIds) this.selectedUserIds = new Set();
    const visibleUsers = this.usersData?.users || [];
    if (isChecked) {
      visibleUsers.forEach(u => this.selectedUserIds.add(u.id));
    } else {
      visibleUsers.forEach(u => this.selectedUserIds.delete(u.id));
    }
    this.syncSelectionUI();
  },

  deselectAllUsers() {
    if (this.selectedUserIds) this.selectedUserIds.clear();
    this.syncSelectionUI();
  },

  syncSelectionUI() {
    const selectedCount = this.selectedUserIds ? this.selectedUserIds.size : 0;
    const visibleUsers = this.usersData?.users || [];

    // 1. Sync row checkboxes and highlights
    document.querySelectorAll('.user-row-checkbox').forEach(cb => {
      const uid = parseInt(cb.dataset.userId, 10);
      const isChecked = this.selectedUserIds.has(uid);
      cb.checked = isChecked;
      const tr = cb.closest('tr');
      if (tr) {
        if (isChecked) tr.classList.add('row-selected');
        else tr.classList.remove('row-selected');
      }
      const card = cb.closest('.user-mobile-card');
      if (card) {
        if (isChecked) card.classList.add('row-selected');
        else card.classList.remove('row-selected');
      }
    });

    // 2. Sync header checkbox
    const headerCb = document.getElementById('selectAllUsersCheckbox');
    if (headerCb) {
      const visibleCount = visibleUsers.length;
      const selectedVisible = visibleUsers.filter(u => this.selectedUserIds.has(u.id)).length;
      if (visibleCount > 0 && selectedVisible === visibleCount) {
        headerCb.checked = true;
        headerCb.indeterminate = false;
      } else if (selectedVisible > 0) {
        headerCb.checked = false;
        headerCb.indeterminate = true;
      } else {
        headerCb.checked = false;
        headerCb.indeterminate = false;
      }
    }

    // 3. Update bulk actions toolbar
    const bulkContainer = document.getElementById('bulkActionsToolbarContainer');
    if (bulkContainer) {
      bulkContainer.innerHTML = this.renderBulkActionsToolbar();
    }

    // 4. Update summary bar text
    const summaryBar = document.getElementById('usersSummaryBar');
    if (summaryBar) {
      const counts = this.masterUserCounts || { total: visibleUsers.length };
      const af = this.advancedFilters || {};
      const isFiltered = (
        (af.role || this.userFilterRole || '') !== '' ||
        (af.department_id || '') !== '' ||
        (af.academic_year || '') !== '' ||
        (af.semester || '') !== '' ||
        (af.section || '') !== '' ||
        (af.status || '') !== '' ||
        (this.userSearchTerm || '').trim() !== ''
      );
      summaryBar.innerHTML = `
        <div>
          Showing <strong style="color: #0f172a">${visibleUsers.length}</strong> ${visibleUsers.length === 1 ? 'user' : 'users'}${isFiltered ? ` (filtered from ${counts.total} total)` : ''}
        </div>
        ${selectedCount > 0 ? `
          <div style="color: var(--academic-blue, #356ae6); font-weight: 600">
            ${selectedCount} user${selectedCount > 1 ? 's' : ''} currently selected
          </div>
        ` : ''}
      `;
    }
  },

  async handleBulkActivate() {
    const ids = Array.from(this.selectedUserIds || []);
    if (!ids.length) {
      Toast.warning('Please select at least one user account.');
      return;
    }
    try {
      const res = await API.admin.bulkUpdateStatus(ids, true);
      Toast.success(res.message || 'Accounts activated successfully');
      await this.applyFilters();
    } catch (err) {
      Toast.error(err.message || 'Failed to activate accounts');
    }
  },

  confirmBulkDeactivate() {
    const ids = Array.from(this.selectedUserIds || []);
    if (!ids.length) {
      Toast.warning('Please select at least one user account.');
      return;
    }
    const currentAdminId = State.currentUser?.id;
    const hasSelf = currentAdminId && ids.includes(currentAdminId);

    Modal.open({
      title: 'Confirm Bulk Deactivation',
      content: `
        <div style="padding: 10px 0">
          <p style="font-size: 0.92rem; color: #334155; margin-bottom: 12px">
            Are you sure you want to deactivate <strong>${ids.length}</strong> selected account(s)?
          </p>
          <div style="background: #fffbeb; border: 1px solid #fef3c7; border-left: 4px solid #f59e0b; padding: 12px; border-radius: 6px; font-size: 0.84rem; color: #92400e; margin-bottom: 16px">
            <strong>Security Notice:</strong> Deactivated users cannot log in or access any CampusSphere services until re-activated by an administrator.
            ${hasSelf ? '<br><br><em>Note: Your own logged-in administrator account is protected and will not be deactivated.</em>' : ''}
          </div>
          <div style="display: flex; justify-content: flex-end; gap: 10px">
            <button class="btn btn-secondary" onclick="Modal.close()">Cancel</button>
            <button class="btn btn-warning" onclick="AdminView.executeBulkStatus(false)" style="background: #d97706; color: white">
              Deactivate ${ids.length} Account(s)
            </button>
          </div>
        </div>
      `
    });
  },

  async executeBulkStatus(isActive) {
    const ids = Array.from(this.selectedUserIds || []);
    if (!ids.length) return;
    Modal.close();
    try {
      const res = await API.admin.bulkUpdateStatus(ids, isActive);
      Toast.success(res.message || 'Accounts updated successfully');
      await this.applyFilters();
    } catch (err) {
      Toast.error(err.message || 'Failed to update accounts');
    }
  },

  confirmBulkDelete() {
    const ids = Array.from(this.selectedUserIds || []);
    if (!ids.length) {
      Toast.warning('Please select at least one user account.');
      return;
    }
    const currentAdminId = State.currentUser?.id;
    const hasSelf = currentAdminId && ids.includes(currentAdminId);

    Modal.open({
      title: 'Permanent Bulk Account Deletion',
      content: `
        <div style="padding: 10px 0">
          <p style="font-size: 0.92rem; color: #334155; margin-bottom: 12px">
            Are you sure you want to permanently delete <strong>${ids.length}</strong> selected user account(s)?
          </p>
          <div style="background: #fef2f2; border: 1px solid #fee2e2; border-left: 4px solid #ef4444; padding: 12px; border-radius: 6px; font-size: 0.84rem; color: #991b1b; margin-bottom: 16px">
            <strong>Irreversible Action:</strong> Deleting accounts permanently purges associated student/teacher profiles, subject enrollments, attendance history, and submissions.
            ${hasSelf ? '<br><br><em>Note: Your own administrator account is protected and will not be deleted.</em>' : ''}
          </div>
          <div style="display: flex; justify-content: flex-end; gap: 10px">
            <button class="btn btn-secondary" onclick="Modal.close()">Cancel</button>
            <button class="btn btn-danger" onclick="AdminView.executeBulkDelete()">
              Permanently Delete ${ids.length} Account(s)
            </button>
          </div>
        </div>
      `
    });
  },

  async executeBulkDelete() {
    const ids = Array.from(this.selectedUserIds || []);
    if (!ids.length) return;
    Modal.close();
    try {
      const res = await API.admin.bulkDeleteUsers(ids);
      Toast.success(res.message || 'Accounts deleted successfully');
      if (this.selectedUserIds) this.selectedUserIds.clear();
      await this.applyFilters();
    } catch (err) {
      Toast.error(err.message || 'Failed to delete accounts');
    }
  },

  async handleBulkExportSelected() {
    const ids = Array.from(this.selectedUserIds || []);
    if (!ids.length) {
      Toast.warning('Please select at least one user to export');
      return;
    }
    try {
      Toast.info('Preparing CSV export...');
      await API.admin.exportUsersCsv({ user_ids: ids });
      Toast.success(`Exported ${ids.length} user account(s) to CSV`);
    } catch (err) {
      Toast.error(err.message || 'Failed to export CSV: ' + err.message);
    }
  },

  async handleExportFilteredUsers() {
    const af = this.advancedFilters || {};
    const payload = {
      role: af.role || this.userFilterRole || '',
      search: this.userSearchTerm || '',
      department_id: af.department_id || '',
      academic_year: af.academic_year || '',
      semester: af.semester || '',
      section: af.section || '',
      status: af.status || ''
    };
    try {
      Toast.info('Preparing CSV export...');
      await API.admin.exportUsersCsv(payload);
      Toast.success('Exported directory users to CSV');
    } catch (err) {
      Toast.error(err.message || 'Failed to export CSV: ' + err.message);
    }
  },

  YEAR_SEMESTER_MAP: {
    '1st Year': [1, 2],
    '2nd Year': [3, 4],
    '3rd Year': [5, 6],
    '4th Year': [7, 8]
  },

  syncSemesterDropdown(yearElementId, semElementId, preferredSemester = null) {
    const yearEl = typeof yearElementId === 'string' ? document.getElementById(yearElementId) : yearElementId;
    const semEl = typeof semElementId === 'string' ? document.getElementById(semElementId) : semElementId;
    if (!yearEl || !semEl) return;

    const selectedYear = (yearEl.value || '').trim();
    const validSemesters = this.YEAR_SEMESTER_MAP[selectedYear] || [];

    if (validSemesters.length === 0) {
      semEl.innerHTML = '<option value="">-- Select Academic Year First --</option>';
      semEl.disabled = true;
      return;
    }

    semEl.disabled = false;
    const prefInt = (preferredSemester !== null && preferredSemester !== undefined && preferredSemester !== '')
      ? parseInt(preferredSemester, 10)
      : null;
    const currInt = semEl.value ? parseInt(semEl.value, 10) : null;

    let targetSem;
    if (prefInt && validSemesters.includes(prefInt)) {
      targetSem = prefInt;
    } else if (currInt && validSemesters.includes(currInt)) {
      targetSem = currInt;
    } else {
      targetSem = validSemesters[0];
    }

    semEl.innerHTML = validSemesters.map(s => `
      <option value="${s}" ${s === targetSem ? 'selected' : ''}>Semester ${s}</option>
    `).join('');

    semEl.value = targetSem.toString();
  },

  handleAcademicYearChange(yearElementId, semElementId) {
    this.syncSemesterDropdown(yearElementId, semElementId);
  },

  handleAllocationDeptChange(index, deptId, containerId) {
    if (!this.allocationRows[index]) return;
    this.allocationRows[index].department_id = deptId ? parseInt(deptId, 10) : null;
    const opts = this.academicOptions || {};
    const subjects = opts.subjects || [];
    const sem = this.allocationRows[index].semester;
    const matching = subjects.filter(s => 
      (!this.allocationRows[index].department_id || s.department_id === this.allocationRows[index].department_id) &&
      (!sem || s.semester === sem)
    );
    this.allocationRows[index].subject_id = matching.length > 0 ? matching[0].id : null;
    this.refreshAllocationRowsDOM(containerId);
  },

  handleAllocationYearChange(index, year, containerId) {
    if (!this.allocationRows[index]) return;
    this.allocationRows[index].academic_year = year;
    const validSems = this.YEAR_SEMESTER_MAP[year] || [1, 2];
    if (!validSems.includes(this.allocationRows[index].semester)) {
      this.allocationRows[index].semester = validSems[0];
    }
    const opts = this.academicOptions || {};
    const subjects = opts.subjects || [];
    const deptId = this.allocationRows[index].department_id;
    const sem = this.allocationRows[index].semester;
    const matching = subjects.filter(s => 
      (!deptId || s.department_id === deptId) &&
      (s.semester === sem)
    );
    this.allocationRows[index].subject_id = matching.length > 0 ? matching[0].id : null;
    this.refreshAllocationRowsDOM(containerId);
  },

  handleAllocationSemChange(index, sem, containerId) {
    if (!this.allocationRows[index]) return;
    this.allocationRows[index].semester = sem ? parseInt(sem, 10) : null;
    const opts = this.academicOptions || {};
    const subjects = opts.subjects || [];
    const deptId = this.allocationRows[index].department_id;
    const semVal = this.allocationRows[index].semester;
    const matching = subjects.filter(s => 
      (!deptId || s.department_id === deptId) &&
      (!semVal || s.semester === semVal)
    );
    this.allocationRows[index].subject_id = matching.length > 0 ? matching[0].id : null;
    this.refreshAllocationRowsDOM(containerId);
  },

  handleAllocationSubjectChange(index, subjectId) {
    if (!this.allocationRows[index]) return;
    this.allocationRows[index].subject_id = subjectId ? parseInt(subjectId, 10) : null;
  },

  handleAllocationSectionChange(index, section) {
    if (!this.allocationRows[index]) return;
    this.allocationRows[index].section = (section || 'ALL').trim().toUpperCase();
  },

  handleAllocationSessionChange(index, sessionId) {
    if (!this.allocationRows[index]) return;
    this.allocationRows[index].academic_session_id = sessionId ? parseInt(sessionId, 10) : null;
  },

  addAllocationRow(containerId) {
    const opts = this.academicOptions || {};
    const depts = opts.departments || [];
    const sessions = opts.sessions || [];
    const firstDept = depts.length > 0 ? depts[0].id : 1;
    const firstSession = sessions.length > 0 ? sessions[0].id : null;
    const defaultYear = '2nd Year';
    const defaultSem = 3;
    const subjects = opts.subjects || [];
    const matching = subjects.filter(s => s.department_id === firstDept && s.semester === defaultSem);
    const firstSubj = matching.length > 0 ? matching[0].id : (subjects.length > 0 ? subjects[0].id : null);

    this.allocationRows.push({
      department_id: firstDept,
      academic_year: defaultYear,
      semester: defaultSem,
      subject_id: firstSubj,
      section: 'ALL',
      academic_session_id: firstSession
    });
    this.refreshAllocationRowsDOM(containerId);
  },

  removeAllocationRow(index, containerId) {
    this.allocationRows.splice(index, 1);
    this.refreshAllocationRowsDOM(containerId);
  },

  refreshAllocationRowsDOM(containerId) {
    const el = document.getElementById(containerId);
    if (el) {
      el.innerHTML = this.renderAllocationRowsHtml(containerId);
    }
  },

  renderAllocationRowsHtml(containerId) {
    const opts = this.academicOptions || {};
    const depts = opts.departments || [];
    const allSubjects = opts.subjects || [];
    const sessions = opts.sessions || [];

    if (!this.allocationRows || this.allocationRows.length === 0) {
      return `
        <tr>
          <td colspan="7" style="text-align: center; padding: 24px; color: #64748b; background: #f8fafc">
            <div style="font-size: 1.4rem; margin-bottom: 4px">📋</div>
            <div style="font-weight: 600; color: #334155; font-size: 0.88rem">No Subject Allocations Added</div>
            <div style="font-size: 0.78rem; color: #64748b; margin-top: 2px">Click "+ Add Subject Allocation" below to assign courses and sections.</div>
          </td>
        </tr>
      `;
    }

    return this.allocationRows.map((row, idx) => {
      const deptId = row.department_id || (depts.length > 0 ? depts[0].id : null);
      const acadYear = row.academic_year || '2nd Year';
      const validSems = this.YEAR_SEMESTER_MAP[acadYear] || [1, 2];
      const sem = validSems.includes(row.semester) ? row.semester : validSems[0];

      const filteredSubjects = allSubjects.filter(s => 
        (!deptId || s.department_id === deptId) &&
        (s.semester === sem)
      );

      const deptOptionsHtml = depts.map(d => `
        <option value="${d.id}" ${d.id === deptId ? 'selected' : ''}>${d.code || d.short_name || d.name}</option>
      `).join('');

      const yearOptionsHtml = ['1st Year', '2nd Year', '3rd Year', '4th Year'].map(y => `
        <option value="${y}" ${y === acadYear ? 'selected' : ''}>${y}</option>
      `).join('');

      const semOptionsHtml = validSems.map(s => `
        <option value="${s}" ${s === sem ? 'selected' : ''}>Sem ${s}</option>
      `).join('');

      let subjOptionsHtml = '';
      if (filteredSubjects.length > 0) {
        subjOptionsHtml = filteredSubjects.map(s => `
          <option value="${s.id}" ${s.id === row.subject_id ? 'selected' : ''}>${s.code} - ${s.name}</option>
        `).join('');
      } else {
        subjOptionsHtml = '<option value="">No Subjects</option>';
      }

      const secOptionsHtml = `
        <option value="ALL" ${row.section === 'ALL' ? 'selected' : ''}>All Sections (ALL)</option>
        <option value="A" ${row.section === 'A' ? 'selected' : ''}>Section A</option>
        <option value="B" ${row.section === 'B' ? 'selected' : ''}>Section B</option>
        <option value="C" ${row.section === 'C' ? 'selected' : ''}>Section C</option>
        <option value="D" ${row.section === 'D' ? 'selected' : ''}>Section D</option>
      `;

      const sessionOptionsHtml = sessions.map(sess => `
        <option value="${sess.id}" ${sess.id === row.academic_session_id ? 'selected' : ''}>${sess.session_name || sess.name || 'Current Session'}</option>
      `).join('');

      return `
        <tr class="allocation-edit-row" data-index="${idx}">
          <td style="padding: 6px 8px">
            <select class="form-control form-control-sm" onchange="AdminView.handleAllocationDeptChange(${idx}, this.value, '${containerId}')" style="font-size: 0.8rem; height: 34px">
              ${deptOptionsHtml}
            </select>
          </td>
          <td style="padding: 6px 8px">
            <select class="form-control form-control-sm" onchange="AdminView.handleAllocationYearChange(${idx}, this.value, '${containerId}')" style="font-size: 0.8rem; height: 34px">
              ${yearOptionsHtml}
            </select>
          </td>
          <td style="padding: 6px 8px">
            <select class="form-control form-control-sm" onchange="AdminView.handleAllocationSemChange(${idx}, this.value, '${containerId}')" style="font-size: 0.8rem; height: 34px">
              ${semOptionsHtml}
            </select>
          </td>
          <td style="padding: 6px 8px">
            <select class="form-control form-control-sm" onchange="AdminView.handleAllocationSubjectChange(${idx}, this.value)" style="font-size: 0.8rem; height: 34px">
              ${subjOptionsHtml}
            </select>
          </td>
          <td style="padding: 6px 8px">
            <select class="form-control form-control-sm" onchange="AdminView.handleAllocationSectionChange(${idx}, this.value)" style="font-size: 0.8rem; height: 34px">
              ${secOptionsHtml}
            </select>
          </td>
          <td style="padding: 6px 8px">
            <select class="form-control form-control-sm" onchange="AdminView.handleAllocationSessionChange(${idx}, this.value)" style="font-size: 0.8rem; height: 34px">
              ${sessionOptionsHtml}
            </select>
          </td>
          <td style="padding: 6px 8px; text-align: center">
            <button type="button" class="btn btn-danger btn-compact" onclick="AdminView.removeAllocationRow(${idx}, '${containerId}')" title="Remove Allocation" style="padding: 4px 8px; font-size: 0.76rem">
              ${Icons.trash(12)}
            </button>
          </td>
        </tr>
      `;
    }).join('');
  },

  getAllocationRowsData() {
    const list = [];
    const seen = new Set();
    for (const r of (this.allocationRows || [])) {
      if (!r.subject_id) continue;
      const sec = (r.section || 'ALL').trim().toUpperCase();
      const sess = r.academic_session_id || null;
      const key = `${r.subject_id}_${sec}_${sess}`;
      if (seen.has(key)) {
        throw new Error(`Duplicate allocation detected for Subject ID ${r.subject_id} (${sec}). Each assignment must be unique.`);
      }
      seen.add(key);
      list.push({
        id: r.id || undefined,
        subject_id: parseInt(r.subject_id, 10),
        section: sec,
        academic_session_id: sess ? parseInt(sess, 10) : null,
        academic_year: r.academic_year
      });
    }
    return list;
  },

  async openCreateUserModal() {
    if (!this.academicOptions) {
      try {
        this.academicOptions = await API.common.getAcademicOptions();
      } catch (e) {
        console.warn('Academic options fetch error', e);
      }
    }
    this.allocationRows = [];

    const depts = this.departments && this.departments.length > 0 ? this.departments : [
      { id: 1, name: 'Computer Science & Engineering', code: 'CSE' },
      { id: 2, name: 'Information Technology', code: 'IT' },
      { id: 3, name: 'Electronics & Communication Engineering', code: 'ECE' },
      { id: 4, name: 'Electrical Engineering', code: 'EE' },
      { id: 5, name: 'Mechanical Engineering', code: 'ME' }
    ];

    const deptOptions = depts.map(d => `<option value="${d.id}">${d.name} (${d.code || d.short_name || 'DEPT'})</option>`).join('');

    Modal.open({
      title: 'Provision New User Account',
      isWide: true,
      content: `
        <form onsubmit="AdminView.handleCreateUser(event)">
          <div style="margin-bottom: 14px; background: #f8fafc; padding: 10px 14px; border-radius: 8px; border: 1px solid var(--border-light); font-size: 0.82rem; color: #475569">
            <strong>Institutional Account Provisioning:</strong> Public registration is permanently disabled. Provide complete user credentials and academic assignments below.
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label">System Role <span style="color:#ef4444">*</span></label>
              <select id="createUserRole" class="form-control" onchange="AdminView.toggleCreateUserFields(this.value)">
                <option value="student">Student</option>
                <option value="teacher">Teacher (Faculty)</option>
                <option value="admin">Administrator (Staff)</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Full Name <span style="color:#ef4444">*</span></label>
              <input type="text" id="createUserName" class="form-control" placeholder="e.g. Aditi Roy" required />
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Username (Login ID) <span style="color:#ef4444">*</span></label>
              <input type="text" id="createUserUsername" class="form-control" placeholder="e.g. aditi_roy or CS202610" required />
            </div>
            <div class="form-group">
              <label class="form-label">Email Address</label>
              <input type="email" id="createUserEmail" class="form-control" placeholder="e.g. student@college.edu" />
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Phone Number</label>
              <input type="tel" id="createUserPhone" class="form-control" placeholder="e.g. +91 9876543210" />
            </div>
            <div class="form-group">
              <label class="form-label">Account Status</label>
              <select id="createUserStatus" class="form-control">
                <option value="1">Active (Immediate Login Enabled)</option>
                <option value="0">Deactivated (Suspended/Pending)</option>
              </select>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Initial Password <span style="color:#ef4444">*</span></label>
              <input type="password" id="createUserPass" class="form-control" value="student123" required />
              <div style="font-size: 0.72rem; color: #64748b; margin-top: 3px">Minimum 4 characters. Hashed securely via PBKDF2.</div>
            </div>
          </div>

          <!-- STUDENT SPECIFIC FIELDS -->
          <div id="studentFieldsGroup" style="display: block; border-top: 1px solid var(--border-light); padding-top: 14px; margin-top: 10px">
            <h5 style="font-size: 0.88rem; color: var(--academic-blue); margin-bottom: 12px; display: flex; align-items: center; gap: 6px">
              ${Icons.graduationCap(16)} Student Academic Details
            </h5>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Roll Number (Unique) <span style="color:#ef4444">*</span></label>
                <input type="text" id="createStudentRoll" class="form-control" placeholder="e.g. CS202615" />
              </div>
              <div class="form-group">
                <label class="form-label">Department</label>
                <select id="createStudentDept" class="form-control">
                  ${deptOptions}
                </select>
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Academic Year <span style="color:#ef4444">*</span></label>
                <select id="createStudentYear" class="form-control" onchange="AdminView.handleAcademicYearChange('createStudentYear', 'createStudentSem')">
                  <option value="1st Year">1st Year</option>
                  <option value="2nd Year" selected>2nd Year</option>
                  <option value="3rd Year">3rd Year</option>
                  <option value="4th Year">4th Year</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Current Semester <span style="color:#ef4444">*</span></label>
                <select id="createStudentSem" class="form-control">
                  <option value="3" selected>Semester 3</option>
                  <option value="4">Semester 4</option>
                </select>
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Section</label>
                <select id="createStudentSection" class="form-control">
                  <option value="A" selected>Section A</option>
                  <option value="B">Section B</option>
                  <option value="C">Section C</option>
                  <option value="D">Section D</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Batch Year</label>
                <input type="text" id="createStudentBatch" class="form-control" value="2024-2028" />
              </div>
            </div>
          </div>

          <!-- TEACHER SPECIFIC FIELDS -->
          <div id="teacherFieldsGroup" style="display: none; border-top: 1px solid var(--border-light); padding-top: 14px; margin-top: 10px">
            <h5 style="font-size: 0.88rem; color: #10b981; margin-bottom: 12px; display: flex; align-items: center; gap: 6px">
              ${Icons.teacher(16)} Faculty Profile Details
            </h5>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Employee ID (Unique)</label>
                <input type="text" id="createTeacherEmpId" class="form-control" placeholder="e.g. EMP-2026" />
              </div>
              <div class="form-group">
                <label class="form-label">Title</label>
                <select id="createTeacherTitle" class="form-control">
                  <option value="Prof.">Prof.</option>
                  <option value="Dr.">Dr.</option>
                  <option value="Mr.">Mr.</option>
                  <option value="Ms.">Ms.</option>
                </select>
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Department</label>
                <select id="createTeacherDept" class="form-control">
                  ${deptOptions}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Designation</label>
                <select id="createTeacherDesignation" class="form-control">
                  <option value="Assistant Professor" selected>Assistant Professor</option>
                  <option value="Associate Professor">Associate Professor</option>
                  <option value="Professor">Professor</option>
                  <option value="Head of Department">Head of Department</option>
                  <option value="Lecturer">Lecturer</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Specialization</label>
                <input type="text" id="createTeacherSpec" class="form-control" placeholder="e.g. Artificial Intelligence" />
              </div>
            </div>

            <!-- Dedicated Faculty Academic Allocation Section -->
            <div style="margin-top: 18px; padding-top: 14px; border-top: 1px dashed var(--border-light)">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; flex-wrap: wrap; gap: 8px">
                <div>
                  <h5 style="font-size: 0.9rem; color: var(--academic-blue, #356ae6); margin: 0; font-weight: 700; display: flex; align-items: center; gap: 6px">
                    ${Icons.academic(16)} Faculty Academic Allocation
                  </h5>
                  <div style="font-size: 0.74rem; color: #64748b; margin-top: 2px">
                    Assign multiple subjects, academic years, semesters, sections, and sessions to this faculty member.
                  </div>
                </div>
                <button type="button" class="btn btn-secondary btn-sm" onclick="AdminView.addAllocationRow('createAllocationsTableBody')" style="font-size: 0.78rem; display: inline-flex; align-items: center; gap: 4px">
                  ${Icons.plus(12)} Add Subject Allocation
                </button>
              </div>

              <div class="table-responsive" style="border: 1px solid var(--border-light); border-radius: 8px; overflow: hidden; background: white">
                <table class="data-table" style="margin: 0; font-size: 0.8rem; width: 100%">
                  <thead>
                    <tr style="background: #f8fafc">
                      <th style="width: 15%">Dept / Branch</th>
                      <th style="width: 14%">Academic Year</th>
                      <th style="width: 11%">Semester</th>
                      <th style="width: 25%">Subject</th>
                      <th style="width: 17%">Section</th>
                      <th style="width: 12%">Session</th>
                      <th style="width: 6%; text-align: center">Action</th>
                    </tr>
                  </thead>
                  <tbody id="createAllocationsTableBody">
                    ${this.renderAllocationRowsHtml('createAllocationsTableBody')}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <!-- ADMIN SPECIFIC NOTICE -->
          <div id="adminFieldsGroup" style="display: none; border-top: 1px solid var(--border-light); padding-top: 14px; margin-top: 10px">
            <div class="alert-banner warning" style="margin: 0">
              <div>
                <strong>Administrator Account Privileges:</strong>
                <p style="font-size: 0.8rem; margin: 4px 0 0 0">
                  This account will have complete institutional permissions including user management, curriculum configuration, security controls, and audit logs.
                </p>
              </div>
            </div>
          </div>

          <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px">
            <button type="button" class="btn btn-secondary" onclick="Modal.close()">Cancel</button>
            <button type="submit" class="btn btn-primary" style="height: 42px">
              Provision Account &rarr;
            </button>
          </div>
        </form>
      `
    });
    // Immediately synchronize dynamic semester choices for default Academic Year
    this.syncSemesterDropdown('createStudentYear', 'createStudentSem', 3);
  },

  toggleCreateUserFields(role) {
    const studentGroup = document.getElementById('studentFieldsGroup');
    const teacherGroup = document.getElementById('teacherFieldsGroup');
    const adminGroup = document.getElementById('adminFieldsGroup');
    const passInput = document.getElementById('createUserPass');

    if (studentGroup) studentGroup.style.display = role === 'student' ? 'block' : 'none';
    if (teacherGroup) teacherGroup.style.display = role === 'teacher' ? 'block' : 'none';
    if (adminGroup) adminGroup.style.display = role === 'admin' ? 'block' : 'none';

    if (passInput) {
      if (role === 'student') passInput.value = 'student123';
      else if (role === 'teacher') passInput.value = 'teacher123';
      else if (role === 'admin') passInput.value = 'admin123';
    }
  },

  async handleCreateUser(e) {
    e.preventDefault();
    const role = document.getElementById('createUserRole').value;
    const fullName = document.getElementById('createUserName').value.trim();
    const username = document.getElementById('createUserUsername').value.trim().toLowerCase();
    const email = document.getElementById('createUserEmail').value.trim();
    const phone = document.getElementById('createUserPhone')?.value.trim();
    const pass = document.getElementById('createUserPass').value;
    const isActive = document.getElementById('createUserStatus').value === '1';

    if (!fullName || !username) {
      return Toast.error('Full name and username are required');
    }

    const payload = {
      role,
      full_name: fullName,
      username,
      email,
      phone,
      password: pass,
      is_active: isActive
    };

    if (role === 'student') {
      const roll = document.getElementById('createStudentRoll')?.value.trim().toUpperCase() || username.toUpperCase();
      payload.roll_no = roll;
      payload.department_id = document.getElementById('createStudentDept')?.value || null;
      payload.academic_year = document.getElementById('createStudentYear')?.value || '1st Year';
      const semVal = document.getElementById('createStudentSem')?.value;
      if (semVal) {
        payload.current_semester = parseInt(semVal, 10);
      }
      payload.section = document.getElementById('createStudentSection')?.value || 'A';
      payload.batch_year = document.getElementById('createStudentBatch')?.value || '2024-2028';

      // Validate Academic Year and Semester synchronization
      const validSems = AdminView.YEAR_SEMESTER_MAP[payload.academic_year] || [];
      if (!payload.current_semester || !validSems.includes(payload.current_semester)) {
        return Toast.error(`Invalid semester selection for ${payload.academic_year}. Allowed: Semester ${validSems.join(' or ')}`);
      }
    } else if (role === 'teacher') {
      payload.employee_id = document.getElementById('createTeacherEmpId')?.value.trim() || `EMP-${Date.now().toString().slice(-4)}`;
      payload.title = document.getElementById('createTeacherTitle')?.value || 'Prof.';
      payload.department_id = document.getElementById('createTeacherDept')?.value || null;
      payload.designation = document.getElementById('createTeacherDesignation')?.value || 'Assistant Professor';
      payload.specialization = document.getElementById('createTeacherSpec')?.value || 'Computer Science';
      try {
        payload.allocations = AdminView.getAllocationRowsData();
      } catch (allocErr) {
        return Toast.error(allocErr.message);
      }
    }

    try {
      const res = await API.admin.createUser(payload);
      Toast.success(res.message || `User '${fullName}' created successfully!`);
      Modal.close();
      this.loadTab('users');
    } catch (err) {
      Toast.error(err.message);
    }
  },

  async openEditUserModal(userId) {
    const user = this.usersData?.users?.find(u => u.id === userId);
    if (!user) {
      return Toast.error('User not found');
    }

    if (!this.academicOptions) {
      try {
        this.academicOptions = await API.common.getAcademicOptions();
      } catch (e) {
        console.warn('Academic options fetch error', e);
      }
    }

    const isStudent = user.role === 'student';
    const isTeacher = user.role === 'teacher';

    if (isTeacher) {
      const existingAllocs = user.teacher_profile?.allocations || [];
      this.allocationRows = existingAllocs.map(a => {
        const sem = a.semester || 1;
        const year = a.academic_year || (sem <= 2 ? '1st Year' : (sem <= 4 ? '2nd Year' : (sem <= 6 ? '3rd Year' : '4th Year')));
        return {
          id: a.id,
          department_id: a.department_id,
          academic_year: year,
          semester: sem,
          subject_id: a.subject_id,
          section: a.section || 'ALL',
          academic_session_id: a.academic_session_id
        };
      });
    }
    const studentYear = user.student_profile?.academic_year || '1st Year';
    const validEditSems = this.YEAR_SEMESTER_MAP[studentYear] || [1, 2];
    const currentStudentSem = user.student_profile?.current_semester;
    const initialSem = validEditSems.includes(currentStudentSem) ? currentStudentSem : validEditSems[0];
    const editSemOptionsHtml = validEditSems.map(s => `
      <option value="${s}" ${s === initialSem ? 'selected' : ''}>Semester ${s}</option>
    `).join('');
    const depts = this.departments && this.departments.length > 0 ? this.departments : [
      { id: 1, name: 'Computer Science & Engineering', code: 'CSE' },
      { id: 2, name: 'Information Technology', code: 'IT' },
      { id: 3, name: 'Electronics & Communication Engineering', code: 'ECE' },
      { id: 4, name: 'Electrical Engineering', code: 'EE' },
      { id: 5, name: 'Mechanical Engineering', code: 'ME' }
    ];

    const currentDeptId = isStudent ? user.student_profile?.department_id : (isTeacher ? user.teacher_profile?.department_id : null);
    const deptOptions = depts.map(d => `<option value="${d.id}" ${d.id === currentDeptId ? 'selected' : ''}>${d.name} (${d.code || d.short_name || 'DEPT'})</option>`).join('');

    Modal.open({
      title: `Edit User: ${user.full_name} (${user.role.toUpperCase()})`,
      isWide: true,
      content: `
        <form onsubmit="AdminView.handleUpdateUser(event, ${user.id})">
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Full Name <span style="color:#ef4444">*</span></label>
              <input type="text" id="editUserName" class="form-control" value="${user.full_name}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Username (Change Username) <span style="color:#ef4444">*</span></label>
              <input type="text" id="editUserUsername" class="form-control" value="${user.username}" required />
              <div style="font-size: 0.72rem; color: #64748b; margin-top: 3px">System login username. Changing this will be audited.</div>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Email Address</label>
              <input type="email" id="editUserEmail" class="form-control" value="${user.email || ''}" />
            </div>
            <div class="form-group">
              <label class="form-label">Phone Number</label>
              <input type="tel" id="editUserPhone" class="form-control" value="${user.phone || ''}" />
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Account Status</label>
              <select id="editUserStatus" class="form-control">
                <option value="1" ${user.is_active ? 'selected' : ''}>Active (Full Access Enabled)</option>
                <option value="0" ${!user.is_active ? 'selected' : ''}>Deactivated (Suspended/Locked)</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Reset Password</label>
              <input type="password" id="editUserPass" class="form-control" placeholder="Leave blank to retain existing password" />
              <div style="font-size: 0.72rem; color: #64748b; margin-top: 3px">Enter new password to reset, or leave empty.</div>
            </div>
          </div>

          ${isStudent ? `
            <div style="border-top: 1px solid var(--border-light); padding-top: 14px; margin-top: 10px">
              <h5 style="font-size: 0.88rem; color: var(--academic-blue); margin-bottom: 12px; display: flex; align-items: center; gap: 6px">
                ${Icons.graduationCap(16)} Student Academic Details
              </h5>
              <div class="form-row">
                <div class="form-group">
                  <label class="form-label">Roll Number</label>
                  <input type="text" id="editStudentRoll" class="form-control" value="${user.student_profile?.roll_no || ''}" />
                </div>
                <div class="form-group">
                  <label class="form-label">Department</label>
                  <select id="editStudentDept" class="form-control">
                    ${deptOptions}
                  </select>
                </div>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label class="form-label">Academic Year <span style="color:#ef4444">*</span></label>
                  <select id="editStudentYear" class="form-control" onchange="AdminView.handleAcademicYearChange('editStudentYear', 'editStudentSem')">
                    <option value="1st Year" ${studentYear === '1st Year' ? 'selected' : ''}>1st Year</option>
                    <option value="2nd Year" ${studentYear === '2nd Year' ? 'selected' : ''}>2nd Year</option>
                    <option value="3rd Year" ${studentYear === '3rd Year' ? 'selected' : ''}>3rd Year</option>
                    <option value="4th Year" ${studentYear === '4th Year' ? 'selected' : ''}>4th Year</option>
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Current Semester <span style="color:#ef4444">*</span></label>
                  <select id="editStudentSem" class="form-control">
                    ${editSemOptionsHtml}
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Section</label>
                  <select id="editStudentSection" class="form-control">
                    <option value="A" ${user.student_profile?.section === 'A' ? 'selected' : ''}>Section A</option>
                    <option value="B" ${user.student_profile?.section === 'B' ? 'selected' : ''}>Section B</option>
                    <option value="C" ${user.student_profile?.section === 'C' ? 'selected' : ''}>Section C</option>
                    <option value="D" ${user.student_profile?.section === 'D' ? 'selected' : ''}>Section D</option>
                  </select>
                </div>
              </div>
            </div>
          ` : ''}

          ${isTeacher ? `
            <div style="border-top: 1px solid var(--border-light); padding-top: 14px; margin-top: 10px">
              <h5 style="font-size: 0.88rem; color: #10b981; margin-bottom: 12px; display: flex; align-items: center; gap: 6px">
                ${Icons.teacher(16)} Faculty Profile Details
              </h5>
              <div class="form-row">
                <div class="form-group">
                  <label class="form-label">Employee ID</label>
                  <input type="text" id="editTeacherEmpId" class="form-control" value="${user.teacher_profile?.employee_id || ''}" />
                </div>
                <div class="form-group">
                  <label class="form-label">Title</label>
                  <select id="editTeacherTitle" class="form-control">
                    <option value="Prof." ${user.teacher_profile?.title === 'Prof.' ? 'selected' : ''}>Prof.</option>
                    <option value="Dr." ${user.teacher_profile?.title === 'Dr.' ? 'selected' : ''}>Dr.</option>
                    <option value="Mr." ${user.teacher_profile?.title === 'Mr.' ? 'selected' : ''}>Mr.</option>
                    <option value="Ms." ${user.teacher_profile?.title === 'Ms.' ? 'selected' : ''}>Ms.</option>
                  </select>
                </div>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label class="form-label">Department</label>
                  <select id="editTeacherDept" class="form-control">
                    ${deptOptions}
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Designation</label>
                  <input type="text" id="editTeacherDesignation" class="form-control" value="${user.teacher_profile?.designation || 'Assistant Professor'}" />
                </div>
                <div class="form-group">
                  <label class="form-label">Specialization</label>
                  <input type="text" id="editTeacherSpec" class="form-control" value="${user.teacher_profile?.specialization || 'Computer Science'}" />
                </div>
              </div>

              <!-- Dedicated Faculty Academic Allocation Section -->
              <div style="margin-top: 18px; padding-top: 14px; border-top: 1px dashed var(--border-light)">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; flex-wrap: wrap; gap: 8px">
                  <div>
                    <h5 style="font-size: 0.9rem; color: var(--academic-blue, #356ae6); margin: 0; font-weight: 700; display: flex; align-items: center; gap: 6px">
                      ${Icons.academic(16)} Faculty Academic Allocation
                    </h5>
                    <div style="font-size: 0.74rem; color: #64748b; margin-top: 2px">
                      Assign multiple subjects, academic years, semesters, sections, and sessions to this faculty member.
                    </div>
                  </div>
                  <button type="button" class="btn btn-secondary btn-sm" onclick="AdminView.addAllocationRow('editAllocationsTableBody')" style="font-size: 0.78rem; display: inline-flex; align-items: center; gap: 4px">
                    ${Icons.plus(12)} Add Subject Allocation
                  </button>
                </div>

                <div class="table-responsive" style="border: 1px solid var(--border-light); border-radius: 8px; overflow: hidden; background: white">
                  <table class="data-table" style="margin: 0; font-size: 0.8rem; width: 100%">
                    <thead>
                      <tr style="background: #f8fafc">
                        <th style="width: 15%">Dept / Branch</th>
                        <th style="width: 14%">Academic Year</th>
                        <th style="width: 11%">Semester</th>
                        <th style="width: 25%">Subject</th>
                        <th style="width: 17%">Section</th>
                        <th style="width: 12%">Session</th>
                        <th style="width: 6%; text-align: center">Action</th>
                      </tr>
                    </thead>
                    <tbody id="editAllocationsTableBody">
                      ${this.renderAllocationRowsHtml('editAllocationsTableBody')}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ` : ''}

          <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px">
            <button type="button" class="btn btn-secondary" onclick="Modal.close()">Cancel</button>
            <button type="submit" class="btn btn-primary">Save Changes</button>
          </div>
        </form>
      `
    });

    if (isStudent) {
      this.syncSemesterDropdown('editStudentYear', 'editStudentSem', initialSem);
    }
  },

  async handleUpdateUser(e, userId) {
    e.preventDefault();
    const fullName = document.getElementById('editUserName').value.trim();
    const username = document.getElementById('editUserUsername').value.trim().toLowerCase();
    const email = document.getElementById('editUserEmail').value.trim();
    const phone = document.getElementById('editUserPhone')?.value.trim();
    const isActive = document.getElementById('editUserStatus').value === '1';
    const pass = document.getElementById('editUserPass').value;

    const payload = {
      full_name: fullName,
      username,
      email,
      phone,
      is_active: isActive
    };
    if (pass) payload.password = pass;

    // Student fields
    const rollNo = document.getElementById('editStudentRoll')?.value.trim().toUpperCase();
    if (rollNo) payload.roll_no = rollNo;
    const sec = document.getElementById('editStudentSection')?.value;
    if (sec) payload.section = sec;
    const year = document.getElementById('editStudentYear')?.value;
    if (year) payload.academic_year = year;
    const sem = document.getElementById('editStudentSem')?.value;
    if (sem) payload.current_semester = parseInt(sem, 10);
    const sDept = document.getElementById('editStudentDept')?.value;
    if (sDept) payload.department_id = sDept;

    // Validate Academic Year and Semester synchronization
    if (payload.academic_year && payload.current_semester) {
      const validSems = AdminView.YEAR_SEMESTER_MAP[payload.academic_year] || [];
      if (!validSems.includes(payload.current_semester)) {
        return Toast.error(`Invalid semester ${payload.current_semester} for ${payload.academic_year}. Allowed: Semester ${validSems.join(' or ')}`);
      }
    }

    // Teacher fields
    const empId = document.getElementById('editTeacherEmpId')?.value.trim();
    if (empId) payload.employee_id = empId;
    const title = document.getElementById('editTeacherTitle')?.value;
    if (title) payload.title = title;
    const desig = document.getElementById('editTeacherDesignation')?.value.trim();
    if (desig) payload.designation = desig;
    const spec = document.getElementById('editTeacherSpec')?.value.trim();
    if (spec) payload.specialization = spec;
    const tDept = document.getElementById('editTeacherDept')?.value;
    if (tDept) payload.department_id = tDept;

    const allocBody = document.getElementById('editAllocationsTableBody');
    if (allocBody) {
      try {
        payload.allocations = AdminView.getAllocationRowsData();
      } catch (allocErr) {
        return Toast.error(allocErr.message);
      }
    }

    try {
      const res = await API.admin.updateUser(userId, payload);
      Toast.success(res.message || 'User profile updated successfully');
      Modal.close();
      this.loadTab('users');
    } catch (err) {
      Toast.error(err.message);
    }
  },

  openResetPasswordModal(userId) {
    const user = this.usersData?.users?.find(u => u.id === userId);
    if (!user) return Toast.error('User not found');

    Modal.open({
      title: `Reset Password: ${user.full_name}`,
      content: `
        <form onsubmit="AdminView.handleResetPasswordSubmit(event, ${user.id})">
          <div style="margin-bottom: 14px; background: #f8fafc; padding: 12px; border-radius: 8px; border: 1px solid var(--border-light); font-size: 0.82rem; color: #475569">
            Reset password for <strong>${user.full_name}</strong> (<code>${user.username}</code> &bull; ${user.role.toUpperCase()}).
            Password is protected using PBKDF2 cryptography.
          </div>

          <div class="form-group">
            <label class="form-label">New Password</label>
            <div style="display: flex; gap: 8px">
              <input type="text" id="adminResetPasswordInput" class="form-control" placeholder="Enter custom password..." minlength="4" />
              <button type="button" class="btn btn-secondary btn-sm" onclick="AdminView.generateRandomPassword()" style="white-space: nowrap">
                ${Icons.sparkles(14)} Randomize
              </button>
            </div>
            <div style="font-size: 0.72rem; color: #64748b; margin-top: 4px">Leave empty to auto-generate a secure random 10-character password.</div>
          </div>

          <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px">
            <button type="button" class="btn btn-secondary" onclick="Modal.close()">Cancel</button>
            <button type="submit" class="btn btn-primary">
              ${Icons.key(14)} Reset Password
            </button>
          </div>
        </form>
      `
    });
  },

  generateRandomPassword() {
    const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%';
    let pass = '';
    for (let i = 0; i < 10; i++) {
      pass += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    const input = document.getElementById('adminResetPasswordInput');
    if (input) input.value = pass;
  },

  async handleResetPasswordSubmit(e, userId) {
    e.preventDefault();
    const pass = document.getElementById('adminResetPasswordInput')?.value.trim();

    try {
      const res = await API.admin.resetUserPassword(userId, pass ? { password: pass } : {});
      if (res.new_password) {
        Modal.open({
          title: 'Password Reset Generated',
          content: `
            <div class="alert-banner success" style="margin-bottom: 16px">
              <div>
                <strong>New Password Generated!</strong>
                <p style="margin: 4px 0 0 0; font-size: 0.85rem">Communicate this temporary password securely to the user:</p>
              </div>
            </div>
            <div style="background: #f1f5f9; padding: 12px; border-radius: 8px; font-family: monospace; font-size: 1.15rem; font-weight: bold; text-align: center; color: #0f172a; margin-bottom: 16px; border: 1px dashed #cbd5e1; user-select: all">
              ${res.new_password}
            </div>
            <div style="display: flex; justify-content: flex-end">
              <button class="btn btn-primary" onclick="Modal.close()">Done</button>
            </div>
          `
        });
      } else {
        Toast.success(res.message || 'Password reset successfully');
        Modal.close();
      }
    } catch (err) {
      Toast.error(err.message);
    }
  },

  async handleToggleUserStatus(userId) {
    if (userId === State.currentUser?.id) {
      return Toast.warning('Cannot deactivate your own administrator account');
    }

    const user = this.usersData?.users?.find(u => u.id === userId);

    try {
      const res = await API.admin.toggleUserStatus(userId);
      Toast.success(res.message || `Account successfully ${res.is_active ? 'activated' : 'deactivated'}`);
      if (user) {
        user.is_active = res.is_active;
      }
      this.loadTab('users');
    } catch (err) {
      Toast.error(err.message);
    }
  },

  confirmDeleteUser(userId) {
    if (userId === State.currentUser?.id) {
      return Toast.warning('Cannot delete your own administrator account');
    }

    const user = this.usersData?.users?.find(u => u.id === userId);
    const displayName = user ? `${user.full_name} (${user.username})` : `User #${userId}`;

    Modal.confirm({
      title: 'Delete User Account',
      message: `Are you sure you want to permanently delete <strong>${displayName}</strong>?<br/><br/><span style="color: #ef4444; font-size: 0.82rem">Warning: This will purge academic enrollments, attendance, and submissions associated with this account.</span>`,
      confirmText: 'Delete Account',
      confirmClass: 'btn-danger',
      onConfirm: async () => {
        try {
          const res = await API.admin.deleteUser(userId);
          Toast.info(res.message || `User ${displayName} deleted successfully`);
          this.loadTab('users');
        } catch (e) {
          Toast.error(e.message);
        }
      }
    });
  },

  openBulkImportModal() {
    Modal.open({
      title: 'Bulk Import Students (CSV)',
      isWide: true,
      content: `
        <div>
          <div class="alert-banner info" style="margin-bottom: 16px">
            <div>
              <strong>CSV Format Specification:</strong>
              <div style="font-size: 0.8rem; margin-top: 2px">Columns required: <code>full_name,roll_no,section,year,password</code></div>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Paste CSV Content Below</label>
            <textarea id="bulkCsvTextarea" class="form-control" style="height: 160px; font-family: monospace; font-size: 0.85rem">full_name,roll_no,section,year,password
Vikram Joshi,CS202611,A,2nd Year,student123
Meera Nair,CS202612,A,2nd Year,student123
Siddharth Sen,CS202613,B,2nd Year,student123</textarea>
          </div>

          <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 16px">
            <button class="btn btn-secondary" onclick="Modal.close()">Cancel</button>
            <button class="btn btn-primary" onclick="AdminView.submitBulkImport()">
              ${Icons.upload(16)} Execute Bulk Import
            </button>
          </div>
        </div>
      `
    });
  },

  async submitBulkImport() {
    const csv = document.getElementById('bulkCsvTextarea')?.value || '';
    if (!csv.trim()) return Toast.error('CSV data cannot be empty');

    try {
      const res = await API.admin.bulkImportStudents(csv);
      Toast.success(res.message);
      Modal.close();
      this.loadTab('users');
    } catch (e) {
      Toast.error(e.message);
    }
  },

  // ============================================================
  // 2B. FACULTY & SUBJECT ALLOCATION & WORKLOAD MANAGEMENT
  // ============================================================
  renderFacultyWorkload() {
    return this.renderFacultyAllocation();
  },

  renderFacultyAllocation() {
    try {
      const data = this.workloadData || {};
      const workload = data.workload || [];
      const opts = this.academicOptions || {};
      const depts = opts.departments || [];
      const allSubjects = opts.subjects || [];
      const sessions = opts.sessions || [];
      const wf = this.workloadFilters || {};

      // 1. Metric calculations
      const totalTeachers = workload.length;
      const totalAllocations = workload.reduce((acc, t) => acc + (t.total_allocations || 0), 0);
      const facultyWithMultiple = workload.filter(t => (t.total_subjects || 0) > 1).length;
      const facultyWithoutAllocs = workload.filter(t => (t.total_allocations || 0) === 0).length;
      const highWorkloadTeachers = workload.filter(t => (t.total_subjects || 0) >= 3 || (t.total_allocations || 0) >= 4).length;

      // Filter available subjects based on selected department and semester in toolbar
      const subjectsForFilter = allSubjects.filter(s =>
        (!wf.department_id || s.department_id === parseInt(wf.department_id, 10)) &&
        (!wf.semester || s.semester === parseInt(wf.semester, 10))
      );

      return `
        <div class="card" style="margin-bottom: 24px">
          <!-- Header -->
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 12px">
            <div>
              <h3 style="font-size: 1.18rem; color: #0f172a; margin-bottom: 2px; font-weight: 700">Faculty Academic Allocation & Workload Management</h3>
              <p style="font-size: 0.82rem; color: #64748b; margin: 0">
                Centralized institutional faculty curriculum allocation and teaching workload console: manage subject assignments, multi-semester quotas, cross-branch teaching duties, and academic session distribution.
              </p>
            </div>
            <div style="display: flex; gap: 8px; flex-wrap: wrap">
              <button class="btn btn-secondary btn-sm" onclick="AdminView.loadTab('faculty-allocation')" style="font-size: 0.78rem; padding: 5px 10px; border-radius: 8px; display: inline-flex; align-items: center; gap: 5px">
                ${Icons.refresh(13)}
                Refresh Directory
              </button>
            </div>
          </div>

        <!-- Metric Cards: 5 Unified Workload & Allocation Summary KPIs -->
        <div class="workload-kpi-grid">
          <div class="stat-card">
            <div class="stat-icon indigo">${Icons.teacher(18)}</div>
            <div class="stat-details">
              <h4>Total Faculty Members</h4>
              <div class="stat-number">${totalTeachers}</div>
              <div class="stat-subtext">Teaching staff in system</div>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon emerald">${Icons.academic(18)}</div>
            <div class="stat-details">
              <h4>Total Subject Allocations</h4>
              <div class="stat-number">${totalAllocations}</div>
              <div class="stat-subtext">Active teaching assignments</div>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon amber">${Icons.assignments(18)}</div>
            <div class="stat-details">
              <h4>Faculty with Multiple Subjects</h4>
              <div class="stat-number">${facultyWithMultiple}</div>
              <div class="stat-subtext">Multi-subject assignments</div>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon blue">${Icons.users(18)}</div>
            <div class="stat-details">
              <h4>Faculty Without Allocations</h4>
              <div class="stat-number">${facultyWithoutAllocs}</div>
              <div class="stat-subtext">Pending course assignment</div>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon red">${Icons.alert(18)}</div>
            <div class="stat-details">
              <h4>High Workload Teachers</h4>
              <div class="stat-number">${highWorkloadTeachers}</div>
              <div class="stat-subtext">&ge;3 subjects / &ge;4 allocations</div>
            </div>
          </div>
        </div>

        <!-- Search & Filter Toolbar -->
        <div class="workload-filter-toolbar">
          <div class="workload-filter-group">
            <!-- Search -->
            <div class="workload-filter-search">
              <span class="search-icon">${Icons.search(14)}</span>
              <input 
                type="text" 
                id="workloadSearchInput" 
                class="form-control" 
                placeholder="Search faculty, employee ID, or subject..." 
                value="${this.workloadSearchTerm || ''}"
                oninput="AdminView.handleWorkloadSearch(this.value)" 
              />
            </div>

            <!-- Department Filter -->
            <select class="form-control workload-filter-select" style="width: 135px" onchange="AdminView.handleWorkloadFilterChange('department_id', this.value)">
              <option value="">All Departments</option>
              ${depts.map(d => `<option value="${d.id}" ${String(wf.department_id) === String(d.id) ? 'selected' : ''}>${d.code} - ${d.name}</option>`).join('')}
            </select>

            <!-- Semester Filter -->
            <select class="form-control workload-filter-select" style="width: 110px" onchange="AdminView.handleWorkloadFilterChange('semester', this.value)">
              <option value="">All Semesters</option>
              ${[1, 2, 3, 4, 5, 6, 7, 8].map(s => `<option value="${s}" ${String(wf.semester) === String(s) ? 'selected' : ''}>Semester ${s}</option>`).join('')}
            </select>

            <!-- Section Filter -->
            <select class="form-control workload-filter-select" style="width: 105px" onchange="AdminView.handleWorkloadFilterChange('section', this.value)">
              <option value="">All Sections</option>
              <option value="A" ${wf.section === 'A' ? 'selected' : ''}>Section A</option>
              <option value="B" ${wf.section === 'B' ? 'selected' : ''}>Section B</option>
              <option value="C" ${wf.section === 'C' ? 'selected' : ''}>Section C</option>
              <option value="ALL" ${wf.section === 'ALL' ? 'selected' : ''}>All Sections Only</option>
            </select>

            <!-- Subject Filter -->
            <select class="form-control workload-filter-select" style="width: 135px" onchange="AdminView.handleWorkloadFilterChange('subject_id', this.value)">
              <option value="">All Subjects</option>
              ${subjectsForFilter.map(s => `<option value="${s.id}" ${String(wf.subject_id) === String(s.id) ? 'selected' : ''}>${s.code} - ${s.name}</option>`).join('')}
            </select>

            <!-- Academic Session Filter -->
            <select class="form-control workload-filter-select" style="width: 120px" onchange="AdminView.handleWorkloadFilterChange('session_id', this.value)">
              <option value="">All Sessions</option>
              ${sessions.map(sess => `<option value="${sess.id}" ${String(wf.session_id) === String(sess.id) ? 'selected' : ''}>${this.formatSessionCompact(sess.session_name || sess.name)} ${sess.is_current ? '(Current)' : '(Archived)'}</option>`).join('')}
            </select>

            <!-- Reset Button -->
            <button class="btn btn-secondary btn-sm workload-filter-reset-btn" onclick="AdminView.resetWorkloadFilters()" title="Reset all filters">
              ${Icons.refresh(12)} Reset
            </button>
          </div>
        </div>

        <!-- Faculty Directory: Redesigned 5-Column Compact Directory (100% Zoom Desktop Optimized) -->
        <div class="table-responsive workload-table-container faculty-directory-container">
          <table class="data-table workload-table faculty-directory-table">
            <colgroup>
              <col style="width: 21%">
              <col style="width: 16%">
              <col style="width: 35%">
              <col style="width: 13%">
              <col style="width: 15%">
            </colgroup>
            <thead>
              <tr>
                <th style="width: 21%">Faculty Details</th>
                <th style="width: 16%">Department</th>
                <th style="width: 35%">Teaching Assignments</th>
                <th style="width: 13%">Workload</th>
                <th style="width: 15%; text-align: right; padding-right: 14px">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${workload.length === 0 ? `
                <tr>
                  <td colspan="5" style="text-align: center; padding: 48px 24px; color: #64748B; background: white">
                    <div style="font-size: 1.8rem; margin-bottom: 8px">🔍</div>
                    <div style="font-weight: 700; color: #0F172A; font-size: 0.98rem">No Faculty Records Found</div>
                    <p style="font-size: 0.82rem; margin-top: 4px; color: #64748B; max-width: 440px; margin-left: auto; margin-right: auto;">
                      No faculty members match the selected department, semester, section, subject, academic session, or search criteria.
                    </p>
                  </td>
                </tr>
              ` : workload.map(t => {
                const initial = t.name ? t.name.charAt(0).toUpperCase() : 'T';
                const allocs = t.allocations || [];
                const maxVisible = 2;
                const visibleAllocs = allocs.slice(0, maxVisible);
                const hiddenAllocs = allocs.slice(maxVisible);

                const renderAssignmentCard = (a) => {
                  const code = a.subject_code || 'SUBJ';
                  const name = a.subject_name || '';
                  const sem = a.semester ? `Semester ${a.semester}` : 'Semester N/A';
                  const sec = a.section === 'ALL' ? 'All Sections' : `Section ${a.section}`;
                  const sess = this.formatSessionCompact(a.session_name || '2026-2027');

                  return `
                    <div class="assignment-entry-card">
                      <div class="assignment-title-row">
                        <strong class="assignment-code">${code}</strong>
                        ${name ? `<span class="assignment-pipe">|</span><span class="assignment-name" title="${name}">${name}</span>` : ''}
                      </div>
                      <div class="assignment-meta-row">
                        <span class="assignment-sem-sec">${sem} &middot; ${sec}</span>
                        <span class="assignment-dot">&bull;</span>
                        <span class="assignment-session">Session: ${sess}</span>
                      </div>
                    </div>
                  `;
                };

                return `
                  <tr>
                    <!-- 1. Faculty Details (Combined Name, Employee ID, Avatar, Email) -->
                    <td class="faculty-col-details">
                      <div class="faculty-details-cell">
                        <div class="user-avatar faculty-avatar">${initial}</div>
                        <div class="faculty-identity-block">
                          <div class="faculty-name-row">
                            <strong class="faculty-name-text" title="${t.name}">${t.name}</strong>
                            <span class="faculty-empid-badge" title="Employee ID">${t.employee_id || 'N/A'}</span>
                          </div>
                          <div class="faculty-email-text" title="${t.email || ''}">${t.email || ''}</div>
                          ${t.designation ? `<div class="faculty-desig-text">${t.designation}</div>` : ''}
                        </div>
                      </div>
                    </td>

                    <!-- 2. Department (Name, Code, Cross-Branch Indicator) -->
                    <td class="faculty-col-dept">
                      <div class="faculty-dept-block">
                        <div class="faculty-dept-name" title="${t.primary_department}">${t.primary_department}</div>
                        <div class="faculty-dept-tags">
                          <span class="badge badge-secondary" style="font-size: 0.70rem; padding: 1.5px 6px; background: #F8FAFC; color: #475569; border: 1px solid #E2E8F0; font-weight: 600;">${t.primary_department_code || 'N/A'}</span>
                          ${t.assigned_branches && t.assigned_branches.length > 1 ? `
                            <span class="faculty-cross-dept-tag" title="Cross-branch teaching across ${t.assigned_branches.length} departments: ${t.assigned_branches.join(', ')}">
                              Cross-dept (${t.assigned_branches.length})
                            </span>
                          ` : ''}
                        </div>
                      </div>
                    </td>

                    <!-- 3. Teaching Assignments (Structured entries + Progressive Disclosure) -->
                    <td class="faculty-col-assignments">
                      ${allocs.length === 0 ? `
                        <div class="faculty-unallocated-state">
                          <span class="badge badge-unallocated">Unallocated</span>
                          <span class="unallocated-hint">Pending course assignment</span>
                        </div>
                      ` : `
                        <div class="assignments-stack">
                          ${visibleAllocs.map(a => renderAssignmentCard(a)).join('')}
                          ${hiddenAllocs.length > 0 ? `
                            <div id="allocs-more-${t.teacher_id}" class="assignments-hidden-group" data-count="${hiddenAllocs.length}" style="display: none; flex-direction: column; gap: 6px; margin-top: 2px;">
                              ${hiddenAllocs.map(a => renderAssignmentCard(a)).join('')}
                            </div>
                            <button type="button" class="btn-assignments-toggle" id="allocs-btn-${t.teacher_id}" onclick="AdminView.toggleAssignmentsExpand(${t.teacher_id})">
                              ${Icons.chevronDown(12)} +${hiddenAllocs.length} more ${hiddenAllocs.length === 1 ? 'assignment' : 'assignments'}
                            </button>
                          ` : ''}
                        </div>
                      `}
                    </td>

                    <!-- 4. Workload (Grouped concise metrics) -->
                    <td class="faculty-col-workload">
                      <div class="faculty-workload-group">
                        <div class="workload-primary-metric">
                          <strong style="color: ${t.total_subjects > 0 ? '#0F172A' : '#64748B'};">${t.total_subjects}</strong> <span style="color: ${t.total_subjects > 0 ? '#475569' : '#94A3B8'};">${t.total_subjects === 1 ? 'Subject' : 'Subjects'}</span>
                          <span class="workload-sep">&middot;</span>
                          <strong style="color: ${t.total_allocations > 0 ? '#0F172A' : '#64748B'};">${t.total_allocations}</strong> <span style="color: ${t.total_allocations > 0 ? '#475569' : '#94A3B8'};">${t.total_allocations === 1 ? 'Alloc' : 'Allocs'}</span>
                        </div>
                        <div class="workload-secondary-metric">
                          <span style="color: ${t.total_sections > 0 ? '#64748B' : '#94A3B8'};">${t.total_sections} ${t.total_sections === 1 ? 'Section' : 'Sections'}</span>
                          ${t.total_semesters ? `<span class="workload-sep">&middot;</span><span style="color: #64748B;">${t.total_semesters} Sem</span>` : ''}
                        </div>
                      </div>
                    </td>

                    <!-- 5. Actions (Fully visible, unclipped Manage Allocation button) -->
                    <td class="faculty-col-actions" style="padding-right: 14px">
                      <button class="btn btn-primary btn-sm faculty-directory-manage-btn" onclick="AdminView.openManageAllocationsModal(${t.teacher_id})" title="Manage Subject Allocations for ${t.name}">
                        ${Icons.edit(12)}
                        <span>Manage Allocation</span>
                      </button>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>

        <!-- Mobile Adaptive Cards (< 860px) -->
        <div class="workload-mobile-cards">
          ${workload.length === 0 ? `
            <div style="text-align: center; padding: 32px; background: white; border-radius: 10px; border: 1px solid var(--border-light); color: #64748B">
              No faculty records match your filters.
            </div>
          ` : workload.map(t => {
            const initial = t.name ? t.name.charAt(0).toUpperCase() : 'T';
            const allocs = t.allocations || [];
            const maxVisible = 2;
            const visibleAllocs = allocs.slice(0, maxVisible);
            const hiddenAllocs = allocs.slice(maxVisible);

            const renderMobileAssignmentCard = (a) => {
              const code = a.subject_code || 'SUBJ';
              const name = a.subject_name || '';
              const sem = a.semester ? `Semester ${a.semester}` : 'Semester N/A';
              const sec = a.section === 'ALL' ? 'All Sections' : `Section ${a.section}`;
              const sess = this.formatSessionCompact(a.session_name || '2026-2027');

              return `
                <div class="assignment-entry-card">
                  <div class="assignment-title-row">
                    <strong class="assignment-code">${code}</strong>
                    ${name ? `<span class="assignment-pipe">|</span><span class="assignment-name" title="${name}">${name}</span>` : ''}
                  </div>
                  <div class="assignment-meta-row">
                    <span class="assignment-sem-sec">${sem} &middot; ${sec}</span>
                    <span class="assignment-dot">&bull;</span>
                    <span class="assignment-session">Session: ${sess}</span>
                  </div>
                </div>
              `;
            };

            return `
              <div class="workload-mobile-card">
                <!-- Top: Faculty identity & Workload summary -->
                <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 10px">
                  <div class="faculty-details-cell" style="flex: 1; min-width: 0">
                    <div class="user-avatar faculty-avatar" style="width: 36px; height: 36px; font-size: 0.85rem">${initial}</div>
                    <div class="faculty-identity-block">
                      <div class="faculty-name-row">
                        <strong class="faculty-name-text" style="font-size: 0.92rem">${t.name}</strong>
                        <span class="faculty-empid-badge">${t.employee_id || 'N/A'}</span>
                      </div>
                      <div class="faculty-email-text">${t.email || ''}</div>
                      ${t.designation ? `<div class="faculty-desig-text">${t.designation}</div>` : ''}
                    </div>
                  </div>
                  <div class="badge badge-secondary" style="font-size: 0.70rem; padding: 4px 8px; flex-shrink: 0; text-align: right; background: #F8FAFC; border: 1px solid #E2E8F0; line-height: 1.3">
                    <strong>${t.total_subjects}</strong> Subj &middot; <strong>${t.total_allocations}</strong> Alloc
                    <div style="font-size: 0.66rem; color: #64748B; margin-top: 1px">${t.total_sections} Sec &middot; ${t.total_semesters} Sem</div>
                  </div>
                </div>

                <!-- Department Row -->
                <div style="background: #F8FAFC; padding: 8px 12px; border-radius: 6px; border: 1px solid #E2E8F0; display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 0.78rem">
                  <span style="color: #475569">Department:</span>
                  <div style="display: flex; align-items: center; gap: 6px">
                    <strong style="color: #1E293B">${t.primary_department} (${t.primary_department_code})</strong>
                    ${t.assigned_branches && t.assigned_branches.length > 1 ? `
                      <span class="faculty-cross-dept-tag">Cross (${t.assigned_branches.length})</span>
                    ` : ''}
                  </div>
                </div>

                <!-- Teaching Assignments Stack -->
                <div>
                  <div style="font-size: 0.72rem; font-weight: 700; color: #475569; text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 6px">Teaching Assignments</div>
                  ${allocs.length === 0 ? `
                    <div class="faculty-unallocated-state" style="width: 100%; justify-content: flex-start">
                      <span class="badge badge-unallocated">Unallocated</span>
                      <span class="unallocated-hint">Pending course assignment</span>
                    </div>
                  ` : `
                    <div class="assignments-stack">
                      ${visibleAllocs.map(a => renderMobileAssignmentCard(a)).join('')}
                      ${hiddenAllocs.length > 0 ? `
                        <div id="mobile-allocs-more-${t.teacher_id}" class="assignments-hidden-group" data-count="${hiddenAllocs.length}" style="display: none; flex-direction: column; gap: 6px; margin-top: 2px">
                          ${hiddenAllocs.map(a => renderMobileAssignmentCard(a)).join('')}
                        </div>
                        <button type="button" class="btn-assignments-toggle" id="mobile-allocs-btn-${t.teacher_id}" onclick="AdminView.toggleAssignmentsExpand(${t.teacher_id}, true)">
                          ${Icons.chevronDown(12)} +${hiddenAllocs.length} more ${hiddenAllocs.length === 1 ? 'assignment' : 'assignments'}
                        </button>
                      ` : ''}
                    </div>
                  `}
                </div>

                <!-- Actions -->
                <div style="border-top: 1px solid #F1F5F9; padding-top: 8px; display: flex; justify-content: flex-end">
                  <button class="btn btn-primary btn-sm faculty-directory-manage-btn" onclick="AdminView.openManageAllocationsModal(${t.teacher_id})" style="width: 100%; justify-content: center">
                    ${Icons.edit(13)}
                    <span>Manage Allocation</span>
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
    } catch (err) {
      console.error('Error rendering Faculty Workload module:', err);
      return `
        <div class="card" style="margin-bottom: 24px; padding: 32px; text-align: center; border: 1px solid #fee2e2; background: #fffdfd;">
          <div style="width: 44px; height: 44px; border-radius: 50%; background: #fef2f2; display: inline-flex; align-items: center; justify-content: center; margin-bottom: 12px; color: #ef4444;">
            ${Icons.alert(22)}
          </div>
          <h3 style="font-size: 1.12rem; color: #0f172a; margin-bottom: 6px;">Faculty Workload Render Notice</h3>
          <p style="font-size: 0.85rem; color: #64748b; margin-bottom: 16px; max-width: 460px; margin-left: auto; margin-right: auto;">
            ${(typeof escapeHtml === 'function' ? escapeHtml(err.message) : err.message) || 'An unexpected error occurred while rendering the faculty directory.'}
          </p>
          <button class="btn btn-primary btn-sm" onclick="AdminView.loadTab('faculty-allocation')">
            ${Icons.refresh(13)} Reload Directory
          </button>
        </div>
      `;
    }
  },

  toggleAssignmentsExpand(teacherId, isMobile = false) {
    const prefix = isMobile ? 'mobile-' : '';
    const el = document.getElementById(`${prefix}allocs-more-${teacherId}`);
    const btn = document.getElementById(`${prefix}allocs-btn-${teacherId}`);
    if (!el || !btn) return;
    const isHidden = el.style.display === 'none';
    if (isHidden) {
      el.style.display = 'flex';
      btn.innerHTML = `${Icons.chevronRight(12)} Show less`;
      btn.classList.add('expanded');
    } else {
      el.style.display = 'none';
      const count = el.dataset.count || 'more';
      btn.innerHTML = `${Icons.chevronDown(12)} +${count} more ${parseInt(count, 10) === 1 ? 'assignment' : 'assignments'}`;
      btn.classList.remove('expanded');
    }
  },

  async handleWorkloadFilterChange(field, value) {
    if (!this.workloadFilters) this.workloadFilters = {};
    this.workloadFilters[field] = value;
    // When department or semester changes, reset subject_id filter if it no longer matches
    if (field === 'department_id' || field === 'semester') {
      this.workloadFilters.subject_id = '';
    }
    await this.applyWorkloadFilters();
  },

  async handleWorkloadSearch(term) {
    this.workloadSearchTerm = term;
    if (this._workloadSearchDebounce) clearTimeout(this._workloadSearchDebounce);
    this._workloadSearchDebounce = setTimeout(async () => {
      await this.applyWorkloadFilters();
    }, 250);
  },

  async resetWorkloadFilters() {
    this.workloadFilters = {
      department_id: '',
      semester: '',
      subject_id: '',
      section: '',
      session_id: ''
    };
    this.workloadSearchTerm = '';
    const searchInput = document.getElementById('workloadSearchInput');
    if (searchInput) searchInput.value = '';
    await this.applyWorkloadFilters();
  },

  async applyWorkloadFilters() {
    const filters = {
      department_id: this.workloadFilters?.department_id || '',
      semester: this.workloadFilters?.semester || '',
      subject_id: this.workloadFilters?.subject_id || '',
      section: this.workloadFilters?.section || '',
      session_id: this.workloadFilters?.session_id || '',
      search: this.workloadSearchTerm || ''
    };
    try {
      this.workloadData = await API.admin.getFacultyAllocations(filters);
      const container = document.getElementById('adminContentContainer');
      if (container) {
        container.innerHTML = this.renderFacultyAllocation();
      }
    } catch (err) {
      Toast.error('Failed to filter allocations: ' + err.message);
    }
  },

  async openManageAllocationsModal(teacherId) {
    try {
      const [allocRes, optionsRes] = await Promise.all([
        API.admin.getFacultyAllocations({ teacher_id: teacherId }),
        this.academicOptions ? Promise.resolve(this.academicOptions) : API.common.getAcademicOptions()
      ]);
      this.academicOptions = optionsRes;

      const teacherSummary = (allocRes.workload || []).find(w => w.teacher_id === teacherId);
      const currentAllocations = allocRes.allocations || [];

      this.currentManageTeacherId = teacherId;
      const depts = optionsRes.departments || [];
      const sessions = optionsRes.sessions || [];
      const firstDept = depts.length > 0 ? depts[0].id : 1;
      const firstSession = sessions.length > 0 ? sessions[0].id : null;
      const defaultYear = '2nd Year';
      const defaultSem = 3;
      const subjects = optionsRes.subjects || [];
      const matching = subjects.filter(s => s.department_id === firstDept && s.semester === defaultSem);
      const firstSubj = matching.length > 0 ? matching[0].id : (subjects.length > 0 ? subjects[0].id : null);

      this.newAllocationState = {
        department_id: firstDept,
        academic_year: defaultYear,
        semester: defaultSem,
        subject_id: firstSubj,
        section: 'ALL',
        academic_session_id: firstSession
      };

      this.renderManageAllocationsModalContent(teacherSummary, currentAllocations);
    } catch (err) {
      Toast.error('Failed to load allocations: ' + err.message);
    }
  },

  renderManageAllocationsModalContent(teacher, allocations) {
    const opts = this.academicOptions || {};
    const depts = opts.departments || [];
    const allSubjects = opts.subjects || [];
    const sessions = opts.sessions || [];
    const st = this.newAllocationState || {};

    const teacherName = teacher ? teacher.name : 'Faculty Member';
    const empId = teacher ? teacher.employee_id : 'EMP';
    const deptName = teacher ? teacher.primary_department : 'Department';
    const desig = teacher ? teacher.designation : 'Faculty Member';

    const validSems = this.YEAR_SEMESTER_MAP[st.academic_year] || [1, 2];
    const filteredSubjects = allSubjects.filter(s =>
      (!st.department_id || s.department_id === st.department_id) &&
      (s.semester === st.semester)
    );

    Modal.open({
      title: `Manage Allocations: ${teacherName} (${empId})`,
      isWide: true,
      content: `
        <div style="display: flex; flex-direction: column; gap: 16px">
          <!-- Teacher Info Banner -->
          <div style="background: #f8fafc; border: 1px solid var(--border-light); border-radius: 10px; padding: 14px 18px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px">
            <div style="display: flex; align-items: center; gap: 12px">
              <div class="user-avatar" style="width: 42px; height: 42px; font-size: 1rem">${teacherName.charAt(0)}</div>
              <div>
                <strong style="color: #0f172a; font-size: 1.05rem; display: block">${teacherName}</strong>
                <div style="font-size: 0.8rem; color: #64748b">${empId} &bull; ${desig} &bull; ${deptName}</div>
              </div>
            </div>
            <div style="display: flex; gap: 8px; align-items: center">
              <span class="badge badge-indigo" style="font-size: 0.8rem; padding: 5px 10px">
                ${allocations.length} Active ${allocations.length === 1 ? 'Allocation' : 'Allocations'}
              </span>
            </div>
          </div>

          <!-- Existing Allocations Table -->
          <div>
            <h5 style="font-size: 0.92rem; color: #0f172a; margin: 0 0 8px 0; font-weight: 700">Current Subject Allocations</h5>
            <div class="table-responsive" style="border: 1px solid var(--border-light); border-radius: 8px; overflow: hidden; background: white">
              <table class="data-table" style="margin: 0; width: 100%; font-size: 0.82rem">
                <thead>
                  <tr style="background: #f8fafc">
                    <th style="width: 28%">Subject</th>
                    <th style="width: 16%">Branch</th>
                    <th style="width: 14%">Year & Sem</th>
                    <th style="width: 14%">Section</th>
                    <th style="width: 14%">Session</th>
                    <th style="width: 14%; text-align: right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${allocations.length === 0 ? `
                    <tr>
                      <td colspan="6" style="text-align: center; padding: 28px; color: #64748b">
                        No subjects currently allocated to this faculty member. Use the form below to assign subjects.
                      </td>
                    </tr>
                  ` : allocations.map(a => `
                    <tr>
                      <td>
                        <strong style="color: #0f172a; display: block">${a.subject_name}</strong>
                        <code style="font-size: 0.74rem; color: #64748b">${a.subject_code}</code>
                      </td>
                      <td>
                        <span class="badge badge-secondary" style="font-size: 0.74rem">${a.department_code || 'DEPT'}</span>
                      </td>
                      <td>
                        <span style="color: #334155">${a.academic_year || 'Year'}</span>
                        <div style="font-size: 0.74rem; color: #64748b">Semester ${a.semester}</div>
                      </td>
                      <td>
                        <span class="badge ${a.section === 'ALL' ? 'badge-indigo' : 'badge-success'}" style="font-size: 0.74rem">
                          ${a.section === 'ALL' ? 'All Sections' : 'Section ' + a.section}
                        </span>
                      </td>
                      <td>
                        <span style="font-size: 0.8rem; color: #475569">${a.session_name || 'Current'}</span>
                      </td>
                      <td style="text-align: right">
                        <div style="display: inline-flex; gap: 6px">
                          <button class="btn btn-secondary btn-compact" onclick="AdminView.openEditSingleAllocationModal(${JSON.stringify(a).replace(/"/g, '&quot;')})" title="Edit allocation section or session" style="padding: 4px 8px; font-size: 0.76rem">
                            ${Icons.edit(12)} Edit
                          </button>
                          <button class="btn btn-danger btn-compact" onclick="AdminView.confirmDeleteAllocation(${a.id}, ${teacher ? teacher.teacher_id : this.currentManageTeacherId}, '${a.subject_name.replace(/'/g, "\\'")}', '${a.section}')" title="Remove allocation" style="padding: 4px 8px; font-size: 0.76rem">
                            ${Icons.trash(12)}
                          </button>
                        </div>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <!-- Add New Allocation Form Box -->
          <div style="background: #f8fafc; border: 1px solid var(--border-light); border-radius: 10px; padding: 16px">
            <h5 style="font-size: 0.92rem; color: var(--academic-blue, #356ae6); margin: 0 0 10px 0; font-weight: 700; display: flex; align-items: center; gap: 6px">
              ${Icons.plus(14)} Assign New Subject Allocation
            </h5>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 10px; align-items: end">
              <!-- Department -->
              <div class="form-group" style="margin: 0">
                <label class="form-label" style="font-size: 0.76rem; margin-bottom: 4px">Branch / Dept</label>
                <select class="form-control" style="height: 36px; font-size: 0.8rem" onchange="AdminView.handleManageAllocationDeptChange(this.value)">
                  ${depts.map(d => `<option value="${d.id}" ${d.id === st.department_id ? 'selected' : ''}>${d.code || d.name}</option>`).join('')}
                </select>
              </div>

              <!-- Academic Year -->
              <div class="form-group" style="margin: 0">
                <label class="form-label" style="font-size: 0.76rem; margin-bottom: 4px">Academic Year</label>
                <select class="form-control" style="height: 36px; font-size: 0.8rem" onchange="AdminView.handleManageAllocationYearChange(this.value)">
                  ${['1st Year', '2nd Year', '3rd Year', '4th Year'].map(y => `<option value="${y}" ${y === st.academic_year ? 'selected' : ''}>${y}</option>`).join('')}
                </select>
              </div>

              <!-- Semester -->
              <div class="form-group" style="margin: 0">
                <label class="form-label" style="font-size: 0.76rem; margin-bottom: 4px">Semester</label>
                <select class="form-control" style="height: 36px; font-size: 0.8rem" onchange="AdminView.handleManageAllocationSemChange(this.value)">
                  ${validSems.map(s => `<option value="${s}" ${s === st.semester ? 'selected' : ''}>Semester ${s}</option>`).join('')}
                </select>
              </div>

              <!-- Subject -->
              <div class="form-group" style="margin: 0; grid-column: span 2">
                <label class="form-label" style="font-size: 0.76rem; margin-bottom: 4px">Subject</label>
                <select class="form-control" style="height: 36px; font-size: 0.8rem" onchange="AdminView.handleManageAllocationSubjectChange(this.value)">
                  ${filteredSubjects.length > 0 
                    ? filteredSubjects.map(s => `<option value="${s.id}" ${s.id === st.subject_id ? 'selected' : ''}>${s.code} - ${s.name}</option>`).join('')
                    : '<option value="">No subjects in this sem</option>'}
                </select>
              </div>

              <!-- Section -->
              <div class="form-group" style="margin: 0">
                <label class="form-label" style="font-size: 0.76rem; margin-bottom: 4px">Section</label>
                <select class="form-control" style="height: 36px; font-size: 0.8rem" onchange="AdminView.handleManageAllocationSectionChange(this.value)">
                  <option value="ALL" ${st.section === 'ALL' ? 'selected' : ''}>All Sections (ALL)</option>
                  <option value="A" ${st.section === 'A' ? 'selected' : ''}>Section A</option>
                  <option value="B" ${st.section === 'B' ? 'selected' : ''}>Section B</option>
                  <option value="C" ${st.section === 'C' ? 'selected' : ''}>Section C</option>
                  <option value="D" ${st.section === 'D' ? 'selected' : ''}>Section D</option>
                </select>
              </div>

              <!-- Session -->
              <div class="form-group" style="margin: 0">
                <label class="form-label" style="font-size: 0.76rem; margin-bottom: 4px">Session</label>
                <select class="form-control" style="height: 36px; font-size: 0.8rem" onchange="AdminView.handleManageAllocationSessionChange(this.value)">
                  ${sessions.map(sess => `<option value="${sess.id}" ${sess.id === st.academic_session_id ? 'selected' : ''}>${sess.session_name || sess.name || 'Session'} ${sess.is_current ? '(Active)' : '(Archived)'}</option>`).join('')}
                </select>
              </div>

              <!-- Submit -->
              <div>
                <button class="btn btn-primary" onclick="AdminView.handleCreateSingleAllocation()" ${allocations.some(a => a.subject_id === st.subject_id && a.section === (st.section || 'ALL') && (!st.academic_session_id || a.academic_session_id === st.academic_session_id)) ? 'disabled style="opacity: 0.5; cursor: not-allowed; height: 36px; width: 100%; font-size: 0.82rem; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; gap: 6px"' : 'style="height: 36px; width: 100%; font-size: 0.82rem; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; gap: 6px"'}>
                  ${Icons.plus(14)} Allocate Subject
                </button>
              </div>
            </div>

            <!-- Conflict Detection Warning Banner -->
            ${allocations.some(a => a.subject_id === st.subject_id && a.section === (st.section || 'ALL') && (!st.academic_session_id || a.academic_session_id === st.academic_session_id)) ? `
              <div style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 10px 14px; color: #991b1b; font-size: 0.82rem; margin-top: 12px; display: flex; align-items: center; gap: 8px">
                <span style="font-size: 1.1rem">⚠️</span>
                <div>
                  <strong>Allocation Conflict Detected:</strong> Prof. ${teacherName} is already assigned to this subject and section (${(st.section || 'ALL') === 'ALL' ? 'All Sections' : 'Section ' + (st.section || 'ALL')}) in this academic session. Duplicate allocations are prevented.
                </div>
              </div>
            ` : ''}
          </div>

          <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 4px">
            <button type="button" class="btn btn-secondary" onclick="Modal.close()">Close</button>
          </div>
        </div>
      `
    });
  },

  handleManageAllocationDeptChange(deptId) {
    if (!this.newAllocationState) return;
    this.newAllocationState.department_id = deptId ? parseInt(deptId, 10) : null;
    const allSubjects = this.academicOptions?.subjects || [];
    const matching = allSubjects.filter(s =>
      (!this.newAllocationState.department_id || s.department_id === this.newAllocationState.department_id) &&
      (s.semester === this.newAllocationState.semester)
    );
    this.newAllocationState.subject_id = matching.length > 0 ? matching[0].id : null;
    this.refreshManageAllocationsModal();
  },

  handleManageAllocationYearChange(year) {
    if (!this.newAllocationState) return;
    this.newAllocationState.academic_year = year;
    const validSems = this.YEAR_SEMESTER_MAP[year] || [1, 2];
    if (!validSems.includes(this.newAllocationState.semester)) {
      this.newAllocationState.semester = validSems[0];
    }
    const allSubjects = this.academicOptions?.subjects || [];
    const matching = allSubjects.filter(s =>
      (!this.newAllocationState.department_id || s.department_id === this.newAllocationState.department_id) &&
      (s.semester === this.newAllocationState.semester)
    );
    this.newAllocationState.subject_id = matching.length > 0 ? matching[0].id : null;
    this.refreshManageAllocationsModal();
  },

  handleManageAllocationSemChange(sem) {
    if (!this.newAllocationState) return;
    this.newAllocationState.semester = sem ? parseInt(sem, 10) : null;
    const allSubjects = this.academicOptions?.subjects || [];
    const matching = allSubjects.filter(s =>
      (!this.newAllocationState.department_id || s.department_id === this.newAllocationState.department_id) &&
      (s.semester === this.newAllocationState.semester)
    );
    this.newAllocationState.subject_id = matching.length > 0 ? matching[0].id : null;
    this.refreshManageAllocationsModal();
  },

  handleManageAllocationSubjectChange(subjectId) {
    if (!this.newAllocationState) return;
    this.newAllocationState.subject_id = subjectId ? parseInt(subjectId, 10) : null;
    this.refreshManageAllocationsModal();
  },

  handleManageAllocationSectionChange(section) {
    if (!this.newAllocationState) return;
    this.newAllocationState.section = (section || 'ALL').trim().toUpperCase();
    this.refreshManageAllocationsModal();
  },

  handleManageAllocationSessionChange(sessionId) {
    if (!this.newAllocationState) return;
    this.newAllocationState.academic_session_id = sessionId ? parseInt(sessionId, 10) : null;
    this.refreshManageAllocationsModal();
  },

  async refreshManageAllocationsModal() {
    if (!this.currentManageTeacherId) return;
    const allocRes = await API.admin.getFacultyAllocations({ teacher_id: this.currentManageTeacherId });
    const teacherSummary = (allocRes.workload || []).find(w => w.teacher_id === this.currentManageTeacherId);
    const currentAllocations = allocRes.allocations || [];
    this.renderManageAllocationsModalContent(teacherSummary, currentAllocations);
  },

  async handleCreateSingleAllocation() {
    const st = this.newAllocationState;
    if (!st || !st.subject_id) {
      return Toast.warning('Please select a valid subject to allocate.');
    }
    try {
      const payload = {
        teacher_id: this.currentManageTeacherId,
        subject_id: st.subject_id,
        section: st.section || 'ALL',
        academic_session_id: st.academic_session_id,
        academic_year: st.academic_year,
        department_id: st.department_id,
        semester: st.semester
      };
      const res = await API.admin.createFacultyAllocation(payload);
      if (res.warning) {
        Toast.warning(res.warning);
      }
      Toast.success(res.message || 'Subject allocated successfully!');
      await this.openManageAllocationsModal(this.currentManageTeacherId);
      if (window.location.hash.includes('workload') || window.location.hash.includes('faculty-allocation')) {
        await this.applyWorkloadFilters();
      }
    } catch (err) {
      Toast.error(err.message || 'Failed to allocate subject');
    }
  },

  openEditSingleAllocationModal(alloc) {
    const opts = this.academicOptions || {};
    const sessions = opts.sessions || [];
    Modal.open({
      title: `Edit Allocation: ${alloc.subject_name}`,
      content: `
        <form onsubmit="AdminView.handleUpdateSingleAllocation(event, ${alloc.id}, ${alloc.teacher_id})">
          <div style="background: #f8fafc; padding: 12px; border-radius: 8px; margin-bottom: 14px; font-size: 0.85rem">
            <strong>${alloc.subject_name}</strong> (${alloc.subject_code} &bull; ${alloc.department_name || 'DEPT'} &bull; Sem ${alloc.semester})
          </div>
          <div class="form-group">
            <label class="form-label">Authorized Section</label>
            <select id="editAllocSection" class="form-control">
              <option value="ALL" ${alloc.section === 'ALL' ? 'selected' : ''}>All Sections (ALL)</option>
              <option value="A" ${alloc.section === 'A' ? 'selected' : ''}>Section A</option>
              <option value="B" ${alloc.section === 'B' ? 'selected' : ''}>Section B</option>
              <option value="C" ${alloc.section === 'C' ? 'selected' : ''}>Section C</option>
              <option value="D" ${alloc.section === 'D' ? 'selected' : ''}>Section D</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Academic Session</label>
            <select id="editAllocSession" class="form-control">
              ${sessions.map(s => `<option value="${s.id}" ${s.id === alloc.academic_session_id ? 'selected' : ''}>${s.session_name || s.name} ${s.is_current ? '(Active)' : '(Archived)'}</option>`).join('')}
            </select>
          </div>
          <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px">
            <button type="button" class="btn btn-secondary" onclick="AdminView.openManageAllocationsModal(${alloc.teacher_id})">Cancel</button>
            <button type="submit" class="btn btn-primary">Save Changes</button>
          </div>
        </form>
      `
    });
  },

  async handleUpdateSingleAllocation(e, allocId, teacherId) {
    e.preventDefault();
    const section = document.getElementById('editAllocSection')?.value || 'ALL';
    const sessId = document.getElementById('editAllocSession')?.value;
    try {
      const res = await API.admin.updateFacultyAllocation(allocId, {
        section,
        academic_session_id: sessId ? parseInt(sessId, 10) : null
      });
      if (res.warning) {
        Toast.warning(res.warning);
      }
      Toast.success(res.message || 'Allocation updated successfully!');
      await this.openManageAllocationsModal(teacherId);
      if (window.location.hash.includes('workload') || window.location.hash.includes('faculty-allocation')) {
        await this.applyWorkloadFilters();
      }
    } catch (err) {
      Toast.error(err.message || 'Failed to update allocation');
    }
  },

  confirmDeleteAllocation(allocationId, teacherId, subjectName, section) {
    Modal.open({
      title: 'Confirm Unallocation',
      content: `
        <div style="padding: 10px 0">
          <p style="font-size: 0.92rem; color: #334155; margin-bottom: 12px">
            Are you sure you want to remove the allocation for <strong>${subjectName}</strong> (${section === 'ALL' ? 'All Sections' : 'Section ' + section})?
          </p>
          <div style="background: #fffbeb; border: 1px solid #fef3c7; border-left: 4px solid #f59e0b; padding: 12px; border-radius: 6px; font-size: 0.84rem; color: #92400e; margin-bottom: 16px">
            <strong>Historical Records Preserved:</strong> Unassigning this subject only decouples future teaching duties. All past attendance logs, assignments, student submissions, and evaluations are securely preserved.
          </div>
          <div style="display: flex; justify-content: flex-end; gap: 10px">
            <button class="btn btn-secondary" onclick="AdminView.openManageAllocationsModal(${teacherId})">Cancel</button>
            <button class="btn btn-danger" onclick="AdminView.executeDeleteAllocation(${allocationId}, ${teacherId})">
              Remove Allocation
            </button>
          </div>
        </div>
      `
    });
  },

  async executeDeleteAllocation(allocationId, teacherId) {
    try {
      const res = await API.admin.deleteFacultyAllocation(allocationId);
      Toast.success(res.message || 'Allocation removed successfully');
      await this.openManageAllocationsModal(teacherId);
      if (window.location.hash.includes('workload') || window.location.hash.includes('faculty-allocation')) {
        await this.applyWorkloadFilters();
      }
    } catch (err) {
      Toast.error(err.message || 'Failed to remove allocation');
    }
  },

  // ============================================================
  // 3. ACADEMIC STRUCTURE & CURRICULUM SETUP
  // ============================================================
  renderAcademic() {
    const opts = this.academicOptions || {};
    const depts = opts.departments || [];
    const subjects = opts.subjects || [];

    return `
      <div class="card" style="margin-bottom: 24px">
        <!-- Header -->
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; flex-wrap: wrap; gap: 14px">
          <div>
            <h3 style="font-size: 1.3rem; color: #0f172a; margin-bottom: 2px">Academic Setup & Curriculum Management</h3>
            <p style="font-size: 0.88rem; color: #64748b; margin: 0">
              Manage Institutional Departments, Registered Subjects, and Faculty Course Allocations.
            </p>
          </div>
          <div style="display: flex; gap: 10px">
            <button class="btn btn-primary btn-sm" onclick="AdminView.openAddSubjectModal()">
              ${Icons.plus(16)} Add Subject
            </button>
            <button class="btn btn-secondary btn-sm" onclick="AdminView.openAddDepartmentModal()">
              ${Icons.plus(16)} Add Department
            </button>
          </div>
        </div>

        <!-- Segmented Navigation Pills -->
        <div class="tab-pills-container">
          <button class="tab-pill-btn ${this.academicActiveTab === 'subjects' ? 'active' : ''}" onclick="AdminView.switchAcademicTab('subjects')">
            ${Icons.assignments(16)} Registered Subjects (${subjects.length})
          </button>
          <button class="tab-pill-btn ${this.academicActiveTab === 'departments' ? 'active' : ''}" onclick="AdminView.switchAcademicTab('departments')">
            ${Icons.academic(16)} Academic Departments (${depts.length})
          </button>
          <button class="tab-pill-btn ${this.academicActiveTab === 'assign' ? 'active' : ''}" onclick="AdminView.switchAcademicTab('assign')">
            ${Icons.teacher(16)} Assign Faculty to Subject
          </button>
        </div>

        <!-- Tab Content Body -->
        <div id="academicTabContent">
          ${this.renderAcademicTabContent()}
        </div>
      </div>
    `;
  },

  switchAcademicTab(tab) {
    this.academicActiveTab = tab;
    const content = document.getElementById('academicTabContent');
    const pills = document.querySelectorAll('.tab-pill-btn');
    pills.forEach((p, idx) => {
      p.classList.remove('active');
    });
    if (content) content.innerHTML = this.renderAcademicTabContent();
  },

  renderAcademicTabContent() {
    const opts = this.academicOptions || {};
    const depts = opts.departments || [];
    let subjects = opts.subjects || [];

    if (this.academicActiveTab === 'subjects') {
      // Filter subjects if search or dept is active
      if (this.subjectSearchTerm) {
        const q = this.subjectSearchTerm.toLowerCase();
        subjects = subjects.filter(s => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q));
      }
      if (this.subjectDeptFilter) {
        subjects = subjects.filter(s => String(s.department_id) === String(this.subjectDeptFilter));
      }

      return `
        <!-- Filter Controls -->
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 12px">
          <div style="position: relative; width: 280px">
            <span style="position: absolute; left: 12px; top: 11px; color: #94a3b8">${Icons.search(16)}</span>
            <input 
              type="text" 
              class="form-control" 
              placeholder="Filter subjects by name or code..." 
              value="${this.subjectSearchTerm}"
              style="padding-left: 36px; height: 38px" 
              oninput="AdminView.handleSearchSubjects(this.value)" 
            />
          </div>

          <div style="display: flex; gap: 10px; align-items: center">
            <label class="form-label" style="margin: 0; font-size: 0.8rem">Dept:</label>
            <select class="form-control" style="width: 200px; height: 38px" onchange="AdminView.handleFilterSubjectDept(this.value)">
              <option value="">All Departments</option>
              ${depts.map(d => `<option value="${d.id}" ${this.subjectDeptFilter == d.id ? 'selected' : ''}>${d.name} (${d.code})</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Subject Title</th>
                <th>Department</th>
                <th>Semester</th>
                <th>Credits</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${subjects.length === 0 ? `
                <tr><td colspan="6" style="text-align: center; padding: 32px; color: #94a3b8">No subjects match filter criteria.</td></tr>
              ` : subjects.map(s => `
                <tr>
                  <td><code>${s.code}</code></td>
                  <td><strong style="color: #0f172a">${s.name}</strong></td>
                  <td><span class="badge badge-secondary">${s.department_name || 'Engineering'}</span></td>
                  <td>Sem ${s.semester}</td>
                  <td>${s.credits} Credits</td>
                  <td>
                    <div style="display: flex; gap: 6px">
                      <button class="btn btn-secondary btn-sm" onclick="AdminView.openEditSubjectModal(${s.id}, '${s.code}', '${s.name}', ${s.semester}, ${s.credits}, ${s.department_id})">
                        ${Icons.edit(14)}
                      </button>
                      <button class="btn btn-danger btn-sm" onclick="AdminView.confirmDeleteSubject(${s.id}, '${s.name}')">
                        ${Icons.trash(14)}
                      </button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } else if (this.academicActiveTab === 'departments') {
      return `
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Dept Code</th>
                <th>Department Name</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${depts.map(d => `
                <tr>
                  <td><code>${d.code}</code></td>
                  <td><strong style="color: #0f172a">${d.name}</strong></td>
                  <td><span class="badge badge-success">Active Academic Dept</span></td>
                  <td>
                    <div style="display: flex; gap: 6px">
                      <button class="btn btn-secondary btn-sm" onclick="AdminView.openEditDepartmentModal(${d.id}, '${d.code}', '${d.name}')">
                        ${Icons.edit(14)} Edit
                      </button>
                      <button class="btn btn-danger btn-sm" onclick="AdminView.confirmDeleteDepartment(${d.id}, '${d.name}')">
                        ${Icons.trash(14)}
                      </button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } else {
      // Assign Faculty Tab
      const teachers = this.academicOptions?.teachers || [];
      return `
        <div style="max-width: 580px; margin: 0 auto; padding: 16px 0">
          <h4 style="font-size: 1.1rem; color: #0f172a; margin-bottom: 6px">Assign Teacher to Curriculum Subject</h4>
          <p style="font-size: 0.85rem; color: #64748b; margin-bottom: 20px">Link a faculty instructor to teach a specific subject section for Semester 3.</p>

          <form onsubmit="AdminView.handleAssignTeacher(event)">
            <div class="form-group">
              <label class="form-label">Select Subject</label>
              <select id="assignSubjSelect" class="form-control" required>
                ${subjects.map(s => `<option value="${s.id}">${s.name} (${s.code}) &bull; Sem ${s.semester}</option>`).join('')}
              </select>
            </div>

            <div class="form-group">
              <label class="form-label">Select Faculty Instructor</label>
              <select id="assignTeacherSelect" class="form-control" required>
                ${teachers.map(t => `<option value="${t.id}">${t.title} ${t.full_name} (${t.designation})</option>`).join('')}
              </select>
            </div>

            <div class="form-group">
              <label class="form-label">Class Section</label>
              <select id="assignSectionSelect" class="form-control">
                <option value="A">Section A</option>
                <option value="B">Section B</option>
                <option value="C">Section C</option>
              </select>
            </div>

            <button type="submit" class="btn btn-primary" style="width: 100%; height: 44px; margin-top: 10px">
              Assign Instructor &rarr;
            </button>
          </form>
        </div>
      `;
    }
  },

  handleSearchSubjects(val) {
    this.subjectSearchTerm = val;
    const content = document.getElementById('academicTabContent');
    if (content) content.innerHTML = this.renderAcademicTabContent();
  },

  handleFilterSubjectDept(val) {
    this.subjectDeptFilter = val;
    const content = document.getElementById('academicTabContent');
    if (content) content.innerHTML = this.renderAcademicTabContent();
  },

  openAddDepartmentModal() {
    Modal.open({
      title: 'Add New Academic Department',
      content: `
        <form onsubmit="AdminView.handleAddDepartment(event)">
          <div class="form-group">
            <label class="form-label">Department Code (e.g. MECH, CIVIL, AI)</label>
            <input type="text" id="addDeptCode" class="form-control" placeholder="e.g. MECH" required />
          </div>
          <div class="form-group">
            <label class="form-label">Full Department Name</label>
            <input type="text" id="addDeptName" class="form-control" placeholder="e.g. Mechanical Engineering" required />
          </div>
          <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px">
            <button type="button" class="btn btn-secondary" onclick="Modal.close()">Cancel</button>
            <button type="submit" class="btn btn-primary">Create Department</button>
          </div>
        </form>
      `
    });
  },

  async handleAddDepartment(e) {
    e.preventDefault();
    const code = document.getElementById('addDeptCode').value.trim();
    const name = document.getElementById('addDeptName').value.trim();
    try {
      await API.admin.addDepartment({ code, name });
      Toast.success('Department created successfully!');
      Modal.close();
      this.academicOptions = await API.common.getAcademicOptions();
      this.switchAcademicTab('departments');
    } catch (err) {
      Toast.error(err.message);
    }
  },

  openEditDepartmentModal(deptId, code, name) {
    Modal.open({
      title: `Edit Department: ${name}`,
      content: `
        <form onsubmit="AdminView.handleUpdateDepartment(event, ${deptId})">
          <div class="form-group">
            <label class="form-label">Department Code</label>
            <input type="text" id="editDeptCode" class="form-control" value="${code}" required />
          </div>
          <div class="form-group">
            <label class="form-label">Department Name</label>
            <input type="text" id="editDeptName" class="form-control" value="${name}" required />
          </div>
          <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px">
            <button type="button" class="btn btn-secondary" onclick="Modal.close()">Cancel</button>
            <button type="submit" class="btn btn-primary">Save Changes</button>
          </div>
        </form>
      `
    });
  },

  async handleUpdateDepartment(e, deptId) {
    e.preventDefault();
    const code = document.getElementById('editDeptCode').value.trim();
    const name = document.getElementById('editDeptName').value.trim();
    try {
      await API.admin.updateDepartment(deptId, { code, name });
      Toast.success('Department updated!');
      Modal.close();
      this.academicOptions = await API.common.getAcademicOptions();
      this.switchAcademicTab('departments');
    } catch (err) {
      Toast.error(err.message);
    }
  },

  confirmDeleteDepartment(deptId, deptName) {
    Modal.confirm({
      title: 'Delete Department',
      message: `Are you sure you want to delete <strong>${deptName}</strong>? Note: Cannot delete if subjects or students are associated with it.`,
      confirmText: 'Delete Department',
      confirmClass: 'btn-danger',
      onConfirm: async () => {
        try {
          await API.admin.deleteDepartment(deptId);
          Toast.info(`Department ${deptName} deleted`);
          this.academicOptions = await API.common.getAcademicOptions();
          this.switchAcademicTab('departments');
        } catch (e) {
          Toast.error(e.message);
        }
      }
    });
  },

  openAddSubjectModal() {
    const depts = this.academicOptions?.departments || [];
    Modal.open({
      title: 'Register New Subject to Curriculum',
      content: `
        <form onsubmit="AdminView.handleAddSubject(event)">
          <div class="form-group">
            <label class="form-label">Department</label>
            <select id="addSubjDept" class="form-control">
              ${depts.map(d => `<option value="${d.id}">${d.name} (${d.code})</option>`).join('')}
            </select>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Subject Code</label>
              <input type="text" id="addSubjCode" class="form-control" placeholder="e.g. CS401" required />
            </div>
            <div class="form-group">
              <label class="form-label">Semester</label>
              <select id="addSubjSem" class="form-control">
                <option value="1">Semester 1</option>
                <option value="2">Semester 2</option>
                <option value="3" selected>Semester 3</option>
                <option value="4">Semester 4</option>
                <option value="5">Semester 5</option>
                <option value="6">Semester 6</option>
                <option value="7">Semester 7</option>
                <option value="8">Semester 8</option>
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Subject Title</label>
              <input type="text" id="addSubjName" class="form-control" placeholder="e.g. Operating Systems" required />
            </div>
            <div class="form-group">
              <label class="form-label">Credits</label>
              <input type="number" id="addSubjCredits" class="form-control" value="4" min="1" max="10" required />
            </div>
          </div>
          <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px">
            <button type="button" class="btn btn-secondary" onclick="Modal.close()">Cancel</button>
            <button type="submit" class="btn btn-primary">Register Subject</button>
          </div>
        </form>
      `
    });
  },

  async handleAddSubject(e) {
    e.preventDefault();
    const deptId = document.getElementById('addSubjDept').value;
    const code = document.getElementById('addSubjCode').value.trim();
    const sem = document.getElementById('addSubjSem').value;
    const name = document.getElementById('addSubjName').value.trim();
    const credits = document.getElementById('addSubjCredits')?.value || 4;

    try {
      await API.admin.addSubject({ 
        department_id: parseInt(deptId), 
        code, 
        semester: parseInt(sem), 
        name,
        credits: parseInt(credits)
      });
      Toast.success('Subject registered successfully');
      Modal.close();
      this.academicOptions = await API.common.getAcademicOptions();
      this.switchAcademicTab('subjects');
    } catch (err) {
      Toast.error(err.message);
    }
  },

  openEditSubjectModal(subjId, code, name, sem, credits, deptId) {
    const depts = this.academicOptions?.departments || [];
    Modal.open({
      title: `Edit Subject: ${code} - ${name}`,
      content: `
        <form onsubmit="AdminView.handleUpdateSubject(event, ${subjId})">
          <div class="form-group">
            <label class="form-label">Department</label>
            <select id="editSubjDept" class="form-control">
              ${depts.map(d => `<option value="${d.id}" ${d.id === deptId ? 'selected' : ''}>${d.name} (${d.code})</option>`).join('')}
            </select>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Subject Code</label>
              <input type="text" id="editSubjCode" class="form-control" value="${code}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Semester</label>
              <select id="editSubjSem" class="form-control">
                ${[1,2,3,4,5,6,7,8].map(s => `<option value="${s}" ${s === sem ? 'selected' : ''}>Semester ${s}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Subject Title</label>
              <input type="text" id="editSubjName" class="form-control" value="${name}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Credits</label>
              <input type="number" id="editSubjCredits" class="form-control" value="${credits || 4}" min="1" max="10" required />
            </div>
          </div>
          <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px">
            <button type="button" class="btn btn-secondary" onclick="Modal.close()">Cancel</button>
            <button type="submit" class="btn btn-primary">Save Subject Changes</button>
          </div>
        </form>
      `
    });
  },

  async handleUpdateSubject(e, subjId) {
    e.preventDefault();
    const deptId = document.getElementById('editSubjDept').value;
    const code = document.getElementById('editSubjCode').value.trim();
    const sem = document.getElementById('editSubjSem').value;
    const name = document.getElementById('editSubjName').value.trim();
    const credits = document.getElementById('editSubjCredits').value;

    try {
      await API.admin.updateSubject(subjId, {
        department_id: parseInt(deptId),
        code,
        semester: parseInt(sem),
        name,
        credits: parseInt(credits)
      });
      Toast.success('Subject updated!');
      Modal.close();
      this.academicOptions = await API.common.getAcademicOptions();
      this.switchAcademicTab('subjects');
    } catch (err) {
      Toast.error(err.message);
    }
  },

  confirmDeleteSubject(subjId, subjName) {
    Modal.confirm({
      title: 'Remove Subject',
      message: `Are you sure you want to remove <strong>${subjName}</strong> from curriculum?`,
      confirmText: 'Remove Subject',
      confirmClass: 'btn-danger',
      onConfirm: async () => {
        try {
          await API.admin.deleteSubject(subjId);
          Toast.info(`Subject ${subjName} deleted`);
          this.academicOptions = await API.common.getAcademicOptions();
          this.switchAcademicTab('subjects');
        } catch (e) {
          Toast.error(e.message);
        }
      }
    });
  },

  async handleAssignTeacher(e) {
    e.preventDefault();
    const subjId = document.getElementById('assignSubjSelect').value;
    const teacherId = document.getElementById('assignTeacherSelect').value;
    const sec = document.getElementById('assignSectionSelect').value;

    try {
      await API.admin.assignTeacher({
        subject_id: parseInt(subjId),
        teacher_id: parseInt(teacherId),
        section: sec
      });
      Toast.success('Teacher assigned to section successfully!');
    } catch (err) {
      Toast.error(err.message);
    }
  },

  // ============================================================
  // 4. ATTENDANCE ANALYTICS
  // ============================================================
  renderAttendance(stats) {
    const depts = stats.departments || [];
    const subjects = stats.subjects || [];

    const totalRecords = depts.reduce((acc, d) => acc + d.total_records, 0);
    const presentRecords = depts.reduce((acc, d) => acc + d.present_records, 0);
    const overallPct = totalRecords > 0 ? Math.round((presentRecords / totalRecords) * 100) : 85;

    return `
      <div class="card" style="margin-bottom: 24px">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; flex-wrap: wrap; gap: 12px">
          <div>
            <h3 style="font-size: 1.3rem; color: #0f172a; margin-bottom: 2px">College-Wide Attendance Analytics</h3>
            <p style="color: #64748b; font-size: 0.88rem; margin: 0">
              Departmental compliance rates, lecture aggregates, and semester examination eligibility warnings (<75%).
            </p>
          </div>
          <span class="badge ${overallPct >= 75 ? 'badge-success' : 'badge-warning'}" style="font-size: 0.85rem; padding: 6px 14px">
            Overall Campus Compliance: ${overallPct}%
          </span>
        </div>

        <!-- Department Progress Bars -->
        <h4 style="font-size: 1.05rem; margin-bottom: 14px; color: #0f172a">Departmental Attendance Rates</h4>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; margin-bottom: 32px">
          ${depts.map(d => `
            <div style="padding: 16px; background: #f8fafc; border-radius: 12px; border: 1px solid var(--border-light)">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px">
                <strong style="color: #0f172a; font-size: 0.92rem">${d.department_name}</strong>
                <span class="badge ${d.attendance_percentage >= 75 ? 'badge-success' : 'badge-warning'}">${d.attendance_percentage}%</span>
              </div>
              <div style="height: 8px; width: 100%; background: #e2e8f0; border-radius: 999px; overflow: hidden; margin-bottom: 6px">
                <div style="height: 100%; width: ${d.attendance_percentage}%; background: ${d.attendance_percentage >= 75 ? '#10b981' : '#f59e0b'}; transition: width 0.8s ease"></div>
              </div>
              <div style="font-size: 0.75rem; color: #64748b">${d.present_records} present out of ${d.total_records} marked records</div>
            </div>
          `).join('')}
        </div>

        <!-- Subject Attendance Compliance Table -->
        <h4 style="font-size: 1.05rem; margin-bottom: 14px; color: #0f172a">Subject Attendance & Shortage Alerts</h4>
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Curriculum Subject</th>
                <th>Total Records</th>
                <th>Attendance %</th>
                <th>Compliance Status</th>
              </tr>
            </thead>
            <tbody>
              ${subjects.map(s => {
                const isShortage = s.attendance_percentage < 75;
                return `
                  <tr>
                    <td><code>${s.subject_code}</code></td>
                    <td><strong style="color: #0f172a">${s.subject_name}</strong></td>
                    <td>${s.total_records} marked</td>
                    <td style="font-weight: 700; color: ${isShortage ? '#dc2626' : '#059669'}">
                      ${s.attendance_percentage}%
                    </td>
                    <td>
                      <span class="badge ${isShortage ? 'badge-danger' : 'badge-success'}">
                        ${isShortage ? '⚠️ Shortage Alert (<75%)' : '✅ Compliant'}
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

  // ============================================================
  // 5. SETTINGS & MODULAR EXPANSION
  // ============================================================
  renderSettings(settings) {
    return `
      <div class="card">
        <h3 style="font-size: 1.3rem; margin-bottom: 4px; color: #0f172a">Platform Configuration & Future-Ready Modules</h3>
        <p style="color: #64748b; font-size: 0.88rem; margin-bottom: 24px">
          CampusSphere AI is architected with a decoupled modular engine. Activate or deactivate campus enterprise modules seamlessly.
        </p>

        <div style="display: flex; flex-direction: column; gap: 14px">
          ${settings.map(s => `
            <div style="padding: 16px 20px; background: #f8fafc; border-radius: 12px; border: 1px solid var(--border-light); display: flex; justify-content: space-between; align-items: center; transition: all 0.2s ease" onmouseover="this.style.borderColor='#cbd5e1'" onmouseout="this.style.borderColor='var(--border-light)'">
              <div>
                <strong style="color: #0f172a; font-size: 0.95rem">${s.description || s.key}</strong>
                <p style="font-size: 0.8rem; color: #64748b; margin-top: 2px">System Flag: <code>${s.key}</code></p>
              </div>
              <div style="display: flex; align-items: center; gap: 12px">
                <span class="badge ${s.is_enabled ? 'badge-success' : 'badge-secondary'}">
                  ${s.is_enabled ? 'Active / Online' : 'Modular (Disabled)'}
                </span>
                <button 
                  class="btn ${s.is_enabled ? 'btn-danger' : 'btn-primary'} btn-sm" 
                  onclick="AdminView.toggleSetting('${s.key}')"
                >
                  ${s.is_enabled ? 'Disable' : 'Enable'}
                </button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  },

  async toggleSetting(key) {
    try {
      const res = await API.admin.toggleSetting(key);
      Toast.info(res.message);
      // Refresh centralized active modules state across entire application
      const modRes = await API.modules.getStatus().catch(() => ({ modules: [] }));
      State.setModules(modRes.modules || []);
      const hash = window.location.hash || '';
      const tab = hash.split('/')[1] || 'overview';
      this.loadTab(tab);
    } catch (e) {
      Toast.error(e.message);
    }
  },

  // ============================================================
  // 6. ADMIN PROFILE & SECURITY — PROFILE PHOTO INTEGRATION
  // ============================================================
  renderProfile() {
    const user = State.currentUser || {};
    return `
      <div class="profile-card-container">
        <!-- 1. Header Card with Upper-Right Circular Profile Photo -->
        <div class="profile-header-card">
          <div style="flex: 1; min-width: 260px">
            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px">
              <span class="badge badge-indigo" style="font-weight: 700; font-size: 0.78rem">SUPERUSER CONSOLE</span>
              <span class="badge badge-secondary" style="font-weight: 600; font-size: 0.78rem">Root Administrator</span>
            </div>
            <h2 style="font-size: 1.6rem; font-weight: 800; color: #0f172a; margin: 0 0 4px; letter-spacing: -0.01em">
              ${user.full_name}
            </h2>
            <div style="font-size: 0.9rem; color: #475569; margin-bottom: 12px">
              ${user.email}
            </div>

            <div style="display: flex; gap: 10px; flex-wrap: wrap">
              <span class="badge" style="background: #f1f5f9; color: #334155; font-size: 0.8rem; padding: 6px 12px">
                🏛️ Institutional Governance & Academic Setup
              </span>
              <span class="badge" style="background: var(--primary-subtle); color: var(--primary); font-size: 0.8rem; padding: 6px 12px">
                🛡️ System Audit Trail & Plagiarism Thresholds
              </span>
            </div>
          </div>

          <!-- Upper-Right Photo Container -->
          <div class="profile-photo-container">
            <div class="profile-photo-wrapper" onclick="document.getElementById('adminAvatarInput').click()" title="Click to change admin avatar">
              ${user.avatar_url ? `
                <img src="${user.avatar_url}" alt="${user.full_name}" class="profile-photo-img" />
              ` : `
                <span>${user.full_name?.charAt(0) || 'A'}</span>
              `}
              <div class="profile-photo-hover-badge">
                ${Icons.camera(20)}
                <span>Change</span>
              </div>
            </div>

            <div class="profile-photo-actions">
              <button type="button" class="profile-photo-btn" onclick="document.getElementById('adminAvatarInput').click()">
                ${Icons.camera(13)} Change Photo
              </button>
              ${user.avatar_url ? `
                <button type="button" class="profile-photo-btn remove-btn" onclick="AdminView.handleRemoveAvatar()">
                  ${Icons.trash(13)} Remove
                </button>
              ` : ''}
            </div>

            <input 
              type="file" 
              id="adminAvatarInput" 
              accept="image/jpeg,image/png,image/webp" 
              style="display: none" 
              onchange="AdminView.handleAvatarUpload(event)" 
            />
            <div style="font-size: 0.72rem; color: #94a3b8; text-align: center">
              JPG, PNG, or WEBP &bull; Max 5MB
            </div>
          </div>
        </div>

        <!-- 2. Detailed Profile Information Form -->
        <div class="card" style="padding: 28px 32px">
          <form onsubmit="AdminView.handleUpdateProfile(event)">
            <!-- Personal Information -->
            <div style="margin-bottom: 24px">
              <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 14px; border-bottom: 1px solid #f1f5f9; padding-bottom: 8px">
                <span style="color: var(--primary)">${Icons.user(18)}</span>
                <h3 style="font-size: 1.1rem; font-weight: 700; color: #0f172a; margin: 0">Superuser Personal Information</h3>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label class="form-label">Full Name</label>
                  <input type="text" id="profAdminName" class="form-control" value="${user.full_name || ''}" required />
                </div>
                <div class="form-group">
                  <label class="form-label">Institutional Superuser Email Address</label>
                  <input type="email" id="profAdminEmail" class="form-control" value="${user.email || ''}" required />
                </div>
              </div>
            </div>

            <!-- Credentials & Security -->
            <div style="margin-bottom: 24px">
              <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 14px; border-bottom: 1px solid #f1f5f9; padding-bottom: 8px">
                <span style="color: var(--primary)">${Icons.shield(18)}</span>
                <h3 style="font-size: 1.1rem; font-weight: 700; color: #0f172a; margin: 0">Root Credentials & Security</h3>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label class="form-label">Current Master Password</label>
                  <input type="password" id="profCurrPassA" class="form-control" placeholder="Enter current master password" />
                </div>
                <div class="form-group">
                  <label class="form-label">New Master Password</label>
                  <input type="password" id="profNewPassA" class="form-control" placeholder="Leave blank to keep unchanged" />
                </div>
              </div>
            </div>

            <!-- Actions -->
            <div style="display: flex; gap: 12px; align-items: center; justify-content: flex-end; border-top: 1px solid #f1f5f9; padding-top: 18px">
              <button type="button" class="btn btn-secondary" onclick="AdminView.loadTab('profile')">Cancel</button>
              <button type="submit" class="btn btn-primary" style="display: inline-flex; align-items: center; gap: 6px">
                ${Icons.check(16)} Save Admin Profile Changes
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
      Toast.info('Uploading administrator avatar...');
      const res = await API.auth.uploadAvatar(formData);
      State.setUser(res.user);

      this.syncAvatarInUI(res.user);
      this.loadTab('profile');
      Toast.success('Admin profile photo updated successfully!');
    } catch (err) {
      Toast.error(err.message || 'Failed to upload profile photo');
    } finally {
      event.target.value = '';
    }
  },

  async handleRemoveAvatar() {
    Modal.confirm(
      'Remove Admin Photo',
      'Are you sure you want to remove your admin photo and revert to standard avatar?',
      async () => {
        try {
          Toast.info('Removing admin photo...');
          const res = await API.auth.removeAvatar();
          State.setUser(res.user);

          this.syncAvatarInUI(res.user);
          this.loadTab('profile');
          Toast.success('Admin photo removed.');
        } catch (err) {
          Toast.error(err.message || 'Failed to remove admin photo');
        }
      }
    );
  },

  syncAvatarInUI(user) {
    const initial = user.full_name ? user.full_name.charAt(0).toUpperCase() : 'A';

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
    const fullName = document.getElementById('profAdminName').value.trim();
    const email = document.getElementById('profAdminEmail').value.trim();
    const currPass = document.getElementById('profCurrPassA').value;
    const newPass = document.getElementById('profNewPassA').value;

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
      Toast.success('Admin profile updated successfully');
      this.loadTab('profile');
    } catch (err) {
      Toast.error(err.message);
    }
  },

  // ============================================================
  // 7. FUTURE-READY ENTERPRISE MODULES (ADMIN CONSOLE)
  // ============================================================

  renderAdmitCards(data) {
    const summary = data?.summary || {};
    const students = data?.students || [];

    return `
      <!-- Summary Statistics -->
      <div class="stats-grid" style="margin-bottom: 24px">
        <div class="stat-card">
          <div class="stat-icon" style="background: var(--primary-subtle); color: var(--primary)">${Icons.users(22)}</div>
          <div class="stat-body">
            <span class="stat-label">Total Candidates</span>
            <h3 class="stat-value">${summary.total_students || 0}</h3>
            <span class="stat-desc">Enrolled in examination semester</span>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon" style="background: var(--success-bg); color: var(--success)">${Icons.check(22)}</div>
          <div class="stat-body">
            <span class="stat-label">Eligible Candidates</span>
            <h3 class="stat-value" style="color: var(--success)">${summary.eligible_count || 0}</h3>
            <span class="stat-desc">Attendance &ge; ${summary.min_attendance_pct}% &amp; dues clear</span>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon" style="background: var(--danger-bg); color: var(--danger)">${Icons.alert(22)}</div>
          <div class="stat-body">
            <span class="stat-label">Ineligible / On Hold</span>
            <h3 class="stat-value" style="color: var(--danger)">${summary.ineligible_count || 0}</h3>
            <span class="stat-desc">Requires administrative review</span>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon" style="background: var(--sage-wash); color: var(--secondary)">${Icons.fileText(22)}</div>
          <div class="stat-body">
            <span class="stat-label">Publication Status</span>
            <h3 class="stat-value" style="font-size: 1.25rem; color: ${summary.is_published ? 'var(--success)' : 'var(--warning)'}">
              ${summary.is_published ? 'Published' : 'Draft'}
            </h3>
            <span class="stat-desc">${summary.is_published ? 'Accessible to student portal' : 'Visible only to staff'}</span>
          </div>
        </div>
      </div>

      <!-- Main Management Card -->
      <div class="card" style="margin-bottom: 24px">
        <!-- Action Toolbar -->
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; flex-wrap: wrap; gap: 14px; border-bottom: 1px solid var(--border-light); padding-bottom: 16px">
          <div>
            <h3 style="font-size: 1.25rem; color: #0f172a; margin-bottom: 4px">Admit Card Screening & Generation Console</h3>
            <p style="font-size: 0.85rem; color: #64748b; margin: 0">
              Verify attendance thresholds, review fee clearances, grant administrative overrides, and issue vectorized PDF hall tickets.
            </p>
          </div>
          <div style="display: flex; gap: 10px; flex-wrap: wrap">
            <button class="btn btn-secondary btn-sm" onclick="AdminView.openAdmitCardConfigModal()" style="display: inline-flex; align-items: center; gap: 6px">
              ${Icons.settings(14)} Configure Rules
            </button>
            <button class="btn ${summary.is_published ? 'btn-danger' : 'btn-primary'} btn-sm" onclick="AdminView.togglePublishAdmitCards()" style="display: inline-flex; align-items: center; gap: 6px">
              ${Icons.sparkles(14)} ${summary.is_published ? 'Unpublish Cards' : 'Publish to Students'}
            </button>
          </div>
        </div>

        <!-- Student Eligibility Screening Table -->
        <div class="admit-card-table-scroll-container">
          <table class="admit-card-table">
            <colgroup>
              <col class="col-ac-student" style="width: 24%;">
              <col class="col-ac-section" style="width: 15%;">
              <col class="col-ac-attendance" style="width: 10%;">
              <col class="col-ac-fee" style="width: 12%;">
              <col class="col-ac-eligibility" style="width: 15%;">
              <col class="col-ac-actions" style="width: 24%;">
            </colgroup>
            <thead>
              <tr>
                <th class="col-ac-student">Student &amp; Roll No</th>
                <th class="col-ac-section">Section</th>
                <th class="col-ac-attendance" style="text-align: center;">Attendance</th>
                <th class="col-ac-fee" style="text-align: center;">Fee Status</th>
                <th class="col-ac-eligibility" style="text-align: center;">Eligibility</th>
                <th class="col-ac-actions" style="text-align: right;">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${students.map(s => {
                let badgeClass = 'badge-short-attendance';
                let label = s.status_label || 'Ineligible';
                if (s.is_overridden) {
                  badgeClass = 'badge-overridden';
                  label = 'Overridden';
                } else if (s.is_eligible) {
                  badgeClass = 'badge-eligible';
                  label = 'Eligible';
                } else if (s.status_label === 'On Hold' || !s.fee_cleared) {
                  badgeClass = 'badge-on-hold';
                  label = 'On Hold';
                } else if (s.status_label === 'Short Attendance' || s.attendance_pct < summary.min_attendance_pct) {
                  badgeClass = 'badge-short-attendance';
                  label = 'Short Attendance';
                }

                return `
                  <tr>
                    <td class="col-ac-student">
                      <div style="display: flex; align-items: center; gap: 10px; min-width: 0;">
                        <div class="user-avatar" style="width: 32px; height: 32px; font-size: 0.8rem; flex-shrink: 0;">${s.name ? s.name[0].toUpperCase() : 'S'}</div>
                        <div style="min-width: 0; overflow: hidden;">
                          <strong style="color: #0f172a; font-size: 0.88rem; display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${s.name}">${s.name}</strong>
                          <code style="font-size: 0.74rem;">${s.roll_no}</code>
                        </div>
                      </div>
                    </td>
                    <td class="col-ac-section">
                      <span style="font-size: 0.84rem; color: #334155; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${s.department} (Sec ${s.section})">
                        ${s.department} (Sec ${s.section})
                      </span>
                    </td>
                    <td class="col-ac-attendance" style="text-align: center;">
                      <span class="badge ${s.attendance_pct >= summary.min_attendance_pct ? 'badge-success' : 'badge-danger'}" style="font-size: 0.74rem; font-weight: 700; padding: 3px 8px;">
                        ${s.attendance_pct}%
                      </span>
                    </td>
                    <td class="col-ac-fee" style="text-align: center;">
                      <span class="badge ${s.fee_cleared ? 'badge-success' : 'badge-warning'}" style="font-size: 0.72rem; padding: 3px 8px; white-space: nowrap;">
                        ${s.fee_cleared ? 'Cleared' : 'Due Pending'}
                      </span>
                    </td>
                    <td class="col-ac-eligibility" style="text-align: center;">
                      <span class="admit-card-eligibility-badge ${badgeClass}" title="${label}">
                        ${label}
                      </span>
                    </td>
                    <td class="col-ac-actions" style="text-align: right;">
                      <div class="admit-card-actions-cell">
                        <button class="btn btn-secondary btn-compact" onclick="AdminView.overrideEligibility(${s.id})" title="${s.is_overridden ? 'Revoke administrative override' : 'Grant administrative override'}">
                          ${s.is_overridden ? 'Revoke' : 'Override'}
                        </button>
                        <button class="btn btn-secondary btn-compact" onclick="AdminView.openAdmitCardPreview(${s.id})" title="Preview hall ticket">
                          ${Icons.eye(12)} Preview
                        </button>
                        <a href="${API.modules.downloadAdmitCardUrl(s.id)}" class="btn btn-primary btn-compact" download="Admit_Card_${s.roll_no}.pdf" title="Download official PDF">
                          ${Icons.download(12)} PDF
                        </a>
                      </div>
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

  async togglePublishAdmitCards() {
    try {
      const res = await API.modules.togglePublishAdmitCards();
      Toast.success(res.message);
      this.loadTab('admit-cards');
    } catch (e) {
      Toast.error(e.message);
    }
  },

  async overrideEligibility(studentId) {
    try {
      const res = await API.modules.overrideEligibility(studentId, 'Dean Authorization Override');
      Toast.info(res.message);
      this.loadTab('admit-cards');
    } catch (e) {
      Toast.error(e.message);
    }
  },

  async openAdmitCardPreview(studentId) {
    try {
      const res = await API.modules.previewAdmitCard(studentId);
      const card = res.card;
      if (!card) return Toast.error('Could not load admit card');

      Modal.open({
        title: `Official Examination Admit Card: ${card.student_name}`,
        isWide: true,
        content: `
          <div style="background: #ffffff; border: 2px solid #cbd5e1; border-radius: 12px; padding: 24px; font-family: sans-serif; color: #0f172a">
            <!-- Header -->
            <div style="text-align: center; border-bottom: 2px solid #e2e8f0; padding-bottom: 14px; margin-bottom: 16px">
              <div style="font-size: 1.4rem; font-weight: 800; color: #29252A; letter-spacing: -0.01em">${card.college_name}</div>
              <div style="font-size: 0.85rem; color: #71666A; margin-top: 2px">${card.college_tagline} &bull; ${card.college_address}</div>
              <div style="display: inline-block; background: var(--primary); color: #ffffff; font-weight: 700; font-size: 0.85rem; padding: 4px 18px; border-radius: 4px; margin-top: 10px; letter-spacing: 0.5px">
                OFFICIAL ADMIT CARD &bull; ${card.exam_name.toUpperCase()}
              </div>
            </div>

            <!-- Student Metadata Grid -->
            <div style="display: grid; grid-template-columns: 2fr 1fr; gap: 18px; background: var(--bg-subtle); border: 1px solid var(--border-light); border-radius: 8px; padding: 14px; margin-bottom: 18px">
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 0.84rem">
                <div><span style="color: #8E8287">Candidate Name:</span> <strong style="color: #29252A; display: block">${card.student_name}</strong></div>
                <div><span style="color: #8E8287">Admit Card No:</span> <strong style="color: var(--primary); display: block">${card.admit_card_no}</strong></div>
                <div><span style="color: #8E8287">Roll Number:</span> <code style="display: block; font-weight: 700">${card.roll_no}</code></div>
                <div><span style="color: #8E8287">Registration No:</span> <code style="display: block">${card.registration_no}</code></div>
                <div><span style="color: #8E8287">Programme / Course:</span> <strong style="display: block">${card.course}</strong></div>
                <div><span style="color: #8E8287">Year &amp; Semester:</span> <span style="display: block">${card.year} &bull; ${card.semester}</span></div>
                <div><span style="color: #8E8287">Exam Center:</span> <span style="display: block">${card.exam_center}</span></div>
                <div><span style="color: #8E8287">Allotted Room:</span> <strong style="display: block; color: var(--primary)">${card.room_no}</strong></div>
              </div>
              <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; border-left: 1px dashed #CBD3CB; padding-left: 14px">
                <div style="width: 72px; height: 86px; border: 1.5px solid #CBD3CB; border-radius: 6px; background: var(--primary-subtle); color: var(--primary); display: flex; align-items: center; justify-content: center; font-size: 1.5rem; font-weight: 700">
                  ${card.initial}
                </div>
                <div style="font-size: 0.72rem; color: #64748b; margin-top: 4px">Verified Photo</div>
              </div>
            </div>

            <!-- Subject Schedule Table -->
            <div style="margin-bottom: 16px">
              <table style="width: 100%; border-collapse: collapse; font-size: 0.82rem">
                <thead>
                  <tr style="background: var(--graphite); color: #ffffff">
                    <th style="padding: 6px 10px; text-align: left">Paper Code</th>
                    <th style="padding: 6px 10px; text-align: left">Course / Subject Title</th>
                    <th style="padding: 6px 10px; text-align: center">Date</th>
                    <th style="padding: 6px 10px; text-align: center">Time Slot</th>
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
            </div>

            <!-- Signatures & Footer -->
            <div style="display: flex; justify-content: space-between; align-items: flex-end; padding-top: 14px; border-top: 1px solid #e2e8f0; font-size: 0.8rem">
              <div style="text-align: center; color: #64748b">
                ___________________________<br/>
                <strong>Candidate's Signature</strong>
              </div>
              <div style="text-align: center">
                <strong style="color: #0f172a">${card.controller_name}</strong><br/>
                <span style="font-size: 0.74rem; color: #64748b">${card.controller_title}</span>
              </div>
            </div>

            <!-- Download Button -->
            <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px">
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

  async openAdmitCardConfigModal() {
    try {
      const res = await API.modules.getAdmitCardConfig();
      const cfg = res.config || {};

      Modal.open({
        title: 'Configure Institutional Examination Rules',
        content: `
          <form onsubmit="AdminView.handleSaveAdmitCardConfig(event)">
            <div class="form-group">
              <label class="form-label">Examination Name</label>
              <input type="text" id="cfgExamName" class="form-control" value="${cfg.exam_name || ''}" required />
            </div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Academic Session</label>
                <input type="text" id="cfgSessionName" class="form-control" value="${cfg.session_name || '2026–2027'}" required />
              </div>
              <div class="form-group">
                <label class="form-label">Semester</label>
                <input type="text" id="cfgSemester" class="form-control" value="${cfg.semester || 'Semester III'}" required />
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Examination Center Allotment</label>
              <input type="text" id="cfgExamCenter" class="form-control" value="${cfg.exam_center || ''}" required />
            </div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Minimum Attendance Threshold (%)</label>
                <input type="number" id="cfgMinAtt" class="form-control" value="${cfg.min_attendance_pct || 75}" min="0" max="100" step="0.5" required />
              </div>
              <div class="form-group">
                <label class="form-label">Require Fee Clearance</label>
                <select id="cfgReqFee" class="form-control">
                  <option value="1" ${cfg.require_fee_clearance ? 'selected' : ''}>Yes &bull; Strictly Mandatory</option>
                  <option value="0" ${!cfg.require_fee_clearance ? 'selected' : ''}>No &bull; Allow with Dues Pending</option>
                </select>
              </div>
            </div>

            <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 16px">
              <button type="button" class="btn btn-secondary" onclick="Modal.close()">Cancel</button>
              <button type="submit" class="btn btn-primary">Save Institutional Policy</button>
            </div>
          </form>
        `
      });
    } catch (e) {
      Toast.error(e.message);
    }
  },

  async handleSaveAdmitCardConfig(e) {
    e.preventDefault();
    const payload = {
      exam_name: document.getElementById('cfgExamName').value.trim(),
      session_name: document.getElementById('cfgSessionName').value.trim(),
      semester: document.getElementById('cfgSemester').value.trim(),
      exam_center: document.getElementById('cfgExamCenter').value.trim(),
      min_attendance_pct: parseFloat(document.getElementById('cfgMinAtt').value),
      require_fee_clearance: document.getElementById('cfgReqFee').value === '1'
    };

    try {
      await API.modules.updateAdmitCardConfig(payload);
      Toast.success('Examination policies updated successfully');
      Modal.close();
      this.loadTab('admit-cards');
    } catch (e) {
      Toast.error(e.message);
    }
  },

  renderExaminations(data) {
    const exams = data?.exams || [];
    return `
      <div class="card" style="margin-bottom: 24px">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; border-bottom: 1px solid var(--border-light); padding-bottom: 14px">
          <div>
            <h3 style="font-size: 1.25rem; color: #0f172a; margin-bottom: 4px">Examination Schedule &amp; Hall Allocations</h3>
            <p style="font-size: 0.85rem; color: #64748b; margin: 0">Manage end-semester exam timetables, room seating capacities, and faculty invigilator duties.</p>
          </div>
          <span class="badge badge-success" style="font-size: 0.78rem">Winter 2026 Session Active</span>
        </div>

        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Paper Code</th>
                <th>Course / Subject</th>
                <th>Exam Date</th>
                <th>Time Slot</th>
                <th>Assigned Room</th>
                <th>Invigilator Faculty</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${exams.map(e => `
                <tr>
                  <td><code>${e.code}</code></td>
                  <td><strong style="color: #0f172a">${e.subject}</strong></td>
                  <td><span class="badge badge-secondary">${e.date}</span></td>
                  <td>${e.time}</td>
                  <td><strong>${e.room}</strong> (${e.center})</td>
                  <td>${e.invigilator}</td>
                  <td><span class="badge badge-indigo">Confirmed</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  renderResults(data) {
    return `
      <div class="stats-grid" style="margin-bottom: 24px">
        <div class="stat-card">
          <div class="stat-icon" style="background: var(--primary-subtle); color: var(--primary)">${Icons.users(22)}</div>
          <div class="stat-body">
            <span class="stat-label">Students Assessed</span>
            <h3 class="stat-value">${data.total_students_assessed || 22}</h3>
            <span class="stat-desc">Complete evaluation records</span>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background: var(--success-bg); color: var(--success)">${Icons.check(22)}</div>
          <div class="stat-body">
            <span class="stat-label">College Pass Rate</span>
            <h3 class="stat-value" style="color: var(--success)">${data.college_pass_rate || 95.5}%</h3>
            <span class="stat-desc">Academic excellence index</span>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background: var(--sage-wash); color: var(--secondary)">${Icons.analytics(22)}</div>
          <div class="stat-body">
            <span class="stat-label">Average CGPA</span>
            <h3 class="stat-value">${data.average_cgpa || 8.24}</h3>
            <span class="stat-desc">10-point scale grade index</span>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background: var(--academic-blue-subtle); color: var(--royal-navy)">${Icons.sparkles(22)}</div>
          <div class="stat-body">
            <span class="stat-label">Publication</span>
            <h3 class="stat-value" style="font-size: 1.2rem; color: ${data.is_published ? 'var(--success)' : 'var(--warning)'}">
              ${data.is_published ? 'Published' : 'Under Review'}
            </h3>
            <span class="stat-desc">${data.is_published ? 'Live on student gradebook' : 'Staff moderation stage'}</span>
          </div>
        </div>
      </div>

      <div class="card">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; border-bottom: 1px solid var(--border-light); padding-bottom: 12px">
          <div>
            <h3 style="font-size: 1.2rem; color: #0f172a; margin-bottom: 2px">Result Publication &amp; Institutional Gradebook</h3>
            <p style="font-size: 0.85rem; color: #64748b; margin: 0">Oversee semester result moderation and grade card distribution.</p>
          </div>
          <button class="btn ${data.is_published ? 'btn-danger' : 'btn-primary'} btn-sm" onclick="AdminView.publishResults()">
            ${data.is_published ? 'Unpublish Results' : 'Publish Results Platform-Wide'}
          </button>
        </div>
        <div style="background: #f8fafc; padding: 18px; border-radius: 12px; border: 1px solid var(--border-light)">
          <div style="font-weight: 700; color: #0f172a; margin-bottom: 6px">Department Performance Matrix</div>
          <div style="font-size: 0.85rem; color: #475569">
            <strong>Top Performing Department:</strong> ${data.top_performing_department || 'Computer Science & Engineering'}<br/>
            <strong>Grading Scale Standard:</strong> 10-Point Relative Grading System (A+, A, B+, B, C+, C, F).
          </div>
        </div>
      </div>
    `;
  },

  async publishResults() {
    try {
      const res = await API.modules.publishResults();
      Toast.success(res.message);
      this.loadTab('results');
    } catch (e) {
      Toast.error(e.message);
    }
  },

  renderFees(data) {
    return `
      <div class="stats-grid" style="margin-bottom: 24px">
        <div class="stat-card">
          <div class="stat-icon" style="background: var(--primary-subtle); color: var(--primary)">${Icons.shield(22)}</div>
          <div class="stat-body">
            <span class="stat-label">Total Receivables</span>
            <h3 class="stat-value">₹${(data.total_fee_receivables || 1250000).toLocaleString()}</h3>
            <span class="stat-desc">Tuition, lab, exam &amp; library</span>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background: var(--success-bg); color: var(--success)">${Icons.check(22)}</div>
          <div class="stat-body">
            <span class="stat-label">Total Collected</span>
            <h3 class="stat-value" style="color: var(--success)">₹${(data.total_fee_collected || 1185000).toLocaleString()}</h3>
            <span class="stat-desc">${data.collection_rate_pct || 94.8}% collection efficiency</span>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background: var(--danger-bg); color: var(--danger)">${Icons.alert(22)}</div>
          <div class="stat-body">
            <span class="stat-label">Outstanding Dues</span>
            <h3 class="stat-value" style="color: var(--danger)">₹${(data.total_dues_outstanding || 65000).toLocaleString()}</h3>
            <span class="stat-desc">${data.defaulters_count || 2} students with pending dues</span>
          </div>
        </div>
      </div>

      <div class="card">
        <h3 style="font-size: 1.2rem; color: #0f172a; margin-bottom: 14px">Institutional Fee Structure (Semester III)</h3>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px">
          <div style="background: #f8fafc; padding: 14px; border-radius: 10px; border: 1px solid var(--border-light)">
            <div style="font-size: 0.8rem; color: #64748b">Tuition &amp; Academic Term</div>
            <strong style="font-size: 1.2rem; color: #0f172a">₹45,000</strong>
          </div>
          <div style="background: #f8fafc; padding: 14px; border-radius: 10px; border: 1px solid var(--border-light)">
            <div style="font-size: 0.8rem; color: #64748b">Advanced Computing &amp; Lab</div>
            <strong style="font-size: 1.2rem; color: #0f172a">₹3,500</strong>
          </div>
          <div style="background: #f8fafc; padding: 14px; border-radius: 10px; border: 1px solid var(--border-light)">
            <div style="font-size: 0.8rem; color: #64748b">End-Semester Exam Fee</div>
            <strong style="font-size: 1.2rem; color: #0f172a">₹2,500</strong>
          </div>
          <div style="background: #f8fafc; padding: 14px; border-radius: 10px; border: 1px solid var(--border-light)">
            <div style="font-size: 0.8rem; color: #64748b">Digital Library Database</div>
            <strong style="font-size: 1.2rem; color: #0f172a">₹1,500</strong>
          </div>
        </div>
      </div>
    `;
  },

  renderTimetables(data) {
    const list = data?.schedule || [];
    return `
      <div class="card">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; border-bottom: 1px solid var(--border-light); padding-bottom: 14px">
          <div>
            <h3 style="font-size: 1.25rem; color: #0f172a; margin-bottom: 4px">Master Institutional Timetable &amp; Room Allocations</h3>
            <p style="font-size: 0.85rem; color: #64748b; margin: 0">Comprehensive schedule of weekly lectures, laboratories, and lecture hall bookings.</p>
          </div>
          <span class="badge badge-indigo">Odd Semester 2026</span>
        </div>

        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Day</th>
                <th>Time Slot</th>
                <th>Course / Lecture</th>
                <th>Allotted Room</th>
                <th>Assigned Faculty</th>
                <th>Class / Section</th>
              </tr>
            </thead>
            <tbody>
              ${list.map(t => `
                <tr>
                  <td><span class="badge badge-secondary">${t.day}</span></td>
                  <td><strong>${t.time}</strong></td>
                  <td><strong style="color: var(--primary)">${t.subject}</strong></td>
                  <td><code>${t.room}</code></td>
                  <td>${t.faculty}</td>
                  <td>${t.class}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }
};
