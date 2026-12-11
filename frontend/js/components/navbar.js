/**
 * CampusSphere AI — Modern Top Navigation Bar Component & Smart Notification Engine
 * Swiss Minimalist (Graphite & Cobalt) styling with robust persistent notifications.
 */
const Navbar = {
  currentCategoryFilter: 'all',
  currentSearchQuery: '',
  isMarkingAllRead: false,

  getUnreadCount() {
    return (State.notifications || []).filter(n => !n.is_read).length;
  },

  formatSessionCompact(raw) {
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

  getSessionLabel() {
    let sessionName = '';
    if (typeof State !== 'undefined' && State?.academicOptions?.sessions) {
      const curr = State.academicOptions.sessions.find(s => s.is_current) || State.academicOptions.sessions[0];
      if (curr) sessionName = curr.session_name || curr.name || '';
    }
    if (!sessionName && typeof AdminView !== 'undefined' && AdminView?.academicOptions?.sessions) {
      const curr = AdminView.academicOptions.sessions.find(s => s.is_current) || AdminView.academicOptions.sessions[0];
      if (curr) sessionName = curr.session_name || curr.name || '';
    }
    if (!sessionName && typeof TeacherView !== 'undefined' && TeacherView?.academicOptions?.sessions) {
      const curr = TeacherView.academicOptions.sessions.find(s => s.is_current) || TeacherView.academicOptions.sessions[0];
      if (curr) sessionName = curr.session_name || curr.name || '';
    }
    return this.formatSessionCompact(sessionName || '2026–2027');
  },

  updateSessionBadge() {
    const pill = document.getElementById('topbarSessionPill');
    if (pill) {
      pill.innerHTML = `
        <span style="width: 7px; height: 7px; border-radius: 50%; background: #356AE6; display: inline-block; flex-shrink: 0"></span>
        ${this.getSessionLabel()}
      `;
    }
  },

  render(title = 'Dashboard') {
    const user = State.currentUser;
    if (!user) return '';

    const initial = user.full_name ? user.full_name.charAt(0).toUpperCase() : 'U';
    const unreadCount = this.getUnreadCount();
    const profileRoute = `#${user.role}/profile`;
    const avatarHtml = user.avatar_url 
      ? `<img src="${user.avatar_url}" alt="${user.full_name}" class="user-avatar" style="width: 32px; height: 32px; object-fit: cover; border-radius: 50%; border: 1.5px solid var(--primary); display: block" />` 
      : `<div class="user-avatar" style="width: 32px; height: 32px; font-size: 0.8rem">${initial}</div>`;

    return `
      <header class="topbar">
        <div class="topbar-left">
          <button class="icon-btn mobile-menu-btn" id="mobileMenuToggle" style="display: none" title="Open Menu">
            ${Icons.menu(20)}
          </button>
          
          <div class="topbar-breadcrumb">
            <span class="topbar-breadcrumb-role">${user.role}</span>
            <span class="topbar-breadcrumb-slash">/</span>
            <h1 class="topbar-title">${title}</h1>
          </div>

          <span class="topbar-session-pill" id="topbarSessionPill" title="Academic Session ${this.getSessionLabel()}">
            <span style="width: 7px; height: 7px; border-radius: 50%; background: #356AE6; display: inline-block; flex-shrink: 0"></span>
            ${this.getSessionLabel()}
          </span>
        </div>

        <div class="topbar-right">
          <!-- Smart Notification Bell & Interactive Dropdown -->
          <div style="position: relative">
            <button class="icon-btn" id="notifBellBtn" title="Smart Notification Center" style="position: relative">
              ${Icons.bell(18)}
              <span id="notifBellBadge" class="notif-unread-count-pill" style="display: ${unreadCount > 0 ? 'inline-flex' : 'none'}">${unreadCount > 9 ? '9+' : unreadCount}</span>
            </button>

            <div id="notifDropdown" class="dropdown-menu" style="display: none; width: 400px; box-shadow: var(--shadow-xl); border-radius: var(--radius-md); overflow: hidden">
              <!-- Dropdown Header -->
              <div style="padding: 12px 16px; background: var(--bg-subtle); border-bottom: 1px solid var(--border-light); display: flex; justify-content: space-between; align-items: center">
                <div style="display: flex; align-items: center; gap: 8px">
                  <strong style="font-family: var(--font-sans); font-size: 1.05rem; color: var(--text-primary)">Smart Notifications</strong>
                  <span id="notifHeaderUnreadBadge" class="badge ${unreadCount > 0 ? 'badge-success' : ''}" style="font-size: 0.72rem; ${unreadCount === 0 ? 'background: var(--border-light); color: var(--text-secondary);' : ''}">
                    ${unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
                  </span>
                </div>
                <button 
                  id="markAllReadBtn" 
                  class="notif-mark-all-btn" 
                  onclick="Navbar.markAllRead(event)"
                  ${unreadCount === 0 ? 'disabled' : ''}
                  style="${unreadCount > 0 ? 'color: var(--primary); cursor: pointer;' : 'color: var(--text-muted); cursor: not-allowed; opacity: 0.55;'}"
                >
                  ${unreadCount > 0 ? 'Mark all read' : 'All read'}
                </button>
              </div>

              <!-- Notification Category Filter Pills -->
              <div class="notif-category-pills">
                <button class="notif-cat-tab ${this.currentCategoryFilter === 'all' ? 'active' : ''}" onclick="Navbar.filterCategory('all', event)">
                  All
                </button>
                <button class="notif-cat-tab ${this.currentCategoryFilter === 'critical' ? 'active' : ''}" onclick="Navbar.filterCategory('critical', event)">
                  <span style="width: 7px; height: 7px; border-radius: 50%; background: #ef4444; display: inline-block"></span> Critical
                </button>
                <button class="notif-cat-tab ${this.currentCategoryFilter === 'important' ? 'active' : ''}" onclick="Navbar.filterCategory('important', event)">
                  <span style="width: 7px; height: 7px; border-radius: 50%; background: #f97316; display: inline-block"></span> Important
                </button>
                <button class="notif-cat-tab ${this.currentCategoryFilter === 'general' ? 'active' : ''}" onclick="Navbar.filterCategory('general', event)">
                  <span style="width: 7px; height: 7px; border-radius: 50%; background: #3b82f6; display: inline-block"></span> General
                </button>
              </div>

              <!-- Quick Search Filter -->
              <div style="padding: 8px 14px; background: #ffffff; border-bottom: 1px solid var(--border-subtle)">
                <div style="position: relative">
                  <input 
                    type="text" 
                    id="notifSearchInput" 
                    class="form-control" 
                    placeholder="Search notifications &amp; alerts..." 
                    style="height: 30px; font-size: 0.78rem; padding: 4px 10px 4px 28px; border-radius: 6px; width: 100%" 
                    oninput="Navbar.handleSearch(this.value)"
                  />
                  <span style="position: absolute; left: 9px; top: 50%; transform: translateY(-50%); color: #94a3b8; pointer-events: none">
                    ${Icons.search(12)}
                  </span>
                </div>
              </div>

              <!-- Notification List Container -->
              <div id="notifListContainer" style="max-height: 340px; overflow-y: auto">
                ${this.renderNotificationsList()}
              </div>

              <!-- Dropdown Footer -->
              <div style="padding: 10px 14px; background: #f8fafc; border-top: 1px solid var(--border-light); text-align: center">
                <button onclick="Navbar.openHistoryModal()" style="background: none; border: none; font-size: 0.8rem; font-weight: 700; color: var(--primary); cursor: pointer; display: inline-flex; align-items: center; gap: 4px">
                  ${Icons.fileText(13)} View Full Notification Archive &rarr;
                </button>
              </div>
            </div>
          </div>

          <!-- User Profile & Menu Dropdown -->
          <div style="position: relative">
            <div class="topbar-user-pill" id="userMenuToggleBtn">
              ${avatarHtml}
              <div style="display: flex; flex-direction: column; line-height: 1.15; text-align: left">
                <span style="font-size: 0.82rem; font-weight: 700; color: #0f172a">${user.full_name}</span>
                <span style="font-size: 0.68rem; color: var(--primary); font-weight: 600; text-transform: uppercase">${user.role}</span>
              </div>
              <span style="color: #94a3b8; margin-left: 2px">${Icons.chevronDown(14)}</span>
            </div>

            <!-- Profile Dropdown Menu -->
            <div id="userDropdownMenu" class="dropdown-menu" style="display: none; width: 230px; padding: 6px">
              <div style="padding: 10px 12px; border-bottom: 1px solid var(--border-subtle); margin-bottom: 4px; display: flex; align-items: center; gap: 10px">
                ${user.avatar_url ? `<img src="${user.avatar_url}" style="width: 36px; height: 36px; border-radius: 50%; object-fit: cover" />` : `<div class="user-avatar" style="width: 36px; height: 36px; font-size: 0.88rem">${initial}</div>`}
                <div style="overflow: hidden">
                  <div style="font-size: 0.85rem; font-weight: 700; color: #0f172a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${user.full_name}</div>
                  <div style="font-size: 0.72rem; color: #64748b; overflow: hidden; text-overflow: ellipsis; white-space: nowrap">${user.email || user.username}</div>
                </div>
              </div>

              <a href="${profileRoute}" style="display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-radius: 8px; color: #334155; font-size: 0.85rem; font-weight: 500; text-decoration: none" onmouseover="this.style.background='#f1f5f9'" onmouseout="this.style.background='transparent'">
                ${Icons.user(16)} My Profile
              </a>
              <a href="#admin/settings" style="${user.role === 'admin' ? 'display: flex;' : 'display: none;'} align-items: center; gap: 10px; padding: 8px 12px; border-radius: 8px; color: #334155; font-size: 0.85rem; font-weight: 500; text-decoration: none" onmouseover="this.style.background='#f1f5f9'" onmouseout="this.style.background='transparent'">
                ${Icons.settings(16)} System Settings
              </a>

              <div style="height: 1px; background: var(--border-subtle); margin: 4px 0"></div>

              <button id="logoutUserMenuBtn" style="width: 100%; display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-radius: 8px; color: var(--danger); font-size: 0.85rem; font-weight: 600; background: transparent; border: none; cursor: pointer; text-align: left" onmouseover="this.style.background='#fef2f2'" onmouseout="this.style.background='transparent'">
                ${Icons.logout(16)} Sign Out
              </button>
            </div>
          </div>
        </div>
      </header>
    `;
  },

  renderNotificationsList() {
    let list = State.notifications || [];

    // Filter by Category
    if (this.currentCategoryFilter === 'critical') {
      list = list.filter(n => (n.category || '').toLowerCase().includes('critical') || n.priority === 'critical');
    } else if (this.currentCategoryFilter === 'important') {
      list = list.filter(n => (n.category || '').toLowerCase().includes('important') || ['high', 'medium'].includes(n.priority));
    } else if (this.currentCategoryFilter === 'general') {
      list = list.filter(n => (n.category || '').toLowerCase().includes('general') || n.priority === 'low');
    }

    // Filter by Search Query
    if (this.currentSearchQuery) {
      const q = this.currentSearchQuery.toLowerCase();
      list = list.filter(n => (n.title || '').toLowerCase().includes(q) || (n.message || '').toLowerCase().includes(q));
    }

    if (list.length === 0) {
      return `
        <div style="padding: 36px 16px; text-align: center; color: #94a3b8; font-size: 0.85rem">
          <div style="font-size: 1.8rem; margin-bottom: 6px">🔕</div>
          <strong style="color: #475569; display: block">No Notifications Found</strong>
          <span style="font-size: 0.78rem">All caught up in this category.</span>
        </div>
      `;
    }

    return list.map(n => {
      const p = (n.priority || 'medium').toLowerCase();
      const isUnread = !n.is_read;
      const dateStr = n.created_at ? new Date(n.created_at).toLocaleDateString([], { month: 'short', day: 'numeric' }) : '';
      
      let priorityBadge = '';
      if (p === 'critical') {
        priorityBadge = `<span class="badge" style="background: #fef2f2; color: #b91c1c; font-size: 0.65rem; font-weight: 800; border: 1px solid #fecaca; padding: 1px 5px">CRITICAL</span>`;
      } else if (p === 'high') {
        priorityBadge = `<span class="badge" style="background: #fff7ed; color: #c2410c; font-size: 0.65rem; font-weight: 700; border: 1px solid #ffedd5; padding: 1px 5px">HIGH</span>`;
      } else if (p === 'medium') {
        priorityBadge = `<span class="badge" style="background: #eff6ff; color: #1d4ed8; font-size: 0.65rem; font-weight: 600; padding: 1px 5px">IMPORTANT</span>`;
      } else {
        priorityBadge = `<span class="badge" style="background: #f1f5f9; color: #475569; font-size: 0.65rem; padding: 1px 5px">GENERAL</span>`;
      }

      return `
        <div 
          class="notif-item priority-${p} ${isUnread ? 'is-unread' : 'is-read'}" 
          id="notifItem-${n.id}"
          onclick="Navbar.handleNotificationClick(${n.id}, '${n.link_url || ''}', event)"
          style="background: ${isUnread ? '#ffffff' : '#f8fafc'}; opacity: ${isUnread ? '1' : '0.85'}"
        >
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 3px; gap: 6px">
            <div style="display: flex; align-items: center; gap: 6px">
              ${isUnread ? `<span class="notif-dot-unread" style="width: 7px; height: 7px; border-radius: 50%; background: var(--primary); flex-shrink: 0" title="Unread"></span>` : ''}
              ${priorityBadge}
            </div>
            <span style="font-size: 0.7rem; color: var(--text-muted); white-space: nowrap">${dateStr}</span>
          </div>
          <strong style="font-size: 0.84rem; color: var(--text-primary); display: block; line-height: 1.25; margin-bottom: 2px">${n.title}</strong>
          <p style="font-size: 0.78rem; color: var(--text-secondary); margin: 0; line-height: 1.35; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden">${n.message}</p>
        </div>
      `;
    }).join('');
  },

  updateUI() {
    const unreadCount = this.getUnreadCount();

    // 1. Update bell badge pill
    const bellBadge = document.getElementById('notifBellBadge');
    if (bellBadge) {
      if (unreadCount > 0) {
        bellBadge.textContent = unreadCount > 9 ? '9+' : unreadCount;
        bellBadge.style.display = 'inline-flex';
      } else {
        bellBadge.textContent = '0';
        bellBadge.style.display = 'none';
      }
    }

    // 2. Update dropdown header unread badge
    const headerBadge = document.getElementById('notifHeaderUnreadBadge');
    if (headerBadge) {
      if (unreadCount > 0) {
        headerBadge.className = 'badge badge-success';
        headerBadge.style.background = '';
        headerBadge.style.color = '';
        headerBadge.textContent = `${unreadCount} unread`;
      } else {
        headerBadge.className = 'badge';
        headerBadge.style.background = 'var(--border-light)';
        headerBadge.style.color = 'var(--text-secondary)';
        headerBadge.textContent = 'All caught up';
      }
    }

    // 3. Update Mark all read button
    const markAllBtn = document.getElementById('markAllReadBtn');
    if (markAllBtn) {
      if (unreadCount > 0) {
        markAllBtn.disabled = false;
        markAllBtn.style.color = 'var(--primary)';
        markAllBtn.style.cursor = 'pointer';
        markAllBtn.style.opacity = '1';
        markAllBtn.textContent = 'Mark all read';
      } else {
        markAllBtn.disabled = true;
        markAllBtn.style.color = 'var(--text-muted)';
        markAllBtn.style.cursor = 'not-allowed';
        markAllBtn.style.opacity = '0.55';
        markAllBtn.textContent = 'All read';
      }
    }

    // 4. Update notification list container
    const listEl = document.getElementById('notifListContainer');
    if (listEl) {
      listEl.innerHTML = this.renderNotificationsList();
    }
  },

  filterCategory(cat, e) {
    if (e) e.stopPropagation();
    this.currentCategoryFilter = cat;
    
    // Update active tab buttons in dropdown
    const container = document.getElementById('notifDropdown');
    if (container) {
      container.querySelectorAll('.notif-cat-tab').forEach(btn => {
        const txt = btn.innerText.trim().toLowerCase();
        const matches = (btn.dataset && btn.dataset.cat === cat) || 
          (cat === 'all' && txt === 'all') ||
          txt.includes(cat);
        btn.classList.toggle('active', matches);
      });
    }

    const listEl = document.getElementById('notifListContainer');
    if (listEl) {
      listEl.innerHTML = this.renderNotificationsList();
    }
  },

  handleSearch(val) {
    this.currentSearchQuery = (val || '').trim();
    const listEl = document.getElementById('notifListContainer');
    if (listEl) {
      listEl.innerHTML = this.renderNotificationsList();
    }
  },

  async markAllRead(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }

    // Prevent duplicate concurrent requests
    if (this.isMarkingAllRead) return;

    const unreadCount = this.getUnreadCount();
    if (unreadCount === 0) {
      Toast.info('All notifications are already marked as read.');
      return;
    }

    this.isMarkingAllRead = true;
    const markAllBtn = document.getElementById('markAllReadBtn');
    if (markAllBtn) {
      markAllBtn.disabled = true;
      markAllBtn.textContent = 'Marking...';
      markAllBtn.style.opacity = '0.7';
    }

    try {
      await API.common.markAllNotificationsRead();

      // Update in-memory state: mark all as read across all categories
      if (State.notifications && Array.isArray(State.notifications)) {
        State.notifications.forEach(n => {
          n.is_read = true;
        });
      }

      // Update UI immediately (bell badge, header badge, button, list cards)
      this.updateUI();

      // Notify state listeners
      State.notify();

      // Display success toast as specified
      Toast.success('All notifications marked as read.');
    } catch (err) {
      console.error('Failed to mark all notifications read:', err);
      Toast.error(err.message || 'Failed to mark notifications as read.');
      this.updateUI();
    } finally {
      this.isMarkingAllRead = false;
    }
  },

  async handleNotificationClick(notifId, linkUrl, e) {
    if (e) {
      e.stopPropagation();
    }

    // 1. Mark as read on backend if currently unread
    const target = (State.notifications || []).find(n => n.id === notifId);
    const wasUnread = target && !target.is_read;

    if (wasUnread) {
      target.is_read = true;
      this.updateUI(); // Optimistic immediate UI update

      try {
        await API.common.markNotificationRead(notifId);
      } catch (err) {
        console.error('Failed to mark notification as read:', err);
      }
    }

    // 2. Close dropdown
    const dropdown = document.getElementById('notifDropdown');
    if (dropdown) dropdown.style.display = 'none';

    // 3. Navigate if link_url present
    if (linkUrl && linkUrl !== '#' && linkUrl !== '') {
      const cleanHash = linkUrl.startsWith('/#') ? linkUrl.slice(1) : (linkUrl.startsWith('#') ? linkUrl : `#${linkUrl}`);
      if (window.location.hash === cleanHash) {
        if (typeof App !== 'undefined' && App.handleRoute) {
          App.handleRoute();
        }
      } else {
        window.location.hash = cleanHash;
      }
    }
  },

  async openHistoryModal() {
    // Close dropdown
    const dropdown = document.getElementById('notifDropdown');
    if (dropdown) dropdown.style.display = 'none';

    try {
      const res = await API.common.getNotifications();
      if (res?.notifications) {
        State.setNotifications(res.notifications);
        this.updateUI();
      }
      const allNotifs = State.notifications || [];
      const unreadCount = this.getUnreadCount();

      Modal.open({
        title: 'Institutional Smart Notification & Alert Center',
        isWide: true,
        content: `
          <div style="margin-bottom: 16px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px">
            <div>
              <p style="font-size: 0.85rem; color: #64748b; margin: 0">
                Complete archive of critical academic alerts, deadline milestones, and institutional dispatches.
              </p>
            </div>
            <button 
              id="modalMarkAllReadBtn"
              class="btn btn-secondary btn-sm" 
              onclick="Navbar.markAllFromModal()" 
              ${unreadCount === 0 ? 'disabled' : ''}
              style="font-weight: 600; ${unreadCount === 0 ? 'opacity: 0.55; cursor: not-allowed;' : ''}"
            >
              ${Icons.check(14)} ${unreadCount > 0 ? 'Mark All Read' : 'All Read'}
            </button>
          </div>

          <div style="max-height: 480px; overflow-y: auto; border: 1px solid var(--border-light); border-radius: 8px">
            ${allNotifs.length === 0 ? `
              <div style="padding: 40px; text-align: center; color: #94a3b8">No archived notifications.</div>
            ` : allNotifs.map(n => `
              <div style="padding: 14px 18px; border-bottom: 1px solid var(--border-light); background: ${n.is_read ? '#ffffff' : '#f8fafc'}; border-left: 4px solid ${n.priority === 'critical' ? '#ef4444' : (n.priority === 'high' ? '#f97316' : '#356AE6')}">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px">
                  <div style="display: flex; align-items: center; gap: 8px">
                    <span class="badge ${n.priority === 'critical' ? 'danger' : (n.priority === 'high' ? 'warning' : 'primary')}" style="font-size: 0.7rem; font-weight: 700">
                      ${(n.category || 'General').toUpperCase()} &bull; ${(n.priority || 'Medium').toUpperCase()}
                    </span>
                    <strong style="color: #0f172a; font-size: 0.92rem">${n.title}</strong>
                  </div>
                  <span style="font-size: 0.74rem; color: #94a3b8">${new Date(n.created_at).toLocaleDateString()}</span>
                </div>
                <p style="font-size: 0.84rem; color: #334155; margin: 4px 0 8px; line-height: 1.45">${n.message}</p>
                ${n.link_url ? `
                  <a href="${n.link_url}" onclick="Modal.close()" style="font-size: 0.8rem; font-weight: 700; color: var(--primary); display: inline-flex; align-items: center; gap: 4px">
                    Open Destination &rarr;
                  </a>
                ` : ''}
              </div>
            `).join('')}
          </div>
        `
      });
    } catch (e) {
      Toast.error(e.message || 'Failed to open notification archive');
    }
  },

  async markAllFromModal() {
    const unreadCount = this.getUnreadCount();
    if (unreadCount === 0) {
      Toast.info('All notifications are already marked as read.');
      return;
    }

    const btn = document.getElementById('modalMarkAllReadBtn');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Marking...';
    }

    try {
      await API.common.markAllNotificationsRead();
      State.notifications?.forEach(n => { n.is_read = true; });
      this.updateUI();
      State.notify();
      Toast.success('All notifications marked as read.');
      Modal.close();
    } catch (e) {
      Toast.error(e.message || 'Failed to mark notifications as read.');
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = `${Icons.check(14)} Mark All Read`;
      }
    }
  },

  bindEvents() {
    this.updateSessionBadge();
    const notifBtn = document.getElementById('notifBellBtn');
    const notifDropdown = document.getElementById('notifDropdown');
    const markAllBtn = document.getElementById('markAllReadBtn');
    const userMenuBtn = document.getElementById('userMenuToggleBtn');
    const userDropdown = document.getElementById('userDropdownMenu');
    const logoutBtn = document.getElementById('logoutUserMenuBtn');
    const mobileBtn = document.getElementById('mobileMenuToggle');

    // Notification dropdown toggle & live sync
    if (notifBtn && notifDropdown) {
      notifBtn.onclick = async (e) => {
        e.stopPropagation();
        if (userDropdown) userDropdown.style.display = 'none';
        const isOpening = notifDropdown.style.display !== 'block';
        notifDropdown.style.display = isOpening ? 'block' : 'none';

        if (isOpening) {
          try {
            const data = await API.common.getNotifications();
            if (data?.notifications) {
              State.setNotifications(data.notifications);
              this.updateUI();
            }
          } catch (err) {
            // silent sync
          }
        }
      };
    }

    // User profile menu toggle
    if (userMenuBtn && userDropdown) {
      userMenuBtn.onclick = (e) => {
        e.stopPropagation();
        if (notifDropdown) notifDropdown.style.display = 'none';
        userDropdown.style.display = userDropdown.style.display === 'block' ? 'none' : 'block';
      };
    }

    // Close on outside click
    document.addEventListener('click', () => {
      if (notifDropdown) notifDropdown.style.display = 'none';
      if (userDropdown) userDropdown.style.display = 'none';
    });

    if (notifDropdown) {
      notifDropdown.onclick = (e) => e.stopPropagation();
    }

    // Secondary event binding for Mark all read button
    if (markAllBtn) {
      markAllBtn.onclick = (e) => this.markAllRead(e);
    }

    // Logout
    if (logoutBtn) {
      logoutBtn.onclick = async () => {
        try {
          await API.auth.logout();
          State.clearUser();
          Toast.info('Signed out successfully');
          window.location.hash = '#login';
        } catch (e) {
          Toast.error(e.message);
        }
      };
    }

    // Mobile menu toggle
    if (mobileBtn) {
      mobileBtn.onclick = () => {
        Sidebar.toggleMobile();
      };
    }
  }
};

// Automatic state listener to sync Navbar when notifications change globally
if (typeof State !== 'undefined' && State.subscribe) {
  State.subscribe(() => {
    if (document.getElementById('notifBellBtn')) {
      Navbar.updateUI();
    }
  });
}
