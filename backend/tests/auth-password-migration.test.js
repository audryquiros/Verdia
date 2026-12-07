import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { login } from '../src/services/auth.service.js';

function makeLegacyScryptHash(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$8$1$${salt.toString('base64url')}$${hash.toString('base64url')}`;
}

test('successful legacy login replaces the scrypt hash with bcrypt', async () => {
  const password = 'legacy-user-password';
  const user = {
    id: 10,
    email: 'user@example.test',
    estado: 'ACTIVO',
    password_hash: makeLegacyScryptHash(password),
    role: { nombre: 'USUARIO' },
    async update(values) { Object.assign(this, values); },
  };
  let sessionCreated = false;
  const db = {
    Usuario: { findOne: async () => user },
    Rol: {},
    Sesion: { create: async () => { sessionCreated = true; } },
  };

  const result = await login({ email: user.email, password }, db);

  assert.equal(sessionCreated, true);
  assert.equal(user.password_hash.startsWith('bcrypt-sha256$'), true);
  assert.equal(result.user.rol, 'USUARIO');
  assert.ok(result.token);
});

test('failed legacy login does not create a session or update the hash', async () => {
  const user = {
    estado: 'ACTIVO',
    password_hash: makeLegacyScryptHash('correct-password'),
    role: { nombre: 'USUARIO' },
    async update(values) { Object.assign(this, values); },
  };
  const oldHash = user.password_hash;
  let sessionCreated = false;
  const db = {
    Usuario: { findOne: async () => user },
    Rol: {},
    Sesion: { create: async () => { sessionCreated = true; } },
  };

  await assert.rejects(login({ email: 'user@example.test', password: 'wrong-password' }, db), { status: 401 });
  assert.equal(user.password_hash, oldHash);
  assert.equal(sessionCreated, false);
});
