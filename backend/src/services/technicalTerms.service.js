import crypto from 'node:crypto';
import { Op } from 'sequelize';
import { purgeAccountDataForPermanentBan } from './accountClosure.service.js';

const INCIDENT_THRESHOLD = 5;
const INCIDENT_WINDOW_MS = 10 * 60 * 1000;
const SUSPENSION_MS = 24 * 60 * 60 * 1000;
const PERMANENT_BAN_EXPORT_DAYS = 7;
const BAN_REASON = 'Tres incidentes verificados de solicitudes a rutas administrativas sin autorización.';

export const normalizedEmailHash = (email) => crypto.createHash('sha256').update(String(email || '').trim().toLowerCase()).digest('hex');

export async function recordAdminAccessDenial(db, authenticatedUser, ip = null) {
  if (!authenticatedUser?.id || authenticatedUser.rol !== 'USUARIO') return null;
  return db.sequelize.transaction(async (transaction) => {
    const user = await db.Usuario.findByPk(authenticatedUser.id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!user || user.estado !== 'ACTIVO' || user.permanent_ban_at) return null;

    const now = new Date();
    const windowStart = user.admin_denial_window_at ? new Date(user.admin_denial_window_at) : null;
    const count = !windowStart || now.getTime() - windowStart.getTime() >= INCIDENT_WINDOW_MS
      ? 1
      : Number(user.admin_denial_count || 0) + 1;
    if (count < INCIDENT_THRESHOLD) {
      await user.update({ admin_denial_count: count, admin_denial_window_at: count === 1 ? now : windowStart }, { transaction });
      return null;
    }

    const strike = Number(user.technical_strikes || 0) + 1;
    let sanction = 'ADVERTENCIA';
    let suspensionUntil = null;
    let permanentDeleteAt = null;
    const updates = { admin_denial_count: 0, admin_denial_window_at: null, technical_strikes: strike };
    if (strike === 1) {
      updates.pending_security_notice = true;
    } else if (strike === 2) {
      sanction = 'SUSPENSION_24H';
      suspensionUntil = new Date(now.getTime() + SUSPENSION_MS);
      updates.suspension_until = suspensionUntil;
    } else {
      sanction = 'BLOQUEO_PERMANENTE';
      permanentDeleteAt = new Date(now.getTime() + PERMANENT_BAN_EXPORT_DAYS * 24 * 60 * 60 * 1000);
      updates.estado = 'BLOQUEADO';
      updates.permanent_ban_at = now;
      updates.permanent_ban_delete_at = permanentDeleteAt;
    }
    await user.update(updates, { transaction });

    const emailHash = normalizedEmailHash(user.email);
    await db.InfraccionTecnica.create({
      usuario_id: user.id,
      correo_hash: emailHash,
      senal: 'INTENTO_RUTA_ADMINISTRATIVA_SIN_PERMISO',
      intento_count: INCIDENT_THRESHOLD,
      sancion,
      suspension_hasta: suspensionUntil,
    }, { transaction });
    await db.Auditoria.create({
      usuario_id: user.id,
      accion: `TERMS_TECHNICAL_STRIKE_${strike}`,
      entidad: 'usuarios',
      entidad_id: user.id,
      detalle: { motivo: BAN_REASON, senal: 'INTENTO_RUTA_ADMINISTRATIVA_SIN_PERMISO', intentos: INCIDENT_THRESHOLD, sancion, suspension_hasta: suspensionUntil?.toISOString() || null, eliminar_despues: permanentDeleteAt?.toISOString() || null },
      ip: ip || null,
      resultado: 'OK',
    }, { transaction });

    if (strike >= 2) {
      await db.Sesion.update({ revocada_at: now }, { where: { usuario_id: user.id, revocada_at: null }, transaction });
    }

    return { strike, sanction, suspensionUntil, permanentDeleteAt };
  });
}

export async function consumePendingSecurityNotice(user, db) {
  if (!user.pending_security_notice) return null;
  await user.update({ pending_security_notice: false });
  return {
    title: 'Aviso de seguridad',
    message: 'Registramos cinco solicitudes a funciones administrativas sin autorización en diez minutos. Es la primera advertencia. Si se repite, se aplicarán sanciones progresivas.',
  };
}

export async function isPermanentlyBlockedEmail(db, email, transaction) {
  return Boolean(await db.BloqueoTerminos.findByPk(normalizedEmailHash(email), { transaction }));
}

export async function purgePermanentTechnicalBans(db) {
  const expired = await db.Usuario.findAll({
    where: { permanent_ban_at: { [Op.ne]: null }, permanent_ban_delete_at: { [Op.lte]: new Date() } },
    attributes: ['id', 'email'],
  });
  let deleted = 0;
  for (const item of expired) {
    await db.sequelize.transaction(async (transaction) => {
      const user = await db.Usuario.findByPk(item.id, { transaction, lock: transaction.LOCK.UPDATE });
      if (!user?.permanent_ban_at || !user.permanent_ban_delete_at || new Date(user.permanent_ban_delete_at) > new Date()) return;
      const hash = normalizedEmailHash(user.email);
      await db.BloqueoTerminos.findOrCreate({ where: { correo_hash: hash }, defaults: { correo_hash: hash, motivo: BAN_REASON, creado_at: new Date() }, transaction });
      await purgeAccountDataForPermanentBan(user, db, transaction);
      await db.Auditoria.destroy({ where: { usuario_id: user.id }, transaction });
      await db.InfraccionTecnica.update({ usuario_id: null }, { where: { usuario_id: user.id }, transaction });
      await db.Usuario.destroy({ where: { id: user.id }, transaction });
      deleted += 1;
    });
  }
  return deleted;
}

export const permanentBanExportDays = PERMANENT_BAN_EXPORT_DAYS;
