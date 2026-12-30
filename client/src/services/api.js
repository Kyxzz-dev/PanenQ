
import { supabase } from '../lib/supabase.js';

const API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

async function request(path, options = {}) {
  // Ambil session Supabase pengguna
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const headers = {
    ...options.headers,
  };

  // Tambahkan token jika pengguna sudah login
  if (session?.access_token) {
    headers.Authorization = `Bearer ${session.access_token}`;
  }

  // Jangan menetapkan Content-Type JSON untuk FormData
  const isFormData =
    typeof FormData !== 'undefined' &&
    options.body instanceof FormData;

  if (!isFormData && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || 'Permintaan gagal.');
  }

  return data;
}

export const api = {
  get: (path) => request(path),

  post: (path, body) =>
    request(path, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  put: (path, body) =>
    request(path, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  delete: (path) =>
    request(path, {
      method: 'DELETE',
    }),

  patch: (path, body) =>
    request(path, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
};
