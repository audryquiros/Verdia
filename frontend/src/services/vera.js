import { api } from './api.js';
import { getSession } from './auth.js';

function token() {
  return getSession()?.token;
}

export function sendVeraMessage({ message, conversationId, attachment }) {
  const body = { message, conversationId };
  if (attachment) body.attachment = attachment;
  return api.post('/vera/chat', body, { token: token() });
}

export async function analyzeServiceReceipt(file, signal) {
  if (file.size > 3 * 1024 * 1024) return { status: 'too_large' };
  if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type)) return { status: 'invalid' };
  const contentBase64 = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
  return api.post('/vera/service-receipt', { mimeType: file.type, contentBase64 }, { signal });
}

export function listVeraConversations() {
  return api.get('/vera/conversations', { token: token() });
}

export function getVeraConversation(id) {
  return api.get(`/vera/conversations/${id}`, { token: token() });
}

export function closeVeraConversation(id) {
  return api.post(`/vera/conversations/${id}/close`, {}, { token: token() });
}

export function getVeraProposalOptions() {
  return api.get('/vera/proposal-options', { token: token() });
}

export function getPendingVeraProposals() {
  return api.get('/vera/proposals/pending', { token: token() });
}

export function getPendingVeraProposalCount() {
  return api.get('/vera/proposals/pending/count', { token: token() });
}

export function confirmVeraProposal(id, values) {
  return api.post(`/vera/proposals/${id}/confirm`, values, { token: token() }).then((result) => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('verdia:finance-record-updated', {
        detail: { userId: getSession()?.user?.id },
      }));
    }
    return result;
  });
}

export function rejectVeraProposal(id) {
  return api.post(`/vera/proposals/${id}/reject`, {}, { token: token() });
}
