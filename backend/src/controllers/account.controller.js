import { getClosureReport, requestAccountClosure, restoreAccount } from '../services/accountClosure.service.js';
import { changeAccountPassword, getAccountPreferences, updateAccountPreferences, updateAccountProfile } from '../services/accountSettings.service.js';

function bearerToken(req) {
  const header = req.get('authorization') || '';
  return header.startsWith('Bearer ') ? header.slice(7).trim() : null;
}

export async function accountPreferences(req, res, next) {
  try {
    return res.json(await getAccountPreferences(req.auth.user.id, req.app.locals.db));
  } catch (error) { return next(error); }
}

export async function saveAccountPreferences(req, res, next) {
  try {
    return res.json({ preferences: await updateAccountPreferences(req.auth.user.id, req.body, req.app.locals.db) });
  } catch (error) { return next(error); }
}

export async function saveAccountProfile(req, res, next) {
  try {
    return res.json({ user: await updateAccountProfile(req.auth.user.id, req.body, req.app.locals.db) });
  } catch (error) { return next(error); }
}

export async function saveAccountPassword(req, res, next) {
  try {
    await changeAccountPassword({
      userId: req.auth.user.id,
      currentPassword: req.body.currentPassword,
      newPassword: req.body.newPassword,
      token: bearerToken(req),
      db: req.app.locals.db,
    });
    return res.json({ message: 'La contraseña se actualizó. Las demás sesiones se cerraron.' });
  } catch (error) { return next(error); }
}

export async function closureReport(req, res, next) {
  try {
    const format = String(req.query.format || 'csv').toLowerCase();
    if (!['csv', 'xml', 'json'].includes(format)) {
      return res.status(400).json({ message: 'Formato de reporte no válido.' });
    }
    const report = await getClosureReport(req.auth.user.id, req.app.locals.db, format);
    res.setHeader('Cache-Control', 'no-store');
    if (format === 'json') return res.json(report);
    const extension = format === 'xml' ? 'xml' : 'csv';
    res.setHeader('Content-Type', format === 'xml' ? 'application/xml; charset=utf-8' : 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="verdia-actividad-ultimos-3-meses.${extension}"`);
    return res.status(200).send(report);
  } catch (error) {
    return next(error);
  }
}

export async function closeAccount(req, res, next) {
  try {
    if (req.body?.confirmationText !== 'CERRAR CUENTA') {
      return res.status(400).json({ message: 'Escribe CERRAR CUENTA para confirmar la solicitud.' });
    }
    const result = await requestAccountClosure({ userId: req.auth.user.id, db: req.app.locals.db });
    return res.status(202).json(result);
  } catch (error) {
    return next(error);
  }
}

export async function restoreClosedAccount(req, res, next) {
  try {
    const result = await restoreAccount({
      email: req.body?.email,
      password: req.body?.password,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      db: req.app.locals.db,
    });
    return res.json(result);
  } catch (error) {
    return next(error);
  }
}
