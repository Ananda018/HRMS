import { apiRequest } from './apiClient';

export const effortService = {
  listEfforts(params = {}) {
    const s = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') s.set(k, String(v));
    });
    const q = s.toString();
    return apiRequest(`/efforts${q ? `?${q}` : ''}`);
  },
  bookEffort(data) {
    return apiRequest('/efforts/book', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
};
