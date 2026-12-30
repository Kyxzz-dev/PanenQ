
import { api } from './api.js';

export const masterService = {
  // Lokasi
  getLocations: () => api.get('/locations'),

  createLocation: (payload) =>
    api.post('/locations', payload),

  updateLocation: (id, payload) =>
    api.put(`/locations/${id}`, payload),

  deleteLocation: (id) =>
    api.delete(`/locations/${id}`),

  getLocationGeojson: (id) =>
    api.get(`/locations/${id}/geojson`),

  saveLocationGeojson: (id, payload) =>
    api.put(`/locations/${id}/geojson`, payload),

  deleteLocationGeojson: (id) =>
    api.delete(`/locations/${id}/geojson`),

  // Lokasi Induk
getEstateLocations: () => api.get('/estate-locations'),

createEstateLocation: (payload) =>
  api.post('/estate-locations', payload),

  // Pemanen
  getHarvesters: () => api.get('/harvesters'),

  createHarvester: (payload) =>
    api.post('/harvesters', payload),

  updateHarvester: (id, payload) =>
    api.put(`/harvesters/${id}`, payload),

  deleteHarvester: (id) =>
    api.delete(`/harvesters/${id}`),
};
