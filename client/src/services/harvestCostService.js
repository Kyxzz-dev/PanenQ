import { api } from './api.js';

export const harvestCostService = {
  getEstateLocations: () => api.get('/estate-locations'),

  getAvailable: (params = {}) => {
    const query = new URLSearchParams();

    if (params.startDate) query.set('startDate', params.startDate);
    if (params.endDate) query.set('endDate', params.endDate);
    if (params.estateLocationId) {
      query.set('estateLocationId', params.estateLocationId);
    }

    return api.get(`/harvest-costs/available?${query.toString()}`);
  },

  getRecaps: () => api.get('/harvest-costs'),

  getRecapDetail: (id) => api.get(`/harvest-costs/${id}`),

  createRecap: (payload) => api.post('/harvest-costs', payload),

  markAsPaid: (id, payload = {}) =>
    api.patch(`/harvest-costs/${id}/payment`, payload),

  cancelRecap: (id) => api.delete(`/harvest-costs/${id}`),
};