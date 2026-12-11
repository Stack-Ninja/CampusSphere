/**
 * CampusSphere AI — Design Option 1: Single Centered Login Card
 * Clean, modern, premium enterprise-grade authentication interface.
 * Matches existing CampusSphere LMS dashboard styling.
 * Public self-registration and demo logins are completely removed.
 */
const AuthView = {
  render() {
    return `
      <div class="auth-page-wrapper">
        <!-- Ambient subtle glow background -->
        <div class="auth-ambient-glow"></div>

        <!-- Single Centered Login Card -->
        <div class="auth-card">
          <!-- Top Section: Academic Institutional Branding -->
          <div style="text-align: center; margin-bottom: 20px;">
            <div class="auth-brand-badge">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
              </svg>
            </div>
            <h1 class="auth-brand-title">CampusSphere AI</h1>
            <p class="auth-brand-tagline">University Enterprise Management System</p>
            <div class="auth-security-badge">
              <span class="auth-security-dot"></span>
              <span>Encrypted Academic Gateway</span>
            </div>
          </div>

          <!-- Login Section Header -->
          <div style="text-align: center; margin-bottom: 18px;">
            <h2 class="auth-login-heading">Institutional Sign In</h2>
            <p class="auth-login-subtext">Access your academic records and dashboard.</p>
          </div>

          <!-- Authentication Form -->
          <form id="authLoginForm" onsubmit="AuthView.handleLogin(event)" novalidate>
            <!-- Username / Roll Number / Campus Email -->
            <div class="form-group" style="margin-bottom: 14px;">
              <label class="form-label auth-field-label" for="authLoginId">
                Username / Roll Number / Campus Email
              </label>
              <div class="auth-input-wrapper">
                <span class="auth-input-icon">
                  ${Icons.user(16)}
                </span>
                <input 
                  type="text" 
                  id="authLoginId" 
                  class="auth-input-with-icon" 
                  placeholder="Enter your username or campus email" 
                  autocomplete="username"
                  required 
                />
              </div>
            </div>

            <!-- Password with Show/Hide toggle & Forgot Password -->
            <div class="form-group" style="margin-bottom: 18px;">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 5px;">
                <label class="form-label auth-field-label" for="authLoginPass" style="margin: 0;">
                  Password
                </label>
                <a href="javascript:void(0)" onclick="AuthView.handleForgotPassword()" class="auth-forgot-link">
                  Forgot Password?
                </a>
              </div>
              <div class="auth-input-wrapper">
                <span class="auth-input-icon">
                  ${Icons.lock(16)}
                </span>
                <input 
                  type="password" 
                  id="authLoginPass" 
                  class="auth-input-with-icon" 
                  placeholder="Enter your password" 
                  autocomplete="current-password"
                  required 
                />
                <button 
                  type="button" 
                  id="passToggleBtn" 
                  class="auth-password-toggle" 
                  onclick="AuthView.togglePasswordVisibility('authLoginPass', 'passToggleBtn')" 
                  title="Toggle password visibility"
                  aria-label="Toggle password visibility"
                >
                  ${Icons.eye(16)}
                </button>
              </div>
            </div>

            <!-- Primary Login Button -->
            <button type="submit" id="authSubmitBtn" class="auth-submit-btn">
              <span>Sign In to Portal &rarr;</span>
            </button>
          </form>

          <!-- Bottom Section: Compact Security Notice & Navigation -->
          <div class="auth-footer-section">
            <div class="auth-security-notice">
              <span class="auth-security-icon">${Icons.shield(13)}</span>
              <span>Protected University Portal • Access Logged for Institutional Compliance</span>
            </div>
            <div style="margin-top: 8px;">
              <a href="#landing" class="auth-back-link">
                &larr; Return to Institutional Home
              </a>
            </div>
          </div>
        </div>
      </div>
    `;
  },

  togglePasswordVisibility(inputId, btnId) {
    const input = document.getElementById(inputId);
    const btn = document.getElementById(btnId);
    if (!input) return;
    if (input.type === 'password') {
      input.type = 'text';
      if (btn) btn.innerHTML = Icons.eyeOff(16);
    } else {
      input.type = 'password';
      if (btn) btn.innerHTML = Icons.eye(16);
    }
  },

  async handleLogin(e) {
    e.preventDefault();
    const id = document.getElementById('authLoginId')?.value.trim();
    const pass = document.getElementById('authLoginPass')?.value;
    const btn = document.getElementById('authSubmitBtn');

    if (!id || !pass) {
      return Toast.error('Please enter both identifier and password');
    }

    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<span>Signing in...</span>`;
    }

    try {
      // Send login credentials; destination is determined strictly by user's database role
      const res = await API.auth.login({
        login_id: id,
        password: pass
      });

      State.setUser(res.user);
      Toast.success(`Welcome back, ${res.user.full_name}!`);

      // Pre-fetch notifications & active modules
      API.common.getNotifications().then(notifs => State.setNotifications(notifs.notifications || [])).catch(() => {});
      API.modules.getStatus().then(mods => State.setModules(mods.modules || [])).catch(() => {});

      // Strict role-based destination routing
      const destination = res.user.role === 'admin' 
        ? '#admin/overview' 
        : (res.user.role === 'teacher' ? '#teacher/overview' : '#student/overview');

      if (window.location.hash === destination) {
        App.handleRoute();
      } else {
        window.location.hash = destination;
      }
    } catch (err) {
      Toast.error(err.message || 'Authentication failed. Please verify your credentials.');
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = `<span>Sign In to Portal &rarr;</span>`;
      }
    }
  },

  handleForgotPassword() {
    Modal.open({
      title: 'Password Recovery Assistance',
      content: `
        <form onsubmit="AuthView.submitForgotPassword(event)">
          <div style="margin-bottom: 14px; background: #f8fafc; padding: 12px; border-radius: 8px; border: 1px solid var(--border-light); font-size: 0.82rem; color: #475569; line-height: 1.45;">
            Enter your registered <strong>Username</strong>, <strong>Roll Number</strong>, or <strong>Campus Email</strong> to receive password recovery assistance.
          </div>
          <div class="form-group" style="margin-bottom: 16px;">
            <label class="form-label" style="font-size: 0.82rem; font-weight: 600; color: #334155;">Account Identifier</label>
            <input type="text" id="forgotIdentifierInput" class="form-control" placeholder="e.g. CS202601, prof_sharma, or admin@college.edu" required />
          </div>
          <div style="display: flex; justify-content: flex-end; gap: 8px;">
            <button type="button" class="btn btn-secondary" onclick="Modal.close()">Cancel</button>
            <button type="submit" class="btn btn-primary" id="forgotSubmitBtn">Send Instructions</button>
          </div>
        </form>
      `
    });
  },

  async submitForgotPassword(e) {
    e.preventDefault();
    const id = document.getElementById('forgotIdentifierInput')?.value.trim();
    if (!id) return;
    const btn = document.getElementById('forgotSubmitBtn');
    if (btn) {
      btn.disabled = true;
      btn.innerText = 'Processing...';
    }

    try {
      const res = await API.auth.forgotPassword(id);
      Modal.open({
        title: 'Recovery Request Sent',
        content: `
          <div class="alert-banner success" style="margin-bottom: 16px;">
            <div>
              <strong>Recovery Request Registered</strong>
              <p style="margin: 4px 0 0 0; font-size: 0.85rem;">${res.message}</p>
            </div>
          </div>
          <div style="display: flex; justify-content: flex-end;">
            <button class="btn btn-primary" onclick="Modal.close()">Return to Login</button>
          </div>
        `
      });
    } catch (err) {
      Toast.error(err.message || 'Failed to submit recovery request');
      if (btn) {
        btn.disabled = false;
        btn.innerText = 'Send Instructions';
      }
    }
  }
};
