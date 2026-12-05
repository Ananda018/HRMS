import { apiRequest } from './apiClient';

export const authService = {
  registerCompany(data) {
    return apiRequest('/auth/register-company', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  login(data) {
    return apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  getMe() {
    return apiRequest('/auth/me');
  },
  updateMe(data) {
    return apiRequest('/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },
};
