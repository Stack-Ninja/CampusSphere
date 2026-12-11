/**
 * CampusSphere AI — Modern Collapsible Sidebar Component
 * Supports desktop icon rail collapse & mobile slide-out drawer.
 */
const Sidebar = {
  get isCollapsed() {
    return localStorage.getItem('campussphere_sidebar_collapsed') === 'true';
  },
  set isCollapsed(val) {
    localStorage.setItem('campussphere_sidebar_collapsed', val ? 'true' : 'false');
  },

  getNavGroups(role) {
    if (role === 'student') {
      const groups = [
        {
          title: 'Academic Hub',
          items: [
            { id: 'overview', label: 'Dashboard', iconSvg: Icons.dashboard(18), route: '#student/overview' },
            { id: 'attendance', label: 'My Attendance', iconSvg: Icons.attendance(18), route: '#student/attendance' },
            { id: 'assignments', label: 'My Assignments', iconSvg: Icons.assignments(18), route: '#student/assignments' },
            { id: 'grades', label: 'Grades & Feedback', iconSvg: Icons.submissions(18), route: '#student/grades' }
          ]
        }
      ];

      const examItems = [];
      if (State.isModuleActive('module_admit_card')) {
        examItems.push({ id: 'admit-card', label: 'My Admit Card', iconSvg: Icons.fileText(18), route: '#student/admit-card' });
      }
      if (State.isModuleActive('module_examination')) {
        examItems.push({ id: 'examinations', label: 'Exam Schedule', iconSvg: Icons.calendar(18), route: '#student/examinations' });
      }
      if (State.isModuleActive('module_results')) {
        examItems.push({ id: 'results', label: 'Semester Results', iconSvg: Icons.analytics(18), route: '#student/results' });
      }
      if (State.isModuleActive('module_fees')) {
        examItems.push({ id: 'fees', label: 'Fees & Dues', iconSvg: Icons.shield(18), route: '#student/fees' });
      }
      if (State.isModuleActive('module_timetable')) {
        examItems.push({ id: 'timetable', label: 'Class Timetable', iconSvg: Icons.attendance(18), route: '#student/timetable' });
      }
      if (examItems.length > 0) {
        groups.push({ title: 'Examinations & Records', items: examItems });
      }

      groups.push({
        title: 'Resources',
        items: [
          { id: 'materials', label: 'Study Materials', iconSvg: Icons.materials(18), route: '#student/materials' },
          { id: 'announcements', label: 'Announcements', iconSvg: Icons.announcements(18), route: '#student/announcements' },
          { id: 'profile', label: 'My Profile', iconSvg: Icons.user(18), route: '#student/profile' }
        ]
      });

      return groups;
    } else if (role === 'teacher') {
      const groups = [
        {
          title: 'Teaching & Classroom',
          items: [
            { id: 'overview', label: 'Faculty Dashboard', iconSvg: Icons.dashboard(18), route: '#teacher/overview' },
            { id: 'attendance', label: 'Attendance Manager', iconSvg: Icons.attendance(18), route: '#teacher/attendance' },
            { id: 'assignments', label: 'Assignments', iconSvg: Icons.assignments(18), route: '#teacher/assignments' },
            { id: 'submissions', label: 'Submissions & Grading', iconSvg: Icons.submissions(18), route: '#teacher/submissions' }
          ]
        },
        {
          title: 'AI & Academic Records',
          items: [
            { id: 'plagiarism', label: 'AI Plagiarism Engine', iconSvg: Icons.plagiarism(18), route: '#teacher/plagiarism' },
            { id: 'materials', label: 'Study Materials', iconSvg: Icons.materials(18), route: '#teacher/materials' },
            { id: 'analytics', label: 'Student Performance', iconSvg: Icons.analytics(18), route: '#teacher/analytics' }
          ]
        }
      ];

      const duties = [];
      if (State.isModuleActive('module_admit_card')) {
        duties.push({ id: 'admit-cards', label: 'Exam Student Roster', iconSvg: Icons.fileText(18), route: '#teacher/admit-cards' });
      }
      if (State.isModuleActive('module_examination')) {
        duties.push({ id: 'examinations', label: 'Invigilation Duties', iconSvg: Icons.calendar(18), route: '#teacher/examinations' });
      }
      if (State.isModuleActive('module_results')) {
        duties.push({ id: 'results', label: 'Internal Marks Entry', iconSvg: Icons.analytics(18), route: '#teacher/results' });
      }
      if (State.isModuleActive('module_timetable')) {
        duties.push({ id: 'timetable', label: 'Teaching Schedule', iconSvg: Icons.attendance(18), route: '#teacher/timetable' });
      }
      duties.push({ id: 'profile', label: 'Faculty Profile', iconSvg: Icons.user(18), route: '#teacher/profile' });
      groups.push({ title: 'Duties & Settings', items: duties });

      return groups;
    } else if (role === 'admin') {
      const groups = [
        {
          title: 'Executive Administration',
          items: [
            { id: 'overview', label: 'Admin Dashboard', iconSvg: Icons.dashboard(18), route: '#admin/overview' },
            { id: 'users', label: 'User Management', iconSvg: Icons.users(18), route: '#admin/users' }
          ]
        },
        {
          title: 'Academic Management',
          items: [
            { id: 'faculty-allocation', label: 'Faculty Workload', iconSvg: Icons.teacher(18), route: '#admin/faculty-allocation' },
            { id: 'academic', label: 'Academic Setup', iconSvg: Icons.academic(18), route: '#admin/academic' },
            { id: 'attendance', label: 'Attendance Analytics', iconSvg: Icons.attendance(18), route: '#admin/attendance' }
          ]
        }
      ];

      const futureItems = [];
      if (State.isModuleActive('module_admit_card')) {
        futureItems.push({ id: 'admit-cards', label: 'Admit Card Generation', iconSvg: Icons.fileText(18), route: '#admin/admit-cards' });
      }
      if (State.isModuleActive('module_examination')) {
        futureItems.push({ id: 'examinations', label: 'Examinations', iconSvg: Icons.calendar(18), route: '#admin/examinations' });
      }
      if (State.isModuleActive('module_results')) {
        futureItems.push({ id: 'results', label: 'Result & Gradebook', iconSvg: Icons.analytics(18), route: '#admin/results' });
      }
      if (State.isModuleActive('module_fees')) {
        futureItems.push({ id: 'fees', label: 'Fee & Dues', iconSvg: Icons.shield(18), route: '#admin/fees' });
      }
      if (State.isModuleActive('module_timetable')) {
        futureItems.push({ id: 'timetables', label: 'Master Timetables', iconSvg: Icons.attendance(18), route: '#admin/timetables' });
      }
      if (futureItems.length > 0) {
        groups.push({ title: 'Operations & Modules', items: futureItems });
      }

      groups.push({
        title: 'System & Profile',
        items: [
          { id: 'settings', label: 'Platform & Modules', iconSvg: Icons.settings(18), route: '#admin/settings' },
          { id: 'profile', label: 'Admin Profile', iconSvg: Icons.user(18), route: '#admin/profile' }
        ]
      });

      return groups;
    }
    return [];
  },

  render(activeTab = 'overview') {
    const user = State.currentUser;
    if (!user) return '';

    const groups = this.getNavGroups(user.role);
    const initial = user.full_name ? user.full_name.charAt(0).toUpperCase() : 'U';
    const collapsedClass = this.isCollapsed ? 'collapsed' : '';

    return `
      <!-- Mobile Backdrop Overlay -->
      <div class="sidebar-overlay" id="sidebarBackdrop" onclick="Sidebar.closeMobile()"></div>

      <aside class="sidebar ${collapsedClass}" id="appSidebar">
        <!-- 1. CampusSphere Brand Header: Academic Institutional Crest -->
        <div class="sidebar-header">
          <div class="sidebar-brand-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
            </svg>
          </div>
          <div class="sidebar-brand-text">
            <h2>CampusSphere</h2>
            <span>University Portal</span>
          </div>
        </div>

        <!-- 2. Navigation Toggle Control Directly Below Header & Above Navigation -->
        <div class="sidebar-toggle-section">
          <button class="sidebar-collapse-btn" onclick="Sidebar.toggleCollapse()" title="${this.isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}" aria-label="Toggle Sidebar Navigation">
            <span class="collapse-icon">${this.isCollapsed ? Icons.chevronRight(16) : Icons.chevronLeft(16)}</span>
            <span class="sidebar-collapse-text">Collapse Sidebar</span>
          </button>
        </div>

        <!-- 3 & 4. Grouped Navigation Links (Independently Scrollable Container) -->
        <nav class="sidebar-nav" id="sidebarNavContainer">
          ${groups.map(group => `
            <div class="sidebar-section-label">${group.title}</div>
            ${group.items.map(item => `
              <a href="${item.route}" class="sidebar-nav-item ${activeTab === item.id ? 'active' : ''}" data-tab="${item.id}" title="${item.label}">
                <span class="icon">${item.iconSvg}</span>
                <span class="nav-label">${item.label}</span>
              </a>
            `).join('')}
          `).join('')}
        </nav>

        <!-- 5. Anchored User Profile Footer (Stationary at Bottom) -->
        <div class="sidebar-footer">
          <div class="user-badge-mini" title="${user.full_name} (${user.role})">
            ${user.avatar_url 
              ? `<img src="${user.avatar_url}" alt="${user.full_name}" class="user-avatar" style="width: 34px; height: 34px; object-fit: cover; border-radius: 50%; border: 1.5px solid var(--primary); display: block" />` 
              : `<div class="user-avatar">${initial}</div>`
            }
            <div class="user-info-text">
              <div class="user-info-name">${user.full_name}</div>
              <div class="user-info-role">${user.role === 'student' && user.student_profile ? user.student_profile.roll_no : user.role}</div>
            </div>
          </div>
        </div>
      </aside>
    `;
  },

  toggleCollapse() {
    this.isCollapsed = !this.isCollapsed;
    const sidebar = document.getElementById('appSidebar');
    if (sidebar) {
      if (this.isCollapsed) {
        sidebar.classList.add('collapsed');
      } else {
        sidebar.classList.remove('collapsed');
      }
      const collapseBtn = sidebar.querySelector('.sidebar-collapse-btn');
      if (collapseBtn) {
        collapseBtn.title = this.isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar';
        const iconSpan = collapseBtn.querySelector('.collapse-icon');
        if (iconSpan) {
          iconSpan.innerHTML = this.isCollapsed ? Icons.chevronRight(16) : Icons.chevronLeft(16);
        }
      }
    }
    setTimeout(() => {
      window.dispatchEvent(new Event('resize'));
    }, 260);
  },

  toggleMobile() {
    const sidebar = document.getElementById('appSidebar');
    const overlay = document.getElementById('sidebarBackdrop');
    if (sidebar) sidebar.classList.toggle('mobile-open');
    if (overlay) overlay.classList.toggle('active');
  },

  closeMobile() {
    const sidebar = document.getElementById('appSidebar');
    const overlay = document.getElementById('sidebarBackdrop');
    if (sidebar) sidebar.classList.remove('mobile-open');
    if (overlay) overlay.classList.remove('active');
  }
};
