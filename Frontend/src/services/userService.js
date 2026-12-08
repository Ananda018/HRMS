import { apiRequest } from './apiClient';

export const userService = {
  listUsers() {
    return apiRequest('/users');
  },
  listRoles() {
    return apiRequest('/users/roles');
  },
  createUser(data) {
    return apiRequest('/users', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  updateUser(id, data) {
    return apiRequest(`/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },
  deleteUser(id) {
    return apiRequest(`/users/${id}`, {
      method: 'DELETE',
    });
  },
  listDepartments() {
    return apiRequest('/departments');
  },
  createDepartment(data) {
    return apiRequest('/departments', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  updateDepartment(id, data) {
    return apiRequest(`/departments/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },
  deleteDepartment(id) {
    return apiRequest(`/departments/${id}`, {
      method: 'DELETE',
    });
  },
};
