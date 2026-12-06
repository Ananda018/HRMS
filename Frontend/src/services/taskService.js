import { apiRequest } from './apiClient';

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '' && val !== 0) {
      qs.set(key, String(val));
    }
  });
  const str = qs.toString();
  return str ? `?${str}` : '';
}

function taskBody(data) {
  const { images = [], ...fields } = data;
  if (!images.length) return JSON.stringify(fields);
  const body = new FormData();
  body.append('data', JSON.stringify(fields));
  images.forEach((file) => body.append('images', file));
  return body;
}

export const taskService = {
  listImages(id) {
    return apiRequest(`/tasks/${id}/images`);
  },
  listTasks(params = {}) {
    return apiRequest(`/tasks${buildQuery(params)}`);
  },
  getDailyBoard(params = {}) {
    return apiRequest(`/tasks/daily-board${buildQuery(params)}`);
  },
  getOldPending(params = {}) {
    return apiRequest(`/tasks/old-pending${buildQuery(params)}`);
  },
  getBoard(params = {}) {
    return apiRequest(`/tasks/board${buildQuery(params)}`);
  },
  getCalendar(params = {}) {
    return apiRequest(`/tasks/calendar${buildQuery(params)}`);
  },
  createTasks(data) {
    return apiRequest('/tasks', {
      method: 'POST',
      body: taskBody(data),
    });
  },
  updateTask(id, data) {
    return apiRequest(`/tasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },
  completeTask(id, data) {
    return apiRequest(`/tasks/${id}/complete`, {
      method: 'POST',
      body: taskBody(data),
    });
  },
  reviewTask(id, data) {
    return apiRequest(`/tasks/${id}/review`, {
      method: 'POST',
      body: taskBody(data),
    });
  },
  closeTask(id, data) {
    return apiRequest(`/tasks/${id}/close`, {
      method: 'POST',
      body: taskBody(data),
    });
  },
  deleteTask(id) {
    return apiRequest(`/tasks/${id}`, {
      method: 'DELETE',
    });
  },
  bulkDeleteTasks(taskIds) {
    return apiRequest('/tasks/bulk-delete', {
      method: 'POST',
      body: JSON.stringify({ taskIds }),
    });
  },
  listComments(id) {
    return apiRequest(`/tasks/${id}/comments`);
  },
  addComment(id, comment) {
    return apiRequest(`/tasks/${id}/comments`, {
      method: 'POST',
      body: JSON.stringify({ comment }),
    });
  },
};
