import { apiRequest } from '../services/apiClient';

function qs(params = {}) {
  const s = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') s.set(k, String(v));
  });
  const str = s.toString();
  return str ? `?${str}` : '';
}

export const leaveService = {
  getApplyOverview() {
    return apiRequest('/leaves/apply-overview');
  },
  applyLeave(data) {
    return apiRequest('/leaves/apply', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  getMyHistory() {
    return apiRequest('/leaves/my-history');
  },
  cancelLeave(id) {
    return apiRequest(`/leaves/${id}/cancel`, { method: 'POST' });
  },
  requestWithdraw(id, reason) {
    return apiRequest(`/leaves/${id}/withdraw`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  listTeamRequests() {
    return apiRequest('/leaves/requests');
  },
  approveLeave(id) {
    return apiRequest(`/leaves/requests/${id}/approve`, { method: 'POST' });
  },
  rejectLeave(id, reason) {
    return apiRequest(`/leaves/requests/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },
  bulkAction(payload) {
    return apiRequest('/leaves/requests/bulk', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  approveWithdraw(id) {
    return apiRequest(`/leaves/requests/${id}/approve-withdraw`, { method: 'POST' });
  },
  rejectWithdraw(id, reason) {
    return apiRequest(`/leaves/requests/${id}/reject-withdraw`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },
  adminWithdraw(id, reason) {
    return apiRequest(`/leaves/requests/${id}/admin-withdraw`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  listTypesWithPolicies(fyId) {
    return apiRequest(`/leaves/types${qs({ fyId })}`);
  },
  createLeaveType(data) {
    return apiRequest('/leaves/types', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  updateLeaveType(id, data) {
    return apiRequest(`/leaves/types/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },
  deleteLeaveType(id) {
    return apiRequest(`/leaves/types/${id}`, { method: 'DELETE' });
  },
  saveFyPolicy(data) {
    return apiRequest('/leaves/policies', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  updateSettings(data) {
    return apiRequest('/leaves/settings', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  getBalanceMatrix(fyId) {
    return apiRequest(`/leaves/balances${qs({ fyId })}`);
  },
  adjustBalance(data) {
    return apiRequest('/leaves/balances/adjust', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  bulkAdjustBalances(data) {
    return apiRequest('/leaves/balances/bulk-adjust', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  getBalanceLogs(userId) {
    return apiRequest(`/leaves/balances/logs/${userId}`);
  },

  getCalendar(month) {
    return apiRequest(`/leaves/calendar${qs({ month })}`);
  },

  listHolidays(fyId) {
    return apiRequest(`/leaves/holidays${qs({ fyId })}`);
  },
  createHoliday(data) {
    return apiRequest('/leaves/holidays', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  updateHoliday(id, data) {
    return apiRequest(`/leaves/holidays/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },
  deleteHoliday(id) {
    return apiRequest(`/leaves/holidays/${id}`, { method: 'DELETE' });
  },
};
