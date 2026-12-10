import crypto from 'node:crypto';
import { Op } from 'sequelize';
import { env } from '../config/env.js';
import { hashSessionToken } from '../utils/password.js';
import { createSessionToken } from '../utils/sessionJwt.js';
import { getSessionUser } from './auth.service.js';
import { CURRENT_TERMS_VERSION } from '../config/legalTerms.js';
import { CURRENT_PRIVACY_NOTICE_VERSION } from '../config/legalPrivacy.js';
import { consumePendingSecurityNotice, isPermanentlyBlockedEmail } from './technicalTerms.service.js';

const providers = {
  google: {
    key: 'GOOGLE',
    clientId: () => env.GOOGLE_AUTH_CLIENT_ID,
    clientSecret: () => env.GOOGLE_AUTH_CLIENT_SECRET,
    redirectUri: () => env.GOOGLE_AUTH_REDIRECT_URI,
    authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenEndpoint: 'https://oauth2.googleapis.com/token',
    jwksEndpoint: 'https://www.googleapis.com/oauth2/v3/certs',
    scope: 'openid email profile',
  },
  microsoft: {
    key: 'MICROSOFT',
    clientId: () => env.MICROSOFT_AUTH_CLIENT_ID,
    clientSecret: () => env.MICROSOFT_AUTH_CLIENT_SECRET,
    redirectUri: () => env.MICROSOFT_AUTH_REDIRECT_URI,
    authority: () => /^[a-zA-Z0-9.-]+$/.test(env.MICROSOFT_AUTHORITY) ? env.MICROSOFT_AUTHORITY : 'common',
    authorizationEndpoint: () => `https://login.microsoftonline.com/${/^[a-zA-Z0-9.-]+$/.test(env.MICROSOFT_AUTHORITY) ? env.MICROSOFT_AUTHORITY : 'common'}/oauth2/v2.0/authorize`,
    tokenEndpoint: () => `https://login.microsoftonline.com/${/^[a-zA-Z0-9.-]+$/.test(env.MICROSOFT_AUTHORITY) ? env.MICROSOFT_AUTHORITY : 'common'}/oauth2/v2.0/token`,
    jwksEndpoint: 'https://login.microsoftonline.com/common/discovery/v2.0/keys',
    scope: 'openid profile email User.Read',
  },
};

const jwksCaches = new Map();

function fail(message, status = 400) {
  throw Object.assign(new Error(message), { status });
}

function oauthSecret() {
  if (!env.OAUTH_STATE_SECRET || Buffer.byteLength(env.OAUTH_STATE_SECRET) < 32) {
    fail('El acceso con proveedores aún no está configurado en el servidor.', 503);
  }
  return env.OAUTH_STATE_SECRET;
}

function providerConfig(providerName) {
  const provider = providers[providerName];
  if (!provider) fail('Proveedor de acceso no válido.');
  const clientId = provider.clientId();
  const clientSecret = provider.clientSecret();
  const redirectUri = provider.redirectUri();
  if (!clientId || !clientSecret || !redirectUri) fail('El acceso con este proveedor aún no está configurado.', 503);
  return { provider, clientId, clientSecret, redirectUri };
}

function sign(value) {
  return crypto.createHmac('sha256', oauthSecret()).update(value).digest('base64url');
}

function registrationTicketKey() {
  return crypto.createHash('sha256').update(`Verdia OAuth signup ticket v1:${oauthSecret()}`).digest();
}

function createRegistrationTicket(providerKey, profile) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', registrationTicketKey(), iv);
  const payload = Buffer.from(JSON.stringify({ providerKey, profile, issuedAt: Date.now(), expiresAt: Date.now() + 10 * 60 * 1000 }));
  const encrypted = Buffer.concat([cipher.update(payload), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64url');
}

function readRegistrationTicket(ticket) {
  try {
    const packed = Buffer.from(String(ticket || ''), 'base64url');
    if (packed.length < 30 || packed.length > 8192) fail('El registro venció. Vuelve a iniciar sesión con tu proveedor.', 400);
    const decipher = crypto.createDecipheriv('aes-256-gcm', registrationTicketKey(), packed.subarray(0, 12));
    decipher.setAuthTag(packed.subarray(12, 28));
    const value = JSON.parse(Buffer.concat([decipher.update(packed.subarray(28)), decipher.final()]).toString('utf8'));
    if (!['GOOGLE', 'MICROSOFT'].includes(value.providerKey) || !value.profile?.email || !value.profile?.subject
      || !Number.isFinite(value.issuedAt) || Date.now() - value.issuedAt > 10 * 60 * 1000 || value.expiresAt < Date.now()) {
      fail('El registro venció. Vuelve a iniciar sesión con tu proveedor.', 400);
    }
    return value;
  } catch (error) {
    if (error.status) throw error;
    fail('El registro venció. Vuelve a iniciar sesión con tu proveedor.', 400);
  }
}

function makeStateCookie(providerName, state, nonce, linkUserId = null, termsVersion = null, adultConfirmed = false, privacyNoticeVersion = null) {
  const payload = Buffer.from(JSON.stringify({ provider: providerName, state, nonce, issuedAt: Date.now(), ...(linkUserId ? { linkUserId: String(linkUserId) } : {}), ...(!linkUserId && termsVersion ? { termsVersion } : {}), ...(!linkUserId && adultConfirmed ? { adultConfirmed: true } : {}), ...(!linkUserId && privacyNoticeVersion ? { privacyNoticeVersion } : {}) })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

function safeEqual(left, right) {
  const a = Buffer.from(String(left || ''));
  const b = Buffer.from(String(right || ''));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function readOAuthCookie(req, name) {
  const raw = req.get('cookie') || '';
  const entry = raw.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  if (!entry) return null;
  try { return decodeURIComponent(entry.slice(name.length + 1)); } catch { return null; }
}

export function serializeOAuthCookie(name, value, maxAge, path) {
  const sameSite = ['Lax', 'Strict', 'None'].includes(env.AUTH_COOKIE_SAME_SITE) ? env.AUTH_COOKIE_SAME_SITE : 'Lax';
  const secure = env.NODE_ENV === 'production' || sameSite === 'None';
  return `${name}=${encodeURIComponent(value)}; Max-Age=${maxAge}; Path=${path}; HttpOnly; SameSite=${sameSite}${secure ? '; Secure' : ''}`;
}

export function getOAuthStart(providerName, linkUserId = null, termsVersion = null, adultConfirmed = false, privacyNoticeVersion = null) {
  const { provider, clientId, redirectUri } = providerConfig(providerName);
  const state = crypto.randomBytes(32).toString('base64url');
  const nonce = crypto.randomBytes(32).toString('base64url');
  const endpoint = typeof provider.authorizationEndpoint === 'function' ? provider.authorizationEndpoint() : provider.authorizationEndpoint;
  const params = new URLSearchParams({ client_id: clientId, redirect_uri: redirectUri, response_type: 'code', response_mode: 'query', scope: provider.scope, state, nonce });
  if (providerName === 'microsoft') params.set('prompt', 'select_account');
  else { params.set('access_type', 'online'); params.set('prompt', 'select_account'); }
  const acceptedTermsVersion = termsVersion === CURRENT_TERMS_VERSION ? CURRENT_TERMS_VERSION : null;
  const acceptedPrivacyVersion = privacyNoticeVersion === CURRENT_PRIVACY_NOTICE_VERSION ? CURRENT_PRIVACY_NOTICE_VERSION : null;
  return { url: `${endpoint}?${params}`, stateCookie: makeStateCookie(providerName, state, nonce, linkUserId, acceptedTermsVersion, adultConfirmed === true, acceptedPrivacyVersion) };
}

async function getJwks(endpoint) {
  const cached = jwksCaches.get(endpoint);
  if (!cached || Date.now() - cached.loadedAt > 60 * 60 * 1000 || cached.keys.size === 0) {
    const response = await fetch(endpoint, { headers: { accept: 'application/json' } });
    if (!response.ok) fail('No se pudo validar la identidad con el proveedor.', 502);
    const body = await response.json();
    jwksCaches.set(endpoint, { keys: new Map((body.keys || []).map((key) => [key.kid, key])), loadedAt: Date.now() });
  }
  return jwksCaches.get(endpoint).keys;
}

async function verifyIdToken(idToken, providerName, clientId, expectedNonce) {
  const parts = String(idToken || '').split('.');
  if (parts.length !== 3) fail('El proveedor devolvió una identidad no válida.', 401);
  let header;
  let claims;
  try {
    header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
  } catch { fail('El proveedor devolvió una identidad no válida.', 401); }
  if (header.alg !== 'RS256' || !header.kid) fail('El proveedor devolvió una identidad no válida.', 401);
  const provider = providers[providerName];
  const keys = await getJwks(provider.jwksEndpoint);
  const jwk = keys.get(header.kid);
  if (!jwk) {
    jwksCaches.delete(provider.jwksEndpoint);
    const refreshed = await getJwks(provider.jwksEndpoint);
    if (!refreshed.has(header.kid)) fail('No se pudo validar la identidad con el proveedor.', 401);
  }
  const signingKey = crypto.createPublicKey({ key: keys.get(header.kid) || (await getJwks(provider.jwksEndpoint)).get(header.kid), format: 'jwk' });
  const validSignature = crypto.verify('RSA-SHA256', Buffer.from(`${parts[0]}.${parts[1]}`), signingKey, Buffer.from(parts[2], 'base64url'));
  const nowSeconds = Math.floor(Date.now() / 1000);
  const validIssuer = providerName === 'google'
    ? ['https://accounts.google.com', 'accounts.google.com'].includes(claims.iss)
    : typeof claims.iss === 'string' && claims.iss === `https://login.microsoftonline.com/${claims.tid}/v2.0`;
  const audienceMatches = Array.isArray(claims.aud) ? claims.aud.includes(clientId) : claims.aud === clientId;
  if (!validSignature || !validIssuer || !audienceMatches || !claims.sub
    || (claims.azp && claims.azp !== clientId)
    || !Number.isFinite(claims.exp) || claims.exp <= nowSeconds
    || (claims.nbf && claims.nbf > nowSeconds + 60)
    || !safeEqual(claims.nonce, expectedNonce)) fail('No se pudo validar la identidad con el proveedor.', 401);
  if (providerName === 'google' && claims.email_verified !== true) fail('Google no confirmó el correo de esta cuenta.', 401);
  return claims;
}

async function exchangeCode(providerName, config, code) {
  const endpoint = typeof config.provider.tokenEndpoint === 'function' ? config.provider.tokenEndpoint() : config.provider.tokenEndpoint;
  const body = new URLSearchParams({ client_id: config.clientId, client_secret: config.clientSecret, code, redirect_uri: config.redirectUri, grant_type: 'authorization_code', scope: config.provider.scope });
  const response = await fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' }, body });
  if (!response.ok) fail('El proveedor no pudo completar el inicio de sesión. Revisa las URLs de retorno configuradas.', 401);
  return response.json();
}

async function loadMicrosoftProfile(accessToken) {
  const response = await fetch('https://graph.microsoft.com/v1.0/me?$select=id,mail,userPrincipalName,givenName,surname,displayName', {
    headers: { authorization: `Bearer ${accessToken}`, accept: 'application/json' },
  });
  if (!response.ok) fail('No se pudo leer el perfil de Microsoft. Asegúrate de habilitar el permiso delegado User.Read.', 401);
  return response.json();
}

function userProfile(providerName, claims, microsoftProfile) {
  if (providerName === 'google') {
    return { subject: claims.sub, email: String(claims.email || '').trim().toLowerCase(), emailVerified: claims.email_verified === true, nombre: claims.given_name || claims.name || '', apellido: claims.family_name || '', photo: claims.picture || null };
  }
  const email = claims.email || claims.preferred_username || microsoftProfile.mail || microsoftProfile.userPrincipalName;
  const displayName = microsoftProfile.displayName || claims.name || '';
  return {
    subject: claims.sub,
    email: String(email || '').trim().toLowerCase(),
    emailVerified: claims.email_verified === true,
    nombre: microsoftProfile.givenName || displayName.split(/\s+/)[0] || '',
    apellido: microsoftProfile.surname || displayName.split(/\s+/).slice(1).join(' '),
    photo: null,
  };
}

async function createOrLoadUserAndSession(db, providerKey, profile, req, termsVersion, adultConfirmed, privacyNoticeVersion) {
  if (!profile.email || !profile.subject) fail('El proveedor no compartió un correo utilizable.', 400);
  return db.sequelize.transaction(async (transaction) => {
    if (await isPermanentlyBlockedEmail(db, profile.email, transaction)) fail('Esta cuenta no está disponible para iniciar sesión.', 403);
    const identity = await db.IdentidadOAuth.findOne({
      where: { proveedor: providerKey, subject: profile.subject },
      include: [{ model: db.Usuario, include: [{ model: db.Rol, as: 'role', attributes: ['id', 'nombre'] }] }],
      transaction,
      lock: { level: transaction.LOCK.UPDATE, of: db.IdentidadOAuth },
    });
    let user = identity?.Usuario || null;
    if (identity && (
      String(user?.email || '').trim().toLowerCase() !== String(profile.email || '').trim().toLowerCase()
      || String(identity.correo_proveedor || '').trim().toLowerCase() !== String(profile.email || '').trim().toLowerCase()
    )) {
      fail('El correo vinculado ya no coincide con el correo de tu cuenta de Verdia. Inicia sesión con otro método y vuelve a vincularlo.', 403);
    }
    if (!user) {
      user = await db.Usuario.findOne({
        where: { email: profile.email },
        include: [{ model: db.Rol, as: 'role', attributes: ['id', 'nombre'] }],
        transaction,
        lock: { level: transaction.LOCK.UPDATE, of: db.Usuario },
      });
      if (user) {
        if (user.permanent_ban_at && user.estado === 'BLOQUEADO') return { intent: 'permanent_ban_report', userId: user.id };
        fail('Ya existe una cuenta con este correo. Inicia sesión con tu método actual y vincula el proveedor desde Perfil → Seguridad.', 409);
      }
      if (user?.permanent_ban_at && user.estado === 'BLOQUEADO') return { intent: 'permanent_ban_report', userId: user.id };
      if (user?.suspension_until && new Date(user.suspension_until) > new Date()) {
        const error = new Error('Tu acceso está suspendido temporalmente. Intenta de nuevo cuando termine el plazo de 24 horas.'); error.status = 403; error.code = 'TEMPORARY_TERMS_SUSPENSION'; throw error;
      }
      if (user?.suspension_until) await user.update({ suspension_until: null }, { transaction });
      if (user && user.estado !== 'ACTIVO') fail('Esta cuenta no está disponible para iniciar sesión.', 403);
      if (!user) {
        if (termsVersion !== CURRENT_TERMS_VERSION || privacyNoticeVersion !== CURRENT_PRIVACY_NOTICE_VERSION || adultConfirmed !== true) {
          return { intent: 'signup_required', signupTicket: createRegistrationTicket(providerKey, profile) };
        }
        if (termsVersion !== CURRENT_TERMS_VERSION) fail('Antes de crear tu cuenta, lee y acepta los Términos y condiciones.', 400);
        if (privacyNoticeVersion !== CURRENT_PRIVACY_NOTICE_VERSION) fail('Antes de crear tu cuenta, confirma que leíste el Aviso de privacidad vigente.', 400);
        if (adultConfirmed !== true) fail('Confirma que tienes 18 años o más antes de crear tu cuenta.', 400);
        const role = await db.Rol.findOne({ where: { nombre: 'USUARIO', organizacion_id: null }, transaction });
        if (!role) fail('La base de datos no tiene configurado el rol de usuario.', 503);
        user = await db.Usuario.create({
          email: profile.email,
          password_hash: null,
          nombre: String(profile.nombre || '').trim().slice(0, 120) || profile.email.split('@')[0],
          apellido: String(profile.apellido || '').trim().slice(0, 120) || null,
          foto_url: profile.photo,
          email_verificado_at: profile.emailVerified ? new Date() : null,
          terminos_version: CURRENT_TERMS_VERSION,
          terminos_aceptados_at: new Date(),
          edad_minima_confirmada_at: new Date(),
          aviso_privacidad_version: CURRENT_PRIVACY_NOTICE_VERSION,
          aviso_privacidad_aceptado_at: new Date(),
          estado: 'ACTIVO',
          rol_id: role.id,
        }, { transaction });
        user.role = role;
      }
      await db.IdentidadOAuth.create({ usuario_id: user.id, proveedor: providerKey, subject: profile.subject, correo_proveedor: profile.email }, { transaction });
    } else if (user.permanent_ban_at && user.estado === 'BLOQUEADO') {
      return { intent: 'permanent_ban_report', userId: user.id };
    } else if (user.suspension_until && new Date(user.suspension_until) > new Date()) {
      const error = new Error('Tu acceso está suspendido temporalmente. Intenta de nuevo cuando termine el plazo de 24 horas.'); error.status = 403; error.code = 'TEMPORARY_TERMS_SUSPENSION'; throw error;
    } else if (user.suspension_until) {
      await user.update({ suspension_until: null }, { transaction });
      if (user.estado !== 'ACTIVO') fail('Esta cuenta no está disponible para iniciar sesión.', 403);
    } else if (user.estado !== 'ACTIVO') {
      fail('Esta cuenta no está disponible para iniciar sesión.', 403);
    }
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const token = createSessionToken(user.id, expiresAt);
    await db.Sesion.create({ usuario_id: user.id, token_hash: hashSessionToken(token), ip: req.ip || null, user_agent: req.get('user-agent') || null, expira_at: expiresAt }, { transaction });
    return {
      token,
      expiresAt: expiresAt.toISOString(),
      user: { id: user.id, email: user.email, nombre: user.nombre, apellido: user.apellido, foto_url: user.foto_url, preferencias: user.preferencias || null, rol: user.role?.nombre || 'USUARIO', email_verificado_at: user.email_verificado_at },
    };
  });
}

export async function getOAuthIdentities(userId, db) {
  const identities = await db.IdentidadOAuth.findAll({
    where: { usuario_id: userId },
    attributes: ['proveedor', 'correo_proveedor'],
    order: [['proveedor', 'ASC']],
  });
  return identities.map(({ proveedor, correo_proveedor }) => ({ provider: proveedor.toLowerCase(), email: correo_proveedor }));
}

async function linkOAuthIdentity(db, userId, providerKey, profile) {
  return db.sequelize.transaction(async (transaction) => {
    const user = await db.Usuario.findByPk(userId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!user || user.estado !== 'ACTIVO') fail('Esta cuenta no está disponible para vincular un acceso.', 403);
    if (String(user.email || '').trim().toLowerCase() !== String(profile.email || '').trim().toLowerCase()) {
      fail('El correo del proveedor debe ser el mismo que usaste al crear tu cuenta de Verdia.', 409);
    }

    const identity = await db.IdentidadOAuth.findOne({
      where: { proveedor: providerKey, subject: profile.subject },
      transaction, lock: transaction.LOCK.UPDATE,
    });
    if (identity && String(identity.usuario_id) !== String(userId)) fail('Esta cuenta de proveedor ya está vinculada a otro usuario de Verdia.', 409);
    if (identity) return { intent: 'link', provider: providerKey.toLowerCase(), email: identity.correo_proveedor, alreadyLinked: true };

    const providerIdentity = await db.IdentidadOAuth.findOne({
      where: { usuario_id: userId, proveedor: providerKey },
      transaction, lock: transaction.LOCK.UPDATE,
    });
    if (providerIdentity) fail('Ya tienes otro acceso de este proveedor vinculado a tu cuenta.', 409);

    await db.IdentidadOAuth.create({
      usuario_id: userId,
      proveedor: providerKey,
      subject: profile.subject,
      correo_proveedor: profile.email,
    }, { transaction });
    return { intent: 'link', provider: providerKey.toLowerCase(), email: profile.email, alreadyLinked: false };
  });
}

export async function unlinkOAuthIdentity(db, userId, providerName) {
  const provider = providers[providerName]?.key;
  if (!provider) fail('Proveedor de acceso no válido.', 400);
  return db.sequelize.transaction(async (transaction) => {
    const user = await db.Usuario.findByPk(userId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!user || user.estado !== 'ACTIVO') fail('Esta cuenta no está disponible para administrar sus accesos.', 403);
    const identity = await db.IdentidadOAuth.findOne({
      where: { usuario_id: userId, proveedor: provider },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!identity) return { disconnected: false };
    const otherIdentityCount = await db.IdentidadOAuth.count({
      where: { usuario_id: userId, proveedor: { [Op.ne]: provider } },
      transaction,
    });
    if (!user.password_hash && otherIdentityCount === 0) {
      fail('No puedes desvincular el único método de acceso. Primero configura una contraseña o vincula otro proveedor.', 409);
    }
    await identity.destroy({ transaction });
    return { disconnected: true };
  });
}

function readFlowFromCookie(stateCookie) {
  const [payload, signature] = String(stateCookie || '').split('.');
  if (!payload || !signature || !safeEqual(sign(payload), signature)) return null;
  try { return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')); } catch { return null; }
}

export function isOAuthLinkFlow(stateCookie) {
  try { return Boolean(readFlowFromCookie(stateCookie)?.linkUserId); } catch { return false; }
}

export async function completeOAuthLogin({ providerName, code, state, stateCookie, db, req }) {
  const config = providerConfig(providerName);
  if (!code || !state || !stateCookie) fail('No se pudo validar el inicio de sesión. Inténtalo de nuevo.');
  const flow = readFlowFromCookie(stateCookie);
  if (!flow) fail('La solicitud de inicio de sesión venció. Inténtalo de nuevo.');
  if (flow.provider !== providerName || !safeEqual(flow.state, state) || Date.now() - flow.issuedAt > 10 * 60 * 1000 || flow.issuedAt > Date.now() + 60_000) {
    fail('La solicitud de inicio de sesión venció. Inténtalo de nuevo.');
  }
  const tokens = await exchangeCode(providerName, config, code);
  const claims = await verifyIdToken(tokens.id_token, providerName, config.clientId, flow.nonce);
  const microsoftProfile = providerName === 'microsoft' ? await loadMicrosoftProfile(tokens.access_token) : null;
  const profile = userProfile(providerName, claims, microsoftProfile);
  if (flow.linkUserId) return linkOAuthIdentity(db, flow.linkUserId, config.provider.key, profile);
  return createOrLoadUserAndSession(db, config.provider.key, profile, req, flow.termsVersion, flow.adultConfirmed, flow.privacyNoticeVersion);
}

export async function exchangeOAuthSession(db, req) {
  const token = readOAuthCookie(req, 'verdia_oauth_session');
  if (!token) fail('La sesión de acceso no está disponible. Vuelve a iniciar sesión.', 401);
  const auth = await getSessionUser(token, db);
  if (!auth) fail('La sesión de acceso venció. Vuelve a iniciar sesión.', 401);
  const securityNotice = await consumePendingSecurityNotice(auth.session.Usuario, db);
  return { token, expiresAt: auth.session.expira_at, user: auth.user, securityNotice };
}

export async function registerWithOAuthTicket({ db, req, ticket, termsVersion, privacyNoticeVersion, adultConfirmed }) {
  if (termsVersion !== CURRENT_TERMS_VERSION) fail('Acepta los Términos y condiciones vigentes antes de crear tu cuenta.', 400);
  if (privacyNoticeVersion !== CURRENT_PRIVACY_NOTICE_VERSION) fail('Confirma que leíste el Aviso de privacidad vigente antes de crear tu cuenta.', 400);
  if (adultConfirmed !== true) fail('Confirma que tienes 18 años o más antes de crear tu cuenta.', 400);
  const { providerKey, profile } = readRegistrationTicket(ticket);
  return db.sequelize.transaction(async (transaction) => {
    if (await isPermanentlyBlockedEmail(db, profile.email, transaction)) fail('Esta cuenta no está disponible para registrarse.', 403);
    const [identity, existingUser, role] = await Promise.all([
      db.IdentidadOAuth.findOne({ where: { proveedor: providerKey, subject: profile.subject }, transaction, lock: transaction.LOCK.UPDATE }),
      db.Usuario.findOne({ where: { email: profile.email }, transaction, lock: transaction.LOCK.UPDATE }),
      db.Rol.findOne({ where: { nombre: 'USUARIO', organizacion_id: null }, transaction }),
    ]);
    if (identity || existingUser) fail('Ya existe una cuenta con esta identidad o correo. Inicia sesión con tu método actual.', 409);
    if (!role) fail('La base de datos no tiene configurado el rol de usuario.', 503);
    const user = await db.Usuario.create({
      email: profile.email,
      password_hash: null,
      nombre: String(profile.nombre || '').trim().slice(0, 120) || profile.email.split('@')[0],
      apellido: String(profile.apellido || '').trim().slice(0, 120) || null,
      foto_url: profile.photo,
      email_verificado_at: profile.emailVerified ? new Date() : null,
      terminos_version: CURRENT_TERMS_VERSION,
      terminos_aceptados_at: new Date(),
      edad_minima_confirmada_at: new Date(),
      aviso_privacidad_version: CURRENT_PRIVACY_NOTICE_VERSION,
      aviso_privacidad_aceptado_at: new Date(),
      estado: 'ACTIVO',
      rol_id: role.id,
    }, { transaction });
    await db.IdentidadOAuth.create({ usuario_id: user.id, proveedor: providerKey, subject: profile.subject, correo_proveedor: profile.email }, { transaction });
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const token = createSessionToken(user.id, expiresAt);
    await db.Sesion.create({ usuario_id: user.id, token_hash: hashSessionToken(token), ip: req.ip || null, user_agent: req.get('user-agent') || null, expira_at: expiresAt }, { transaction });
    user.role = role;
    return { token, expiresAt: expiresAt.toISOString(), user: { id: user.id, email: user.email, nombre: user.nombre, apellido: user.apellido, foto_url: user.foto_url, preferencias: user.preferencias || null, rol: role.nombre, email_verificado_at: user.email_verificado_at } };
  });
}
