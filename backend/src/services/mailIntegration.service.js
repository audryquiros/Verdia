import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { google } from 'googleapis';
import { Op } from 'sequelize';
import { env } from '../config/env.js';
import { DATA_RETENTION, retentionCutoff } from '../config/dataRetention.js';
import { sendConversationMessage } from './vera/conversation.service.js';

const providers = { google: { key: 'GMAIL', label: 'Gmail' }, outlook: { key: 'OUTLOOK', label: 'Outlook' } };
const activeMailMessages = new Set();
const MAX_EMAIL_ANALYSES_PER_DAY = 30;
const MAX_EMAIL_ANALYSES_PER_SCAN = 10;
const BUSINESS_TIME_ZONE = 'America/Costa_Rica';

function currentMonthStartInCostaRica(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: BUSINESS_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(now);
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  // Costa Rica uses UTC−06:00 year-round; anchor the cutoff at local midnight.
  return new Date(`${year}-${month}-01T00:00:00-06:00`);
}

function emailMessageKey(row, messageId) {
  return createHash('sha256').update(`${row.usuario_id}:${row.proveedor}:${messageId}`).digest('hex');
}

async function alreadyAnalyzedEmail(db, row, messageId) {
  return Boolean(await db.FuenteMensaje.findOne({
    where: { clave_idempotencia: emailMessageKey(row, messageId) },
    attributes: ['id'], raw: true,
  }));
}

async function enforceEmailDailyLimit(db, userId) {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const used = await db.FuenteMensaje.count({ where: { usuario_id: userId, tipo: 'EMAIL', createdAt: { [Op.gte]: since } } });
  if (used >= MAX_EMAIL_ANALYSES_PER_DAY) fail('Vera alcanzó el límite de 30 avisos analizados en las últimas 24 horas. Los revisará de nuevo cuando se libere espacio.', 429);
  return MAX_EMAIL_ANALYSES_PER_DAY - used;
}

function fail(message, status = 400) { throw Object.assign(new Error(message), { status, expose: true }); }
function handleGoogleMailError(error) {
  const message = String(error?.message || '');
  if (/Mail service not enabled/i.test(message)) {
    fail('Google aceptó la cuenta, pero no tiene activo el servicio Gmail para ese usuario. Abre mail.google.com con la misma cuenta y confirma que tenga un buzón. Si es una cuenta de Google Workspace, su administrador debe habilitar Gmail y asignar una licencia. Si Gmail sí abre, revisa que Gmail API esté habilitada en el mismo proyecto del OAuth Client ID.', 400);
  }
  if (/invalid_grant|invalid credentials/i.test(message)) {
    fail('La autorización de Gmail venció. Desconecta la cuenta y vuelve a vincularla.', 401);
  }
  if (Number(error?.code) === 403 || /insufficient.*permission|accessNotConfigured/i.test(message)) {
    fail('Google no permitió leer Gmail. Verifica que Gmail API esté habilitada y vuelve a vincular la cuenta.', 403);
  }
  if (error?.status) throw error;
  throw error;
}
function providerConfig(provider) {
  const config = providers[String(provider || '').toLowerCase()];
  if (!config) fail('Proveedor de correo no válido.');
  return config;
}
function requireSecret(value, message) { if (!value) fail(message, 503); return value; }
function cryptoKey() {
  if (!/^[a-f\d]{64}$/i.test(env.MAIL_TOKEN_ENCRYPTION_KEY)) fail('La conexión de correo necesita una clave de cifrado configurada en el servidor.', 503);
  return Buffer.from(env.MAIL_TOKEN_ENCRYPTION_KEY, 'hex');
}
function encryptTokens(tokens) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', cryptoKey(), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(tokens), 'utf8'), cipher.final()]);
  return { tokens_cifrados: encrypted, iv: iv.toString('hex'), auth_tag: cipher.getAuthTag().toString('hex') };
}
function decryptTokens(integration) {
  const decipher = createDecipheriv('aes-256-gcm', cryptoKey(), Buffer.from(integration.iv, 'hex'));
  decipher.setAuthTag(Buffer.from(integration.auth_tag, 'hex'));
  const value = Buffer.concat([decipher.update(integration.tokens_cifrados), decipher.final()]).toString('utf8');
  return JSON.parse(value);
}
function clientConfig() {
  return {
    clientId: requireSecret(env.GOOGLE_MAIL_CLIENT_ID, 'Gmail aún no está configurado. Configura las credenciales OAuth de Gmail en el servidor.'),
    clientSecret: requireSecret(env.GOOGLE_MAIL_CLIENT_SECRET, 'Gmail aún no está configurado. Configura las credenciales OAuth de Gmail en el servidor.'),
    redirectUri: env.GOOGLE_MAIL_REDIRECT_URI,
  };
}
function microsoftConfig() {
  return {
    clientId: requireSecret(env.MICROSOFT_MAIL_CLIENT_ID, 'Outlook aún no está configurado. Configura la aplicación de Microsoft en el servidor.'),
    clientSecret: requireSecret(env.MICROSOFT_MAIL_CLIENT_SECRET, 'Outlook aún no está configurado. Configura la aplicación de Microsoft en el servidor.'),
    redirectUri: env.MICROSOFT_MAIL_REDIRECT_URI,
  };
}
function stateSecret() { return requireSecret(env.MAIL_OAUTH_STATE_SECRET, 'La conexión de correo aún no está configurada en el servidor.'); }
function signState(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = createHmac('sha256', stateSecret()).update(body).digest('base64url');
  return `${body}.${signature}`;
}
function verifyState(value) {
  const [body, signature] = String(value || '').split('.');
  if (!body || !signature) fail('No se pudo validar la autorización del correo.', 400);
  const expected = createHmac('sha256', stateSecret()).update(body).digest();
  let received;
  try { received = Buffer.from(signature, 'base64url'); } catch { fail('No se pudo validar la autorización del correo.', 400); }
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) fail('No se pudo validar la autorización del correo.', 400);
  let payload;
  try { payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); } catch { fail('La autorización del correo venció. Inténtalo de nuevo.', 400); }
  if (!payload.userId || !providers[payload.provider] || payload.exp < Date.now()) fail('La autorización del correo venció. Inténtalo de nuevo.', 400);
  return payload;
}
function googleOAuthClient() {
  const config = clientConfig();
  return new google.auth.OAuth2(config.clientId, config.clientSecret, config.redirectUri);
}
function publicIntegration(row) {
  return {
    provider: row.proveedor === 'OUTLOOK' ? 'outlook' : 'google',
    email: row.correo,
    allowedSenders: Array.isArray(row.remitentes_permitidos) ? row.remitentes_permitidos : [],
    lastAnalyzedAt: row.ultimo_analisis_at,
  };
}

export async function listEmailIntegrations(userId, db) {
  const rows = await db.IntegracionCorreo.findAll({ where: { usuario_id: userId }, order: [['proveedor', 'ASC']] });
  return { connections: rows.map(publicIntegration) };
}

export function createEmailAuthorization(provider, userId) {
  const config = providerConfig(provider);
  cryptoKey();
  stateSecret();
  const nonce = randomBytes(18).toString('base64url');
  const state = signState({ userId: String(userId), provider: String(provider).toLowerCase(), nonce, exp: Date.now() + 10 * 60 * 1000 });
  let url;
  if (provider === 'google') {
    const client = googleOAuthClient();
    url = client.generateAuthUrl({ access_type: 'offline', prompt: 'consent', include_granted_scopes: true, scope: ['https://www.googleapis.com/auth/gmail.readonly', 'https://www.googleapis.com/auth/userinfo.email'], state });
  } else {
    const config = microsoftConfig();
    const params = new URLSearchParams({ client_id: config.clientId, response_type: 'code', redirect_uri: config.redirectUri, response_mode: 'query', scope: 'openid profile email offline_access User.Read Mail.Read', state, prompt: 'select_account' });
    url = `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?${params}`;
  }
  return { url, provider: config.key };
}

async function exchangeCode(provider, code) {
  if (provider === 'outlook') {
    const config = microsoftConfig();
    const body = new URLSearchParams({ client_id: config.clientId, client_secret: config.clientSecret, code, redirect_uri: config.redirectUri, grant_type: 'authorization_code', scope: 'openid profile email offline_access User.Read Mail.Read' });
    const response = await fetch('https://login.microsoftonline.com/common/oauth2/v2.0/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body });
    const tokens = await response.json();
    if (!response.ok) fail(tokens.error_description || 'Microsoft no pudo autorizar la lectura del correo. Revisa los tipos de cuenta y permisos de la aplicación.', response.status === 400 ? 400 : 502);
    if (!tokens.refresh_token) fail('Microsoft no entregó permiso para mantener la conexión. Desconecta el acceso de Verdia en tu cuenta Microsoft y vuelve a conectar.', 400);
    const profileResponse = await fetch('https://graph.microsoft.com/v1.0/me?$select=mail,userPrincipalName', { headers: { authorization: `Bearer ${tokens.access_token}` } });
    const profile = await profileResponse.json();
    if (!profileResponse.ok) fail(profile.error?.message || 'Microsoft no devolvió el correo autorizado.', 502);
    const email = profile.mail || profile.userPrincipalName;
    if (!email) fail('Microsoft no devolvió una dirección de correo para esta cuenta.', 400);
    return { email, tokens: { ...tokens, expires_at: Date.now() + Number(tokens.expires_in || 3600) * 1000 } };
  }
  const client = googleOAuthClient();
  const { tokens } = await client.getToken(code);
  if (!tokens.refresh_token) fail('Google no entregó permiso para mantener la conexión. Revoca el permiso de Verdia en Google y vuelve a conectar.', 400);
  client.setCredentials(tokens);
  const profile = await google.oauth2({ auth: client, version: 'v2' }).userinfo.get();
  if (!profile.data.email) fail('Google no devolvió el correo autorizado.', 400);
  try {
    await google.gmail({ version: 'v1', auth: client }).users.getProfile({ userId: 'me' });
  } catch (error) { handleGoogleMailError(error); }
  return { email: profile.data.email, tokens };
}

export async function finishEmailAuthorization({ state, code, error, db }) {
  if (error) fail('Cancelaste la autorización del correo.', 400);
  const payload = verifyState(state);
  if (!code) fail('El proveedor no devolvió el permiso solicitado.', 400);
  const { email, tokens } = await exchangeCode(payload.provider, code);
  const provider = providers[payload.provider];
  await db.IntegracionCorreo.upsert({
    usuario_id: payload.userId,
    proveedor: provider.key,
    correo: email,
    ...encryptTokens(tokens),
    remitentes_permitidos: [],
    mensajes_procesados: [],
    ultimo_analisis_at: null,
  });
  return { provider: payload.provider, email };
}

export async function removeEmailIntegration({ userId, provider, db }) {
  const config = providerConfig(provider);
  const count = await db.IntegracionCorreo.destroy({ where: { usuario_id: userId, proveedor: config.key } });
  return { disconnected: count > 0 };
}

function normalizeSenders(value) {
  if (!Array.isArray(value)) fail('Indica remitentes bancarios válidos.');
  const senders = [...new Set(value.map((item) => String(item).trim().toLowerCase()).filter(Boolean))];
  if (senders.length > 30) fail('Puedes autorizar hasta 30 remitentes.');
  if (senders.some((item) => !/^(?:[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}|@[a-z0-9.-]+\.[a-z]{2,})$/.test(item))) fail('Usa correos completos o dominios, por ejemplo avisos@banco.cr o @banco.cr.');
  return senders;
}

export async function saveAllowedSenders({ userId, provider, senders, db }) {
  const config = providerConfig(provider);
  const row = await db.IntegracionCorreo.findOne({ where: { usuario_id: userId, proveedor: config.key } });
  if (!row) fail('Conecta primero tu cuenta de correo.');
  await row.update({ remitentes_permitidos: normalizeSenders(senders) });
  return { allowedSenders: row.remitentes_permitidos };
}

async function getAccessToken(row) {
  const tokens = decryptTokens(row);
  if (row.proveedor === 'OUTLOOK') {
    if (tokens.access_token && Number(tokens.expires_at || 0) > Date.now() + 60_000) return tokens.access_token;
    const config = microsoftConfig();
    const body = new URLSearchParams({ client_id: config.clientId, client_secret: config.clientSecret, refresh_token: tokens.refresh_token, grant_type: 'refresh_token', scope: 'openid profile email offline_access User.Read Mail.Read' });
    const response = await fetch('https://login.microsoftonline.com/common/oauth2/v2.0/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body });
    const refreshed = await response.json();
    if (!response.ok) fail('La conexión con Outlook venció. Desconéctala y vuelve a autorizarla.', 401);
    const next = { ...tokens, ...refreshed, expires_at: Date.now() + Number(refreshed.expires_in || 3600) * 1000, refresh_token: refreshed.refresh_token || tokens.refresh_token };
    await row.update(encryptTokens(next));
    return next.access_token;
  }
  const client = googleOAuthClient();
  client.setCredentials(tokens);
  if (!tokens.access_token || Number(tokens.expiry_date || 0) < Date.now() + 60_000) {
    let refreshed;
    try { refreshed = (await client.refreshAccessToken()).credentials; }
    catch { fail('La conexión con Gmail venció. Desconéctala y vuelve a autorizarla.', 401); }
    const next = { ...tokens, ...refreshed, refresh_token: refreshed.refresh_token || tokens.refresh_token };
    await row.update(encryptTokens(next));
    return next.access_token;
  }
  return tokens.access_token;
}

function gmailHeader(message, name) { return message.payload?.headers?.find((header) => header.name.toLowerCase() === name.toLowerCase())?.value || ''; }
function gmailSender(message) {
  const raw = gmailHeader(message, 'from');
  const match = raw.match(/<([^>]+)>/);
  return (match?.[1] || raw).trim().toLowerCase();
}
function senderAllowed(sender, allowlist) {
  const address = String(sender || '').toLowerCase();
  return allowlist.some((allowed) => allowed.startsWith('@') ? address.endsWith(allowed) : address === allowed);
}
function decodeBase64(value = '') { return Buffer.from(value.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'); }
function gmailText(payload) {
  const parts = [payload, ...(payload.parts || [])];
  const queue = [...parts];
  while (queue.length) {
    const part = queue.shift();
    if (part.mimeType === 'text/plain' && part.body?.data) return decodeBase64(part.body.data);
    queue.push(...(part.parts || []));
  }
  const html = parts.find((part) => part.mimeType === 'text/html' && part.body?.data);
  return html ? decodeBase64(html.body.data).replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ') : '';
}
async function fetchGmailMessages(accessToken, allowlist) {
  const client = googleOAuthClient();
  client.setCredentials({ access_token: accessToken });
  const gmail = google.gmail({ version: 'v1', auth: client });
  // Busca en todo el correo normal (incluye archivados), pero deja fuera Spam y Papelera.
  const monthStart = Math.floor(currentMonthStartInCostaRica().getTime() / 1000);
  const query = `after:${monthStart} {${allowlist.map((sender) => `from:${sender.startsWith('@') ? sender.slice(1) : sender}`).join(' ')}}`;
  try {
    const listedMessages = [];
    let pageToken;
    do {
      const listed = await gmail.users.messages.list({ userId: 'me', q: query, maxResults: 100, ...(pageToken ? { pageToken } : {}) });
      listedMessages.push(...(listed.data.messages || []));
      pageToken = listed.data.nextPageToken;
    } while (pageToken);

    const messages = [];
    for (let index = 0; index < listedMessages.length; index += 20) {
      const batch = await Promise.all(listedMessages.slice(index, index + 20).map(async ({ id }) => {
        const result = await gmail.users.messages.get({ userId: 'me', id, format: 'metadata', metadataHeaders: ['From', 'Subject', 'Date'] });
        const message = result.data;
        const sender = gmailSender(message);
        if (!senderAllowed(sender, allowlist)) return null;
        const receivedAt = message.internalDate ? new Date(Number(message.internalDate)).toISOString() : gmailHeader(message, 'date');
        return { id, sender, subject: gmailHeader(message, 'subject') || '(Sin asunto)', date: receivedAt, snippet: message.snippet || '' };
      }));
      messages.push(...batch.filter(Boolean));
    }
    return messages;
  } catch (error) { handleGoogleMailError(error); }
}

function outlookSender(message) { return String(message.from?.emailAddress?.address || '').trim().toLowerCase(); }
function htmlToText(value = '') { return value.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim(); }
async function graphRequest(accessToken, url) {
  const response = await fetch(url, { headers: { authorization: `Bearer ${accessToken}`, accept: 'application/json' } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data.error?.message || 'Microsoft Graph no pudo consultar el buzón.';
    if (response.status === 401 || response.status === 403) fail(`${message} Confirma que la aplicación tenga el permiso delegado Mail.Read y vuelve a autorizar Outlook.`, response.status);
    fail(message, response.status >= 500 ? 502 : response.status);
  }
  return data;
}
async function fetchOutlookMessages(accessToken, allowlist) {
  const since = currentMonthStartInCostaRica().toISOString();
  const query = new URLSearchParams({ '$select': 'id,from,subject,receivedDateTime', '$filter': `receivedDateTime ge ${since}`, '$orderby': 'receivedDateTime desc', '$top': '100' });
  let nextUrl = `https://graph.microsoft.com/v1.0/me/mailFolders/inbox/messages?${query}`;
  const listedMessages = [];
  while (nextUrl) {
    const listed = await graphRequest(accessToken, nextUrl);
    listedMessages.push(...(listed.value || []));
    nextUrl = listed['@odata.nextLink'] || null;
  }
  return listedMessages.filter((message) => senderAllowed(outlookSender(message), allowlist)).map((message) => ({ id: message.id, sender: outlookSender(message), subject: message.subject || '(Sin asunto)', date: message.receivedDateTime, snippet: '' }));
}
async function fetchOutlookSnippet(accessToken, id) {
  const message = await graphRequest(accessToken, `https://graph.microsoft.com/v1.0/me/messages/${encodeURIComponent(id)}?$select=bodyPreview`);
  return message.bodyPreview || '';
}
async function fetchSelectedOutlookMessageBody(accessToken, id) {
  const message = await graphRequest(accessToken, `https://graph.microsoft.com/v1.0/me/messages/${encodeURIComponent(id)}?$select=id,from,subject,receivedDateTime,body`);
  const value = message.body?.content || '';
  return { sender: outlookSender(message), subject: message.subject || '(Sin asunto)', date: message.receivedDateTime, text: message.body?.contentType === 'html' ? htmlToText(value) : value };
}
async function fetchProviderMessages(row, accessToken, allowlist) {
  return row.proveedor === 'OUTLOOK' ? fetchOutlookMessages(accessToken, allowlist) : fetchGmailMessages(accessToken, allowlist);
}
async function fetchProviderMessageBody(row, accessToken, id) {
  return row.proveedor === 'OUTLOOK' ? fetchSelectedOutlookMessageBody(accessToken, id) : fetchSelectedMessageBody(accessToken, id);
}

async function fetchSelectedMessageBody(accessToken, id) {
  const client = googleOAuthClient();
  client.setCredentials({ access_token: accessToken });
  try {
    const result = await google.gmail({ version: 'v1', auth: client }).users.messages.get({ userId: 'me', id, format: 'full' });
    const message = result.data;
    return { sender: gmailSender(message), subject: gmailHeader(message, 'subject') || '(Sin asunto)', date: gmailHeader(message, 'date'), text: gmailText(message.payload) };
  } catch (error) { handleGoogleMailError(error); }
}

async function integrationFor(userId, provider, db) {
  const config = providerConfig(provider);
  const row = await db.IntegracionCorreo.findOne({ where: { usuario_id: userId, proveedor: config.key } });
  if (!row) fail('Conecta primero tu cuenta de correo.', 404);
  return row;
}
async function bankMessages(row, db) {
  const allowed = Array.isArray(row.remitentes_permitidos) ? row.remitentes_permitidos : [];
  if (!allowed.length) fail('Agrega primero los remitentes de tus bancos para proteger tu privacidad.');
  const token = await getAccessToken(row);
  const messages = await fetchProviderMessages(row, token, allowed);
  const processed = new Set((Array.isArray(row.mensajes_procesados) ? row.mensajes_procesados : [])
    .map((item) => typeof item === 'string' ? item : item?.id).filter(Boolean));
  const candidates = messages.filter((message) => !processed.has(message.id));
  if (!candidates.length) return [];
  const keys = candidates.map((message) => emailMessageKey(row, message.id));
  const analyzedRows = await db.FuenteMensaje.findAll({
    where: { clave_idempotencia: { [Op.in]: keys } },
    attributes: ['clave_idempotencia'],
    raw: true,
  });
  const analyzed = new Set(analyzedRows.map((item) => item.clave_idempotencia));
  return candidates.filter((message, index) => !analyzed.has(keys[index]));
}

function oldestFirst(messages) {
  return [...messages].sort((left, right) => {
    const leftDate = Date.parse(left.date || '');
    const rightDate = Date.parse(right.date || '');
    return (Number.isFinite(leftDate) ? leftDate : 0) - (Number.isFinite(rightDate) ? rightDate : 0);
  });
}

function addProcessedMessage(row, messageId, now = new Date()) {
  const cutoff = retentionCutoff(now, { days: DATA_RETENTION.emailProcessedDays });
  const previous = Array.isArray(row.mensajes_procesados) ? row.mensajes_procesados : [];
  const byId = new Map();
  for (const item of previous) {
    const id = typeof item === 'string' ? item : item?.id;
    if (!id || byId.has(id)) continue;
    const processedAt = typeof item === 'string' ? row.updatedAt || now : item.processedAt || row.updatedAt || now;
    if (new Date(processedAt) > cutoff) byId.set(id, { id, processedAt: new Date(processedAt).toISOString() });
  }
  byId.set(String(messageId), { id: String(messageId), processedAt: now.toISOString() });
  row.mensajes_procesados = [...byId.values()].slice(-500);
}

export async function listBankMessages({ userId, provider, db }) {
  const row = await integrationFor(userId, provider, db);
  const messages = oldestFirst(await bankMessages(row, db)).slice(0, 100);
  if (row.proveedor === 'OUTLOOK' && messages.length) {
    const accessToken = await getAccessToken(row);
    for (let index = 0; index < messages.length; index += 20) {
      const batch = await Promise.all(messages.slice(index, index + 20).map(async (message) => ({
        ...message,
        snippet: await fetchOutlookSnippet(accessToken, message.id),
      })));
      messages.splice(index, batch.length, ...batch);
    }
  }
  return { messages: messages.map(({ id, sender, subject, date, snippet }) => ({ id, sender, subject, date, snippet })) };
}

export async function analyzeBankMessage({ userId, provider, messageId, db }) {
  const row = await integrationFor(userId, provider, db);
  const key = emailMessageKey(row, messageId);
  if (activeMailMessages.has(key)) fail('Vera ya está revisando este aviso.', 409);
  activeMailMessages.add(key);
  try {
    if (await alreadyAnalyzedEmail(db, row, messageId)) fail('Este aviso ya fue analizado.', 409);
    await enforceEmailDailyLimit(db, userId);
    const messages = await bankMessages(row, db);
    const selected = messages.find((message) => message.id === messageId);
    if (!selected) fail('El correo ya fue analizado o no coincide con un remitente bancario autorizado.', 404);
    const accessToken = await getAccessToken(row);
    const content = await fetchProviderMessageBody(row, accessToken, messageId);
    if (!senderAllowed(content.sender, row.remitentes_permitidos || [])) fail('El remitente ya no está autorizado para analizarse.', 403);
    const body = String(content.text || '').replace(/\u0000/g, '').trim().slice(0, 30_000);
    if (!body) fail('Este correo no contiene texto que Vera pueda analizar.', 422);
    const readableEmail = `Aviso bancario revisado por Vera\nRemitente: ${content.sender}\nAsunto: ${content.subject}\nFecha: ${content.date || 'No disponible'}\n\n${body.slice(0, 1200)}${body.length > 1200 ? '\n… (fragmento del correo)' : ''}`;
    const analysis = await sendConversationMessage(db, {
      userId,
      message: `Analiza este aviso bancario sin adivinar datos. Si informa un traspaso claramente entre cuentas propias, identifica si es entrada o salida y copia el identificador literal de la cuenta; no trates un pago SINPE a otra persona como transferencia entre cuentas. Si contiene una sola transacción ordinaria, solo prepara borrador cuando monto, moneda y fecha sean explícitos. Ante dudas, no propongas. Remitente: ${content.sender}. Asunto: ${content.subject}. Fecha de recepción: ${content.date || 'no indicada'}.`,
      attachment: { fileName: `correo-bancario-${provider}.txt`, mimeType: 'text/plain', contentBase64: Buffer.from(body, 'utf8').toString('base64') },
      emailSource: { idempotencyKey: key, provider: row.proveedor, sender: content.sender, subject: content.subject, receivedAt: content.date },
      displayMessage: readableEmail,
      displayRole: 'SISTEMA',
    });
    addProcessedMessage(row, messageId);
    await row.update({ mensajes_procesados: row.mensajes_procesados, ultimo_analisis_at: new Date() });
    return analysis;
  } finally {
    activeMailMessages.delete(key);
  }
}

// El proceso periódico procesa solo mensajes aún no vistos y mantiene el estado
// por integración para no volver a generar propuestas del mismo correo.
export async function processNewBankMessages({ row, db, limit = 5 }) {
  const userId = row.usuario_id;
  const dailyRemaining = await enforceEmailDailyLimit(db, userId).catch((error) => {
    if (error.status === 429) return 0;
    throw error;
  });
  if (!dailyRemaining) return { found: 0, processed: 0, proposals: 0, failed: 1, error: 'Vera alcanzó el límite de 30 avisos analizados en las últimas 24 horas.' };
  const messages = oldestFirst(await bankMessages(row, db));
  if (!messages.length) return { found: 0, processed: 0, proposals: 0, failed: 0, error: null };

  const accessToken = await getAccessToken(row);
  const maxProcessed = Math.max(1, Math.min(Number(limit) || MAX_EMAIL_ANALYSES_PER_SCAN, MAX_EMAIL_ANALYSES_PER_SCAN, dailyRemaining));
  let processed = 0;
  let proposals = 0;
  let failed = 0;
  let safeError = null;
  for (const message of messages) {
    if (processed >= maxProcessed) break;
    const idempotencyKey = emailMessageKey(row, message.id);
    if (activeMailMessages.has(idempotencyKey)) continue;
    activeMailMessages.add(idempotencyKey);
    try {
      if (await alreadyAnalyzedEmail(db, row, message.id)) continue;
      const content = await fetchProviderMessageBody(row, accessToken, message.id);
      if (!senderAllowed(content.sender, row.remitentes_permitidos || [])) {
        addProcessedMessage(row, message.id);
        await row.save();
        continue;
      }
      const body = String(content.text || '').replace(/\u0000/g, '').trim().slice(0, 30_000);
      let result = null;
      if (body) {
        const readableEmail = `Aviso bancario revisado por Vera\nRemitente: ${content.sender}\nAsunto: ${content.subject}\nFecha: ${content.date || 'No disponible'}\n\n${body.slice(0, 1200)}${body.length > 1200 ? '\n… (fragmento del correo)' : ''}`;
        result = await sendConversationMessage(db, {
          userId,
          message: `Analiza este aviso bancario sin adivinar datos. Si informa un traspaso claramente entre cuentas propias, identifica si es entrada o salida y copia el identificador literal de la cuenta; no trates un pago SINPE a otra persona como transferencia entre cuentas. Si contiene una sola transacción ordinaria, solo prepara borrador cuando monto, moneda y fecha sean explícitos. Ante dudas, no propongas. Remitente: ${content.sender}. Asunto: ${content.subject}. Fecha de recepción: ${content.date || 'no indicada'}.`,
          attachment: { fileName: `correo-bancario-${row.proveedor.toLowerCase()}.txt`, mimeType: 'text/plain', contentBase64: Buffer.from(body, 'utf8').toString('base64') },
          emailSource: { idempotencyKey, provider: row.proveedor, sender: content.sender, subject: content.subject, receivedAt: content.date },
          displayMessage: readableEmail,
          displayRole: 'SISTEMA',
        });
      }
      addProcessedMessage(row, message.id);
      row.ultimo_analisis_at = new Date();
      await row.save();
      processed += 1;
      if (result?.proposal) proposals += 1;
    } catch (error) {
      console.warn(`No se pudo analizar un aviso de ${row.proveedor} para usuario ${userId}: ${error.message}`);
      failed += 1;
      if (!safeError) safeError = error.status ? error.message : 'Ocurrió un problema temporal al leer o analizar uno de los avisos.';
    } finally {
      activeMailMessages.delete(idempotencyKey);
    }
  }
  return { found: messages.length, processed, proposals, failed, error: safeError };
}

export async function scanAndProcessBankMessages({ userId, provider, db, limit = MAX_EMAIL_ANALYSES_PER_SCAN }) {
  const row = await integrationFor(userId, provider, db);
  return processNewBankMessages({ row, db, limit });
}
