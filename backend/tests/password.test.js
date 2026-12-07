import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import bcrypt from 'bcryptjs';
import { hashPassword, needsPasswordRehash, verifyPassword } from '../src/utils/password.js';

function makeLegacyScryptHash(password) {
  const N = 16384, r = 8, p = 1;
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64, { N, r, p });
  return `scrypt$${N}$${r}$${p}$${salt.toString('base64url')}$${hash.toString('base64url')}`;
}

test('new passwords use bcrypt with a SHA-256 prehash and verify correctly', async () => {
  const password = 'verdia-password-✓'.repeat(8);
  const stored = await hashPassword(password);
  const bcryptHash = stored.replace('bcrypt-sha256$', '');

  assert.match(bcryptHash, /^\$2[aby]\$12\$/);
  assert.equal(await bcrypt.compare(crypto.createHash('sha256').update(password, 'utf8').digest('base64url'), bcryptHash), true);
  assert.equal(await verifyPassword(password, stored), true);
  assert.equal(await verifyPassword(`${password}x`, stored), false);
  assert.equal(needsPasswordRehash(stored), false);
});

test('legacy scrypt hashes verify and are marked for upgrade', async () => {
  const legacy = makeLegacyScryptHash('legacy-account-pass');

  assert.equal(await verifyPassword('legacy-account-pass', legacy), true);
  assert.equal(await verifyPassword('wrong-password', legacy), false);
  assert.equal(needsPasswordRehash(legacy), true);
  assert.equal(await verifyPassword('anything', 'scrypt$999999999$8$1$bad$bad'), false);
});
