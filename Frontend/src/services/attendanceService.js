import { apiRequest, getStoredToken } from './apiClient';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

export const attendanceService = {
  getProfile: () => apiRequest('/attendance/profile'),
  listEmployees: () => apiRequest('/attendance/employees'),
  listShifts: () => apiRequest('/attendance/shifts'),
  createShift: (payload) =>
    apiRequest('/attendance/shifts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateShift: (shiftId, payload) =>
    apiRequest(`/attendance/shifts/${shiftId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteShift: (shiftId) =>
    apiRequest(`/attendance/shifts/${shiftId}`, {
      method: 'DELETE',
    }),
  listWeekoffPolicies: () => apiRequest('/attendance/weekoff-policies'),
  createWeekoffPolicy: (payload) =>
    apiRequest('/attendance/weekoff-policies', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateWeekoffPolicy: (policyId, payload) =>
    apiRequest(`/attendance/weekoff-policies/${policyId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteWeekoffPolicy: (policyId) =>
    apiRequest(`/attendance/weekoff-policies/${policyId}`, {
      method: 'DELETE',
    }),
  assignWeekoffPolicy: (payload) =>
    apiRequest('/attendance/weekoff-policies/assign', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateSettings: (payload) =>
    apiRequest('/attendance/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  getDayAttendance: ({ date, userId } = {}) => {
    const params = new URLSearchParams();
    if (date) params.set('date', date);
    if (userId) params.set('userId', String(userId));
    const qs = params.toString();
    return apiRequest(`/attendance/day${qs ? `?${qs}` : ''}`);
  },
  getMonthAttendance: ({ month, userId } = {}) => {
    const params = new URLSearchParams();
    if (month) params.set('month', month);
    if (userId) params.set('userId', String(userId));
    const qs = params.toString();
    return apiRequest(`/attendance/month${qs ? `?${qs}` : ''}`);
  },
  saveNote: ({ noteDate, note }) =>
    apiRequest('/attendance/note', {
      method: 'POST',
      body: JSON.stringify({ note_date: noteDate, note }),
    }),
  getReport: ({ reportType = 'today_report', month, date, search } = {}) => {
    const params = new URLSearchParams();
    if (reportType) params.set('reportType', reportType);
    if (month) params.set('month', month);
    if (date) params.set('date', date);
    if (search) params.set('search', search);
    const qs = params.toString();
    return apiRequest(`/attendance/report${qs ? `?${qs}` : ''}`);
  },
  buildImageUrl: (imagePath) => {
    if (!imagePath) return '';
    if (String(imagePath).startsWith('http://') || String(imagePath).startsWith('https://')) {
      return imagePath;
    }
    const token = getStoredToken() || '';
    const clean = String(imagePath).startsWith('/') ? imagePath : `/${imagePath}`;
    const baseUrl = clean.startsWith('/api/')
      ? `${API_BASE.replace(/\/api$/, '')}${clean}`
      : `${API_BASE}${clean}`;
    return `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}`;
  },
};
