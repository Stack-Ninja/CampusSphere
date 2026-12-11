/**
 * CampusSphere AI — Central API Client
 */
const API = {
  baseUrl: '/api',
  BASE_URL: '/api',

  async request(endpoint, options = {}) {
    const url = `${this.baseUrl}${endpoint}`;
    const defaultHeaders = {};

    // Don't set Content-Type if sending FormData (browser automatically sets multipart boundary)
    if (!(options.body instanceof FormData)) {
      defaultHeaders['Content-Type'] = 'application/json';
    }

    const config = {
      ...options,
      headers: {
        ...defaultHeaders,
        ...options.headers
      },
      credentials: 'same-origin'
    };

    try {
      const response = await fetch(url, config);
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const errorMsg = data.error || data.message || `Request failed with status ${response.status}`;
        throw new Error(errorMsg);
      }

      return data;
    } catch (err) {
      console.error(`API Error [${endpoint}]:`, err);
      throw err;
    }
  },

  // Auth Endpoints
  auth: {
    login: (credentials) => API.request('/auth/login', { method: 'POST', body: JSON.stringify(credentials) }),
    register: (userData) => API.request('/auth/register', { method: 'POST', body: JSON.stringify(userData) }),
    getMe: () => API.request('/auth/me', { method: 'GET' }),
    logout: () => API.request('/auth/logout', { method: 'POST' }),
    forgotPassword: (identifier) => API.request('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ identifier }) }),
    updateProfile: (profileData) => API.request('/auth/profile', { method: 'PUT', body: JSON.stringify(profileData) }),
    uploadAvatar: (formData) => API.request('/auth/profile/avatar', { method: 'POST', body: formData }),
    removeAvatar: () => API.request('/auth/profile/avatar', { method: 'DELETE' })
  },

  // Student Endpoints
  student: {
    getDashboard: () => API.request('/student/dashboard'),
    getAttendance: () => API.request('/student/attendance'),
    getAssignments: () => API.request('/student/assignments'),
    submitAssignment: (asgId, formData) => API.request(`/student/assignments/${asgId}/submit`, { method: 'POST', body: formData }),
    toggleHideAssignment: (asgId) => API.request(`/student/assignments/${asgId}/toggle-hide`, { method: 'POST' }),
    getGrades: () => API.request('/student/grades'),
    getCompletedSubmissions: () => API.request('/student/submissions/completed'),
    downloadSubmissionUrl: (subId) => `/api/student/submissions/${subId}/download`,
    downloadAssignmentRefUrl: (asgId) => `/api/student/assignments/${asgId}/download-ref`,
    getMaterials: (params = '') => API.request(`/student/materials${params}`),
    downloadMaterialUrl: (matId) => `/api/student/materials/${matId}/download`
  },

  // Teacher Endpoints
  teacher: {
    getDashboard: () => API.request('/teacher/dashboard'),
    getAttendanceRoster: (subjectId, section, date, slot) => 
      API.request(`/teacher/attendance/roster?subject_id=${subjectId}&section=${section}&date=${date}&time_slot=${encodeURIComponent(slot)}`),
    saveAttendance: (payload) => API.request('/teacher/attendance/save', { method: 'POST', body: JSON.stringify(payload) }),
    getAttendanceSessions: () => API.request('/teacher/attendance/sessions'),
    getAttendanceSessionDetail: (sessionId) => API.request(`/teacher/attendance/sessions/${sessionId}`),
    getAssignments: () => API.request('/teacher/assignments'),
    createAssignment: (formData) => API.request('/teacher/assignments/create', { method: 'POST', body: formData }),
    deleteAssignment: (asgId) => API.request(`/teacher/assignments/${asgId}`, { method: 'DELETE' }),
    getSubmissions: (asgId) => API.request(`/teacher/assignments/${asgId}/submissions`),
    evaluateSubmission: (subId, payload) => API.request(`/teacher/submissions/${subId}/evaluate`, { method: 'POST', body: JSON.stringify(payload) }),
    deleteSubmission: (subId) => API.request(`/teacher/submissions/${subId}`, { method: 'DELETE' }),
    downloadSubmissionUrl: (subId) => `/api/teacher/submissions/${subId}/download`,
    getMaterials: () => API.request('/teacher/materials'),
    uploadMaterial: (formData) => API.request('/teacher/materials/upload', { method: 'POST', body: formData }),
    updateMaterial: (matId, payload) => API.request(`/teacher/materials/${matId}`, { method: 'PUT', body: JSON.stringify(payload) }),
    deleteMaterial: (matId) => API.request(`/teacher/materials/${matId}`, { method: 'DELETE' }),
    downloadMaterialUrl: (matId) => `/api/teacher/materials/${matId}/download`,
    getAnalytics: () => API.request('/teacher/analytics')
  },

  // Plagiarism Endpoints
  plagiarism: {
    scanSubmission: (subId) => API.request(`/plagiarism/scan/${subId}`, { method: 'POST' }),
    getReport: (reportId) => API.request(`/plagiarism/reports/${reportId}`),
    reviewReport: (reportId, payload) => API.request(`/plagiarism/reports/${reportId}/review`, { method: 'POST', body: JSON.stringify(payload) }),
    compareDirect: (sub1Id, sub2Id) => API.request('/plagiarism/compare', { method: 'POST', body: JSON.stringify({ sub1_id: sub1Id, sub2_id: sub2Id }) })
  },

  // Admin Endpoints
  admin: {
    getDashboard: () => API.request('/admin/dashboard'),
    getUsers: (roleOrParams = '', search = '', extraFilters = {}) => {
      let params = new URLSearchParams();
      if (typeof roleOrParams === 'object' && roleOrParams !== null) {
        Object.entries(roleOrParams).forEach(([k, v]) => {
          if (v !== undefined && v !== null && v !== '') params.append(k, v);
        });
      } else {
        if (roleOrParams) params.append('role', roleOrParams);
        if (search) params.append('search', search);
        if (extraFilters && typeof extraFilters === 'object') {
          Object.entries(extraFilters).forEach(([k, v]) => {
            if (v !== undefined && v !== null && v !== '') params.append(k, v);
          });
        }
      }
      const qs = params.toString();
      return API.request(`/admin/users${qs ? '?' + qs : ''}`);
    },
    createUser: (userData) => API.request('/admin/users', { method: 'POST', body: JSON.stringify(userData) }),
    updateUser: (userId, userData) => API.request(`/admin/users/${userId}`, { method: 'PUT', body: JSON.stringify(userData) }),
    resetUserPassword: (userId, password = '') => API.request(`/admin/users/${userId}/reset-password`, { method: 'POST', body: JSON.stringify({ password }) }),
    toggleUserStatus: (userId) => API.request(`/admin/users/${userId}/toggle-status`, { method: 'POST' }),
    deleteUser: (userId) => API.request(`/admin/users/${userId}`, { method: 'DELETE' }),
    bulkUpdateStatus: (userIds, isActive) => API.request('/admin/users/bulk-status', { method: 'POST', body: JSON.stringify({ user_ids: userIds, is_active: isActive }) }),
    bulkDeleteUsers: (userIds) => API.request('/admin/users/bulk-delete', { method: 'POST', body: JSON.stringify({ user_ids: userIds }) }),
    exportUsersCsv: async (payload = {}) => {
      const response = await fetch('/api/admin/users/export', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload),
        credentials: 'same-origin'
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || errData.message || `Export failed with status ${response.status}`);
      }
      const blob = await response.blob();
      const contentDisposition = response.headers.get('Content-Disposition') || '';
      let filename = `campussphere_users_${new Date().toISOString().slice(0, 10)}.csv`;
      const match = contentDisposition.match(/filename="?([^";]+)"?/);
      if (match && match[1]) filename = match[1].trim();

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      return { success: true, filename };
    },
    bulkImportStudents: (csvData) => API.request('/admin/users/bulk-import', { method: 'POST', body: JSON.stringify({ csv_data: csvData }) }),
    getDepartments: () => API.request('/admin/academic/departments'),
    addDepartment: (payload) => API.request('/admin/academic/departments', { method: 'POST', body: JSON.stringify(payload) }),
    updateDepartment: (deptId, payload) => API.request(`/admin/academic/departments/${deptId}`, { method: 'PUT', body: JSON.stringify(payload) }),
    deleteDepartment: (deptId) => API.request(`/admin/academic/departments/${deptId}`, { method: 'DELETE' }),
    getCourses: () => API.request('/admin/academic/courses'),
    addCourse: (payload) => API.request('/admin/academic/courses', { method: 'POST', body: JSON.stringify(payload) }),
    deleteCourse: (courseId) => API.request(`/admin/academic/courses/${courseId}`, { method: 'DELETE' }),
    getSubjects: () => API.request('/admin/academic/subjects'),
    addSubject: (payload) => API.request('/admin/academic/subjects', { method: 'POST', body: JSON.stringify(payload) }),
    updateSubject: (subjId, payload) => API.request(`/admin/academic/subjects/${subjId}`, { method: 'PUT', body: JSON.stringify(payload) }),
    deleteSubject: (subjId) => API.request(`/admin/academic/subjects/${subjId}`, { method: 'DELETE' }),
    assignTeacher: (payload) => API.request('/admin/academic/assign-teacher', { method: 'POST', body: JSON.stringify(payload) }),
    getFacultyAllocations: (filters = {}) => {
      let params = new URLSearchParams();
      if (typeof filters === 'object' && filters !== null) {
        Object.entries(filters).forEach(([k, v]) => {
          if (v !== undefined && v !== null && v !== '') params.append(k, v);
        });
      }
      const qs = params.toString();
      return API.request(`/admin/academic/allocations${qs ? '?' + qs : ''}`);
    },
    createFacultyAllocation: (payload) => API.request('/admin/academic/allocations', { method: 'POST', body: JSON.stringify(payload) }),
    checkAllocationConflict: (payload) => API.request('/admin/academic/allocations/check-conflict', { method: 'POST', body: JSON.stringify(payload) }),
    updateFacultyAllocation: (id, payload) => API.request(`/admin/academic/allocations/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
    deleteFacultyAllocation: (id) => API.request(`/admin/academic/allocations/${id}`, { method: 'DELETE' }),
    getAttendanceOverview: () => API.request('/admin/attendance/overview'),
    getSettings: () => API.request('/admin/settings'),
    toggleSetting: (key) => API.request('/admin/settings/toggle', { method: 'POST', body: JSON.stringify({ key }) })
  },

  // Centralized Enterprise Future-Ready Modules
  modules: {
    getStatus: () => API.request('/modules/status'),
    // Admit Card
    getAdmitCardConfig: () => API.request('/modules/admit-card/config'),
    updateAdmitCardConfig: (payload) => API.request('/modules/admit-card/config', { method: 'POST', body: JSON.stringify(payload) }),
    getAdmitCardStudents: () => API.request('/modules/admit-card/students'),
    overrideEligibility: (studentId, reason = '') => API.request(`/modules/admit-card/override/${studentId}`, { method: 'POST', body: JSON.stringify({ reason }) }),
    togglePublishAdmitCards: () => API.request('/modules/admit-card/publish', { method: 'POST' }),
    getMyAdmitCard: () => API.request('/modules/admit-card/my-card'),
    previewAdmitCard: (studentId) => API.request(`/modules/admit-card/preview/${studentId}`),
    downloadAdmitCardUrl: (studentId) => `${API.baseUrl}/modules/admit-card/download/${studentId}`,
    // Examination
    getExamSchedule: () => API.request('/modules/examination/schedule'),
    updateExamSchedule: (payload) => API.request('/modules/examination/schedule', { method: 'POST', body: JSON.stringify(payload) }),
    // Results & Gradebook
    getResultsOverview: () => API.request('/modules/results/overview'),
    submitMarks: (payload) => API.request('/modules/results/submit-marks', { method: 'POST', body: JSON.stringify(payload) }),
    publishResults: () => API.request('/modules/results/publish', { method: 'POST' }),
    // Fees
    getFeesOverview: () => API.request('/modules/fees/overview'),
    payFees: (payload) => API.request('/modules/fees/pay', { method: 'POST', body: JSON.stringify(payload) }),
    // Timetable
    getTimetable: () => API.request('/modules/timetable/schedule')
  },

  // Common Endpoints
  common: {
    getAnnouncements: (category = '') => API.request(`/common/announcements${category ? `?category=${category}` : ''}`),
    createAnnouncement: (payload) => API.request('/common/announcements', { method: 'POST', body: JSON.stringify(payload) }),
    getNotifications: (params = '') => API.request(`/common/notifications${params ? `?${params}` : ''}`),
    markNotificationRead: (notifId) => API.request(`/common/notifications/${notifId}/read`, { method: 'POST' }),
    markAllNotificationsRead: () => API.request('/common/notifications/mark-all-read', { method: 'POST' }),
    getAcademicOptions: () => API.request('/common/academic-options')
  }
};
