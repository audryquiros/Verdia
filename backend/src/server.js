import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import { testDatabaseConnection } from './config/database.js';
import routes from './routes/index.js';
import db from './models/index.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { securityHeaders } from './middlewares/security.middleware.js';
import { purgeExpiredAccountClosures } from './services/accountClosure.service.js';
import { startMailIntegrationScheduler } from './services/mailIntegration.scheduler.js';
import { purgePermanentTechnicalBans } from './services/technicalTerms.service.js';
import { purgeExpiredApplicationData } from './services/dataRetention.service.js';
import { purgeExpiredPasswordResetTokens } from './services/passwordRecovery.service.js';
import { startMonthlyReportScheduler } from './services/monthlyReport.scheduler.js';
import { issueCsrfCookie } from './middlewares/csrf.middleware.js';

const app = express();
app.locals.db = db;
app.use(securityHeaders);
app.get('/healthz', (_req, res) => res.status(200).json({ status: 'ok' }));
app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
app.use(express.json({ limit: '12mb' }));
app.use('/api', issueCsrfCookie, routes);
app.use((_req, res) => res.status(404).json({ message: 'Ruta no encontrada' }));
app.use(errorHandler);

async function startServer() {
  try {
    await testDatabaseConnection();
    const purgeClosures = async () => {
      try {
        const count = await purgeExpiredAccountClosures(db);
        if (count) console.info(`Se eliminaron ${count} respaldos vencidos de cierre de cuenta.`);
      } catch (error) {
        console.error('No se pudieron procesar respaldos vencidos de cierre:', error.message);
      }
      try {
        const count = await purgePermanentTechnicalBans(db);
        if (count) console.info(`Se eliminaron ${count} cuentas bloqueadas por reincidencia técnica después del plazo de exportación.`);
      } catch (error) {
        console.error('No se pudieron procesar cuentas con bloqueo permanente:', error.message);
      }
    };
    const purgeRetention = async () => {
      try {
        const result = await purgeExpiredApplicationData(db);
        const removed = Object.values(result).reduce((sum, value) => sum + (typeof value === 'number' ? value : Object.values(value || {}).reduce((inner, count) => inner + Number(count || 0), 0)), 0);
        if (removed) console.info('Se aplicó la retención fija de datos:', result);
      } catch (error) {
        console.error('No se pudo completar la purga periódica de retención:', error.message);
      }
    };
    await purgeClosures();
    setInterval(purgeClosures, 15 * 60 * 1000).unref();
    await purgeRetention();
    setInterval(purgeRetention, 24 * 60 * 60 * 1000).unref();
    const purgePasswordResetTokens = async () => {
      try { await purgeExpiredPasswordResetTokens(db); }
      catch (error) { console.error('No se pudieron limpiar tokens de recuperación vencidos:', error.message); }
    };
    await purgePasswordResetTokens();
    setInterval(purgePasswordResetTokens, 24 * 60 * 60 * 1000).unref();
    startMailIntegrationScheduler(db);
    startMonthlyReportScheduler(db);
    app.listen(env.PORT, () => {
      console.log(`Verdia API running on http://localhost:${env.PORT}`);
      console.log(`PostgreSQL conectado${env.DATABASE_URL ? ' mediante DATABASE_URL' : ` a ${env.DB_NAME}`}`);
    });
  } catch (error) {
    console.error('No se pudo conectar a PostgreSQL:', error.message);
    process.exit(1);
  }
}

startServer();
