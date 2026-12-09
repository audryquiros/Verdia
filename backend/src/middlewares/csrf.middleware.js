import crypto from 'node:crypto';
import { env } from '../config/env.js';

function getCookie(req, name) {
  const raw = req.get('cookie') || '';
  const entry = raw.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  if (!entry) return null;
  try { return decodeURIComponent(entry.slice(name.length + 1)); } catch { return null; }
}

export function issueCsrfCookie(_req, res, next) {
  let token = getCookie(_req, 'verdia_csrf');
  if (!token) {
    token = crypto.randomBytes(24).toString('hex');
    const secure = env.NODE_ENV === 'production' || env.AUTH_COOKIE_SAME_SITE === 'None' ? '; Secure' : '';
    const sameSite = ['Lax', 'Strict', 'None'].includes(env.AUTH_COOKIE_SAME_SITE) ? env.AUTH_COOKIE_SAME_SITE : 'Lax';
    res.append('Set-Cookie', `verdia_csrf=${token}; Max-Age=86400; Path=/api; HttpOnly; SameSite=${sameSite}${secure}`);
  }
  res.locals.csrfToken = token;
  next();
}

export function readCsrfCookie(req) { return getCookie(req, 'verdia_csrf'); }

export function verifyCsrf(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const cookie = getCookie(req, 'verdia_csrf');
  const header = req.get('x-csrf-token');
  const cookieBuffer = Buffer.from(cookie || '');
  const headerBuffer = Buffer.from(header || '');
  if (!cookie || !header || cookieBuffer.length !== headerBuffer.length || !crypto.timingSafeEqual(cookieBuffer, headerBuffer)) {
    return res.status(403).json({ message: 'Solicitud no válida.' });
  }
  return next();
}
