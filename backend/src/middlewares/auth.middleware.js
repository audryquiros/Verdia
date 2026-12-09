import { getSessionUser } from '../services/auth.service.js';
import { verifyCsrf } from './csrf.middleware.js';
import { readCookie, SESSION_COOKIE } from '../utils/authCookies.js';

export async function requireAuth(req, res, next) {
  try {
    const token = readCookie(req, SESSION_COOKIE);
    const auth = await getSessionUser(token, req.app.locals.db);

    if (!auth) return res.status(401).json({ message: 'Sesión inválida o expirada.' });

    req.auth = { ...auth, token };
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return verifyCsrf(req, res, next);
    return next();
  } catch (error) {
    return next(error);
  }
}
