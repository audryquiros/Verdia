import { processNewBankMessages } from './mailIntegration.service.js';

const INTERVAL_MS = 15 * 60 * 1000;
let running = false;

export function startMailIntegrationScheduler(db) {
  const scanConnectedMail = async () => {
    if (running) return;
    running = true;
    try {
      const integrations = await db.IntegracionCorreo.findAll();
      for (const integration of integrations) {
        if (!Array.isArray(integration.remitentes_permitidos) || integration.remitentes_permitidos.length === 0) continue;
        try {
          const result = await processNewBankMessages({ row: integration, db, limit: 10 });
          if (result.found) console.info(`Escaneo de ${integration.proveedor}: ${result.found} aviso(s) pendiente(s), ${result.processed} analizado(s), ${result.proposals} propuesta(s), ${result.failed} error(es).`);
        } catch (error) {
          console.warn(`No se pudo revisar el correo conectado de un usuario: ${error.message}`);
        }
      }
    } catch (error) {
      console.error('No se pudieron revisar los correos conectados:', error.message);
    } finally {
      running = false;
    }
  };

  console.info('Revisión automática de correo activa: primer escaneo al iniciar y luego cada 15 minutos (máximo 10 avisos por ciclo y 30 al día por persona).');
  void scanConnectedMail();
  return setInterval(scanConnectedMail, INTERVAL_MS).unref();
}
