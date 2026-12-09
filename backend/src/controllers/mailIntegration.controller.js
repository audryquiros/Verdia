import { env } from '../config/env.js';
import { analyzeBankMessage, createEmailAuthorization, finishEmailAuthorization, listBankMessages, listEmailIntegrations, removeEmailIntegration, saveAllowedSenders, scanAndProcessBankMessages } from '../services/mailIntegration.service.js';

export async function startEmailAuthorization(req, res, next) {
  try { return res.json(createEmailAuthorization(req.params.provider, req.auth.user.id)); }
  catch (error) { return next(error); }
}

export async function emailOAuthCallback(req, res) {
  const destination = new URL('/perfil', env.CORS_ORIGIN);
  destination.searchParams.set('section', 'emails');
  destination.searchParams.set('provider', req.params.provider);
  try {
    const result = await finishEmailAuthorization({ state: req.query.state, code: req.query.code, error: req.query.error, db: req.app.locals.db });
    destination.searchParams.set('mail', 'connected');
    destination.searchParams.set('provider', result.provider);
  } catch (error) {
    destination.searchParams.set('mail', 'error');
    destination.searchParams.set('message', error.message || 'No se pudo conectar la cuenta de correo.');
  }
  return res.redirect(303, destination.toString());
}

export async function emailConnections(req, res, next) {
  try { return res.json(await listEmailIntegrations(req.auth.user.id, req.app.locals.db)); }
  catch (error) { return next(error); }
}

export async function disconnectEmail(req, res, next) {
  try { return res.json(await removeEmailIntegration({ userId: req.auth.user.id, provider: req.params.provider, db: req.app.locals.db })); }
  catch (error) { return next(error); }
}

export async function updateEmailSenders(req, res, next) {
  try { return res.json(await saveAllowedSenders({ userId: req.auth.user.id, provider: req.params.provider, senders: req.body?.senders, db: req.app.locals.db })); }
  catch (error) { return next(error); }
}

export async function bankEmailMessages(req, res, next) {
  try { return res.json(await listBankMessages({ userId: req.auth.user.id, provider: req.params.provider, db: req.app.locals.db })); }
  catch (error) { return next(error); }
}

export async function analyzeBankEmail(req, res, next) {
  try { return res.json(await analyzeBankMessage({ userId: req.auth.user.id, provider: req.params.provider, messageId: req.params.messageId, db: req.app.locals.db })); }
  catch (error) { return next(error); }
}

export async function syncBankEmail(req, res, next) {
  try { return res.json(await scanAndProcessBankMessages({ userId: req.auth.user.id, provider: req.params.provider, db: req.app.locals.db, limit: 10 })); }
  catch (error) { return next(error); }
}
