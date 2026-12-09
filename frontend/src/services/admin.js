import { api } from './api.js';
import { getSession } from './auth.js';

function token() { return getSession()?.token; }

export const adminApi = {
  dashboard: (period = 7) => api.get(`/admin/dashboard?period=${encodeURIComponent(period)}`, { token: token() }),
  analytics: (period = 30) => api.get(`/admin/analytics?period=${encodeURIComponent(period)}`, { token: token() }),
  securityOverview: () => api.get('/admin/security/overview', { token: token() }),
  auditEvents: () => api.get('/admin/audit', { token: token() }),
  ragOverview: () => api.get('/admin/rag/overview', { token: token() }),
  users: (search = '', status = '') => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (status) params.set('status', status);
    const query = params.toString();
    return api.get(`/admin/users${query ? `?${query}` : ''}`, { token: token() });
  },
  team: () => api.get('/admin/team', { token: token() }),
  createTeamInvitation: (email, role) => api.post('/admin/team/invitations', { email, role }, { token: token() }),
  revokeTeamInvitation: (id) => api.delete(`/admin/team/invitations/${id}`, { token: token() }),
  userCrmProfile: (id) => api.get(`/admin/users/${id}`, { token: token() }),
  updateUserAccess: (id, status, reason) => api.patch(`/admin/users/${id}/access`, { status, reason }, { token: token() }),
  documents: () => api.get('/admin/rag/documents', { token: token() }),
  uploadDocument: (payload) => api.post('/admin/rag/documents', payload, { token: token() }),
  publishDocument: (id) => api.post(`/admin/rag/documents/${id}/publish`, {}, { token: token() }),
  unpublishDocument: (id) => api.post(`/admin/rag/documents/${id}/unpublish`, {}, { token: token() }),
  supportCases: (status = '') => api.get(`/admin/support/cases${status ? `?status=${encodeURIComponent(status)}` : ''}`, { token: token() }),
  supportCase: (id) => api.get(`/admin/support/cases/${id}`, { token: token() }),
  supportReply: (id, content) => api.post(`/admin/support/cases/${id}/messages`, { content }, { token: token() }),
  supportUpdate: (id, payload) => api.patch(`/admin/support/cases/${id}`, payload, { token: getSession()?.token }),
  ragQuery: (query, limit = 5) => api.post('/admin/rag/query', { query, limit }, { token: token() }),
  syncRagDrive: () => api.post('/admin/rag/drive/sync', {}, { token: token() }),
  previewVeraKnowledge: (message, history = []) => api.post('/admin/rag/vera/preview', { message, history }, { token: token() }),
  submitVeraKnowledgeFeedback: (payload) => api.post('/admin/rag/vera/feedback', payload, { token: token() }),
};

export const supportApi = {
  create: (asunto, mensaje, origen = 'USUARIO', categoria = 'OTRO') => api.post('/support/cases', { asunto, mensaje, origen, categoria }, { token: token() }),
  list: () => api.get('/support/cases', { token: token() }),
  get: (id) => api.get(`/support/cases/${id}`, { token: token() }),
  reply: (id, content) => api.post(`/support/cases/${id}/messages`, { content }, { token: token() }),
};
