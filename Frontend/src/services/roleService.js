import { apiRequest } from './apiClient';

export const roleService = {
  listRoles() {
    return apiRequest('/roles');
  },
  createRole(data) {
    return apiRequest('/roles', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  updateRole(id, data) {
    return apiRequest(`/roles/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },
  deleteRole(id) {
    return apiRequest(`/roles/${id}`, {
      method: 'DELETE',
    });
  },
};
