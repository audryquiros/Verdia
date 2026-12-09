import { hasAdminPermission, isAdminRole } from '../config/adminPermissions.js';
import { recordAdminAccessDenial } from '../services/technicalTerms.service.js';

export async function requireAdmin(req, res, next) {
  if (!isAdminRole(req.auth?.user?.rol)) {
    if (req.auth?.user?.rol === 'USUARIO') {
      try {
        const incident = await recordAdminAccessDenial(req.app.locals.db, req.auth.user, req.ip);
        if (incident?.sanction === 'SUSPENSION_24H') {
          return res.status(403).json({ message: 'Acceso suspendido durante 24 horas por un segundo incidente de acceso administrativo no autorizado.', sanction: incident.sanction, suspensionUntil: incident.suspensionUntil });
        }
        if (incident?.sanction === 'BLOQUEO_PERMANENTE') {
          return res.status(403).json({ message: 'La cuenta quedó bloqueada permanentemente tras el tercer incidente. Puedes descargar tu reporte durante siete días desde la pantalla de inicio de sesión.', sanction: incident.sanction, reportAvailableUntil: incident.permanentDeleteAt });
        }
        if (incident?.sanction === 'ADVERTENCIA') {
          return res.status(403).json({ message: 'Advertencia: registramos un incidente de acceso administrativo no autorizado. Una nueva infracción puede suspender la cuenta.', sanction: incident.sanction });
        }
      } catch (error) {
        return next(error);
      }
    }
    return res.status(403).json({ message: 'Acceso administrativo requerido.' });
  }
  return next();
}

export function requireAdminPermission(permission) {
  return (req, res, next) => {
    if (!hasAdminPermission(req.auth?.user?.rol, permission)) {
      return res.status(403).json({ message: 'Tu rol no tiene permiso para esta acción.' });
    }
    return next();
  };
}
