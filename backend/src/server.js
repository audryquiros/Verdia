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

const app = express();
app.locals.db = db;
app.use(securityHeaders);
app.use(cors({ origin: env.CORS_ORIGIN }));
app.use(express.json({ limit: '12mb' }));
app.use('/api', routes);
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
    };
    await purgeClosures();
    setInterval(purgeClosures, 60 * 60 * 1000).unref();
    startMailIntegrationScheduler(db);
    app.listen(env.PORT, () => {
      console.log(`Verdia API running on http://localhost:${env.PORT}`);
      console.log(`MySQL conectado a ${env.DB_NAME}`);
    });
  } catch (error) {
    console.error('No se pudo conectar a MySQL:', error.message);
    process.exit(1);
  }
}

startServer();
