import crypto from 'node:crypto';
import { env } from '../config/env.js';

const DEV_SECRET = crypto.randomBytes(32).toString('hex');
const SECRET = env.SESSION_JWT_SECRET || DEV_SECRET;
const ISSUER = 'verdia-api';
const AUDIENCE = 'verdia-app';

function encode(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

export function createSessionToken(userId, expiresAt) {
  const issuedAt = Math.floor(Date.now() / 1000);
  const expires = Math.floor(new Date(expiresAt).getTime() / 1000);
  const header = encode({ alg: 'HS256', typ: 'JWT' });
  const payload = encode({
    iss: ISSUER,
    aud: AUDIENCE,
    sub: String(userId),
    jti: crypto.randomUUID(),
    iat: issuedAt,
    exp: expires,
  });
  const content = `${header}.${payload}`;
  const signature = crypto.createHmac('sha256', SECRET).update(content).digest('base64url');
  return `${content}.${signature}`;
}

export function verifySessionToken(token) {
  if (typeof token !== 'string' || token.length > 4096) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const [encodedHeader, encodedPayload, signature] = parts;
    const header = JSON.parse(Buffer.from(encodedHeader, 'base64url').toString('utf8'));
    const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
    if (header.alg !== 'HS256' || header.typ !== 'JWT') return null;

    const content = `${encodedHeader}.${encodedPayload}`;
    const expected = crypto.createHmac('sha256', SECRET).update(content).digest();
    const actual = Buffer.from(signature, 'base64url');
    if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return null;

    const now = Math.floor(Date.now() / 1000);
    if (payload.iss !== ISSUER || payload.aud !== AUDIENCE || typeof payload.sub !== 'string'
      || !payload.sub || !Number.isInteger(payload.exp) || payload.exp <= now
      || !Number.isInteger(payload.iat) || payload.iat > now + 60 || typeof payload.jti !== 'string' || !payload.jti) return null;
    return payload;
  } catch {
    return null;
  }
}
