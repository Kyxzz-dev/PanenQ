
import { api } from './api.js';

const BASE_URL = '/maintenance-records';

function buildQuery(params = {}) {
  const filteredParams = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value)
  );

  const query = new URLSearchParams(filteredParams);
  return query.size ? `?${query}` : '';
}

export const maintenanceService = {
  getAll: (params = {}) =>
    api.get(`${BASE_URL}${buildQuery(params)}`),

  getSummary: (params = {}) =>
    api.get(`${BASE_URL}/summary${buildQuery(params)}`),

  getReport: (params = {}) =>
    api.get(`/reports/maintenance${buildQuery(params)}`),

  getById: (id) =>
    api.get(`${BASE_URL}/${id}`),

  create: (payload) =>
    api.post(BASE_URL, payload),

  update: (id, payload) =>
    api.put(`${BASE_URL}/${id}`, payload),

  delete: (id) =>
    api.delete(`${BASE_URL}/${id}`),
};
