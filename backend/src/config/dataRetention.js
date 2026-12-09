// Plazos aprobados como política de producto. Deben coincidir con el job
// purgeExpiredApplicationData y docs/rag/legal/10-revision-privacidad-terminos-2026-12-08.md.
export const DATA_RETENTION = Object.freeze({
  veraConversationMonths: 12,
  supportMonths: 24,
  auditMonths: 24,
  operationalEventDays: 30,
  emailProcessedDays: 90,
  emailSourceDays: 90,
  knowledgeReviewMonths: 12,
  retiredKnowledgeDays: 90,
  infrastructureBackupDays: 35,
  accountClosureMonths: 3,
  permanentBanExportDays: 7,
});

export const retentionCutoff = (now, { days = 0, months = 0 } = {}) => {
  const cutoff = new Date(now);
  if (days) cutoff.setUTCDate(cutoff.getUTCDate() - days);
  if (months) {
    const day = cutoff.getUTCDate();
    cutoff.setUTCDate(1);
    cutoff.setUTCMonth(cutoff.getUTCMonth() - months);
    const lastDay = new Date(Date.UTC(cutoff.getUTCFullYear(), cutoff.getUTCMonth() + 1, 0)).getUTCDate();
    cutoff.setUTCDate(Math.min(day, lastDay));
  }
  return cutoff;
};
