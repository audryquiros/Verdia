import { Op } from 'sequelize';
import { hashPassword, hashSessionToken, needsPasswordRehash, verifyPassword } from '../utils/password.js';
import { createSessionToken, verifySessionToken } from '../utils/sessionJwt.js';
import { CURRENT_TERMS_VERSION } from '../config/legalTerms.js';
import { CURRENT_PRIVACY_NOTICE_VERSION } from '../config/legalPrivacy.js';
import { isStrongPassword, PASSWORD_POLICY_MESSAGE } from '../utils/passwordPolicy.js';
import { consumePendingSecurityNotice, isPermanentlyBlockedEmail } from './technicalTerms.service.js';
const SESSION_DAYS = 30;
function publicUser(user) { return { id: user.id, email: user.email, nombre: user.nombre, apellido: user.apellido, foto_url: user.foto_url, createdAt: user.createdAt, preferencias: user.preferencias || null, rol: user.role?.nombre || 'USUARIO', email_verificado_at: user.email_verificado_at }; }
export async function login({ email, password, ip, userAgent }, db) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!normalizedEmail || !password) { const error = new Error('Correo y contraseña son obligatorios.'); error.status = 400; throw error; }
  const user = await db.Usuario.findOne({ where: { email: normalizedEmail }, include: [{ model: db.Rol, as: 'role', attributes: ['id', 'nombre'] }] });
  if (!user || !(await verifyPassword(password, user.password_hash))) { const error = new Error('Correo o contraseña incorrectos.'); error.status = 401; throw error; }
  if (user.permanent_ban_at) {
    const error = new Error('Esta cuenta fue bloqueada permanentemente por reincidencia en intentos de acceso administrativo no autorizado. Puedes descargar el reporte de actividad durante siete días.');
    error.status = 423; error.code = 'PERMANENT_TERMS_BLOCK'; error.reportAvailableUntil = user.permanent_ban_delete_at?.toISOString?.() || user.permanent_ban_delete_at || null; throw error;
  }
  if (user.suspension_until && new Date(user.suspension_until) > new Date()) {
    const error = new Error(`Acceso suspendido hasta ${new Intl.DateTimeFormat('es-CR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(user.suspension_until))} por una segunda infracción técnica.`);
    error.status = 423; error.code = 'TEMPORARY_TERMS_SUSPENSION'; error.suspensionUntil = user.suspension_until; throw error;
  }
  if (user.suspension_until) await user.update({ suspension_until: null });
  if (user.estado === 'CIERRE_PENDIENTE') { const error = new Error('Esta cuenta tiene un cierre pendiente. Puedes restaurarla durante el plazo de recuperación.'); error.status = 423; throw error; }
  if (user.estado !== 'ACTIVO') { const error = new Error('Correo o contraseña incorrectos.'); error.status = 401; throw error; }
  if (needsPasswordRehash(user.password_hash)) {
    await user.update({ password_hash: await hashPassword(password) });
  }
  const expiraAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  const token = createSessionToken(user.id, expiraAt);
  await db.Sesion.create({ usuario_id: user.id, token_hash: hashSessionToken(token), ip: ip || null, user_agent: userAgent || null, expira_at: expiraAt });
  const securityNotice = await consumePendingSecurityNotice(user, db);
  return { token, expiresAt: expiraAt.toISOString(), user: publicUser(user), securityNotice };
}

export async function register({ email, password, nombre, apellido, termsVersion, privacyNoticeVersion, adultConfirmed }, db) {
  if (termsVersion !== CURRENT_TERMS_VERSION) { const error = new Error('Debes aceptar la versión vigente de los Términos y condiciones para crear tu cuenta.'); error.status = 400; throw error; }
  if (privacyNoticeVersion !== CURRENT_PRIVACY_NOTICE_VERSION) { const error = new Error('Debes confirmar que leíste el Aviso de privacidad vigente.'); error.status = 400; throw error; }
  if (adultConfirmed !== true) { const error = new Error('Debes confirmar que tienes 18 años o más para crear una cuenta.'); error.status = 400; throw error; }
  if (!isStrongPassword(password)) { const error = new Error(PASSWORD_POLICY_MESSAGE); error.status = 400; throw error; }
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!normalizedEmail || !password || !String(nombre || '').trim()) {
    const error = new Error('Nombre, correo y contraseña son obligatorios.'); error.status = 400; throw error;
  }

  const transaction = await db.sequelize.transaction();
  let user;
  let role;
  try {
    if (await isPermanentlyBlockedEmail(db, normalizedEmail, transaction)) {
      const error = new Error('No es posible crear una cuenta con este correo.'); error.status = 403; throw error;
    }
    const existing = await db.Usuario.findOne({ where: { email: normalizedEmail }, transaction });
    if (existing) {
      const error = new Error('Ya existe una cuenta con ese correo.'); error.status = 409; throw error;
    }
    role = await db.Rol.findOne({ where: { nombre: 'USUARIO', organizacion_id: null }, transaction });
    if (!role) {
      const error = new Error('La base de datos no tiene configurado el rol de usuario.'); error.status = 503; throw error;
    }
    user = await db.Usuario.create({
      email: normalizedEmail,
      password_hash: await hashPassword(password),
      nombre: String(nombre).trim(),
      apellido: apellido ? String(apellido).trim() : null,
      estado: 'ACTIVO',
      rol_id: role.id,
      terminos_version: CURRENT_TERMS_VERSION,
      terminos_aceptados_at: new Date(),
      edad_minima_confirmada_at: new Date(),
      aviso_privacidad_version: CURRENT_PRIVACY_NOTICE_VERSION,
      aviso_privacidad_aceptado_at: new Date(),
    }, { transaction });
    await transaction.commit();
  } catch (error) {
    await transaction.rollback();
    if (error.name === 'SequelizeUniqueConstraintError') {
      const conflict = new Error('Ya existe una cuenta con ese correo.'); conflict.status = 409; throw conflict;
    }
    throw error;
  }

  const userWithRole = { ...user.toJSON(), role };
  return { user: publicUser(userWithRole), message: 'Registro exitoso.' };
}

export async function getSessionUser(token, db) {
  const claims = verifySessionToken(token);
  if (!claims) return null;
  const session = await db.Sesion.findOne({ where: { token_hash: hashSessionToken(token), revocada_at: null, expira_at: { [Op.gt]: new Date() } }, include: [{ model: db.Usuario, include: [{ model: db.Rol, as: 'role', attributes: ['id', 'nombre'] }] }] });
  if (!session || !session.Usuario || session.Usuario.estado !== 'ACTIVO'
    || String(session.usuario_id) !== claims.sub
    || (session.Usuario.suspension_until && new Date(session.Usuario.suspension_until) > new Date())) return null;
  return { session, user: publicUser(session.Usuario) };
}
export async function logout(token, db) {
  if (!verifySessionToken(token)) return;
  await db.Sesion.update({ revocada_at: new Date() }, { where: { token_hash: hashSessionToken(token), revocada_at: null } });
}
