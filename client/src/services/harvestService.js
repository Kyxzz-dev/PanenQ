
import { api } from './api.js';

const BASE_URL = '/harvest-records';

function buildQuery(params = {}) {
  const filteredParams = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value)
  );

  const query = new URLSearchParams(filteredParams);
  return query.size ? `?${query}` : '';
}

export const harvestService = {
  getAll: (params = {}) =>
    api.get(`${BASE_URL}${buildQuery(params)}`),

  getById: (id) =>
    api.get(`${BASE_URL}/${id}`),

  getDashboardSummary: () =>
    api.get('/dashboard/summary'),

  getReport: (params = {}) =>
    api.get(`/reports/summary${buildQuery(params)}`),

  create: (payload) =>
    api.post(BASE_URL, payload),

  update: (id, payload) =>
    api.put(`${BASE_URL}/${id}`, payload),

  delete: (id) =>
    api.delete(`${BASE_URL}/${id}`),
};
