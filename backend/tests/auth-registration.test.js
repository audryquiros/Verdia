import assert from 'node:assert/strict';
import test from 'node:test';
import { register } from '../src/services/auth.service.js';
import { CURRENT_TERMS_VERSION } from '../src/config/legalTerms.js';
import { CURRENT_PRIVACY_NOTICE_VERSION } from '../src/config/legalPrivacy.js';

test('registration stores a hashed password and links the user role without creating a session', async () => {
  let committed = false;
  let rolledBack = false;
  let userPayload;
  const transaction = {
    commit: async () => { committed = true; },
    rollback: async () => { rolledBack = true; },
  };
  const role = { id: 7, nombre: 'USUARIO' };
  const db = {
    sequelize: { transaction: async () => transaction },
    Usuario: {
      findOne: async () => null,
      create: async (payload) => {
        userPayload = payload;
        return { id: 23, ...payload, toJSON() { return { id: 23, ...payload }; } };
      },
    },
    Rol: { findOne: async () => role },
    BloqueoTerminos: { findByPk: async () => null },
    Sesion: { create: async () => assert.fail('registration must not create a login session') },
  };

  const result = await register({
    email: 'NEW@EXAMPLE.TEST', password: 'Secure-password123!', nombre: 'Ana', apellido: 'Solís',
    termsAccepted: true, termsVersion: CURRENT_TERMS_VERSION, privacyNoticeVersion: CURRENT_PRIVACY_NOTICE_VERSION, adultConfirmed: true,
  }, db);

  assert.equal(committed, true);
  assert.equal(rolledBack, false);
  assert.equal(userPayload.email, 'new@example.test');
  assert.equal(userPayload.rol_id, role.id);
  assert.notEqual(userPayload.password_hash, 'secure-password');
  assert.equal(result.user.rol, 'USUARIO');
  assert.equal(result.user.email, 'new@example.test');
  assert.equal(result.message, 'Registro exitoso.');
  assert.equal('token' in result, false);
});

test('registration rejects an existing email and rolls back without creating a session', async () => {
  let rolledBack = false;
  const db = {
    sequelize: { transaction: async () => ({ commit: async () => {}, rollback: async () => { rolledBack = true; } }) },
    Usuario: { findOne: async () => ({ id: 5 }) },
    BloqueoTerminos: { findByPk: async () => null },
    Rol: { findOne: async () => assert.fail('role lookup should not run') },
    Sesion: { create: async () => assert.fail('session should not be created') },
  };

  await assert.rejects(register({ email: 'taken@example.test', password: 'Secure-password123!', nombre: 'Ana', termsAccepted: true, termsVersion: CURRENT_TERMS_VERSION, privacyNoticeVersion: CURRENT_PRIVACY_NOTICE_VERSION, adultConfirmed: true }, db), { status: 409 });
  assert.equal(rolledBack, true);
});
