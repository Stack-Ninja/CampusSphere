/**
 * CampusSphere AI — Master Application Bootstrap & Client Router
 */
function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const App = {
  async init() {
    console.log("🚀 Initializing CampusSphere AI Frontend...");

    // Check current session
    try {
      const res = await API.auth.getMe();
      if (res.authenticated && res.user) {
        State.setUser(res.user);
        // Pre-fetch notifications
        const notifRes = await API.common.getNotifications().catch(() => ({ notifications: [] }));
        State.setNotifications(notifRes.notifications || []);
        // Pre-fetch centralized active module catalog
        const modRes = await API.modules.getStatus().catch(() => ({ modules: [] }));
        State.setModules(modRes.modules || []);
      }
    } catch (e) {
      State.clearUser();
    }

    // Listen to hash route changes
    window.addEventListener('hashchange', () => this.handleRoute());

    // Initial route handling
    await this.handleRoute();
  },

  async handleRoute() {
    const container = document.getElementById('app');
    if (!container) return;

    try {
      const hash = window.location.hash || '';
      const user = State.currentUser;

      // Default route
      if (!hash || hash === '#' || hash === '#landing') {
        if (user) {
          window.location.hash = `#${user.role}/overview`;
          return;
        }
        if (typeof LandingView === 'undefined') throw new Error('LandingView module is not loaded.');
        container.innerHTML = LandingView.render();
        return;
      }

      // Auth routes
      if (hash === '#login') {
        if (user) {
          window.location.hash = `#${user.role}/overview`;
          return;
        }
        if (typeof AuthView === 'undefined') throw new Error('AuthView module is not loaded.');
        container.innerHTML = AuthView.render();
        return;
      }

      if (hash === '#register') {
        if (user) {
          window.location.hash = `#${user.role}/overview`;
          return;
        }
        Toast.info('Public self-registration is disabled. User accounts are created exclusively by Administrators.');
        window.location.hash = '#login';
        return;
      }

      // Role-protected routes
      if (hash.startsWith('#student')) {
        if (!user) {
          Toast.warning('Please log in as a student to access the student portal');
          window.location.hash = '#login';
          return;
        }
        if (user.role !== 'student') {
          Toast.error(`Unauthorized access: You are signed in as a ${user.role}`);
          window.location.hash = `#${user.role}/overview`;
          return;
        }

        if (typeof StudentView === 'undefined') throw new Error('StudentView module is not loaded.');
        const parts = hash.split('/');
        const tab = parts[1] || 'overview';
        container.innerHTML = await StudentView.render(tab);
        await StudentView.loadTab(tab);
        return;
      }

      if (hash.startsWith('#teacher')) {
        if (!user) {
          Toast.warning('Please log in as a faculty member to access the teacher portal');
          window.location.hash = '#login';
          return;
        }
        if (user.role !== 'teacher') {
          Toast.error(`Unauthorized access: You are signed in as a ${user.role}`);
          window.location.hash = `#${user.role}/overview`;
          return;
        }

        if (typeof TeacherView === 'undefined') throw new Error('TeacherView module is not loaded.');
        const parts = hash.split('/');
        const tab = parts[1] || 'overview';
        container.innerHTML = await TeacherView.render(tab);
        await TeacherView.loadTab(tab);
        return;
      }

      if (hash.startsWith('#admin')) {
        if (!user) {
          Toast.warning('Please log in as an administrator to access the admin portal');
          window.location.hash = '#login';
          return;
        }
        if (user.role !== 'admin') {
          Toast.error(`Forbidden: Only administrators can access this portal`);
          window.location.hash = `#${user.role}/overview`;
          return;
        }

        if (typeof AdminView === 'undefined') throw new Error('AdminView module is not loaded.');
        const parts = hash.split('/');
        let tab = parts[1] || 'overview';
        if (tab === 'workload') {
          window.location.hash = '#admin/faculty-allocation';
          return;
        }
        container.innerHTML = await AdminView.render(tab);
        await AdminView.loadTab(tab);
        return;
      }

      // 404 Route
      container.innerHTML = `
        <div style="min-height: 100vh; display: flex; align-items: center; justify-content: center; flex-direction: column; text-align: center; padding: 24px">
          <h1 style="font-size: 3rem; color: var(--primary); margin: 0 0 8px 0">404</h1>
          <h2 style="margin: 0 0 8px 0">Page Not Found</h2>
          <p style="color: #64748b; margin: 8px 0 20px">The requested dashboard page does not exist.</p>
          <a href="#landing" class="btn btn-primary">Return to CampusSphere AI Home</a>
        </div>
      `;
    } catch (err) {
      console.error('Master Router Exception:', err);
      container.innerHTML = `
        <div style="min-height: 100vh; display: flex; align-items: center; justify-content: center; background: #0f172a; padding: 24px; font-family: var(--font-sans)">
          <div style="background: #ffffff; border-radius: 12px; box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.3), 0 8px 10px -6px rgba(0, 0, 0, 0.3); max-width: 520px; width: 100%; padding: 32px; text-align: center; border: 1px solid #e2e8f0;">
            <div style="width: 52px; height: 52px; border-radius: 50%; background: #fef2f2; display: inline-flex; align-items: center; justify-content: center; margin-bottom: 16px;">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/>
                <line x1="12" x2="12" y1="9" y2="13"/>
                <line x1="12" x2="12.01" y1="17" y2="17"/>
              </svg>
            </div>
            <h2 style="font-size: 1.3rem; font-weight: 700; color: #0f172a; margin: 0 0 8px 0;">Dashboard Loading Notice</h2>
            <p style="font-size: 0.88rem; color: #64748b; margin: 0 0 18px 0; line-height: 1.5;">
              CampusSphere encountered an issue while initializing this view:
            </p>
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; font-size: 0.8rem; color: #b91c1c; font-family: monospace; text-align: left; margin-bottom: 22px; word-break: break-word;">
              ${escapeHtml(err?.message || 'Unexpected application initialization error')}
            </div>
            <div style="display: flex; gap: 10px; justify-content: center; flex-wrap: wrap;">
              <button onclick="window.location.reload()" class="btn btn-primary" style="padding: 9px 18px; font-weight: 600;">
                Reload Page
              </button>
              <button onclick="window.location.hash = '#login'" class="btn btn-secondary" style="padding: 9px 18px; font-weight: 600;">
                Return to Login
              </button>
            </div>
          </div>
        </div>
      `;
    }
  }
};

// Start application when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});
