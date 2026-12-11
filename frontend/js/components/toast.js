/**
 * CampusSphere AI — Toast Notification Service
 */
const Toast = {
  container: null,

  init() {
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.className = 'toast-container';
      document.body.appendChild(this.container);
    }
  },

  show(message, type = 'info', duration = 3500) {
    this.init();
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;

    const iconMap = {
      success: '✅',
      danger: '❌',
      warning: '⚠️',
      info: 'ℹ️'
    };

    const borderColors = {
      success: '#16845B',
      danger: '#D14343',
      warning: '#C78319',
      info: '#356AE6'
    };

    toast.style.borderLeft = `4px solid ${borderColors[type] || '#356AE6'}`;

    toast.innerHTML = `
      <span style="font-size: 1.1rem">${iconMap[type] || '📢'}</span>
      <span style="flex: 1">${message}</span>
    `;

    this.container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, duration);
  },

  success(msg) { this.show(msg, 'success'); },
  error(msg) { this.show(msg, 'danger'); },
  warning(msg) { this.show(msg, 'warning'); },
  info(msg) { this.show(msg, 'info'); }
};
