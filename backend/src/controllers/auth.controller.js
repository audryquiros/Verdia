import { login, logout, register } from '../services/auth.service.js';
import { completeOAuthLogin, exchangeOAuthSession, getOAuthIdentities, getOAuthStart, isOAuthLinkFlow, readOAuthCookie, registerWithOAuthTicket, serializeOAuthCookie, unlinkOAuthIdentity } from '../services/oauthAuth.service.js';
import { env } from '../config/env.js';
import { getPermanentBanReport, getPermanentBanReportForVerifiedUser } from '../services/accountClosure.service.js';
import { acceptAdminInvitation, getAdminInvitation } from '../services/admin/admin.service.js';
import { requestPasswordRecovery, resetPassword } from '../services/passwordRecovery.service.js';
import { sendTransactionalEmailSafely } from '../services/transactionalEmail.service.js';
import { clearSessionCookie, setSessionCookie } from '../utils/authCookies.js';
import { readCsrfCookie } from '../middlewares/csrf.middleware.js';
export async function loginController(req, res, next) { try { const result = await login({ email: req.body?.email, password: req.body?.password, ip: req.ip, userAgent: req.get('user-agent') }, req.app.locals.db); setSessionCookie(res, result.token); const { token, ...body } = result; return res.status(200).json(body); } catch (error) { next(error); } }
export function csrfTokenController(req, res) { res.setHeader('Cache-Control', 'no-store'); return res.json({ token: res.locals.csrfToken || readCsrfCookie(req) }); }
export async function blockedAccountReportController(req, res, next) {
  try {
    const report = await getPermanentBanReport({ email: req.body?.email, password: req.body?.password, db: req.app.locals.db, format: 'csv' });
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="verdia-actividad-ultimos-3-meses.csv"');
    return res.status(200).send(report);
  } catch (error) { return next(error); }
}
export async function registerController(req, res, next) {
  try {
    const result = await register({ email: req.body?.email, password: req.body?.password, nombre: req.body?.nombre, apellido: req.body?.apellido, termsVersion: req.body?.termsVersion, privacyNoticeVersion: req.body?.privacyNoticeVersion, adultConfirmed: req.body?.adultConfirmed }, req.app.locals.db);
    void sendTransactionalEmailSafely('welcome', {
      email: result.user.email,
      name: [result.user.nombre, result.user.apellido].filter(Boolean).join(' '),
      appUrl: frontUrl(),
    });
    return res.status(201).json(result);
  } catch (error) { return next(error); }
}
export async function requestPasswordRecoveryController(req, res) {
  res.status(202).json({ message: 'Si existe una cuenta activa con ese correo, recibirás instrucciones para recuperar el acceso.' });
  void requestPasswordRecovery(req.body.email, req.app.locals.db).catch((error) => {
    console.warn(`No se pudo preparar una recuperación de contraseña: ${error.message}`);
  });
}
export async function resetPasswordController(req, res, next) {
  try { return res.json(await resetPassword({ token: req.body.token, newPassword: req.body.newPassword }, req.app.locals.db)); }
  catch (error) { return next(error); }
}
export async function meController(req, res) { res.setHeader('Cache-Control', 'no-store'); return res.json({ user: req.auth.user, expiresAt: req.auth.session.expira_at }); }
export async function logoutController(req, res, next) { try { await logout(req.auth.token, req.app.locals.db); clearSessionCookie(res); return res.status(204).send(); } catch (error) { next(error); } }
export async function adminInvitationInfoController(req, res, next) { try { const invitation = await getAdminInvitation(req.app.locals.db, req.params.token); if (!invitation) return res.status(410).json({ message: 'La invitación no es válida o venció.' }); return res.json({ invitation }); } catch (error) { return next(error); } }
export async function acceptAdminInvitationController(req, res, next) { try { const result = await acceptAdminInvitation(req.app.locals.db, { ...req.body, token: req.params.token, ip: req.ip, userAgent: req.get('user-agent') }); setSessionCookie(res, result.token); const { token, ...body } = result; return res.status(201).json(body); } catch (error) { return next(error); } }

const OAUTH_STATE_COOKIE = 'verdia_oauth_flow';
const OAUTH_SESSION_COOKIE = 'verdia_oauth_session';
const OAUTH_COOKIE_PATH = '/api/auth/oauth';
const OAUTH_SESSION_PATH = '/api/auth/oauth/session';
const frontUrl = () => env.CORS_ORIGIN.replace(/\/$/, '');

export function oauthStartController(req, res) {
  try {
    const { url, stateCookie } = getOAuthStart(req.params.provider, null, req.query.termsVersion, req.query.adultConfirmed === 'true', req.query.privacyNoticeVersion);
    res.append('Set-Cookie', serializeOAuthCookie(OAUTH_STATE_COOKIE, stateCookie, 600, OAUTH_COOKIE_PATH));
    return res.redirect(url);
  } catch (error) {
    const code = error.status === 503 ? 'not_configured' : 'start_failed';
    return res.redirect(`${frontUrl()}/login?oauth_error=${code}`);
  }
}

export function oauthLinkStartController(req, res, next) {
  try {
    const { url, stateCookie } = getOAuthStart(req.params.provider, req.auth.user.id);
    res.append('Set-Cookie', serializeOAuthCookie(OAUTH_STATE_COOKIE, stateCookie, 600, OAUTH_COOKIE_PATH));
    return res.json({ url });
  } catch (error) { return next(error); }
}

export async function oauthIdentitiesController(req, res, next) {
  try {
    const identities = await getOAuthIdentities(req.auth.user.id, req.app.locals.db);
    return res.json({ identities });
  } catch (error) { return next(error); }
}

export async function oauthIdentityUnlinkController(req, res, next) {
  try {
    const result = await unlinkOAuthIdentity(req.app.locals.db, req.auth.user.id, req.params.provider);
    return res.json(result);
  } catch (error) { return next(error); }
}

export async function oauthCallbackController(req, res) {
  const clearFlow = serializeOAuthCookie(OAUTH_STATE_COOKIE, '', 0, OAUTH_COOKIE_PATH);
  const stateCookie = readOAuthCookie(req, OAUTH_STATE_COOKIE);
  const linkFlow = isOAuthLinkFlow(stateCookie);
  const profileUrl = (query) => `${frontUrl()}/perfil?section=security&${query}`;
  if (req.query.error) {
    res.append('Set-Cookie', clearFlow);
    return res.redirect(linkFlow ? profileUrl('oauth_link_error=cancelled') : `${frontUrl()}/login?oauth_error=cancelled`);
  }
  try {
    const session = await completeOAuthLogin({
      providerName: req.params.provider,
      code: req.query.code,
      state: req.query.state,
      stateCookie,
      db: req.app.locals.db,
      req,
    });
    res.append('Set-Cookie', clearFlow);
    if (session.intent === 'permanent_ban_report') {
      const report = await getPermanentBanReportForVerifiedUser(session.userId, req.app.locals.db);
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="verdia-actividad-ultimos-3-meses.csv"');
      return res.status(200).send(report);
    }
    if (session.intent === 'signup_required') {
      res.setHeader('Cache-Control', 'no-store');
      return res.redirect(`${frontUrl()}/auth/registro-social#ticket=${encodeURIComponent(session.signupTicket)}`);
    }
    if (session.intent === 'link') return res.redirect(profileUrl(`oauth_link=${encodeURIComponent(session.provider)}`));
    res.append('Set-Cookie', serializeOAuthCookie(OAUTH_SESSION_COOKIE, session.token, 90, OAUTH_SESSION_PATH));
    return res.redirect(`${frontUrl()}/auth/callback`);
  } catch (error) {
    console.error('[OAuth login]', error.message);
    res.append('Set-Cookie', clearFlow);
    const code = error.status === 503 ? 'not_configured' : error.code === 'TEMPORARY_TERMS_SUSPENSION' ? 'temporary_suspension' : error.status === 403 ? 'account_unavailable' : error.status === 409 ? (linkFlow ? 'already_linked' : 'email_exists') : error.status === 400 && /términos/i.test(error.message) ? 'terms_required' : 'login_failed';
    return res.redirect(linkFlow ? profileUrl(`oauth_link_error=${code}`) : `${frontUrl()}/login?oauth_error=${code}`);
  }
}

export async function oauthSessionController(req, res, next) {
  try {
    const result = await exchangeOAuthSession(req.app.locals.db, req);
    const clearSession = serializeOAuthCookie(OAUTH_SESSION_COOKIE, '', 0, OAUTH_SESSION_PATH);
    res.append('Set-Cookie', clearSession);
    setSessionCookie(res, result.token);
    const { token, ...body } = result;
    return res.json(body);
  } catch (error) {
    return next(error);
  }
}

export async function oauthSignupController(req, res, next) {
  try {
    const result = await registerWithOAuthTicket({ db: req.app.locals.db, req, ...req.body });
    setSessionCookie(res, result.token);
    const { token, ...body } = result;
    void sendTransactionalEmailSafely('welcome', { email: result.user.email, name: [result.user.nombre, result.user.apellido].filter(Boolean).join(' '), appUrl: frontUrl() });
    return res.status(201).json(body);
  } catch (error) { return next(error); }
}
