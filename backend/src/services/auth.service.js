import { Op } from 'sequelize';
import { hashPassword, hashSessionToken, needsPasswordRehash, verifyPassword, createSessionToken } from '../utils/password.js';
const SESSION_DAYS = 30;
function publicUser(user) { return { id: user.id, email: user.email, nombre: user.nombre, apellido: user.apellido, foto_url: user.foto_url, preferencias: user.preferencias || null, rol: user.role?.nombre || 'USUARIO', email_verificado_at: user.email_verificado_at }; }
export async function login({ email, password, ip, userAgent }, db) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!normalizedEmail || !password) { const error = new Error('Correo y contraseña son obligatorios.'); error.status = 400; throw error; }
  const user = await db.Usuario.findOne({ where: { email: normalizedEmail }, include: [{ model: db.Rol, as: 'role', attributes: ['id', 'nombre'] }] });
  if (!user || !(await verifyPassword(password, user.password_hash))) { const error = new Error('Correo o contraseña incorrectos.'); error.status = 401; throw error; }
  if (user.estado === 'CIERRE_PENDIENTE') { const error = new Error('Esta cuenta tiene un cierre pendiente. Puedes restaurarla durante el plazo de recuperación.'); error.status = 423; throw error; }
  if (user.estado !== 'ACTIVO') { const error = new Error('Correo o contraseña incorrectos.'); error.status = 401; throw error; }
  if (needsPasswordRehash(user.password_hash)) {
    await user.update({ password_hash: await hashPassword(password) });
  }
  const token = createSessionToken();
  const expiraAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db.Sesion.create({ usuario_id: user.id, token_hash: hashSessionToken(token), ip: ip || null, user_agent: userAgent || null, expira_at: expiraAt });
  return { token, expiresAt: expiraAt.toISOString(), user: publicUser(user) };
}

export async function register({ email, password, nombre, apellido }, db) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!normalizedEmail || !password || !String(nombre || '').trim()) {
    const error = new Error('Nombre, correo y contraseña son obligatorios.'); error.status = 400; throw error;
  }

  const transaction = await db.sequelize.transaction();
  let user;
  let role;
  try {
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
  if (!token) return null;
  const session = await db.Sesion.findOne({ where: { token_hash: hashSessionToken(token), revocada_at: null, expira_at: { [Op.gt]: new Date() } }, include: [{ model: db.Usuario, include: [{ model: db.Rol, as: 'role', attributes: ['id', 'nombre'] }] }] });
  if (!session || !session.Usuario || session.Usuario.estado !== 'ACTIVO') return null;
  return { session, user: publicUser(session.Usuario) };
}
export async function logout(token, db) {
  if (!token) return;
  await db.Sesion.update({ revocada_at: new Date() }, { where: { token_hash: hashSessionToken(token), revocada_at: null } });
}
