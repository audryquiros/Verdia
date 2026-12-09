import { env } from '../config/env.js';

export const SESSION_COOKIE = 'verdia_session';
const SESSION_PATH = '/api';
const SESSION_MAX_AGE = 30 * 24 * 60 * 60;

function cookieAttributes() {
  const sameSite = ['Lax', 'Strict', 'None'].includes(env.AUTH_COOKIE_SAME_SITE) ? env.AUTH_COOKIE_SAME_SITE : 'Lax';
  const secure = env.NODE_ENV === 'production' || sameSite === 'None';
  return `Path=${SESSION_PATH}; HttpOnly; SameSite=${sameSite}${secure ? '; Secure' : ''}`;
}

export function readCookie(req, name) {
  const raw = req.get('cookie') || '';
  const entry = raw.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  if (!entry) return null;
  try { return decodeURIComponent(entry.slice(name.length + 1)); } catch { return null; }
}

export function setSessionCookie(res, token) {
  res.append('Set-Cookie', `${SESSION_COOKIE}=${encodeURIComponent(token)}; Max-Age=${SESSION_MAX_AGE}; ${cookieAttributes()}`);
  res.setHeader('Cache-Control', 'no-store');
}

export function clearSessionCookie(res) {
  res.append('Set-Cookie', `${SESSION_COOKIE}=; Max-Age=0; ${cookieAttributes()}`);
}
