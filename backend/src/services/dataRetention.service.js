import { Op } from 'sequelize';
import { DATA_RETENTION, retentionCutoff } from '../config/dataRetention.js';

async function purgeOldConversations(db, cutoff) {
  const candidates = await db.Conversacion.findAll({
    where: { updatedAt: { [Op.lte]: cutoff } },
    attributes: ['id', 'updatedAt'],
  });
  let removed = 0;
  for (const conversation of candidates) {
    const latest = await db.Mensaje.findOne({
      where: { conversacion_id: conversation.id },
      attributes: ['createdAt'],
      order: [['createdAt', 'DESC']],
      raw: true,
    });
    const lastActivity = latest?.createdAt || conversation.updatedAt;
    if (new Date(lastActivity) > cutoff) {
      // Repara conversaciones antiguas cuyo updatedAt no se actualizó al guardar mensajes.
      await conversation.update({ updatedAt: lastActivity });
      continue;
    }
    await db.sequelize.transaction(async (transaction) => {
      const messages = await db.Mensaje.findAll({ where: { conversacion_id: conversation.id }, attributes: ['id'], raw: true, transaction });
      const messageIds = messages.map(({ id }) => id);
      if (messageIds.length) {
        await db.PropuestaVera.destroy({ where: { mensaje_id: { [Op.in]: messageIds } }, transaction });
        await db.FuenteMensaje.destroy({ where: { mensaje_id: { [Op.in]: messageIds } }, transaction });
      }
      await db.Mensaje.destroy({ where: { conversacion_id: conversation.id }, transaction });
      await db.Conversacion.destroy({ where: { id: conversation.id }, transaction });
    });
    removed += 1;
  }
  return removed;
}

async function purgeExpiredSupport(db, cutoff) {
  const cases = await db.CasoSoporte.findAll({
    where: { createdAt: { [Op.lte]: cutoff } },
    attributes: ['id'],
    raw: true,
  });
  if (!cases.length) return 0;
  const ids = cases.map(({ id }) => id);
  return db.sequelize.transaction(async (transaction) => {
    await db.MensajeSoporte.destroy({ where: { caso_soporte_id: { [Op.in]: ids } }, transaction });
    return db.CasoSoporte.destroy({ where: { id: { [Op.in]: ids } }, transaction });
  });
}

async function purgeRetiredKnowledge(db, cutoff, now) {
  const publishCutoff = retentionCutoff(now, { months: DATA_RETENTION.knowledgeReviewMonths });
  await db.Documento.update({ estado: 'INACTIVO' }, {
    where: {
      estado: 'PUBLICADO',
      origen: { [Op.in]: ['CRM_ADMIN', 'GOOGLE_DRIVE'] },
      publicado_at: { [Op.ne]: null, [Op.lte]: publishCutoff },
    },
  });
  const documents = await db.Documento.findAll({
    where: {
      estado: 'INACTIVO',
      origen: { [Op.in]: ['CRM_ADMIN', 'GOOGLE_DRIVE'] },
      updatedAt: { [Op.lte]: cutoff },
    },
    attributes: ['id'],
    raw: true,
  });
  let removed = 0;
  for (const { id } of documents) {
    await db.sequelize.transaction(async (transaction) => {
      const versions = await db.DocumentoVersion.findAll({ where: { documento_id: id }, attributes: ['id'], raw: true, transaction });
      const versionIds = versions.map(({ id: versionId }) => versionId);
      if (versionIds.length) {
        const versionWhere = { documento_version_id: { [Op.in]: versionIds } };
        // Preserve conversation/source records while deleting the retired RAG text.
        await db.FuenteMensaje.update({ documento_version_id: null }, { where: versionWhere, transaction });
        await db.PoliticaVersion.update({ documento_version_id: null }, { where: versionWhere, transaction });
        await db.Fragmento.destroy({ where: versionWhere, transaction });
        await db.DocumentoVersion.destroy({ where: { id: { [Op.in]: versionIds } }, transaction });
      }
      await db.Documento.destroy({ where: { id }, transaction });
    });
    removed += 1;
  }
  return removed;
}

async function purgeOldEmailProcessing(db, cutoff) {
  const integrations = await db.IntegracionCorreo.findAll();
  let changed = 0;
  for (const integration of integrations) {
    const current = Array.isArray(integration.mensajes_procesados) ? integration.mensajes_procesados : [];
    const retained = current.filter((entry) => {
      const id = typeof entry === 'string' ? entry : entry?.id;
      if (!id) return false;
      const processedAt = typeof entry === 'string' ? integration.updatedAt : entry.processedAt || integration.updatedAt;
      return new Date(processedAt) > cutoff;
    }).map((entry) => typeof entry === 'string'
      ? { id: entry, processedAt: new Date(integration.updatedAt || new Date()).toISOString() }
      : entry);
    if (retained.length !== current.length || current.some((entry) => typeof entry === 'string')) {
      await integration.update({ mensajes_procesados: retained });
      changed += 1;
    }
  }
  const sources = await db.FuenteMensaje.destroy({
    where: { tipo: 'EMAIL', createdAt: { [Op.lte]: cutoff } },
  });
  return { integrations: changed, sources };
}

export async function purgeExpiredApplicationData(db, now = new Date()) {
  const chatCutoff = retentionCutoff(now, { months: DATA_RETENTION.veraConversationMonths });
  const supportCutoff = retentionCutoff(now, { months: DATA_RETENTION.supportMonths });
  const auditCutoff = retentionCutoff(now, { months: DATA_RETENTION.auditMonths });
  const eventCutoff = retentionCutoff(now, { days: DATA_RETENTION.operationalEventDays });
  const emailCutoff = retentionCutoff(now, { days: DATA_RETENTION.emailProcessedDays });
  const knowledgeCutoff = retentionCutoff(now, { days: DATA_RETENTION.retiredKnowledgeDays });

  const result = {
    conversations: await purgeOldConversations(db, chatCutoff),
    supportCases: await purgeExpiredSupport(db, supportCutoff),
    auditEvents: await db.Auditoria.destroy({ where: { createdAt: { [Op.lte]: auditCutoff } } }),
    operationalEvents: await db.Evento.destroy({ where: { createdAt: { [Op.lte]: eventCutoff } } }),
    retiredDocuments: await purgeRetiredKnowledge(db, knowledgeCutoff, now),
    email: await purgeOldEmailProcessing(db, emailCutoff),
    technicalIncidents: await db.InfraccionTecnica.destroy({
      where: { createdAt: { [Op.lte]: auditCutoff }, usuario_id: null },
    }),
  };
  return result;
}
