import { apiRequest } from './apiClient';

export const clientService = {
  listClients() {
    return apiRequest('/clients');
  },
  createClient(data) {
    return apiRequest('/clients', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  updateClient(id, data) {
    return apiRequest(`/clients/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },
  deleteClient(id) {
    return apiRequest(`/clients/${id}`, {
      method: 'DELETE',
    });
  },
};
