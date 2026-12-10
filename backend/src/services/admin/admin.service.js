import { Op, fn, col, QueryTypes } from 'sequelize';
import crypto from 'node:crypto';
import { ADMIN_ROLE_DEFINITIONS } from '../../config/adminPermissions.js';
import { hashPassword, hashSessionToken } from '../../utils/password.js';
import { createSessionToken } from '../../utils/sessionJwt.js';
import { isStrongPassword, PASSWORD_POLICY_MESSAGE } from '../../utils/passwordPolicy.js';
import { CURRENT_TERMS_VERSION } from '../../config/legalTerms.js';
import { env } from '../../config/env.js';
import { isPermanentlyBlockedEmail } from '../technicalTerms.service.js';

export async function listAuditEvents(db) {
  const rows = await db.Auditoria.findAll({
    attributes: ['id', 'usuario_id', 'accion', 'entidad', 'entidad_id', 'detalle', 'ip', 'resultado', 'createdAt'],
    order: [['created_at', 'DESC']],
    limit: 200,
  });
  const userIds = [...new Set(rows.flatMap((row) => {
    const item = row.toJSON();
    return [item.usuario_id, item.entidad === 'usuarios' ? item.entidad_id : null].filter(Boolean).map(String);
  }))];
  const users = userIds.length ? await db.Usuario.findAll({
    where: { id: { [Op.in]: userIds } },
    attributes: ['id', 'nombre', 'apellido', 'email'],
    raw: true,
  }) : [];
  const peopleById = new Map(users.map((person) => [String(person.id), person]));
  const accessActions = new Set(['ADMIN_USER_ACCESS_BLOCKED', 'ADMIN_USER_ACCESS_REACTIVATED']);
  const teamInviteActions = new Set(['ADMIN_TEAM_INVITATION_CREATED', 'ADMIN_TEAM_INVITATION_REVOKED', 'ADMIN_TEAM_INVITATION_ACCEPTED']);
  const supportCaseActions = new Set(['ADMIN_SUPPORT_CASE_ASSIGNED', 'ADMIN_SUPPORT_CASE_UNASSIGNED', 'ADMIN_SUPPORT_CASE_UPDATED']);
  const accountLinkActions = new Set(['ADMIN_ACCOUNT_ACCESS_LINKED']);
  return rows.map((row) => {
    const item = row.toJSON();
    const rawDetail = item.detalle || {};
    const detail = accountLinkActions.has(item.accion) && item.entidad === 'usuarios'
      ? { rol: 'ADMIN' }
      : accessActions.has(item.accion) && item.entidad === 'usuarios'
      ? { estado_anterior: rawDetail.estado_anterior || null, estado_nuevo: rawDetail.estado_nuevo || null, motivo: typeof rawDetail.motivo === 'string' ? rawDetail.motivo : null }
      : item.accion?.startsWith('TERMS_TECHNICAL_STRIKE_') && item.entidad === 'usuarios'
      ? { motivo: typeof rawDetail.motivo === 'string' ? rawDetail.motivo : null, sancion: typeof rawDetail.sancion === 'string' ? rawDetail.sancion : null, intentos: Number(rawDetail.intentos) || null }
      : teamInviteActions.has(item.accion) && item.entidad === 'invitaciones_admin'
        ? { email: typeof rawDetail.email === 'string' ? rawDetail.email : null, rol: typeof rawDetail.rol === 'string' ? rawDetail.rol : null }
        : supportCaseActions.has(item.accion) && item.entidad === 'casos_soporte'
          ? { estado: typeof rawDetail.status === 'string' ? rawDetail.status : null, prioridad: typeof rawDetail.priority === 'string' ? rawDetail.priority : null, asignado: typeof rawDetail.assigned === 'boolean' ? rawDetail.assigned : null }
        : {};
    const actor = peopleById.get(String(item.usuario_id));
    const target = item.entidad === 'usuarios' ? peopleById.get(String(item.entidad_id)) : null;
    return {
      id: item.id,
      accion: item.accion,
      entidad: item.entidad,
      entidad_id: item.entidad_id,
      createdAt: item.createdAt,
      resultado: item.resultado,
      actor: actor ? { id: actor.id, nombre: [actor.nombre, actor.apellido].filter(Boolean).join(' '), email: actor.email } : null,
      persona: target ? { id: target.id, nombre: [target.nombre, target.apellido].filter(Boolean).join(' '), email: target.email } : null,
      detalle: detail,
    };
  });
}

export async function getRagOverview(db) {
  const [
    totalDocuments,
    publishedDocuments,
    draftDocuments,
    inactiveDocuments,
    crmDocuments,
    driveDocuments,
    versions,
    fragments,
    sourcesUsed,
    veraMessages,
    veraSupportCases,
    latestDocument,
  ] = await Promise.all([
    db.Documento.count({ where: { origen: { [Op.in]: ['CRM_ADMIN', 'GOOGLE_DRIVE'] } } }),
    db.Documento.count({ where: { origen: 'CRM_ADMIN', estado: 'PUBLICADO' } }),
    db.Documento.count({ where: { origen: 'CRM_ADMIN', estado: 'BORRADOR' } }),
    db.Documento.count({ where: { origen: { [Op.in]: ['CRM_ADMIN', 'GOOGLE_DRIVE'] }, estado: 'INACTIVO' } }),
    db.Documento.count({ where: { origen: 'CRM_ADMIN' } }),
    db.Documento.count({ where: { origen: 'GOOGLE_DRIVE' } }),
    db.DocumentoVersion.count(),
    db.Fragmento.count(),
    db.FuenteMensaje.count(),
    db.Mensaje.count({ where: { rol: 'VERA' } }),
    db.CasoSoporte.count({ where: { origen: 'VERA' } }),
    db.Documento.findOne({ where: { origen: { [Op.in]: ['CRM_ADMIN', 'GOOGLE_DRIVE'] } }, attributes: ['updatedAt'], order: [['updated_at', 'DESC']] }),
  ]);

  return {
    documents: {
      total: totalDocuments,
      published: publishedDocuments,
      draft: draftDocuments,
      inactive: inactiveDocuments,
      crm: crmDocuments,
      drive: driveDocuments,
      latest: latestDocument?.updatedAt || null,
    },
    versions,
    fragments,
    sourcesUsed,
    veraMessages,
    support: { veraCases: veraSupportCases },
    ingestion: { maxFileSizeMb: 10, allowedTypes: ['PDF', 'DOCX', 'TXT', 'MD', 'JSON'] },
  };
}

export async function getAdminSecurityOverview(db) {
  const customerRole = () => [{ model: db.Rol, as: 'role', attributes: [], where: { nombre: 'USUARIO' }, required: true }];
  const adminRoleNames = Object.keys(ADMIN_ROLE_DEFINITIONS);
  const adminRole = () => [{ model: db.Rol, as: 'role', attributes: [], where: { nombre: { [Op.in]: adminRoleNames } }, required: true }];
  const now = new Date();
  const checks = await Promise.allSettled([
    db.sequelize.authenticate(),
    db.Usuario.count({ where: { estado: { [Op.ne]: 'ELIMINADO' } }, include: customerRole() }),
    db.Usuario.count({ where: { estado: { [Op.ne]: 'ELIMINADO' }, terminos_version: CURRENT_TERMS_VERSION, terminos_aceptados_at: { [Op.ne]: null } }, include: customerRole() }),
    db.Usuario.count({ where: { estado: 'CIERRE_PENDIENTE' }, include: customerRole() }),
    db.Evento.count({ where: { estado: { [Op.in]: ['ERROR', 'FALLIDO'] } } }),
    db.Usuario.count({ where: { estado: 'ACTIVO' }, include: adminRole() }),
    db.Sesion.count({
      where: { revocada_at: null, expira_at: { [Op.gt]: now } },
      include: [{ model: db.Usuario, attributes: [], required: true, where: { estado: 'ACTIVO' }, include: adminRole() }],
    }),
    db.Evento.findOne({ where: { estado: { [Op.in]: ['ERROR', 'FALLIDO'] } }, attributes: ['tipo', 'createdAt'], order: [['created_at', 'DESC']], raw: true }),
  ]);
  const safeError = (result) => {
    if (result.status !== 'rejected') return null;
    const error = result.reason || {};
    const name = /^[A-Za-z][A-Za-z0-9]{0,79}$/.test(error.name || '') ? error.name : 'Error';
    const code = /^[A-Z0-9_]{1,40}$/.test(error.original?.code || error.parent?.code || error.code || '')
      ? (error.original?.code || error.parent?.code || error.code) : null;
    return { type: name, code };
  };
  const values = checks.map((result) => result.status === 'fulfilled' ? result.value : null);
  const [connection, customerAccounts, currentTermsAccepted, pendingClosures, failedJobs, activeAdminAccounts, activeAdminSessions, latestFailedJob] = values;
  const errors = Object.fromEntries(['database', 'customerAccounts', 'currentTermsAccepted', 'pendingClosures', 'failedJobs', 'activeAdminAccounts', 'activeAdminSessions', 'latestFailedJob']
    .map((key, index) => [key, safeError(checks[index])]).filter(([, value]) => value));
  return {
    databaseAvailable: connection !== null,
    checkedAt: now.toISOString(),
    privacy: {
      customerAccounts: customerAccounts === null ? null : Number(customerAccounts),
      currentTermsAccepted: currentTermsAccepted === null ? null : Number(currentTermsAccepted),
      pendingClosures: pendingClosures === null ? null : Number(pendingClosures),
      closureBackupEncryptionConfigured: /^[a-f\d]{64}$/i.test(env.ACCOUNT_CLOSURE_ENCRYPTION_KEY),
    },
    failedJobs: failedJobs === null ? null : Number(failedJobs),
    activeAdminAccounts: activeAdminAccounts === null ? null : Number(activeAdminAccounts),
    activeAdminSessions: activeAdminSessions === null ? null : Number(activeAdminSessions),
    latestFailedJob: latestFailedJob ? { type: latestFailedJob.tipo, occurredAt: latestFailedJob.createdAt } : null,
    errors,
  };
}

export async function getAdminDashboard(db, requestedPeriod = 7) {
  const period = [7, 30, 90].includes(Number(requestedPeriod)) ? Number(requestedPeriod) : 7;
  const activityStart = new Date();
  activityStart.setHours(0, 0, 0, 0);
  activityStart.setDate(activityStart.getDate() - (period - 1));
  const activityEnd = new Date(activityStart);
  activityEnd.setDate(activityEnd.getDate() + period);
  const periodDateRange = { [Op.gte]: activityStart, [Op.lt]: activityEnd };
  const openStatuses = ['NUEVO', 'EN_PROGRESO', 'ESPERANDO_USUARIO'];
  const clientRole = () => [{ model: db.Rol, as: 'role', attributes: [], where: { nombre: 'USUARIO' }, required: true }];
  const [users, newUsers, openCases, docs, events, rag, userActivity, caseActivity, veraReplies, repliesWithSources, escalatedCases, supportByStatus, recentUsers, attentionCases] = await Promise.all([
    db.Usuario.count({ where: { estado: { [Op.ne]: 'ELIMINADO' } }, include: clientRole() }),
    db.Usuario.count({ where: { estado: { [Op.ne]: 'ELIMINADO' }, createdAt: periodDateRange }, include: clientRole() }),
    db.CasoSoporte.count({ where: { estado: { [Op.in]: openStatuses } } }),
    db.Documento.count({ where: { origen: 'CRM_ADMIN', estado: 'PUBLICADO' } }),
    db.Evento.count({ where: { tipo: { [Op.like]: 'VERA_%' } } }),
    getRagOverview(db),
    db.Usuario.findAll({
      attributes: [[fn('DATE', col('Usuario.created_at')), 'date'], [fn('COUNT', col('Usuario.id')), 'total']],
      where: { estado: { [Op.ne]: 'ELIMINADO' }, createdAt: periodDateRange },
      include: clientRole(),
      group: [fn('DATE', col('Usuario.created_at'))],
      order: [[fn('DATE', col('Usuario.created_at')), 'ASC']],
      raw: true,
    }),
    db.CasoSoporte.findAll({
      attributes: [[fn('DATE', col('created_at')), 'date'], [fn('COUNT', col('id')), 'total']],
      where: { createdAt: periodDateRange },
      group: [fn('DATE', col('created_at'))],
      order: [[fn('DATE', col('created_at')), 'ASC']],
      raw: true,
    }),
    db.Mensaje.count({ where: { rol: 'VERA', createdAt: periodDateRange } }),
    db.FuenteMensaje.count({
      distinct: true,
      col: 'mensaje_id',
      include: [{ model: db.Mensaje, where: { rol: 'VERA', createdAt: periodDateRange }, required: true }],
    }),
    db.CasoSoporte.count({ where: { origen: 'VERA', createdAt: periodDateRange } }),
    db.CasoSoporte.findAll({
      attributes: ['estado', [fn('COUNT', col('id')), 'total']],
      group: ['estado'],
      raw: true,
    }),
    db.Usuario.findAll({
      attributes: ['id', 'nombre', 'apellido', 'email', 'estado', 'createdAt'],
      where: { estado: { [Op.ne]: 'ELIMINADO' } },
      include: clientRole(),
      order: [['created_at', 'DESC']],
      limit: 5,
    }),
    db.CasoSoporte.findAll({
      attributes: ['id', 'asunto', 'estado', 'prioridad', 'origen', 'createdAt', 'updatedAt'],
      include: [{ model: db.Usuario, as: 'usuario', attributes: ['nombre', 'apellido', 'email'], required: true }],
      where: { estado: { [Op.in]: openStatuses } },
      order: [['updated_at', 'ASC']],
      limit: 25,
    }),
  ]);
  const priorityOrder = { URGENTE: 0, ALTA: 1, NORMAL: 2, BAJA: 3 };
  const activeCaseCounts = Object.fromEntries(openStatuses.map((status) => [status, Number(supportByStatus.find((item) => item.estado === status)?.total) || 0]));
  return {
    users,
    period,
    periodStats: { newUsers, veraReplies, repliesWithSources, escalatedCases },
    openCases,
    openCaseCounts: activeCaseCounts,
    publishedKnowledge: docs,
    veraEvents: events,
    rag,
    userActivity: userActivity.map((item) => ({ date: String(item.date).slice(0, 10), total: Number(item.total) || 0 })),
    caseActivity: caseActivity.map((item) => ({ date: String(item.date).slice(0, 10), total: Number(item.total) || 0 })),
    supportByStatus: supportByStatus.map((item) => ({ status: item.estado, total: Number(item.total) || 0 })),
    recentUsers: recentUsers.map((item) => item.toJSON()),
    recentCases: attentionCases
      .sort((a, b) => (priorityOrder[a.prioridad] ?? 2) - (priorityOrder[b.prioridad] ?? 2) || new Date(a.updatedAt) - new Date(b.updatedAt))
      .slice(0, 5)
      .map((item) => item.toJSON()),
  };
}

export async function getAdminAnalytics(db, requestedPeriod = 30) {
  const period = [7, 30, 90].includes(Number(requestedPeriod)) ? Number(requestedPeriod) : 30;
  const periodStart = new Date();
  periodStart.setHours(0, 0, 0, 0);
  periodStart.setDate(periodStart.getDate() - (period - 1));
  const periodEnd = new Date(periodStart);
  periodEnd.setDate(periodEnd.getDate() + period);
  const active7Start = new Date(periodEnd);
  active7Start.setDate(active7Start.getDate() - 7);
  const active30Start = new Date(periodEnd);
  active30Start.setDate(active30Start.getDate() - 30);
  const replacements = { periodStart, periodEnd, active7Start, active30Start };
  const firstReplyHours = 'EXTRACT(EPOCH FROM (first_reply.first_replied_at - c.created_at)) / 3600';
  const resolutionHours = 'EXTRACT(EPOCH FROM (c.resuelto_at - c.created_at)) / 3600';
  const [overviewRows, registrations, dailyActive, veraRows, proposalRows, supportByStatus] = await Promise.all([
    db.sequelize.query(`
      SELECT
        (SELECT COUNT(*) FROM usuarios u JOIN roles r ON r.id = u.rol_id WHERE r.nombre = 'USUARIO' AND u.estado <> 'ELIMINADO') AS "registeredUsers",
        (SELECT COUNT(*) FROM usuarios u JOIN roles r ON r.id = u.rol_id WHERE r.nombre = 'USUARIO' AND u.estado <> 'ELIMINADO' AND u.created_at >= :periodStart AND u.created_at < :periodEnd) AS "newUsers",
        (SELECT COUNT(DISTINCT s.usuario_id) FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id JOIN roles r ON r.id = u.rol_id WHERE r.nombre = 'USUARIO' AND u.estado = 'ACTIVO' AND s.created_at >= :active7Start AND s.created_at < :periodEnd) AS "activeUsers7Days",
        (SELECT COUNT(DISTINCT s.usuario_id) FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id JOIN roles r ON r.id = u.rol_id WHERE r.nombre = 'USUARIO' AND u.estado = 'ACTIVO' AND s.created_at >= :active30Start AND s.created_at < :periodEnd) AS "activeUsers30Days",
        (SELECT COUNT(*) FROM (
          SELECT s.usuario_id FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id JOIN roles r ON r.id = u.rol_id
          WHERE r.nombre = 'USUARIO' AND u.estado = 'ACTIVO' AND s.created_at >= :active30Start AND s.created_at < :periodEnd
          GROUP BY s.usuario_id HAVING SUM(CASE WHEN s.created_at < :active7Start THEN 1 ELSE 0 END) > 0 AND SUM(CASE WHEN s.created_at >= :active7Start THEN 1 ELSE 0 END) > 0
        ) returning_users) AS "returningUsers",
        (SELECT COUNT(DISTINCT e.usuario_id) FROM espacios_financieros e JOIN usuarios u ON u.id = e.usuario_id JOIN roles r ON r.id = u.rol_id WHERE r.nombre = 'USUARIO' AND u.estado <> 'ELIMINADO') AS "usersWithWorkspace",
        (SELECT COUNT(DISTINCT e.usuario_id) FROM espacios_financieros e JOIN usuarios u ON u.id = e.usuario_id JOIN roles r ON r.id = u.rol_id JOIN movimientos m ON m.espacio_financiero_id = e.id AND m.estado = 'CONFIRMADO' WHERE r.nombre = 'USUARIO' AND u.estado <> 'ELIMINADO') AS "usersWithConfirmedMovements",
        (SELECT COUNT(DISTINCT e.usuario_id) FROM espacios_financieros e JOIN usuarios u ON u.id = e.usuario_id JOIN roles r ON r.id = u.rol_id JOIN presupuestos p ON p.espacio_financiero_id = e.id WHERE r.nombre = 'USUARIO' AND u.estado <> 'ELIMINADO') AS "usersWithBudgets",
        (SELECT COUNT(*) FROM casos_soporte c JOIN usuarios u ON u.id = c.usuario_id JOIN roles r ON r.id = u.rol_id WHERE r.nombre = 'USUARIO' AND c.created_at >= :periodStart AND c.created_at < :periodEnd) AS "newCases",
        (SELECT AVG(${firstReplyHours}) FROM casos_soporte c JOIN usuarios u ON u.id = c.usuario_id JOIN roles r ON r.id = u.rol_id JOIN (SELECT caso_soporte_id, MIN(created_at) AS first_replied_at FROM mensajes_soporte WHERE autor_tipo = 'ADMIN' GROUP BY caso_soporte_id) first_reply ON first_reply.caso_soporte_id = c.id WHERE r.nombre = 'USUARIO' AND c.created_at >= :periodStart AND c.created_at < :periodEnd) AS "averageFirstReplyHours",
        (SELECT AVG(${resolutionHours}) FROM casos_soporte c JOIN usuarios u ON u.id = c.usuario_id JOIN roles r ON r.id = u.rol_id WHERE r.nombre = 'USUARIO' AND c.resuelto_at IS NOT NULL AND c.created_at >= :periodStart AND c.created_at < :periodEnd) AS "averageResolutionHours"
    `, { replacements, type: QueryTypes.SELECT }),
    db.sequelize.query(`SELECT DATE(u.created_at) AS date, COUNT(*) AS total FROM usuarios u JOIN roles r ON r.id = u.rol_id WHERE r.nombre = 'USUARIO' AND u.estado <> 'ELIMINADO' AND u.created_at >= :periodStart AND u.created_at < :periodEnd GROUP BY DATE(u.created_at) ORDER BY DATE(u.created_at)`, { replacements, type: QueryTypes.SELECT }),
    db.sequelize.query(`SELECT DATE(s.created_at) AS date, COUNT(DISTINCT s.usuario_id) AS total FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id JOIN roles r ON r.id = u.rol_id WHERE r.nombre = 'USUARIO' AND u.estado = 'ACTIVO' AND s.created_at >= :periodStart AND s.created_at < :periodEnd GROUP BY DATE(s.created_at) ORDER BY DATE(s.created_at)`, { replacements, type: QueryTypes.SELECT }),
    db.sequelize.query(`SELECT COUNT(DISTINCT m.id) AS messages, COUNT(DISTINCT c.usuario_id) AS users, COUNT(DISTINCT fm.mensaje_id) AS "messagesWithSources" FROM mensajes m JOIN conversaciones c ON c.id = m.conversacion_id JOIN usuarios u ON u.id = c.usuario_id JOIN roles r ON r.id = u.rol_id LEFT JOIN fuentes_mensaje fm ON fm.mensaje_id = m.id WHERE r.nombre = 'USUARIO' AND m.rol = 'VERA' AND m.created_at >= :periodStart AND m.created_at < :periodEnd`, { replacements, type: QueryTypes.SELECT }),
    db.sequelize.query(`SELECT p.estado, COUNT(*) AS total FROM propuestas_vera p JOIN mensajes m ON m.id = p.mensaje_id JOIN conversaciones c ON c.id = m.conversacion_id JOIN usuarios u ON u.id = c.usuario_id JOIN roles r ON r.id = u.rol_id WHERE r.nombre = 'USUARIO' AND p.created_at >= :periodStart AND p.created_at < :periodEnd GROUP BY p.estado`, { replacements, type: QueryTypes.SELECT }),
    db.sequelize.query(`SELECT c.estado, COUNT(*) AS total FROM casos_soporte c JOIN usuarios u ON u.id = c.usuario_id JOIN roles r ON r.id = u.rol_id WHERE r.nombre = 'USUARIO' AND c.estado IN ('NUEVO','EN_PROGRESO','ESPERANDO_USUARIO') GROUP BY c.estado`, { type: QueryTypes.SELECT }),
  ]);
  const overview = overviewRows[0] || {};
  const number = (value) => Number(value) || 0;
  const sqlDateKey = (value) => value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);
  const localDateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const byDate = (rows) => new Map(rows.map((row) => [sqlDateKey(row.date), number(row.total)]));
  const newByDate = byDate(registrations);
  const activeByDate = byDate(dailyActive);
  const activity = [];
  for (let day = new Date(periodStart); day < periodEnd; day.setDate(day.getDate() + 1)) {
    const date = localDateKey(day);
    activity.push({ date, newUsers: newByDate.get(date) || 0, activeUsers: activeByDate.get(date) || 0 });
  }
  const proposals = Object.fromEntries(proposalRows.map((row) => [row.estado, number(row.total)]));
  const decisions = (proposals.CONFIRMADA || 0) + (proposals.RECHAZADA || 0);
  const support = Object.fromEntries(supportByStatus.map((row) => [row.estado, number(row.total)]));
  const openCases = (support.NUEVO || 0) + (support.EN_PROGRESO || 0) + (support.ESPERANDO_USUARIO || 0);
  const vera = veraRows[0] || {};
  const openProposalCount = proposals.PENDIENTE || 0;
  return {
    period,
    users: {
      registered: number(overview.registeredUsers), newInPeriod: number(overview.newUsers),
      active7Days: number(overview.activeUsers7Days), active30Days: number(overview.activeUsers30Days),
      returnedAfterPriorActivity: number(overview.returningUsers),
    },
    activation: {
      registered: number(overview.registeredUsers), workspace: number(overview.usersWithWorkspace),
      confirmedMovement: number(overview.usersWithConfirmedMovements), budget: number(overview.usersWithBudgets),
    },
    activity,
    vera: {
      messages: number(vera.messages), users: number(vera.users), messagesWithSources: number(vera.messagesWithSources),
      sourceCoveragePercent: number(vera.messages) ? Math.round(number(vera.messagesWithSources) / number(vera.messages) * 100) : null,
      proposals, decidedProposals: decisions,
      acceptancePercent: decisions ? Math.round((proposals.CONFIRMADA || 0) / decisions * 100) : null,
      pendingProposals: openProposalCount,
    },
    support: {
      newCases: number(overview.newCases), openCases, byStatus: support,
      averageFirstReplyHours: overview.averageFirstReplyHours == null ? null : Number(overview.averageFirstReplyHours),
      averageResolutionHours: overview.averageResolutionHours == null ? null : Number(overview.averageResolutionHours),
    },
  };
}

export async function listUsers(db, { search = '', status = '', limit = 50, offset = 0 } = {}) {
  const normalizedSearch = String(search).trim();
  const allowedStatuses = ['ACTIVO', 'BLOQUEADO', 'CIERRE_PENDIENTE', 'ELIMINADO'];
  const where = {};
  if (normalizedSearch) {
    where[Op.or] = [
      { email: { [Op.like]: `%${normalizedSearch}%` } },
      { nombre: { [Op.like]: `%${normalizedSearch}%` } },
      { apellido: { [Op.like]: `%${normalizedSearch}%` } },
    ];
  }
  if (allowedStatuses.includes(status)) where.estado = status;
  const { rows, count } = await db.Usuario.findAndCountAll({
    where,
    attributes: ['id', 'email', 'nombre', 'apellido', 'rol_id', 'estado', 'createdAt', 'updatedAt'],
    include: [{ model: db.Rol, as: 'role', attributes: ['id', 'nombre'], where: { nombre: 'USUARIO' }, required: true }],
    order: [['id', 'DESC']],
    limit: Math.min(Number(limit) || 50, 100),
    offset: Math.max(Number(offset) || 0, 0),
  });
  return { users: rows.map((row) => ({ ...row.toJSON(), rol: row.role?.nombre || 'USUARIO' })), total: count };
}

export async function listAdminTeam(db) {
  const adminRoles = Object.keys(ADMIN_ROLE_DEFINITIONS);
  const users = await db.Usuario.findAll({
    where: { estado: { [Op.ne]: 'ELIMINADO' } },
    attributes: ['id', 'email', 'nombre', 'apellido', 'estado', 'createdAt'],
    include: [{ model: db.Rol, as: 'role', attributes: ['id', 'nombre', 'descripcion'], where: { nombre: { [Op.in]: adminRoles } }, required: true }],
    order: [['created_at', 'ASC']],
  });
  const [roles, invitations] = await Promise.all([
    db.Rol.findAll({ where: { organizacion_id: null, nombre: { [Op.in]: adminRoles } }, attributes: ['id', 'nombre', 'descripcion'], order: [['nombre', 'ASC']] }),
    db.InvitacionAdmin.findAll({ where: { aceptada_at: null, revocada_at: null, expira_at: { [Op.gt]: new Date() } }, include: [{ model: db.Rol, attributes: ['nombre'] }], order: [['created_at', 'DESC']] }),
  ]);
  return {
    members: users.map((user) => ({ ...user.toJSON(), rol: user.role?.nombre || 'ADMIN' })),
    roles: roles.filter((role) => role.nombre !== 'ADMIN').map((role) => ({ ...role.toJSON(), ...ADMIN_ROLE_DEFINITIONS[role.nombre] })),
    invitations: invitations.map((invite) => ({ id: invite.id, email: invite.email, expira_at: invite.expira_at, rol: invite.Rol?.nombre || 'CRM_SUPPORT' })),
  };
}

const inviteTokenHash = (token) => crypto.createHash('sha256').update(token).digest('hex');

export async function createAdminInvitation(db, { email, roleName, inviterId, ip }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || normalizedEmail.length > 254) {
    throw Object.assign(new Error('Ingresa un correo válido.'), { status: 400 });
  }
  if (!ADMIN_ROLE_DEFINITIONS[roleName] || roleName === 'ADMIN') {
    throw Object.assign(new Error('Selecciona uno de los roles internos disponibles.'), { status: 400 });
  }
  const role = await db.Rol.findOne({ where: { nombre: roleName, organizacion_id: null } });
  if (!role) throw Object.assign(new Error('El rol solicitado no está configurado. Ejecuta las migraciones del backend.'), { status: 503 });
  if (await isPermanentlyBlockedEmail(db, normalizedEmail)) throw Object.assign(new Error('Este correo no está disponible para una nueva invitación.'), { status: 403 });
  const existingUser = await db.Usuario.findOne({ where: { email: normalizedEmail } });
  if (existingUser) throw Object.assign(new Error('Ya existe una cuenta con ese correo. No se puede convertir una cuenta de cliente en una invitación interna.'), { status: 409 });
  const existingInvite = await db.InvitacionAdmin.findOne({ where: { email: normalizedEmail, aceptada_at: null, revocada_at: null, expira_at: { [Op.gt]: new Date() } } });
  if (existingInvite) throw Object.assign(new Error('Ya hay una invitación vigente para ese correo.'), { status: 409 });

  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);
  const invite = await db.InvitacionAdmin.create({ email: normalizedEmail, rol_id: role.id, token_hash: inviteTokenHash(token), invitado_por_usuario_id: inviterId, expira_at: expiresAt });
  await db.Auditoria.create({ usuario_id: inviterId, accion: 'ADMIN_TEAM_INVITATION_CREATED', entidad: 'invitaciones_admin', entidad_id: invite.id, detalle: { email: normalizedEmail, rol: roleName, expira_at: expiresAt.toISOString() }, ip: ip || null, resultado: 'OK' });
  return { invitation: { id: invite.id, email: invite.email, rol: roleName, expira_at: expiresAt }, token };
}

export async function getAdminInvitation(db, token) {
  const invite = await db.InvitacionAdmin.findOne({ where: { token_hash: inviteTokenHash(token), aceptada_at: null, revocada_at: null, expira_at: { [Op.gt]: new Date() } }, include: [{ model: db.Rol, attributes: ['nombre', 'descripcion'] }] });
  if (!invite) return null;
  const roleName = invite.Rol?.nombre;
  return { email: invite.email, role: roleName, roleLabel: ADMIN_ROLE_DEFINITIONS[roleName]?.label || roleName, expiresAt: invite.expira_at };
}

export async function acceptAdminInvitation(db, { token, nombre, apellido, password, ip, userAgent }) {
  if (!isStrongPassword(password)) throw Object.assign(new Error(PASSWORD_POLICY_MESSAGE), { status: 400 });
  const transaction = await db.sequelize.transaction();
  try {
    const invite = await db.InvitacionAdmin.findOne({ where: { token_hash: inviteTokenHash(token), aceptada_at: null, revocada_at: null, expira_at: { [Op.gt]: new Date() } }, include: [{ model: db.Rol, attributes: ['id', 'nombre'] }], transaction, lock: { level: transaction.LOCK.UPDATE, of: db.InvitacionAdmin } });
    if (!invite) throw Object.assign(new Error('La invitación no es válida, venció o ya fue utilizada.'), { status: 410 });
    const existingUser = await db.Usuario.findOne({ where: { email: invite.email }, transaction, lock: transaction.LOCK.UPDATE });
    if (await isPermanentlyBlockedEmail(db, invite.email, transaction)) throw Object.assign(new Error('Este correo no está disponible para una cuenta administrativa.'), { status: 403 });
    if (existingUser) throw Object.assign(new Error('Ya existe una cuenta con este correo. Solicita una nueva invitación para la cuenta correspondiente.'), { status: 409 });
    const user = await db.Usuario.create({ email: invite.email, password_hash: await hashPassword(password), nombre: String(nombre).trim(), apellido: apellido ? String(apellido).trim() : null, rol_id: invite.Rol.id, estado: 'ACTIVO', email_verificado_at: new Date() }, { transaction });
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const tokenValue = createSessionToken(user.id, expiresAt);
    await db.Sesion.create({ usuario_id: user.id, token_hash: hashSessionToken(tokenValue), ip: ip || null, user_agent: userAgent || null, expira_at: expiresAt }, { transaction });
    await invite.update({ aceptada_at: new Date() }, { transaction });
    await db.Auditoria.create({ usuario_id: user.id, accion: 'ADMIN_TEAM_INVITATION_ACCEPTED', entidad: 'invitaciones_admin', entidad_id: invite.id, detalle: { rol: invite.Rol.nombre }, ip: ip || null, resultado: 'OK' }, { transaction });
    await transaction.commit();
    return { token: tokenValue, expiresAt: expiresAt.toISOString(), user: { id: user.id, email: user.email, nombre: user.nombre, apellido: user.apellido, rol: invite.Rol.nombre } };
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

export async function revokeAdminInvitation(db, { invitationId, adminId, ip }) {
  const transaction = await db.sequelize.transaction();
  try {
    const invite = await db.InvitacionAdmin.findOne({ where: { id: invitationId, aceptada_at: null, revocada_at: null }, include: [{ model: db.Rol, attributes: ['nombre'] }], transaction, lock: { level: transaction.LOCK.UPDATE, of: db.InvitacionAdmin } });
    if (!invite) throw Object.assign(new Error('La invitación ya no está pendiente.'), { status: 404 });
    await invite.update({ revocada_at: new Date() }, { transaction });
    await db.Auditoria.create({ usuario_id: adminId, accion: 'ADMIN_TEAM_INVITATION_REVOKED', entidad: 'invitaciones_admin', entidad_id: invite.id, detalle: { email: invite.email, rol: invite.Rol?.nombre || null }, ip: ip || null, resultado: 'OK' }, { transaction });
    await transaction.commit();
    return { id: invite.id, revoked: true };
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

export async function getUserCrmProfile(db, userId) {
  const user = await db.Usuario.findByPk(userId, {
    attributes: ['id', 'email', 'nombre', 'apellido', 'rol_id', 'estado', 'createdAt', 'updatedAt', 'permanent_ban_at', 'permanent_ban_delete_at'],
    include: [{ model: db.Rol, as: 'role', attributes: ['id', 'nombre'], where: { nombre: 'USUARIO' }, required: true }],
  });
  if (!user) return null;

  const [spaces, cases, totalCases, latestBlockEvent] = await Promise.all([
    db.EspacioFinanciero.findAll({ where: { usuario_id: userId }, attributes: ['id'], raw: true }),
    db.CasoSoporte.findAll({
      where: { usuario_id: userId },
      attributes: ['id', 'asunto', 'estado', 'prioridad', 'origen', 'createdAt', 'updatedAt', 'resuelto_at'],
      order: [['updated_at', 'DESC']],
      limit: 20,
    }),
    db.CasoSoporte.count({ where: { usuario_id: userId } }),
    user.estado === 'BLOQUEADO'
      ? db.Auditoria.findOne({
        where: { entidad: 'usuarios', entidad_id: userId, accion: user.permanent_ban_at ? 'TERMS_TECHNICAL_STRIKE_3' : 'ADMIN_USER_ACCESS_BLOCKED', resultado: 'OK' },
        attributes: ['detalle', 'createdAt'],
        order: [['createdAt', 'DESC']],
      })
      : Promise.resolve(null),
  ]);
  const spaceIds = spaces.map((space) => space.id);
  const usage = spaceIds.length ? await Promise.all([
    db.Cuenta.count({ where: { espacio_financiero_id: { [Op.in]: spaceIds } } }),
    db.Movimiento.count({ where: { espacio_financiero_id: { [Op.in]: spaceIds }, estado: 'CONFIRMADO' } }),
    db.Presupuesto.count({ where: { espacio_financiero_id: { [Op.in]: spaceIds } } }),
    db.Meta.count({ where: { espacio_financiero_id: { [Op.in]: spaceIds } } }),
  ]) : [0, 0, 0, 0];
  const [accounts, confirmedMovements, budgets, goals] = usage.map(Number);
  return {
    user: { ...user.toJSON(), rol: user.role?.nombre || 'USUARIO' },
    access: user.estado === 'BLOQUEADO' ? {
      blockedAt: latestBlockEvent?.createdAt || null,
      blockReason: typeof latestBlockEvent?.detalle?.motivo === 'string' ? latestBlockEvent.detalle.motivo : null,
    } : null,
    usage: { accounts, confirmedMovements, budgets, goals },
    activation: {
      accountCreated: accounts > 0,
      firstMovement: confirmedMovements > 0,
      firstBudget: budgets > 0,
      currentStage: budgets > 0 ? 'PRESUPUESTO' : confirmedMovements > 0 ? 'MOVIMIENTO' : accounts > 0 ? 'CUENTA' : 'REGISTRO',
    },
    support: {
      totalCases,
      openCases: cases.filter((item) => !['RESUELTO', 'CERRADO'].includes(item.estado)).length,
      latestActivityAt: cases[0]?.updatedAt || null,
      cases,
    },
  };
}

export async function updateUserAccessStatus(db, { userId, status, reason, adminId, ip }) {
  const transaction = await db.sequelize.transaction();
  try {
    const user = await db.Usuario.findOne({
      where: { id: userId },
      attributes: ['id', 'email', 'nombre', 'apellido', 'rol_id', 'estado', 'createdAt', 'updatedAt', 'permanent_ban_at'],
      include: [{ model: db.Rol, as: 'role', attributes: ['id', 'nombre'], where: { nombre: 'USUARIO' }, required: true }],
      transaction,
      lock: { level: transaction.LOCK.UPDATE, of: db.Usuario },
    });
    if (!user) throw Object.assign(new Error('Usuario no encontrado.'), { status: 404 });
    if (!['ACTIVO', 'BLOQUEADO'].includes(user.estado)) {
      throw Object.assign(new Error('Esta cuenta está en un proceso de cierre y no puede cambiarse desde esta acción.'), { status: 409 });
    }
    if (user.permanent_ban_at && status === 'ACTIVO') {
      throw Object.assign(new Error('Este bloqueo es permanente y no puede reactivarse desde el CRM.'), { status: 409 });
    }
    if (status === 'BLOQUEADO' && user.estado !== 'ACTIVO') {
      throw Object.assign(new Error('La cuenta ya no está activa.'), { status: 409 });
    }
    if (status === 'ACTIVO' && user.estado !== 'BLOQUEADO') {
      throw Object.assign(new Error('Solo puedes reactivar una cuenta bloqueada.'), { status: 409 });
    }

    const previousStatus = user.estado;
    await user.update({ estado: status }, { transaction });
    if (status === 'BLOQUEADO') {
      await db.Sesion.update({ revocada_at: new Date() }, { where: { usuario_id: user.id, revocada_at: null }, transaction });
    }
    await db.Auditoria.create({
      usuario_id: adminId,
      accion: status === 'BLOQUEADO' ? 'ADMIN_USER_ACCESS_BLOCKED' : 'ADMIN_USER_ACCESS_REACTIVATED',
      entidad: 'usuarios',
      entidad_id: user.id,
      detalle: { estado_anterior: previousStatus, estado_nuevo: status, motivo: reason },
      ip: ip || null,
      resultado: 'OK',
    }, { transaction });
    await transaction.commit();
    return { ...user.toJSON(), rol: user.role?.nombre || 'USUARIO' };
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

export async function listKnowledge(db) {
  const documents = await db.Documento.findAll({
    where: { [Op.or]: [{ origen: 'CRM_ADMIN' }, { origen: 'GOOGLE_DRIVE', espacio_financiero_id: null }] },
    attributes: ['id', 'origen', 'nombre', 'descripcion', 'tipo', 'mime_type', 'estado', 'ruta_url', 'publicado_at', 'createdAt', 'updatedAt'],
    include: [{ model: db.DocumentoVersion, attributes: ['id', 'version', 'tamano_bytes', 'createdAt'], separate: true, order: [['version', 'DESC']], limit: 1 }],
    order: [['updated_at', 'DESC']],
  });
  const versionIds = documents.flatMap((doc) => {
    const json = doc.toJSON();
    return (json.DocumentoVersions || []).map((version) => version.id);
  });
  const fragmentRows = versionIds.length
    ? await db.Fragmento.findAll({ attributes: ['documento_version_id', [fn('COUNT', col('id')), 'count']], where: { documento_version_id: { [Op.in]: versionIds } }, group: ['documento_version_id'], raw: true })
    : [];
  const fragmentCounts = new Map(fragmentRows.map((row) => [String(row.documento_version_id), Number(row.count)]));
  return documents.map((doc) => {
    const json = doc.toJSON();
    const latestVersion = json.DocumentoVersions?.[0] || null;
    return {
      ...json,
      latestVersion: latestVersion ? latestVersion.version : null,
      latestSizeBytes: latestVersion ? latestVersion.tamano_bytes : null,
      fragmentCount: latestVersion ? (fragmentCounts.get(String(latestVersion.id)) || 0) : 0,
    };
  });
}

export async function listSupportCases(db, { status } = {}) {
  const where = status ? { estado: status } : {};
  const cases = await db.CasoSoporte.findAll({
    where,
    include: [
      { model: db.Usuario, as: 'usuario', attributes: ['id', 'email', 'nombre', 'apellido'] },
      { model: db.Usuario, as: 'asignadoA', attributes: ['id', 'nombre', 'apellido'] },
      { model: db.MensajeSoporte, attributes: ['id', 'autor_tipo', 'contenido', 'createdAt'], separate: true, limit: 1, order: [['created_at', 'DESC']] },
    ],
    order: [['updated_at', 'DESC']],
    limit: 100,
  });
  return cases.map((supportCase) => {
    const item = supportCase.toJSON();
    item.MensajeSoportes = (item.MensajeSoportes || []).slice(0, 1).map((message) => ({
      ...message,
      contenido: String(message.contenido || '').slice(0, 220),
    }));
    return item;
  });
}

export async function getSupportCase(db, id) {
  return db.CasoSoporte.findByPk(id, {
    include: [
      { model: db.Usuario, as: 'usuario', attributes: ['id', 'email', 'nombre', 'apellido'] },
      { model: db.Usuario, as: 'asignadoA', attributes: ['id', 'nombre', 'apellido'] },
      { model: db.MensajeSoporte, include: [{ model: db.Usuario, as: 'autor', attributes: ['id', 'nombre', 'apellido'], include: [{ model: db.Rol, as: 'role', attributes: ['nombre'] }] }], order: [['created_at', 'ASC']] },
    ],
  });
}

export async function createSupportCase(db, { userId, asunto, mensaje, origen = 'USUARIO', categoria = 'OTRO' }) {
  const caso = await db.CasoSoporte.create({ usuario_id: userId, asunto, mensaje_inicial: mensaje, origen, categoria });
  await db.MensajeSoporte.create({ caso_soporte_id: caso.id, autor_tipo: 'USUARIO', autor_usuario_id: userId, contenido: mensaje });
  return caso;
}

export async function addSupportMessage(db, { caseId, authorId, authorType, content }) {
  const caso = await db.CasoSoporte.findByPk(caseId);
  if (!caso) throw Object.assign(new Error('Caso de soporte no encontrado.'), { status: 404 });
  await db.MensajeSoporte.create({ caso_soporte_id: caseId, autor_tipo: authorType, autor_usuario_id: authorId || null, contenido: content });
  const nextStatus = authorType === 'ADMIN' ? 'ESPERANDO_USUARIO' : 'EN_PROGRESO';
  await caso.update({ estado: nextStatus });
  return caso;
}

export async function updateSupportCase(db, { id, status, priority, category, assignToMe, adminId }) {
  const caso = await db.CasoSoporte.findByPk(id);
  if (!caso) throw Object.assign(new Error('Caso de soporte no encontrado.'), { status: 404 });
  const patch = {};
  if (status) patch.estado = status;
  if (priority) patch.prioridad = priority;
  if (category) patch.categoria = category;
  if (assignToMe === true) patch.asignado_a_usuario_id = adminId;
  if (assignToMe === false) patch.asignado_a_usuario_id = null;
  if (status === 'RESUELTO' || status === 'CERRADO') patch.resuelto_at = caso.resuelto_at || new Date();
  else if (status && ['NUEVO', 'EN_PROGRESO', 'ESPERANDO_USUARIO'].includes(status)) patch.resuelto_at = null;
  await caso.update(patch);
  return caso;
}
