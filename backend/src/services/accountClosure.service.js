import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { Op } from 'sequelize';
import { env } from '../config/env.js';
import { DATA_RETENTION } from '../config/dataRetention.js';
import { hashSessionToken, verifyPassword } from '../utils/password.js';
import { createSessionToken } from '../utils/sessionJwt.js';

const BACKUP_MONTHS = DATA_RETENTION.accountClosureMonths;
function encryptionKey() {
  const value = env.ACCOUNT_CLOSURE_ENCRYPTION_KEY;
  if (!/^[a-f\d]{64}$/i.test(value)) {
    const error = new Error('El cierre de cuenta requiere configurar ACCOUNT_CLOSURE_ENCRYPTION_KEY como 64 caracteres hexadecimales.');
    error.status = 503;
    throw error;
  }
  return Buffer.from(value, 'hex');
}

function encryptSnapshot(snapshot) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(snapshot), 'utf8'), cipher.final()]);
  return { backup_cifrado: encrypted, iv: iv.toString('hex'), auth_tag: cipher.getAuthTag().toString('hex') };
}

function decryptSnapshot(backup) {
  const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(backup.iv, 'hex'));
  decipher.setAuthTag(Buffer.from(backup.auth_tag, 'hex'));
  const plain = Buffer.concat([decipher.update(backup.backup_cifrado), decipher.final()]).toString('utf8');
  return JSON.parse(plain);
}

const rows = async (Model, where, transaction) => where ? Model.findAll({ where, raw: true, transaction }) : [];
const ids = (items = []) => items.map((item) => item.id);
const inWhere = (field, values) => values.length ? { [field]: { [Op.in]: values } } : null;
const mergeWhere = (field, values, extra = {}) => values.length ? { ...extra, [field]: { [Op.in]: values } } : null;

async function collectSnapshot(userId, db, transaction, user) {
  const spaces = await rows(db.EspacioFinanciero, { usuario_id: userId }, transaction);
  const spaceIds = ids(spaces);
  const conversations = await rows(db.Conversacion, { usuario_id: userId }, transaction);
  const conversationIds = ids(conversations);
  const messages = await rows(db.Mensaje, inWhere('conversacion_id', conversationIds), transaction);
  const messageIds = ids(messages);
  const supportCases = await rows(db.CasoSoporte, { usuario_id: userId }, transaction);
  const supportCaseIds = ids(supportCases);
  const supportMessages = await rows(db.MensajeSoporte, inWhere('caso_soporte_id', supportCaseIds), transaction);
  const documents = await rows(db.Documento, {
    [Op.or]: [
      { usuario_id: userId, organizacion_id: null },
      ...(spaceIds.length ? [{ espacio_financiero_id: { [Op.in]: spaceIds } }] : []),
    ],
  }, transaction);
  const documentIds = ids(documents);
  const documentVersions = await rows(db.DocumentoVersion, inWhere('documento_id', documentIds), transaction);
  const documentVersionIds = ids(documentVersions);
  const externalSources = documentVersionIds.length
    ? await rows(db.FuenteMensaje, {
      documento_version_id: { [Op.in]: documentVersionIds },
      mensaje_id: { [Op.notIn]: messageIds.length ? messageIds : [-1] },
    }, transaction)
    : [];
  const policyVersionReferences = documentVersionIds.length
    ? await rows(db.PoliticaVersion, { documento_version_id: { [Op.in]: documentVersionIds } }, transaction)
    : [];

  return {
    version: 1,
    generatedAt: new Date().toISOString(),
    accountProfile: {
      nombre: user.nombre,
      apellido: user.apellido,
      foto_url: user.foto_url,
      preferencias: user.preferencias,
      email_verificado_at: user.email_verificado_at,
    },
    tables: {
      spaces,
      accounts: await rows(db.Cuenta, mergeWhere('espacio_financiero_id', spaceIds), transaction),
      categories: await rows(db.Categoria, mergeWhere('espacio_financiero_id', spaceIds), transaction),
      debts: await rows(db.Deuda, mergeWhere('espacio_financiero_id', spaceIds), transaction),
      goals: await rows(db.Meta, mergeWhere('espacio_financiero_id', spaceIds), transaction),
      cards: await rows(db.Tarjeta, mergeWhere('espacio_financiero_id', spaceIds), transaction),
      services: await rows(db.Servicio, mergeWhere('espacio_financiero_id', spaceIds), transaction),
      movements: await rows(db.Movimiento, mergeWhere('espacio_financiero_id', spaceIds), transaction),
      budgets: await rows(db.Presupuesto, mergeWhere('espacio_financiero_id', spaceIds), transaction),
      servicePayments: await rows(db.PagoServicio, mergeWhere('espacio_financiero_id', spaceIds), transaction),
      documents,
      documentVersions,
      externalReferences: {
        sources: externalSources.map(({ id, documento_version_id }) => ({ id, documento_version_id })),
        policies: policyVersionReferences.map(({ id, documento_version_id }) => ({ id, documento_version_id })),
      },
      fragments: await rows(db.Fragmento, inWhere('documento_version_id', documentVersionIds), transaction),
      conversations,
      messages,
      messageSources: await rows(db.FuenteMensaje, inWhere('mensaje_id', messageIds), transaction),
      proposals: await rows(db.PropuestaVera, inWhere('mensaje_id', messageIds), transaction),
      memberships: await rows(db.Membresia, { usuario_id: userId }, transaction),
      supportCases,
      supportMessages,
    },
  };
}

async function deleteRows(Model, where, transaction) {
  if (where) await Model.destroy({ where, transaction, force: true });
}

async function deleteSnapshotRows(snapshot, userId, db, transaction) {
  const t = snapshot.tables;
  const spaceIds = ids(t.spaces);
  const conversationIds = ids(t.conversations);
  const messageIds = ids(t.messages);
  const supportCaseIds = ids(t.supportCases);
  const documentIds = ids(t.documents);
  const documentVersionIds = ids(t.documentVersions);

  await deleteRows(db.MensajeSoporte, inWhere('caso_soporte_id', supportCaseIds), transaction);
  await deleteRows(db.CasoSoporte, inWhere('id', supportCaseIds), transaction);
  await deleteRows(db.FuenteMensaje, inWhere('mensaje_id', messageIds), transaction);
  await deleteRows(db.PropuestaVera, inWhere('mensaje_id', messageIds), transaction);
  await deleteRows(db.Mensaje, inWhere('id', messageIds), transaction);
  await deleteRows(db.Conversacion, inWhere('id', conversationIds), transaction);

  await deleteRows(db.Membresia, { usuario_id: userId }, transaction);
  // Al cerrar una cuenta, elimina las credenciales OAuth locales. Tras restaurar,
  // la persona podrá autorizar de nuevo el acceso al correo.
  if (db.IntegracionCorreo) {
    try { await deleteRows(db.IntegracionCorreo, { usuario_id: userId }, transaction); }
    catch (error) {
      // Before the email migration exists, no OAuth integrations can be stored yet.
      if (error.original?.code !== 'ER_NO_SUCH_TABLE' && error.parent?.code !== 'ER_NO_SUCH_TABLE') throw error;
    }
  }
  await deleteRows(db.Auditoria, { usuario_id: userId }, transaction);
  await db.PropuestaVera.update({ confirmada_por_usuario_id: null }, { where: { confirmada_por_usuario_id: userId }, transaction });
  await db.MensajeSoporte.update({ autor_usuario_id: null }, { where: { autor_usuario_id: userId }, transaction });
  await db.CasoSoporte.update({ asignado_a_usuario_id: null }, { where: { asignado_a_usuario_id: userId }, transaction });
  await db.Documento.update({ subido_por_usuario_id: null }, { where: { subido_por_usuario_id: userId, espacio_financiero_id: null }, transaction });

  if (spaceIds.length) {
    const spaceWhere = { espacio_financiero_id: { [Op.in]: spaceIds } };
    await deleteRows(db.PagoServicio, spaceWhere, transaction);
    await deleteRows(db.Presupuesto, spaceWhere, transaction);
    await db.Movimiento.update({ movimiento_origen_id: null, correccion_de_id: null }, { where: spaceWhere, transaction });
    await deleteRows(db.Movimiento, spaceWhere, transaction);
    await deleteRows(db.Deuda, spaceWhere, transaction);
    await deleteRows(db.Meta, spaceWhere, transaction);
    await deleteRows(db.Tarjeta, spaceWhere, transaction);
    await deleteRows(db.Servicio, spaceWhere, transaction);
    if (t.categories.length) {
      const categoryIds = ids(t.categories);
      await db.Categoria.update({ categoria_padre_id: null }, { where: { id: { [Op.in]: categoryIds } }, transaction });
      await deleteRows(db.Categoria, { id: { [Op.in]: categoryIds } }, transaction);
    }
    await deleteRows(db.Cuenta, spaceWhere, transaction);
  }

  await deleteRows(db.Fragmento, inWhere('documento_version_id', documentVersionIds), transaction);
  // Preserva las referencias compartidas mientras el documento personal no existe.
  if (documentVersionIds.length) {
    await db.FuenteMensaje.update({ documento_version_id: null }, { where: inWhere('documento_version_id', documentVersionIds), transaction });
    await db.PoliticaVersion.update({ documento_version_id: null }, { where: inWhere('documento_version_id', documentVersionIds), transaction });
  }
  await deleteRows(db.DocumentoVersion, inWhere('id', documentVersionIds), transaction);
  await deleteRows(db.Documento, inWhere('id', documentIds), transaction);
  await deleteRows(db.EspacioFinanciero, inWhere('id', spaceIds), transaction);
  await deleteRows(db.Sesion, { usuario_id: userId }, transaction);
  try { await deleteRows(db.IdentidadOAuth, { usuario_id: userId }, transaction); } catch { /* La migración de identidades OAuth puede no estar instalada todavía. */ }
}

export async function purgeAccountDataForPermanentBan(user, db, transaction) {
  const snapshot = await collectSnapshot(user.id, db, transaction, user);
  await deleteSnapshotRows(snapshot, user.id, db, transaction);
}

export async function getPermanentBanReport({ email, password, db, format = 'csv' }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const user = await db.Usuario.findOne({ where: { email: normalizedEmail } });
  if (!user || !user.permanent_ban_at || user.estado !== 'BLOQUEADO' || !user.password_hash
    || !(await verifyPassword(password, user.password_hash))) {
    const error = new Error('No se pudo validar la descarga del reporte.'); error.status = 401; throw error;
  }
  if (!user.permanent_ban_delete_at || new Date(user.permanent_ban_delete_at) <= new Date()) {
    const error = new Error('El plazo para descargar el reporte terminó.'); error.status = 410; throw error;
  }
  return getClosureReport(user.id, db, format);
}

export async function getPermanentBanReportForVerifiedUser(userId, db) {
  const user = await db.Usuario.findByPk(userId);
  if (!user || !user.permanent_ban_at || user.estado !== 'BLOQUEADO'
    || !user.permanent_ban_delete_at || new Date(user.permanent_ban_delete_at) <= new Date()) {
    const error = new Error('El plazo para descargar el reporte terminó o la cuenta no tiene un bloqueo permanente.'); error.status = 410; throw error;
  }
  return getClosureReport(user.id, db, 'csv');
}

function addMonths(date, months) {
  const next = new Date(date);
  const day = next.getUTCDate();
  next.setUTCDate(1);
  next.setUTCMonth(next.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
  next.setUTCDate(Math.min(day, lastDay));
  return next;
}

export async function getClosureReportData(userId, db) {
  const spaces = await db.EspacioFinanciero.findAll({ where: { usuario_id: userId }, attributes: ['id', 'nombre'], raw: true });
  const spaceIds = ids(spaces);
  const generatedAt = new Date();
  const cutoff = new Date();
  cutoff.setUTCMonth(cutoff.getUTCMonth() - 3);
  if (!spaceIds.length) return { generatedAt: generatedAt.toISOString(), periodFrom: cutoff.toISOString().slice(0, 10), periodTo: generatedAt.toISOString().slice(0, 10), movements: [] };
  const movementRows = await db.Movimiento.findAll({
    where: mergeWhere('espacio_financiero_id', spaceIds, { fecha: { [Op.gte]: cutoff } }),
    order: [['fecha', 'ASC'], ['id', 'ASC']],
    raw: true,
  });
  const categoryIds = [...new Set(movements.map((movement) => movement.categoria_id).filter(Boolean))];
  const categories = categoryIds.length
    ? await db.Categoria.findAll({ where: inWhere('id', categoryIds), attributes: ['id', 'nombre'], raw: true })
    : [];
  const categoryNames = new Map(categories.map((category) => [String(category.id), category.nombre]));
  const spaceNames = new Map(spaces.map((space) => [String(space.id), space.nombre]));
  const movements = movementRows.map((movement) => ({
    date: movement.fecha instanceof Date ? movement.fecha.toISOString().slice(0, 10) : String(movement.fecha || '').slice(0, 10),
    description: movement.descripcion || '',
    type: movement.tipo || '',
    category: categoryNames.get(String(movement.categoria_id)) || '',
    status: movement.estado || '',
    amount: Number(movement.monto || 0),
    currency: movement.moneda || 'CRC',
    financialSpace: spaceNames.get(String(movement.espacio_financiero_id)) || '',
  }));
  return {
    generatedAt: generatedAt.toISOString(),
    periodFrom: cutoff.toISOString().slice(0, 10),
    periodTo: generatedAt.toISOString().slice(0, 10),
    movements,
  };
}

export async function getClosureReport(userId, db, format = 'csv') {
  const report = await getClosureReportData(userId, db);
  const columns = ['Fecha', 'Descripción', 'Tipo', 'Categoría', 'Estado', 'Monto', 'Moneda', 'Espacio financiero'];
  const csvCell = (value) => {
    let safe = String(value ?? '');
    if (/^[=+\-@\t\r]/.test(safe) && !/^-?\d+(?:\.\d+)?$/.test(safe)) safe = `'${safe}`;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  if (format === 'json') return report;
  if (format === 'xml') {
    const xmlEscape = (value) => String(value ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
      .replace(/[<>&"']/g, (character) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[character]);
    const items = report.movements.map((movement) => `  <movement date="${xmlEscape(movement.date)}" type="${xmlEscape(movement.type)}" status="${xmlEscape(movement.status)}" currency="${xmlEscape(movement.currency)}">\n    <description>${xmlEscape(movement.description)}</description>\n    <category>${xmlEscape(movement.category)}</category>\n    <amount>${movement.amount}</amount>\n    <financialSpace>${xmlEscape(movement.financialSpace)}</financialSpace>\n  </movement>`).join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>\n<verdiaAccountActivity periodFrom="${report.periodFrom}" periodTo="${report.periodTo}" generatedAt="${report.generatedAt}">\n${items}\n</verdiaAccountActivity>`;
  }
  const lines = [columns, ...report.movements.map((movement) => [movement.date, movement.description, movement.type, movement.category, movement.status, movement.amount, movement.currency, movement.financialSpace])]
    .map((line) => line.map(csvCell).join(',')).join('\r\n');
  return `\uFEFF${lines}`;
}

export async function requestAccountClosure({ userId, db }) {
  const transaction = await db.sequelize.transaction();
  try {
    const user = await db.Usuario.findByPk(userId, {
      include: [{ model: db.Rol, as: 'role', attributes: ['nombre'] }],
      transaction,
      lock: { level: transaction.LOCK.UPDATE, of: db.Usuario },
    });
    if (!user || user.estado !== 'ACTIVO') {
      const error = new Error('La cuenta no está disponible para iniciar el cierre.'); error.status = 409; throw error;
    }
    if (user.role?.nombre === 'ADMIN') {
      const error = new Error('Las cuentas administradoras requieren un proceso de cierre asistido.'); error.status = 403; throw error;
    }

    const snapshot = await collectSnapshot(userId, db, transaction, user);
    const encrypted = encryptSnapshot(snapshot);
    const expiresAt = addMonths(new Date(), BACKUP_MONTHS);
    await db.RespaldoCierreCuenta.create({ usuario_id: userId, ...encrypted, expira_at: expiresAt }, { transaction });
    await deleteSnapshotRows(snapshot, userId, db, transaction);
    await user.update({ estado: 'CIERRE_PENDIENTE', nombre: null, apellido: null, foto_url: null, preferencias: null, email_verificado_at: null }, { transaction });
    await transaction.commit();
    return { restoreUntil: expiresAt.toISOString(), message: 'El cierre quedó pendiente. El respaldo cifrado permitirá restaurar la cuenta durante tres meses.' };
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

async function restoreCategoryRows(Model, categories, transaction) {
  const pending = [...categories];
  const pendingIds = new Set(pending.map((category) => String(category.id)));
  const inserted = new Set();
  while (pending.length) {
    const readyIndex = pending.findIndex((category) => !category.categoria_padre_id
      || !pendingIds.has(String(category.categoria_padre_id))
      || inserted.has(String(category.categoria_padre_id)));
    if (readyIndex === -1) throw new Error('El respaldo contiene categorías con referencias circulares.');
    const [category] = pending.splice(readyIndex, 1);
    await Model.create(category, { transaction });
    inserted.add(String(category.id));
  }
}

async function restoreRows(snapshot, userId, db, transaction) {
  const t = snapshot.tables;
  const createMany = async (Model, items = []) => { if (items.length) await Model.bulkCreate(items, { transaction }); };
  await createMany(db.EspacioFinanciero, t.spaces);
  await createMany(db.Cuenta, t.accounts);
  await restoreCategoryRows(db.Categoria, t.categories || [], transaction);
  await createMany(db.Deuda, t.debts);
  await createMany(db.Meta, t.goals);
  await createMany(db.Tarjeta, t.cards);
  await createMany(db.Servicio, t.services);
  await createMany(db.Documento, t.documents);
  await createMany(db.DocumentoVersion, t.documentVersions);
  await createMany(db.Fragmento, t.fragments);
  await createMany(db.Conversacion, t.conversations);
  await createMany(db.Mensaje, t.messages);
  await createMany(db.FuenteMensaje, t.messageSources);
  await createMany(db.PropuestaVera, t.proposals);
  for (const reference of t.externalReferences?.sources || []) {
    await db.FuenteMensaje.update({ documento_version_id: reference.documento_version_id }, { where: { id: reference.id }, transaction });
  }
  for (const reference of t.externalReferences?.policies || []) {
    await db.PoliticaVersion.update({ documento_version_id: reference.documento_version_id }, { where: { id: reference.id }, transaction });
  }
  await createMany(db.Presupuesto, t.budgets);

  const movements = (t.movements || []).map((movement) => ({ ...movement, movimiento_origen_id: null, correccion_de_id: null }));
  await createMany(db.Movimiento, movements);
  for (const movement of t.movements || []) {
    if (movement.movimiento_origen_id || movement.correccion_de_id) {
      await db.Movimiento.update({
        movimiento_origen_id: movement.movimiento_origen_id,
        correccion_de_id: movement.correccion_de_id,
      }, { where: { id: movement.id }, transaction });
    }
  }
  await createMany(db.PagoServicio, t.servicePayments);
  await createMany(db.Membresia, t.memberships);
  await createMany(db.CasoSoporte, t.supportCases);
  await createMany(db.MensajeSoporte, t.supportMessages);
  await db.Usuario.update({
    estado: 'ACTIVO',
    nombre: snapshot.accountProfile?.nombre ?? null,
    apellido: snapshot.accountProfile?.apellido ?? null,
    foto_url: snapshot.accountProfile?.foto_url ?? null,
    preferencias: snapshot.accountProfile?.preferencias ?? null,
    email_verificado_at: snapshot.accountProfile?.email_verificado_at ?? null,
  }, { where: { id: userId }, transaction });
}

export async function restoreAccount({ email, password, ip, userAgent, db }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const transaction = await db.sequelize.transaction();
  try {
    const user = await db.Usuario.findOne({ where: { email: normalizedEmail }, transaction, lock: transaction.LOCK.UPDATE });
    if (!user || !user.password_hash || !(await verifyPassword(password, user.password_hash))) {
      const error = new Error('Correo o contraseña incorrectos.'); error.status = 401; throw error;
    }
    if (user.estado !== 'CIERRE_PENDIENTE') {
      const error = new Error('Esta cuenta no tiene un cierre pendiente de restauración.'); error.status = 409; throw error;
    }
    const backup = await db.RespaldoCierreCuenta.findOne({ where: { usuario_id: user.id }, transaction, lock: transaction.LOCK.UPDATE });
    if (!backup || new Date(backup.expira_at) <= new Date()) {
      const error = new Error('El plazo para restaurar la cuenta terminó.'); error.status = 410; throw error;
    }
    const snapshot = decryptSnapshot(backup);
    await restoreRows(snapshot, user.id, db, transaction);
    await backup.destroy({ transaction });
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const token = createSessionToken(user.id, expiresAt);
    await db.Sesion.create({ usuario_id: user.id, token_hash: hashSessionToken(token), ip: ip || null, user_agent: userAgent || null, expira_at: expiresAt }, { transaction });
    await transaction.commit();
    const role = await db.Rol.findByPk(user.rol_id);
    return { token, expiresAt: expiresAt.toISOString(), user: { id: user.id, email: user.email, nombre: user.nombre, apellido: user.apellido, foto_url: user.foto_url, preferencias: user.preferencias || null, rol: role?.nombre || 'USUARIO', email_verificado_at: user.email_verificado_at } };
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

export async function purgeExpiredAccountClosures(db) {
  const expired = await db.RespaldoCierreCuenta.findAll({ where: { expira_at: { [Op.lte]: new Date() } }, attributes: ['usuario_id'] });
  let removed = 0;
  for (const item of expired) {
    await db.sequelize.transaction(async (transaction) => {
      const user = await db.Usuario.findByPk(item.usuario_id, { transaction, lock: transaction.LOCK.UPDATE });
      const backup = await db.RespaldoCierreCuenta.findOne({ where: { usuario_id: item.usuario_id }, transaction, lock: transaction.LOCK.UPDATE });
      if (!backup || new Date(backup.expira_at) > new Date() || !user || user.estado !== 'CIERRE_PENDIENTE') return;
      await db.RespaldoCierreCuenta.destroy({ where: { usuario_id: item.usuario_id }, transaction });
      await db.Sesion.destroy({ where: { usuario_id: item.usuario_id }, transaction });
      try { await db.IdentidadOAuth.destroy({ where: { usuario_id: item.usuario_id }, transaction }); } catch { /* La migración de identidades OAuth puede no estar instalada todavía. */ }
      await db.Membresia.destroy({ where: { usuario_id: item.usuario_id }, transaction });
      await db.Auditoria.destroy({ where: { usuario_id: item.usuario_id }, transaction });
      await db.PropuestaVera.update({ confirmada_por_usuario_id: null }, { where: { confirmada_por_usuario_id: item.usuario_id }, transaction });
      await db.MensajeSoporte.update({ autor_usuario_id: null }, { where: { autor_usuario_id: item.usuario_id }, transaction });
      await db.CasoSoporte.update({ asignado_a_usuario_id: null }, { where: { asignado_a_usuario_id: item.usuario_id }, transaction });
      await db.Documento.update({ usuario_id: null, subido_por_usuario_id: null }, { where: { usuario_id: item.usuario_id }, transaction });
      await db.Documento.update({ subido_por_usuario_id: null }, { where: { subido_por_usuario_id: item.usuario_id }, transaction });
      await db.Usuario.destroy({ where: { id: item.usuario_id }, transaction });
      removed += 1;
    });
  }
  return removed;
}
