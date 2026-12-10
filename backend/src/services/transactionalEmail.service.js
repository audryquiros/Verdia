import { env } from '../config/env.js';
import { google } from 'googleapis';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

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
const brandLogo = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../assets/verdia-email-logo.png'));

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function brandedEmail({ preheader, greeting, title, body, actionLabel, actionUrl, note }) {
  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light">
    <meta name="supported-color-schemes" content="light">
    <title>${title}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f3f6ef;font-family:Arial,Helvetica,sans-serif;color:#26342b;-webkit-text-size-adjust:100%;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${preheader}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f3f6ef;">
      <tr>
        <td align="center" style="padding:32px 16px;">
          <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:600px;background-color:#ffffff;border:1px solid #e4ede1;border-radius:18px;overflow:hidden;">
            <tr>
              <td style="padding:22px 30px;background-color:#f3f6ef;border-bottom:1px solid #e4ede1;">
                <img src="cid:verdia-email-logo" alt="Verdia" width="160" style="display:block;width:160px;max-width:100%;height:auto;border:0;">
                <span style="display:block;margin-top:8px;color:#58715f;font-size:12px;line-height:18px;">Tus finanzas, más simples</span>
              </td>
            </tr>
            <tr>
              <td style="padding:34px 30px 30px;">
                <p style="margin:0 0 9px;color:#58715f;font-size:15px;line-height:23px;">${greeting}</p>
                <h1 style="margin:0 0 18px;color:#26342b;font-size:26px;line-height:32px;letter-spacing:-0.5px;">${title}</h1>
                <div style="margin:0 0 25px;color:#4e6255;font-size:16px;line-height:25px;">${body}</div>
                <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 24px;">
                  <tr>
                    <td align="center" style="border-radius:10px;background-color:#285e45;">
                      <a href="${actionUrl}" style="display:inline-block;padding:14px 22px;border:1px solid #285e45;border-radius:10px;color:#ffffff;font-size:15px;font-weight:700;line-height:20px;text-decoration:none;">${actionLabel}</a>
                    </td>
                  </tr>
                </table>
                <div style="padding:14px 16px;border:1px solid #e4ede1;border-left:4px solid #a9d29a;border-radius:8px;background-color:#f7f9f5;color:#58715f;font-size:13px;line-height:20px;">${note}</div>
              </td>
            </tr>
            <tr>
              <td style="padding:18px 30px;border-top:1px solid #e4ede1;color:#718176;font-size:12px;line-height:18px;">
                <strong style="color:#285e45;">Verdia</strong><br>
                Tus finanzas, más simples e inteligentes.
              </td>
            </tr>
          </table>
          <p style="margin:14px 0 0;color:#839187;font-size:11px;line-height:17px;text-align:center;">Este mensaje fue enviado automáticamente por Verdia.</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function messageFor(event, payload) {
  const name = escapeHtml(payload.name || '');
  const greeting = name ? `Hola, ${name}:` : 'Hola:';
  if (event === 'welcome') return {
    to: payload.email,
    subject: 'Te damos la bienvenida a Verdia',
    text: `${greeting}\n\n¡Qué gusto tenerte en Verdia! Soy Vera, tu asistente financiera. Aquí puedes organizar tus cuentas, revisar movimientos y avanzar con tus metas.\n\nCuando quieras, entra. Te acompaño paso a paso: ${payload.appUrl}`,
    html: brandedEmail({
      preheader: 'Tu espacio para organizar cuentas, movimientos y metas ya está listo.',
      greeting,
      title: '¡Te damos la bienvenida!',
      body: '<p style="margin:0 0 12px;">¡Qué gusto tenerte en Verdia! Soy Vera, tu asistente financiera. Aquí puedes organizar tus cuentas, revisar movimientos y avanzar con tus metas.</p><p style="margin:0;">Cuando quieras, entra. Te acompaño paso a paso.</p>',
      actionLabel: 'Ir a Verdia',
      actionUrl: escapeHtml(payload.appUrl),
      note: 'Puedes volver a Verdia cuando quieras para revisar y actualizar tu información financiera.',
    }),
  };
  if (event === 'passwordReset') return {
    to: payload.email,
    subject: 'Restablece tu contraseña de Verdia',
    text: `${greeting}\n\nSoy Vera, tu asistente de Verdia. Recibí una solicitud para cambiar la contraseña de tu cuenta. Puedes elegir una nueva aquí: ${payload.resetUrl}\n\nEl enlace vence en 30 minutos y solo se puede usar una vez. Si no solicitaste este cambio, ignora este correo. Tu contraseña no cambiará.`,
    html: brandedEmail({
      preheader: 'Usa el enlace seguro para crear una contraseña nueva para tu cuenta.',
      greeting,
      title: 'Restablece tu contraseña',
      body: '<p style="margin:0;">Soy Vera, tu asistente de Verdia. Recibí una solicitud para cambiar la contraseña de tu cuenta. Toca el botón y podrás elegir una nueva.</p>',
      actionLabel: 'Restablecer contraseña',
      actionUrl: escapeHtml(payload.resetUrl),
      note: '<strong>El enlace vence en 30 minutos y solo se puede usar una vez.</strong><br>Si no solicitaste este cambio, ignora este correo. Tu contraseña no cambiará.',
    }),
  };
  if (event === 'monthlyReport') return {
    to: payload.email,
    subject: `Tu resumen de Verdia está listo · ${escapeHtml(payload.period)}`,
    text: `${greeting}\n\nSoy Vera, y ya tengo listo tu resumen financiero de ${payload.period}. Entra para revisarlo con calma: ${payload.reportUrl}`,
    html: brandedEmail({
      preheader: `Tu resumen financiero de ${escapeHtml(payload.period)} ya está disponible.`,
      greeting,
      title: 'Tu resumen está listo',
      body: `<p style="margin:0;">Soy Vera, y ya tengo listo tu resumen financiero de <strong style="color:#285e45;">${escapeHtml(payload.period)}</strong>. Entra para revisarlo con calma.</p>`,
      actionLabel: `Ver resumen de ${escapeHtml(payload.period)}`,
      actionUrl: escapeHtml(payload.reportUrl),
      note: 'Entra a Verdia para consultar tus cifras y revisar los movimientos incluidos en el periodo.',
    }),
  };
  throw new Error('Evento de correo transaccional no reconocido.');
}

export function renderTransactionalEmailPreview(event, payload) {
  return messageFor(event, payload).html;
}

function wrapBase64Buffer(value) {
  const encoded = value.toString('base64');
  return encoded.match(/.{1,76}/g)?.join('\r\n') || '';
}

function safeHeader(value) {
  return String(value || '').replace(/[\r\n]/g, ' ').trim();
}

function encodeRawMessage(message) {
  const alternativeBoundary = `verdia_alt_${randomUUID()}`;
  const relatedBoundary = `verdia_related_${randomUUID()}`;
  const sender = safeHeader(env.GMAIL_SENDER_EMAIL);
  const recipient = safeHeader(message.to);
  const subject = `=?UTF-8?B?${Buffer.from(message.subject, 'utf8').toString('base64')}?=`;
  const mime = [
    `From: Vera de Verdia <${sender}>`,
    `To: ${recipient}`,
    `Subject: ${subject}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/related; boundary="${relatedBoundary}"; type="multipart/alternative"`,
    '',
    `--${relatedBoundary}`,
    `Content-Type: multipart/alternative; boundary="${alternativeBoundary}"`,
    '',
    `--${alternativeBoundary}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    wrapBase64Buffer(Buffer.from(message.text, 'utf8')),
    `--${alternativeBoundary}`,
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    wrapBase64Buffer(Buffer.from(message.html, 'utf8')),
    `--${alternativeBoundary}--`,
    `--${relatedBoundary}`,
    'Content-Type: image/png; name="verdia-email-logo.png"',
    'Content-Transfer-Encoding: base64',
    'Content-ID: <verdia-email-logo>',
    'Content-Disposition: inline; filename="verdia-email-logo.png"',
    '',
    wrapBase64Buffer(brandLogo),
    `--${relatedBoundary}--`,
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
