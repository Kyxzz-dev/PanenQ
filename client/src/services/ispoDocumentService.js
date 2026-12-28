
import { api } from './api.js';

const API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

async function requestMultipart(path, formData) {
  const response = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    body: formData,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || 'Upload dokumen gagal.');
  }

  return data;
}

async function requestPatch(path, body) {
  const response = await fetch(`${API_URL}${path}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || 'Permintaan gagal.');
  }

  return data;
}

export const ispoDocumentService = {
  getCategories() {
    return api.get('/ispo-documents/categories');
  },

  getDocuments(locationId) {
    return api.get(
      `/ispo-documents?location_id=${encodeURIComponent(locationId)}`
    );
  },

  createDocument(formData) {
    return requestMultipart('/ispo-documents', formData);
  },

  updateDocument(id, payload) {
    return api.put(`/ispo-documents/${id}`, payload);
  },

  getDocumentFile(id) {
    return api.get(`/ispo-documents/${id}/file`);
  },

  updateReviewStatus(id, payload) {
    return requestPatch(`/ispo-documents/${id}/review`, payload);
  },

  deleteDocument(id) {
    return api.delete(`/ispo-documents/${id}`);
  },
};
