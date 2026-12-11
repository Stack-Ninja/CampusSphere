/**
 * CampusSphere AI — Lucide-Style Crisp SVG Vector Icon Library
 * Self-contained, zero-network dependency, responsive, pixel-perfect.
 * Protected with a resilient Proxy fallback to prevent missing icon crashes.
 */
const _IconsDefinitions = {
  createSvg(pathContent, size = 18, className = '') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide-icon ${className}" style="display:inline-block;vertical-align:middle;flex-shrink:0;">${pathContent}</svg>`;
  },

  dashboard(size = 18, cls = '') {
    return this.createSvg('<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>', size, cls);
  },

  users(size = 18, cls = '') {
    return this.createSvg('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>', size, cls);
  },

  user(size = 18, cls = '') {
    return this.createSvg('<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>', size, cls);
  },

  graduationCap(size = 18, cls = '') {
    return this.createSvg('<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>', size, cls);
  },

  teacher(size = 18, cls = '') {
    return this.createSvg('<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/><path d="M6 6h10"/><path d="M6 10h10"/>', size, cls);
  },

  academic(size = 18, cls = '') {
    return this.createSvg('<path d="M3 21h18"/><path d="M4 18h16"/><path d="M6 18V8l6-4 6 4v10"/><path d="M10 12h4v6h-4z"/>', size, cls);
  },

  award(size = 18, cls = '') {
    return this.createSvg('<circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/>', size, cls);
  },

  book(size = 18, cls = '') {
    return this.createSvg('<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/><path d="M6 6h10"/><path d="M6 10h10"/>', size, cls);
  },

  attendance(size = 18, cls = '') {
    return this.createSvg('<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/><path d="m9 16 2 2 4-4"/>', size, cls);
  },

  calendar(size = 18, cls = '') {
    return this.createSvg('<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>', size, cls);
  },

  clock(size = 18, cls = '') {
    return this.createSvg('<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>', size, cls);
  },

  assignments(size = 18, cls = '') {
    return this.createSvg('<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" x2="8" y1="13" y2="13"/><line x1="16" x2="8" y1="17" y2="17"/><line x1="10" x2="8" y1="9" y2="9"/>', size, cls);
  },

  submissions(size = 18, cls = '') {
    return this.createSvg('<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>', size, cls);
  },

  plagiarism(size = 18, cls = '') {
    return this.createSvg('<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/><path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/>', size, cls);
  },

  materials(size = 18, cls = '') {
    return this.createSvg('<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>', size, cls);
  },

  analytics(size = 18, cls = '') {
    return this.createSvg('<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>', size, cls);
  },

  announcements(size = 18, cls = '') {
    return this.createSvg('<path d="m3 11 18-5v12L3 13v-2z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>', size, cls);
  },

  settings(size = 18, cls = '') {
    return this.createSvg('<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>', size, cls);
  },

  bell(size = 18, cls = '') {
    return this.createSvg('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>', size, cls);
  },

  search(size = 18, cls = '') {
    return this.createSvg('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>', size, cls);
  },

  filter(size = 18, cls = '') {
    return this.createSvg('<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>', size, cls);
  },

  refresh(size = 18, cls = '') {
    return this.createSvg('<path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 21h5v-5"/>', size, cls);
  },

  plus(size = 18, cls = '') {
    return this.createSvg('<path d="M5 12h14"/><path d="M12 5v14"/>', size, cls);
  },

  edit(size = 18, cls = '') {
    return this.createSvg('<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>', size, cls);
  },

  trash(size = 18, cls = '') {
    return this.createSvg('<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>', size, cls);
  },

  check(size = 18, cls = '') {
    return this.createSvg('<polyline points="20 6 9 17 4 12"/>', size, cls);
  },

  alert(size = 18, cls = '') {
    return this.createSvg('<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" x2="12" y1="9" y2="13"/><line x1="12" x2="12.01" y1="17" y2="17"/>', size, cls);
  },

  info(size = 18, cls = '') {
    return this.createSvg('<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>', size, cls);
  },

  chevronDown(size = 18, cls = '') {
    return this.createSvg('<path d="m6 9 6 6 6-6"/>', size, cls);
  },

  chevronRight(size = 18, cls = '') {
    return this.createSvg('<path d="m9 18 6-6-6-6"/>', size, cls);
  },

  chevronLeft(size = 18, cls = '') {
    return this.createSvg('<path d="m15 18-6-6 6-6"/>', size, cls);
  },

  menu(size = 18, cls = '') {
    return this.createSvg('<line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>', size, cls);
  },

  x(size = 18, cls = '') {
    return this.createSvg('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>', size, cls);
  },

  logout(size = 18, cls = '') {
    return this.createSvg('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>', size, cls);
  },

  download(size = 18, cls = '') {
    return this.createSvg('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>', size, cls);
  },

  upload(size = 18, cls = '') {
    return this.createSvg('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>', size, cls);
  },

  trendingUp(size = 18, cls = '') {
    return this.createSvg('<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>', size, cls);
  },

  fileText(size = 18, cls = '') {
    return this.createSvg('<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" x2="8" y1="13" y2="13"/><line x1="16" x2="8" y1="17" y2="17"/>', size, cls);
  },

  shield(size = 18, cls = '') {
    return this.createSvg('<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>', size, cls);
  },

  sparkles(size = 18, cls = '') {
    return this.createSvg('<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>', size, cls);
  },

  key(size = 18, cls = '') {
    return this.createSvg('<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>', size, cls);
  },

  lock(size = 18, cls = '') {
    return this.createSvg('<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>', size, cls);
  },

  zap(size = 18, cls = '') {
    return this.createSvg('<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>', size, cls);
  },

  power(size = 18, cls = '') {
    return this.createSvg('<path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.77.04"/>', size, cls);
  },

  eye(size = 18, cls = '') {
    return this.createSvg('<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>', size, cls);
  },

  eyeOff(size = 18, cls = '') {
    return this.createSvg('<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/>', size, cls);
  },

  camera(size = 18, cls = '') {
    return this.createSvg('<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>', size, cls);
  }
};

/**
 * Resilient Proxy wrapper:
 * Ensures any undefined icon method returns a graceful SVG placeholder
 * and logs a console warning instead of throwing a fatal TypeError.
 */
const Icons = new Proxy(_IconsDefinitions, {
  get(target, prop, receiver) {
    if (prop in target) {
      const val = Reflect.get(target, prop, receiver);
      if (typeof val === 'function') {
        return val.bind(target);
      }
      return val;
    }
    // Return a safe fallback icon generator
    return function safeFallbackIcon(size = 18, cls = '') {
      if (typeof console !== 'undefined' && console.warn) {
        console.warn(`[CampusSphere Icons] Missing icon requested: "${String(prop)}". Rendering fallback placeholder.`);
      }
      return target.createSvg('<circle cx="12" cy="12" r="9" stroke-dasharray="2 2"/>', size, cls);
    };
  }
});

// Expose on global window object
if (typeof window !== 'undefined') {
  window.Icons = Icons;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = Icons;
}
