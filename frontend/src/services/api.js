const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
export async function apiFetch(path, options = {}) {
  const { token, headers, responseType, ...fetchOptions } = options;
  const response = await fetch(`${API_URL}${path}`, { ...fetchOptions, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(headers || {}) } });
  if (!response.ok) { let message = `Error en la API (${response.status})`; let body = null; try { body = await response.json(); message = body?.message || body?.error || message; } catch {} const error = new Error(message); error.status = response.status; error.code = body?.code; error.reportAvailableUntil = body?.reportAvailableUntil; error.suspensionUntil = body?.suspensionUntil; throw error; }
  if (response.status === 204) return null;
  if (responseType === 'blob') return response.blob();
  return response.json();
}
const send = (method, path, body, options = {}) => apiFetch(path, { method, body: JSON.stringify(body), ...options });
export const api = {
  get(path, options = {}) { return apiFetch(path, { method: 'GET', ...options }); },
  post(path, body, options = {}) { return send('POST', path, body, options); },
  put(path, body, options = {}) { return send('PUT', path, body, options); },
  patch(path, body, options = {}) { return send('PATCH', path, body, options); },
  delete(path, options = {}) { return apiFetch(path, { method: 'DELETE', ...options }); },
};
