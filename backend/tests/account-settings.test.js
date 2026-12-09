import assert from 'node:assert/strict';
import test from 'node:test';
import { Op } from 'sequelize';
import { changeAccountPassword, getAccountPreferences, updateAccountPreferences, updateAccountProfile } from '../src/services/accountSettings.service.js';
import { hashPassword, hashSessionToken, verifyPassword } from '../src/utils/password.js';

function fakeDb(user) {
  let revokedWhere = null;
  const db = {
    Usuario: { findByPk: async () => user },
    Sesion: { update: async (_values, options) => { revokedWhere = options.where; } },
  };
  return { db, getRevokedWhere: () => revokedWhere };
}

test('account preferences use defaults and persist partial changes without dropping other choices', async () => {
  const user = { preferencias: null, update: async function (values) { Object.assign(this, values); } };
  const { db } = fakeDb(user);
  const initial = await getAccountPreferences(3, db);
  assert.equal(initial.initialized, false);
  assert.equal(initial.preferences.primaryCurrency, 'CRC');
  const saved = await updateAccountPreferences(3, { theme: 'dark', notifications: { product: true } }, db);
  assert.equal(saved.theme, 'dark');
  assert.equal(saved.primaryCurrency, 'CRC');
  assert.equal(saved.notifications.commitments, true);
  assert.equal(saved.notifications.product, true);
  assert.equal((await getAccountPreferences(3, db)).initialized, true);
});

test('profile changes update only the editable name fields', async () => {
  const user = { id: 4, email: 'fixed@example.test', nombre: 'Ana', apellido: null, foto_url: null, update: async function (values) { Object.assign(this, values); } };
  const { db } = fakeDb(user);
  const profile = await updateAccountProfile(4, { nombre: 'Audry', apellido: 'Quiros' }, db);
  assert.equal(profile.nombre, 'Audry');
  assert.equal(profile.apellido, 'Quiros');
  assert.equal(profile.email, 'fixed@example.test');
});

test('password changes require the current password and revoke other active sessions', async () => {
  const user = { id: 5, password_hash: await hashPassword('Current-pass123!'), update: async function (values) { Object.assign(this, values); } };
  const { db, getRevokedWhere } = fakeDb(user);
  await assert.rejects(changeAccountPassword({ userId: 5, currentPassword: 'wrong-password', newPassword: 'New-pass456!', token: 'live-session', db }), { status: 400 });
  await changeAccountPassword({ userId: 5, currentPassword: 'Current-pass123!', newPassword: 'New-pass456!', token: 'live-session', db });
  assert.equal(await verifyPassword('New-pass456!', user.password_hash), true);
  assert.equal(getRevokedWhere().token_hash[Op.ne], hashSessionToken('live-session'));
});
