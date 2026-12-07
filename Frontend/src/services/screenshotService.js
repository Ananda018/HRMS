import { apiRequest, getStoredToken } from './apiClient';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

export const screenshotService = {
  getSettings: () => apiRequest('/screenshots/settings'),
  updateSettings: (payload) =>
    apiRequest('/screenshots/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  getReport: (params = {}) => {
    const search = new URLSearchParams();
    if (params.date) search.set('date', params.date);
    if (params.search) search.set('search', params.search);
    if (params.status && params.status !== 'all') search.set('status', params.status);
    if (params.page) search.set('page', String(params.page));
    if (params.limit) search.set('limit', String(params.limit));
    const qs = search.toString();
    return apiRequest(`/screenshots/report${qs ? `?${qs}` : ''}`);
  },
  getMyScreenshots: (date) =>
    apiRequest(`/screenshots/my${date ? `?date=${encodeURIComponent(date)}` : ''}`),
  getUserScreenshots: (userId, date) =>
    apiRequest(
      `/screenshots/user/${encodeURIComponent(userId)}${date ? `?date=${encodeURIComponent(date)}` : ''}`
    ),
  buildImageUrl: (imageUrlOrId) => {
    const token = getStoredToken() || '';
    const baseUrl = String(imageUrlOrId).startsWith('/api/')
      ? `${API_BASE.replace(/\/api$/, '')}${imageUrlOrId}`
      : `${API_BASE}/screenshots/image/${imageUrlOrId}`;
    return `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}`;
  },
};
