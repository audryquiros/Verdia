import { env } from '../config/env.js';

const WEBHOOK_PATHS = Object.freeze({
  welcome: 'verdia/welcome',
  passwordReset: 'verdia/password-reset',
  monthlyReport: 'verdia/monthly-report',
});

export async function dispatchN8nWebhook(event, payload) {
  const path = WEBHOOK_PATHS[event];
  if (!path) throw new Error('Evento de correo n8n no reconocido.');
  if (!env.N8N_WEBHOOK_BASE_URL || !env.N8N_WEBHOOK_TOKEN) {
    if (env.NODE_ENV !== 'production') return { configured: false };
    throw new Error('La integración de correo n8n no está configurada.');
  }

  const base = env.N8N_WEBHOOK_BASE_URL.replace(/\/+$/, '');
  const response = await fetch(`${base}/webhook/${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${env.N8N_WEBHOOK_TOKEN}`,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) throw new Error(`n8n respondió con estado ${response.status}.`);
  return { configured: true };
}

export function dispatchN8nWebhookSafely(event, payload) {
  return dispatchN8nWebhook(event, payload).catch((error) => {
    console.warn(`No se pudo entregar el evento de correo ${event} a n8n: ${error.message}`);
    return { configured: Boolean(env.N8N_WEBHOOK_BASE_URL && env.N8N_WEBHOOK_TOKEN), delivered: false };
  });
}
