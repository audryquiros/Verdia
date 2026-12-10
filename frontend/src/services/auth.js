import { api, API_URL } from './api.js';
import { saveSettingsPreferences } from '../utils/settingsPreferences.js';
import { isAdminRole } from '../utils/adminPermissions.js';
const SESSION_KEY = 'verdia_session';
const WORKSPACE_MODE_PREFIX = 'verdia_workspace_mode.';
function saveSession(data) {
  const { token, ...safeData } = data || {};
  const session = { ...safeData, authenticated: true };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return { ...session, token: 'http-only-cookie' };
}
function saveAuthenticatedSession(data) { if (data?.user?.preferencias) saveSettingsPreferences(data.user.preferencias); return saveSession(data); }
export async function beginOAuth(provider, { termsVersion, adultConfirmed = false, privacyNoticeVersion } = {}) {
  if (!['google', 'microsoft'].includes(provider)) throw new Error('Proveedor de acceso no válido.');
  const params = new URLSearchParams();
  if (termsVersion) params.set('termsVersion', termsVersion);
  if (adultConfirmed) params.set('adultConfirmed', 'true');
  if (privacyNoticeVersion) params.set('privacyNoticeVersion', privacyNoticeVersion);
  const query = params.size ? `?${params.toString()}` : '';
  window.location.assign(`${API_URL}/auth/oauth/${provider}${query}`);
}
export async function beginOAuthLink(provider) {
  if (!['google', 'microsoft'].includes(provider)) throw new Error('Proveedor de acceso no válido.');
  const session = getSession();
  if (!session?.token) throw new Error('Inicia sesión con tu método actual antes de vincular este acceso.');
  const { url } = await api.post(`/auth/oauth/${provider}/link`, {}, { token: session.token, credentials: 'include' });
  window.location.assign(url);
}
export async function getOAuthIdentities() {
  const session = getSession();
  if (!session?.token) throw new Error('Inicia sesión para consultar tus accesos vinculados.');
  return api.get('/auth/oauth/identities', { token: session.token });
}
export async function unlinkOAuthProvider(provider) {
  if (!['google', 'microsoft'].includes(provider)) throw new Error('Proveedor de acceso no válido.');
  const session = getSession();
  if (!session?.token) throw new Error('Inicia sesión para administrar tus accesos.');
  return api.delete(`/auth/oauth/identities/${provider}`, { token: session.token });
}
export async function completeOAuthSession() {
  return saveAuthenticatedSession(await api.post('/auth/oauth/session', {}, { credentials: 'include' }));
}
export async function registerOAuthAccount(payload) {
  return saveAuthenticatedSession(await api.post('/auth/oauth/register', payload, { credentials: 'include' }));
}
export async function login(email, password) { return saveAuthenticatedSession(await api.post('/auth/login', { email, password })); }
export async function requestPasswordRecovery(email) { return api.post('/auth/password-recovery', { email }); }
export async function resetPassword(token, newPassword) { return api.post('/auth/password-reset', { token, newPassword }); }
export async function downloadPermanentBanReport(email, password) {
  const blob = await api.post('/auth/permanent-ban-report', { email, password }, { responseType: 'blob' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'verdia-actividad-ultimos-3-meses.csv';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function dismissSecurityNotice() {
  const session = getSession();
  if (!session?.securityNotice) return;
  delete session.securityNotice;
  saveSession(session);
}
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
export async function register({ email, password, nombre, apellido, termsAccepted, termsVersion, privacyNoticeVersion, adultConfirmed }) { return api.post('/auth/register', { email, password, nombre, apellido, termsAccepted, termsVersion, privacyNoticeVersion, adultConfirmed }); }
export async function getAdminInvitation(token) { return api.get(`/auth/admin-invitations/${encodeURIComponent(token)}`); }
export async function acceptAdminInvitation(token, payload) { return saveAuthenticatedSession(await api.post(`/auth/admin-invitations/${encodeURIComponent(token)}/accept`, payload)); }
export async function logout() { const session = getSession(); try { if (session?.token) await api.post('/auth/logout', {}, { token: session.token }); } finally { endSession(); } }
export async function getCurrentUser() { const session = getSession(); if (!session?.token) return null; try { return (await api.get('/auth/me', { token: session.token })).user; } catch { endSession(); return null; } }
export async function getAccountPreferences() { const session = getSession(); if (!session?.token) throw new Error('Inicia sesión para consultar tus preferencias.'); return api.get('/account/preferences', { token: session.token }); }
export async function updateAccountPreferences(preferences) { const session = getSession(); if (!session?.token) throw new Error('Inicia sesión para guardar tus preferencias.'); const result = await api.put('/account/preferences', preferences, { token: session.token }); updateSessionUser({ preferencias: result.preferences }); return result.preferences; }
export async function updateAccountProfile(profile) { const session = getSession(); if (!session?.token) throw new Error('Inicia sesión para editar tu perfil.'); const result = await api.patch('/account/profile', profile, { token: session.token }); updateSessionUser(result.user); return result.user; }
export async function changeAccountPassword(currentPassword, newPassword) { const session = getSession(); if (!session?.token) throw new Error('Inicia sesión para cambiar tu contraseña.'); return api.post('/account/password', { currentPassword, newPassword }, { token: session.token }); }
export function updateSessionUser(user) { const session = getSession(); if (!session?.token) return; saveSession({ ...session, user: { ...session.user, ...user } }); window.dispatchEvent(new Event('verdia:session-updated')); }
function workspaceModeKey(session = getSession()) { return `${WORKSPACE_MODE_PREFIX}${session?.user?.id || 'current'}`; }
export function getWorkspaceMode() {
  const session = getSession();
  if (!isAdminRole(session?.user?.rol)) return 'user';
  return globalThis.sessionStorage?.getItem(workspaceModeKey(session)) === 'user' ? 'user' : 'admin';
}
export function setWorkspaceMode(mode) {
  const session = getSession();
  if (!isAdminRole(session?.user?.rol)) return 'user';
  const next = mode === 'user' ? 'user' : 'admin';
  globalThis.sessionStorage?.setItem(workspaceModeKey(session), next);
  globalThis.window?.dispatchEvent(new Event('verdia:workspace-mode-updated'));
  return next;
}
export function endSession() {
  let session = null;
  try {
    const stored = localStorage.getItem(SESSION_KEY);
    session = stored ? JSON.parse(stored) : null;
    globalThis.sessionStorage?.removeItem(workspaceModeKey(session));
  } catch {
    // Una sesión dañada no debe impedir que se pueda cerrar y limpiar.
  }
  const userId = session?.user?.id;
  if (userId != null) {
    localStorage.removeItem(`verdia.frontend.finance.v2.user.${String(userId)}`);
    localStorage.removeItem(`verdia.frontend.finance.pending.v1.${String(userId)}`);
    if (localStorage.getItem('verdia.frontend.finance.v2.owner') === String(userId)) {
      localStorage.removeItem('verdia.frontend.finance.v2');
      localStorage.removeItem('verdia.frontend.finance.v2.owner');
      localStorage.removeItem('verdia.frontend.finance.v1');
    }
  }
  localStorage.removeItem(SESSION_KEY);
  globalThis.window?.dispatchEvent(new Event('verdia:session-updated'));
}
export function getSession() {
  try {
    const stored = localStorage.getItem(SESSION_KEY);
    if (!stored) return null;
    const value = JSON.parse(stored);
    if (!value?.authenticated || value.token) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    // Compatibilidad temporal con llamadas existentes: nunca es un bearer ni se guarda.
    return { ...value, token: 'http-only-cookie' };
  } catch { endSession(); return null; }
}
export function isAuthenticated() { return Boolean(getSession()?.authenticated); }
