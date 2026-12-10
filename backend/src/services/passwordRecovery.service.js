import crypto from 'node:crypto';
import { Op } from 'sequelize';
import { env } from '../config/env.js';
import { hashPassword, hashSessionToken } from '../utils/password.js';
import { isStrongPassword, PASSWORD_POLICY_MESSAGE } from '../utils/passwordPolicy.js';
import { sendTransactionalEmailSafely } from './transactionalEmail.service.js';

const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;
const GENERIC_MESSAGE = 'Si existe una cuenta activa con ese correo, recibirás instrucciones para recuperar el acceso.';

export async function requestPasswordRecovery(email, db) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const user = await db.Usuario.findOne({ where: { email: normalizedEmail, estado: 'ACTIVO' } });
  if (!user) return { message: GENERIC_MESSAGE };

  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
  await db.sequelize.transaction(async (transaction) => {
    await db.PasswordResetToken.update({ consumido_at: new Date() }, {
      where: { usuario_id: user.id, consumido_at: null }, transaction,
    });
    await db.PasswordResetToken.create({ usuario_id: user.id, token_hash: tokenHash, expira_at: expiresAt }, { transaction });
  });

  const resetUrl = `${env.CORS_ORIGIN.replace(/\/$/, '')}/restablecer?token=${encodeURIComponent(rawToken)}`;
  await sendTransactionalEmailSafely('passwordReset', {
    email: user.email,
    name: [user.nombre, user.apellido].filter(Boolean).join(' '),
    resetUrl,
  });
  return { message: GENERIC_MESSAGE };
}

export async function resetPassword({ token, newPassword }, db) {
  if (!isStrongPassword(newPassword)) throw Object.assign(new Error(PASSWORD_POLICY_MESSAGE), { status: 400 });
  if (typeof token !== 'string' || token.length < 32 || token.length > 128) {
    throw Object.assign(new Error('El enlace no es válido o venció. Solicita uno nuevo.'), { status: 400 });
  }

  const tokenHash = hashSessionToken(token);
  const now = new Date();
  await db.sequelize.transaction(async (transaction) => {
    const reset = await db.PasswordResetToken.findOne({
      where: { token_hash: tokenHash, consumido_at: null, expira_at: { [Op.gt]: now } },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!reset) throw Object.assign(new Error('El enlace no es válido o venció. Solicita uno nuevo.'), { status: 400 });

    const user = await db.Usuario.findByPk(reset.usuario_id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!user || user.estado !== 'ACTIVO') {
      throw Object.assign(new Error('No se pudo actualizar la contraseña de esta cuenta.'), { status: 400 });
    }
    await user.update({ password_hash: await hashPassword(newPassword) }, { transaction });
    await reset.update({ consumido_at: now }, { transaction });
    await db.PasswordResetToken.update({ consumido_at: now }, {
      where: { usuario_id: user.id, consumido_at: null }, transaction,
    });
    await db.Sesion.update({ revocada_at: now }, {
      where: { usuario_id: user.id, revocada_at: null }, transaction,
    });
  });
  return { message: 'La contraseña se actualizó. Ya puedes iniciar sesión.' };
}

export async function purgeExpiredPasswordResetTokens(db) {
  return db.PasswordResetToken.destroy({ where: { expira_at: { [Op.lt]: new Date() } } });
}
