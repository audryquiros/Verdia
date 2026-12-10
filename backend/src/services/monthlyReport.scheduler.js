import { env } from '../config/env.js';
import { isTransactionalEmailConfigured, sendTransactionalEmail } from './transactionalEmail.service.js';

const TIME_ZONE = 'America/Costa_Rica';
const INTERVAL_MS = 60 * 60 * 1000;
let running = false;

function getCostaRicaMonthParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  return Object.fromEntries(parts.filter((part) => part.type !== 'literal').map(({ type, value }) => [type, value]));
}

function readPreferences(value) {
  if (typeof value === 'string') {
    try { value = JSON.parse(value); } catch { value = null; }
  }
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

export function startMonthlyReportScheduler(db) {
  const sendMonthlyReports = async () => {
    if (running) return;
    const { year, month, day, hour } = getCostaRicaMonthParts();
    if (day !== '01' || Number(hour) < 9 || !isTransactionalEmailConfigured()) return;
    running = true;
    const period = `${year}-${month}`;
    try {
      const users = await db.Usuario.findAll({
        where: { estado: 'ACTIVO' },
        attributes: ['id', 'email', 'nombre', 'apellido', 'preferencias', 'reporte_mensual_ultimo_periodo'],
      });
      for (const user of users) {
        const preferences = readPreferences(user.preferencias);
        const notifications = preferences.notifications || {};
        if (notifications.monthlyReport !== true || user.reporte_mensual_ultimo_periodo === period) continue;
        try {
          const result = await sendTransactionalEmail('monthlyReport', {
            email: user.email,
            name: [user.nombre, user.apellido].filter(Boolean).join(' '),
            period,
            reportUrl: `${env.CORS_ORIGIN.replace(/\/$/, '')}/reportes`,
          });
          if (!result.delivered) continue;
          await user.update({ reporte_mensual_ultimo_periodo: period });
        } catch (error) {
          console.warn(`No se pudo programar el reporte mensual de una cuenta para ${period}: ${error.message}`);
        }
      }
    } catch (error) {
      console.error(`No se pudo procesar el envío mensual de ${period}: ${error.message}`);
    } finally {
      running = false;
    }
  };

  console.info('Envío mensual opcional activo: se procesa el primer día de cada mes a partir de las 9:00 a. m. (Costa Rica).');
  void sendMonthlyReports();
  return setInterval(sendMonthlyReports, INTERVAL_MS).unref();
}
