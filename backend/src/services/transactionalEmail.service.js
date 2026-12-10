import { env } from '../config/env.js';
import { google } from 'googleapis';
import { randomUUID } from 'node:crypto';

const configured = Boolean(
  env.GMAIL_SENDER_CLIENT_ID
  && env.GMAIL_SENDER_CLIENT_SECRET
  && env.GMAIL_SENDER_REFRESH_TOKEN
  && env.GMAIL_SENDER_EMAIL,
);

function createGmailClient() {
  if (!configured) return null;
  const auth = new google.auth.OAuth2(env.GMAIL_SENDER_CLIENT_ID, env.GMAIL_SENDER_CLIENT_SECRET);
  auth.setCredentials({ refresh_token: env.GMAIL_SENDER_REFRESH_TOKEN });
  return google.gmail({ version: 'v1', auth });
}

const gmail = createGmailClient();

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function messageFor(event, payload) {
  const name = escapeHtml(payload.name || '');
  const greeting = name ? `Hola, ${name}:` : 'Hola:';
  if (event === 'welcome') return {
    to: payload.email,
    subject: 'Te damos la bienvenida a Verdia',
    text: `Te damos la bienvenida a Verdia. Organiza tus cuentas, movimientos y metas en un solo lugar. Entra a tu cuenta: ${payload.appUrl}`,
    html: `<p>${greeting}</p><p>Te damos la bienvenida a <strong>Verdia</strong>. Organiza tus cuentas, movimientos y metas en un solo lugar.</p><p><a href="${escapeHtml(payload.appUrl)}">Ir a Verdia</a></p>`,
  };
  if (event === 'passwordReset') return {
    to: payload.email,
    subject: 'Restablece tu contraseña de Verdia',
    text: `Recibimos una solicitud para cambiar tu contraseña. Este enlace vence en 30 minutos y solo se puede usar una vez: ${payload.resetUrl}\nSi no solicitaste el cambio, ignora este correo.`,
    html: `<p>${greeting}</p><p>Recibimos una solicitud para cambiar tu contraseña.</p><p><a href="${escapeHtml(payload.resetUrl)}">Restablecer contraseña</a></p><p>El enlace vence en 30 minutos y solo se puede usar una vez. Si no solicitaste el cambio, ignora este correo.</p>`,
  };
  if (event === 'monthlyReport') return {
    to: payload.email,
    subject: `Tu resumen de Verdia está listo · ${escapeHtml(payload.period)}`,
    text: `Ya puedes consultar tu resumen mensual de Verdia (${payload.period}): ${payload.reportUrl}`,
    html: `<p>${greeting}</p><p>Ya puedes consultar tu resumen mensual de Verdia.</p><p><a href="${escapeHtml(payload.reportUrl)}">Ver resumen de ${escapeHtml(payload.period)}</a></p>`,
  };
  throw new Error('Evento de correo transaccional no reconocido.');
}

function wrapBase64(value) {
  const encoded = Buffer.from(value, 'utf8').toString('base64');
  return encoded.match(/.{1,76}/g)?.join('\r\n') || '';
}

function safeHeader(value) {
  return String(value || '').replace(/[\r\n]/g, ' ').trim();
}

function encodeRawMessage(message) {
  const boundary = `verdia_${randomUUID()}`;
  const sender = safeHeader(env.GMAIL_SENDER_EMAIL);
  const recipient = safeHeader(message.to);
  const subject = `=?UTF-8?B?${Buffer.from(message.subject, 'utf8').toString('base64')}?=`;
  const mime = [
    `From: Verdia <${sender}>`,
    `To: ${recipient}`,
    `Subject: ${subject}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    wrapBase64(message.text),
    `--${boundary}`,
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    wrapBase64(message.html),
    `--${boundary}--`,
    '',
  ].join('\r\n');
  return Buffer.from(mime, 'utf8').toString('base64url');
}

export function isTransactionalEmailConfigured() { return configured; }

export async function sendTransactionalEmail(event, payload) {
  if (!configured) {
    if (env.NODE_ENV === 'production') console.warn(`No se envió el correo transaccional (${event}): falta autorizar la cuenta emisora de Gmail.`);
    return { configured: false, delivered: false };
  }
  const message = messageFor(event, payload);
  await gmail.users.messages.send({ userId: 'me', requestBody: { raw: encodeRawMessage(message) } });
  return { configured: true, delivered: true };
}

export function sendTransactionalEmailSafely(event, payload) {
  return sendTransactionalEmail(event, payload).catch((error) => {
    console.warn(`No se pudo enviar el correo transaccional (${event}): ${error.message}`);
    return { configured, delivered: false };
  });
}
