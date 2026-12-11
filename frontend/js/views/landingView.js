/**
 * CampusSphere AI — Landing Page View
 * Swiss Minimalist ERP Edition (Graphite, Cobalt & Crisp White)
 */
const LandingView = {
  render() {
    return `
      <div style="min-height: 100vh; background: var(--bg-page); display: flex; flex-direction: column">
        <!-- Top Nav -->
        <header style="padding: 16px 48px; display: flex; justify-content: space-between; align-items: center; background: rgba(255,255,255,0.98); backdrop-filter: blur(8px); border-bottom: 1px solid var(--border-light)">
          <div style="display: flex; align-items: center; gap: 12px">
            <div style="width: 40px; height: 40px; border-radius: var(--radius-md); background: var(--graphite); border: 1.5px solid var(--primary); display: flex; align-items: center; justify-content: center; color: var(--primary); box-shadow: 0 2px 8px rgba(32,38,49,0.15)">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
              </svg>
            </div>
            <div>
              <h1 style="font-family: var(--font-sans); font-size: 1.35rem; margin: 0; color: var(--text-primary); font-weight: 700">CampusSphere AI</h1>
              <p style="margin: 0; font-size: 0.76rem; color: var(--text-secondary); font-weight: 500">University Enterprise Management System</p>
            </div>
          </div>
          <div style="display: flex; gap: 12px">
            <a href="#login" class="btn btn-primary">Sign In to Portal &rarr;</a>
          </div>
        </header>

        <!-- Hero Section -->
        <div style="max-width: 1140px; margin: 40px auto; padding: 0 24px; text-align: center">
          <div style="display: inline-flex; align-items: center; gap: 8px; padding: 5px 14px; background: var(--primary-subtle); color: var(--primary); border: 1px solid var(--border-cobalt); border-radius: 999px; font-size: 0.8rem; font-weight: 600; margin-bottom: 18px">
            🏛️ Institutional Campus Management &amp; Learning Platform
          </div>
          <h1 style="font-family: var(--font-sans); font-size: 2.85rem; font-weight: 700; color: var(--text-primary); line-height: 1.18; margin-bottom: 16px; letter-spacing: -0.025em">
            Authoritative, Unified <br/>
            <span style="color: var(--primary)">
              Academic Campus Governance.
            </span>
          </h1>
          <p style="font-size: 1.05rem; color: var(--text-secondary); max-width: 720px; margin: 0 auto 36px; line-height: 1.6">
            Connecting Students, Faculty, and Administrators with real-time academic records, biometric attendance logging with shortage alerts, vector PDF admit cards, and AI plagiarism analysis.
          </p>

          <!-- 3 Dedicated Portal Cards -->
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 24px; margin-top: 24px; text-align: left">
            <!-- Student Portal Card -->
            <div class="card" style="border-top: 4px solid var(--primary); border-radius: var(--radius-lg); padding: 26px; display: flex; flex-direction: column; justify-content: space-between">
              <div>
                <div style="width: 44px; height: 44px; border-radius: var(--radius-md); background: var(--primary-subtle); color: var(--primary); display: flex; align-items: center; justify-content: center; font-size: 1.35rem; margin-bottom: 14px">
                  🎓
                </div>
                <h3 style="font-family: var(--font-sans); font-size: 1.25rem; margin-bottom: 8px; color: var(--text-primary); font-weight: 700">Student Portal</h3>
                <p style="font-size: 0.88rem; color: var(--text-secondary); margin-bottom: 16px; line-height: 1.5">
                  View enrolled subjects, monitor date-wise attendance with &lt;75% shortage alerts, submit assignments (PDF/DOCX/Images), access official vector PDF admit cards, and review semester results.
                </p>
                <div style="padding: 10px 14px; background: var(--bg-subtle); border-radius: 6px; font-size: 0.8rem; color: var(--text-secondary); margin-bottom: 18px; border: 1px solid var(--border-light)">
                  <strong>Candidate Access:</strong> Roll: <code>CS202601</code> | Pass: <code>student123</code>
                </div>
              </div>
              <button class="btn btn-primary" onclick="LandingView.quickLogin('CS202601', 'student123', 'student')">
                Enter Student Portal &rarr;
              </button>
            </div>

            <!-- Teacher Portal Card -->
            <div class="card" style="border-top: 4px solid var(--graphite); border-radius: var(--radius-lg); padding: 26px; display: flex; flex-direction: column; justify-content: space-between">
              <div>
                <div style="width: 44px; height: 44px; border-radius: var(--radius-md); background: var(--primary-subtle); color: var(--graphite); display: flex; align-items: center; justify-content: center; font-size: 1.35rem; margin-bottom: 14px">
                  👨‍🏫
                </div>
                <h3 style="font-family: var(--font-sans); font-size: 1.25rem; margin-bottom: 8px; color: var(--text-primary); font-weight: 700">Teacher Portal</h3>
                <p style="font-size: 0.88rem; color: var(--text-secondary); margin-bottom: 16px; line-height: 1.5">
                  Conduct lecture attendance with 'Mark All Present', duplicate checks and audit logs, create assignments, evaluate student submissions with marks, and run 7-stage AI plagiarism diffing.
                </p>
                <div style="padding: 10px 14px; background: var(--bg-subtle); border-radius: 6px; font-size: 0.8rem; color: var(--text-secondary); margin-bottom: 18px; border: 1px solid var(--border-light)">
                  <strong>Faculty Access:</strong> User: <code>prof_sharma</code> | Pass: <code>teacher123</code>
                </div>
              </div>
              <button class="btn btn-primary" onclick="LandingView.quickLogin('prof_sharma', 'teacher123', 'teacher')">
                Enter Faculty Portal &rarr;
              </button>
            </div>

            <!-- Admin Portal Card -->
            <div class="card" style="border-top: 4px solid var(--secondary); border-radius: var(--radius-lg); padding: 26px; display: flex; flex-direction: column; justify-content: space-between">
              <div>
                <div style="width: 44px; height: 44px; border-radius: var(--radius-md); background: var(--bg-subtle); color: var(--graphite); display: flex; align-items: center; justify-content: center; font-size: 1.35rem; margin-bottom: 14px; border: 1px solid var(--border-light)">
                  🛡️
                </div>
                <h3 style="font-family: var(--font-sans); font-size: 1.25rem; margin-bottom: 8px; color: var(--text-primary); font-weight: 700">Admin Portal</h3>
                <p style="font-size: 0.88rem; color: var(--text-secondary); margin-bottom: 16px; line-height: 1.5">
                  Complete institutional authority: user management (add/edit/deactivate), bulk CSV student import, academic setup, college-wide attendance analytics, and examination controls.
                </p>
                <div style="padding: 10px 14px; background: var(--bg-subtle); border-radius: 6px; font-size: 0.8rem; color: var(--text-secondary); margin-bottom: 18px; border: 1px solid var(--border-light)">
                  <strong>Admin Access:</strong> User: <code>admin</code> | Pass: <code>admin123</code>
                </div>
              </div>
              <button class="btn btn-secondary" onclick="LandingView.quickLogin('admin', 'admin123', 'admin')">
                Enter Admin Portal &rarr;
              </button>
            </div>
          </div>

          <!-- Feature Badges Section -->
          <div style="margin-top: 48px; padding: 28px; background: white; border-radius: var(--radius-lg); border: 1px solid var(--border-light); display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; text-align: center; box-shadow: var(--shadow-sm)">
            <div>
              <div style="font-size: 1.6rem; margin-bottom: 6px">🔍</div>
              <h4 style="font-size: 0.95rem; margin-bottom: 4px; color: var(--text-primary)">7-Stage AI Plagiarism</h4>
              <p style="font-size: 0.8rem; margin: 0; color: var(--text-secondary)">SHA-256, TF-IDF Cosine, N-grams, Semantics & OCR</p>
            </div>
            <div>
              <div style="font-size: 1.6rem; margin-bottom: 6px">📊</div>
              <h4 style="font-size: 0.95rem; margin-bottom: 4px; color: var(--text-primary)">Academic Telemetry</h4>
              <p style="font-size: 0.8rem; margin: 0; color: var(--text-secondary)">Biometric audit logs &amp; automated shortage alerts</p>
            </div>
            <div>
              <div style="font-size: 1.6rem; margin-bottom: 6px">📜</div>
              <h4 style="font-size: 0.95rem; margin-bottom: 4px; color: var(--text-primary)">Official Vector PDFs</h4>
              <p style="font-size: 0.8rem; margin: 0; color: var(--text-secondary)">ReportLab examination hall tickets &amp; grade sheets</p>
            </div>
            <div>
              <div style="font-size: 1.6rem; margin-bottom: 6px">🏛️</div>
              <h4 style="font-size: 0.95rem; margin-bottom: 4px; color: var(--text-primary)">Enterprise Governance</h4>
              <p style="font-size: 0.8rem; margin: 0; color: var(--text-secondary)">Centralized module switches &amp; role authorization</p>
            </div>
          </div>
        </div>

        <footer style="margin-top: auto; padding: 20px; text-align: center; color: var(--text-muted); font-size: 0.82rem; border-top: 1px solid var(--border-light); background: #FFFFFF">
          CampusSphere AI &bull; University Enterprise Campus Management &bull; Academic Year 2026–2027
        </footer>
      </div>
    `;
  },

  async quickLogin(loginId, password, role) {
    try {
      Toast.info(`Logging in as ${role}...`);
      const res = await API.auth.login({ login_id: loginId, password, role });
      State.setUser(res.user);
      Toast.success(`Welcome back, ${res.user.full_name}!`);
      window.location.hash = `#${role}/overview`;
    } catch (e) {
      Toast.error(e.message);
    }
  }
};
