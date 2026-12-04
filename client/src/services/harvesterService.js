
import { api } from './api.js';

const BASE_URL = '/harvesters';

export const harvesterService = {
  getAll: () => api.get(BASE_URL),

  getById: (id) => api.get(`${BASE_URL}/${id}`),

  create: (payload) => api.post(BASE_URL, payload),

  update: (id, payload) => api.put(`${BASE_URL}/${id}`, payload),

  delete: (id) => api.delete(`${BASE_URL}/${id}`),
};
