import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

const configured = Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS && env.MAIL_FROM);
const transport = configured ? nodemailer.createTransport({
  host: env.SMTP_HOST,
  port: env.SMTP_PORT,
  secure: env.SMTP_SECURE,
  requireTLS: !env.SMTP_SECURE,
  auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  connectionTimeout: 10000,
  greetingTimeout: 10000,
  socketTimeout: 15000,
}) : null;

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

export function isTransactionalEmailConfigured() { return configured; }

export async function sendTransactionalEmail(event, payload) {
  if (!transport) {
    if (env.NODE_ENV === 'production') console.warn(`No se envió el correo transaccional (${event}): falta configurar SMTP.`);
    return { configured: false, delivered: false };
  }
  await transport.sendMail({ from: env.MAIL_FROM, ...messageFor(event, payload) });
  return { configured: true, delivered: true };
}

export function sendTransactionalEmailSafely(event, payload) {
  return sendTransactionalEmail(event, payload).catch((error) => {
    console.warn(`No se pudo enviar el correo transaccional (${event}): ${error.message}`);
    return { configured, delivered: false };
  });
}
