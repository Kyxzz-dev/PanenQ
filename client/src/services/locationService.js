
import { api } from './api.js';

const BASE_URL = '/locations';

export const locationService = {
  getAll: () => api.get(BASE_URL),

  getById: (id) => api.get(`${BASE_URL}/${id}`),

  create: (payload) => api.post(BASE_URL, payload),

  update: (id, payload) => api.put(`${BASE_URL}/${id}`, payload),

  delete: (id) => api.delete(`${BASE_URL}/${id}`),

  getGeojson: (id) => api.get(`${BASE_URL}/${id}/geojson`),

  saveGeojson: (id, payload) =>
    api.put(`${BASE_URL}/${id}/geojson`, payload),
};
