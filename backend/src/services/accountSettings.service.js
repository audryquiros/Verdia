import { Op } from 'sequelize';
import { hashPassword, hashSessionToken, verifyPassword } from '../utils/password.js';
import { isStrongPassword, PASSWORD_POLICY_MESSAGE } from '../utils/passwordPolicy.js';

export const DEFAULT_ACCOUNT_PREFERENCES = Object.freeze({
  language: 'es',
  primaryCurrency: 'CRC',
  theme: 'light',
  fireflies: true,
  textSize: 'medium',
  highContrast: false,
  colorVision: 'normal',
  notifications: {
    commitments: true,
    goals: true,
    services: true,
    vera: true,
    product: false,
    monthlyReport: false,
  },
});

function readPreferences(value) {
  if (typeof value === 'string') {
    try { value = JSON.parse(value); } catch { value = null; }
  }
  const safe = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  return {
    ...DEFAULT_ACCOUNT_PREFERENCES,
    ...safe,
    notifications: { ...DEFAULT_ACCOUNT_PREFERENCES.notifications, ...(safe.notifications || {}) },
  };
}

function publicProfile(user) {
  return {
    id: user.id,
    email: user.email,
    nombre: user.nombre,
    apellido: user.apellido,
    foto_url: user.foto_url,
    email_verificado_at: user.email_verificado_at,
  };
}

export async function getAccountPreferences(userId, db) {
  const user = await db.Usuario.findByPk(userId, { attributes: ['preferencias'] });
  if (!user) throw Object.assign(new Error('No se encontró la cuenta.'), { status: 404 });
  return { preferences: readPreferences(user.preferencias), initialized: Boolean(user.preferencias) };
}

export async function updateAccountPreferences(userId, changes, db) {
  const user = await db.Usuario.findByPk(userId);
  if (!user) throw Object.assign(new Error('No se encontró la cuenta.'), { status: 404 });
  const current = readPreferences(user.preferencias);
  const next = {
    ...current,
    ...changes,
    notifications: { ...current.notifications, ...(changes.notifications || {}) },
  };
  await user.update({ preferencias: next });
  return next;
}

export async function updateAccountProfile(userId, { nombre, apellido }, db) {
  const user = await db.Usuario.findByPk(userId);
  if (!user) throw Object.assign(new Error('No se encontró la cuenta.'), { status: 404 });
  await user.update({ nombre: nombre.trim(), apellido: apellido?.trim() || null });
  return publicProfile(user);
}

export async function changeAccountPassword({ userId, currentPassword, newPassword, token, db }) {
  if (!isStrongPassword(newPassword)) {
    throw Object.assign(new Error(PASSWORD_POLICY_MESSAGE), { status: 400 });
  }
  const user = await db.Usuario.findByPk(userId);
  if (!user || !(await verifyPassword(currentPassword, user.password_hash))) {
    throw Object.assign(new Error('La contraseña actual no es correcta.'), { status: 400 });
  }
  if (currentPassword === newPassword) {
    throw Object.assign(new Error('La nueva contraseña debe ser diferente a la actual.'), { status: 400 });
  }
  await user.update({ password_hash: await hashPassword(newPassword) });
  const currentTokenHash = hashSessionToken(token);
  await db.Sesion.update({ revocada_at: new Date() }, {
    where: { usuario_id: userId, revocada_at: null, token_hash: { [Op.ne]: currentTokenHash } },
  });
}
