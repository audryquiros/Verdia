import crypto from 'node:crypto';
import { promisify } from 'node:util';
import bcrypt from 'bcryptjs';

const scrypt = promisify(crypto.scrypt);
const BCRYPT_ROUNDS = 12;
const LEGACY_SCRYPT = /^scrypt\$(\d+)\$(\d+)\$(\d+)\$([A-Za-z0-9_-]+)\$([A-Za-z0-9_-]+)$/;
const BCRYPT_HASH = /^\$2[aby]\$\d{2}\$/;
const BCRYPT_PREHASH_PREFIX = 'bcrypt-sha256$';

function prehashPassword(password) {
  return crypto.createHash('sha256').update(password, 'utf8').digest('base64url');
}

export async function hashPassword(password) {
  const digest = prehashPassword(String(password));
  return `${BCRYPT_PREHASH_PREFIX}${await bcrypt.hash(digest, BCRYPT_ROUNDS)}`;
}

export async function verifyPassword(password, storedHash) {
  if (typeof password !== 'string' || !password || typeof storedHash !== 'string') return false;

  if (storedHash.startsWith(BCRYPT_PREHASH_PREFIX)) {
    const hash = storedHash.slice(BCRYPT_PREHASH_PREFIX.length);
    if (!BCRYPT_HASH.test(hash)) return false;
    return bcrypt.compare(prehashPassword(password), hash);
  }

  if (BCRYPT_HASH.test(storedHash)) {
    return bcrypt.compare(password, storedHash);
  }

  const legacy = LEGACY_SCRYPT.exec(storedHash);
  if (!legacy) return false;

  const [, nValue, rValue, pValue, saltValue, hashValue] = legacy;
  const N = Number(nValue), r = Number(rValue), p = Number(pValue);
  const salt = Buffer.from(saltValue, 'base64url');
  const expected = Buffer.from(hashValue, 'base64url');
  const validParameters = Number.isSafeInteger(N) && N >= 4096 && N <= 262144 && (N & (N - 1)) === 0
    && Number.isSafeInteger(r) && r >= 1 && r <= 16
    && Number.isSafeInteger(p) && p >= 1 && p <= 4
    && salt.length >= 8 && salt.length <= 64
    && expected.length >= 32 && expected.length <= 128;

  if (!validParameters) return false;

  try {
    const actual = await scrypt(password, salt, expected.length, {
      N, r, p, maxmem: 128 * 1024 * 1024,
    });
    return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function needsPasswordRehash(storedHash) {
  if (typeof storedHash !== 'string' || !storedHash.startsWith(BCRYPT_PREHASH_PREFIX)) return true;
  const hash = storedHash.slice(BCRYPT_PREHASH_PREFIX.length);
  return !BCRYPT_HASH.test(hash) || bcrypt.getRounds(hash) < BCRYPT_ROUNDS;
}

export function createSessionToken() { return crypto.randomBytes(32).toString('base64url'); }
export function hashSessionToken(token) { return crypto.createHash('sha256').update(token).digest('hex'); }
