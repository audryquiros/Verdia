import { api } from './api.js';
import { saveSettingsPreferences } from '../utils/settingsPreferences.js';
const SESSION_KEY = 'verdia_session';
function saveSession(data) { localStorage.setItem(SESSION_KEY, JSON.stringify(data)); return data; }
function saveAuthenticatedSession(data) { if (data?.user?.preferencias) saveSettingsPreferences(data.user.preferencias); return saveSession(data); }
export async function login(email, password) { return saveAuthenticatedSession(await api.post('/auth/login', { email, password })); }
export async function restoreClosedAccount(email, password) { return saveAuthenticatedSession(await api.post('/account/restore', { email, password })); }
export async function getClosureReportData() {
  const session = getSession();
  if (!session?.token) throw new Error('Inicia sesión para descargar el reporte.');
  return api.get('/account/closure-report?format=json', { token: session.token });
}
export async function downloadClosureReport(format = 'csv') {
  const session = getSession();
  if (!session?.token) throw new Error('Inicia sesión para descargar el reporte.');
  if (!['csv', 'xml'].includes(format)) throw new Error('Formato de reporte no válido.');
  const blob = await api.get(`/account/closure-report?format=${format}`, { token: session.token, responseType: 'blob' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `verdia-actividad-ultimos-3-meses.${format}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function requestAccountClosure(confirmationText) {
  const session = getSession();
  if (!session?.token) throw new Error('Inicia sesión para solicitar el cierre.');
  return api.post('/account/closure', { confirmationText }, { token: session.token });
}
export async function register({ email, password, nombre, apellido }) { return api.post('/auth/register', { email, password, nombre, apellido }); }
export async function logout() { const session = getSession(); try { if (session?.token) await api.post('/auth/logout', {}, { token: session.token }); } finally { endSession(); } }
export async function getCurrentUser() { const session = getSession(); if (!session?.token) return null; try { return (await api.get('/auth/me', { token: session.token })).user; } catch { endSession(); return null; } }
export async function getAccountPreferences() { const session = getSession(); if (!session?.token) throw new Error('Inicia sesión para consultar tus preferencias.'); return api.get('/account/preferences', { token: session.token }); }
export async function updateAccountPreferences(preferences) { const session = getSession(); if (!session?.token) throw new Error('Inicia sesión para guardar tus preferencias.'); const result = await api.put('/account/preferences', preferences, { token: session.token }); updateSessionUser({ preferencias: result.preferences }); return result.preferences; }
export async function updateAccountProfile(profile) { const session = getSession(); if (!session?.token) throw new Error('Inicia sesión para editar tu perfil.'); const result = await api.patch('/account/profile', profile, { token: session.token }); updateSessionUser(result.user); return result.user; }
export async function changeAccountPassword(currentPassword, newPassword) { const session = getSession(); if (!session?.token) throw new Error('Inicia sesión para cambiar tu contraseña.'); return api.post('/account/password', { currentPassword, newPassword }, { token: session.token }); }
export function updateSessionUser(user) { const session = getSession(); if (!session?.token) return; saveSession({ ...session, user: { ...session.user, ...user } }); window.dispatchEvent(new Event('verdia:session-updated')); }
export function endSession() { localStorage.removeItem(SESSION_KEY); }
export function getSession() { try { const value = localStorage.getItem(SESSION_KEY); return value ? JSON.parse(value) : null; } catch { endSession(); return null; } }
export function isAuthenticated() { return Boolean(getSession()?.token); }
