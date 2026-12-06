import { apiRequest } from './apiClient';

export const masterService = {
  getBootstrap() {
    return apiRequest('/masters/bootstrap');
  },
  listProjectStatuses() {
    return apiRequest('/masters/project-statuses');
  },
  createProjectStatus(data) {
    return apiRequest('/masters/project-statuses', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  updateProjectStatus(id, data) {
    return apiRequest(`/masters/project-statuses/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },
  deleteProjectStatus(id) {
    return apiRequest(`/masters/project-statuses/${id}`, {
      method: 'DELETE',
    });
  },
  listEffortTypes() {
    return apiRequest('/masters/effort-types');
  },
  createEffortType(data) {
    return apiRequest('/masters/effort-types', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  updateEffortType(id, data) {
    return apiRequest(`/masters/effort-types/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },
  deleteEffortType(id) {
    return apiRequest(`/masters/effort-types/${id}`, {
      method: 'DELETE',
    });
  },
  listWorkStatuses() {
    return apiRequest('/masters/work-statuses');
  },
  createWorkStatus(data) {
    return apiRequest('/masters/work-statuses', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  updateWorkStatus(id, data) {
    return apiRequest(`/masters/work-statuses/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },
  deleteWorkStatus(id) {
    return apiRequest(`/masters/work-statuses/${id}`, {
      method: 'DELETE',
    });
  },
};
