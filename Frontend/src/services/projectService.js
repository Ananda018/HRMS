import { apiRequest } from './apiClient';

function qs(params = {}) {
  const s = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') s.set(k, String(v));
  });
  const str = s.toString();
  return str ? `?${str}` : '';
}

export const projectService = {
  listProjects(params = {}) {
    return apiRequest(`/projects${qs(params)}`);
  },
  getProject(id) {
    return apiRequest(`/projects/${id}`);
  },
  getBookingInfo(id) {
    return apiRequest(`/projects/${id}/booking-info`);
  },
  createProject(data) {
    return apiRequest('/projects', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  updateProject(id, data) {
    return apiRequest(`/projects/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },
  deleteProject(id) {
    return apiRequest(`/projects/${id}`, {
      method: 'DELETE',
    });
  },
  listProjectTasks(projectId, month) {
    return apiRequest(`/projects/${projectId}/tasks${qs({ month })}`);
  },
  getTasksForDropdown(projectId, params = {}) {
    return apiRequest(`/projects/${projectId}/tasks/for-dropdown${qs(params)}`);
  },
  createProjectTask(projectId, data) {
    return apiRequest(`/projects/${projectId}/tasks`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  updateProjectTask(taskId, data) {
    return apiRequest(`/projects/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },
  deleteProjectTask(taskId) {
    return apiRequest(`/projects/tasks/${taskId}`, {
      method: 'DELETE',
    });
  },
  getTaskBoard(params = {}) {
    return apiRequest(`/projects/task-board${qs(params)}`);
  },
};
