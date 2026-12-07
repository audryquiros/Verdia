import { api } from './api.js';
import { getSession } from './auth.js';

function token() {
  const session = getSession();
  if (!session?.token) throw new Error('Inicia sesión para gestionar tus correos.');
  return session.token;
}

export const getMailConnections = () => api.get('/mail/connections', { token: token() });
export const getMailAuthorizationUrl = (provider) => api.get(`/mail/${provider}/connect`, { token: token() });
export const disconnectMail = (provider) => api.delete(`/mail/${provider}`, { token: token() });
export const saveMailSenders = (provider, senders) => api.put(`/mail/${provider}/senders`, { senders }, { token: token() });
export const getBankMessages = (provider) => api.get(`/mail/${provider}/messages`, { token: token() });
export const processBankMessagesNow = (provider) => api.post(`/mail/${provider}/sync`, {}, { token: token() });
export const analyzeBankMessage = (provider, messageId) => api.post(`/mail/${provider}/messages/${encodeURIComponent(messageId)}/analyze`, {}, { token: token() });

