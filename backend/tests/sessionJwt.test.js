import test from 'node:test';
import assert from 'node:assert/strict';
import { createSessionToken, verifySessionToken } from '../src/utils/sessionJwt.js';
import { verifyCsrf } from '../src/middlewares/csrf.middleware.js';
import { requireAuth } from '../src/middlewares/auth.middleware.js';

test('emite JWT HS256 válido para la sesión y su sujeto', () => {
  const token = createSessionToken(42, new Date(Date.now() + 60_000));
  const claims = verifySessionToken(token);
  assert.equal(claims?.sub, '42');
  assert.equal(claims?.iss, 'verdia-api');
  assert.equal(claims?.aud, 'verdia-app');
  assert.ok(claims?.jti);
});

test('rechaza JWT manipulado y tokens expirados', () => {
  const valid = createSessionToken(42, new Date(Date.now() + 60_000));
  const [header, payload, signature] = valid.split('.');
  const changedPayload = `${payload.slice(0, -1)}${payload.endsWith('a') ? 'b' : 'a'}`;
  assert.equal(verifySessionToken(`${header}.${changedPayload}.${signature}`), null);
  assert.equal(verifySessionToken(createSessionToken(42, new Date(Date.now() - 60_000))), null);
  assert.equal(verifySessionToken('not.a.jwt'), null);
});

test('protege solicitudes mutantes con double-submit CSRF', () => {
  let continued = false;
  const token = 'a'.repeat(48);
  const req = { method: 'POST', get: (name) => name === 'cookie' ? `verdia_csrf=${token}` : token };
  const res = { status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
  verifyCsrf(req, res, () => { continued = true; });
  assert.equal(continued, true);

  continued = false;
  req.get = (name) => name === 'cookie' ? `verdia_csrf=${token}` : 'wrong';
  verifyCsrf(req, res, () => { continued = true; });
  assert.equal(continued, false);
  assert.equal(res.statusCode, 403);
});

test('requiere JWT en cookie y no acepta bearer tokens legacy', async () => {
  let continued = false;
  const req = {
    method: 'GET',
    get: (name) => name === 'authorization' ? 'Bearer legacy-token' : '',
    app: { locals: { db: {} } },
  };
  const res = { status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
  await requireAuth(req, res, () => { continued = true; });
  assert.equal(continued, false);
  assert.equal(res.statusCode, 401);
});
