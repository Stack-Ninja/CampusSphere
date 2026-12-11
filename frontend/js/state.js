/**
 * CampusSphere AI — Global Application State Store
 */
const State = {
  currentUser: null,
  activeRole: null, // 'student', 'teacher', 'admin'
  currentTab: 'overview',
  academicOptions: null,
  notifications: [],
  activeModules: [],

  listeners: [],

  setModules(modules) {
    this.activeModules = modules || [];
    this.notify();
  },

  isModuleActive(key) {
    const m = this.activeModules.find(item => item.key === key);
    return m ? m.is_enabled : false;
  },

  setUser(user) {
    this.currentUser = user;
    this.activeRole = user ? user.role : null;
    this.notify();
  },

  clearUser() {
    this.currentUser = null;
    this.activeRole = null;
    this.notifications = [];
    this.notify();
  },

  setTab(tab) {
    this.currentTab = tab;
    this.notify();
  },

  setNotifications(list) {
    this.notifications = list;
    this.notify();
  },

  subscribe(listener) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  },

  notify() {
    for (const listener of this.listeners) {
      listener(this);
    }
  }
};
