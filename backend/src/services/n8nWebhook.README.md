# Histórico: correos enviados por n8n

> **Estado actual:** estos tres workflows se implementaron y funcionaban en la etapa anterior de Verdia. Se conservan como referencia histórica y evidencia del diseño; la aplicación ya no depende de n8n. Su ejecución actual está en `transactionalEmail.service.js` y utiliza Gmail API por HTTPS desde el backend. No configures ni publiques estos webhooks para el entorno actual.

En la implementación anterior el backend enviaba los eventos a n8n con `POST /webhook/<ruta>` y el encabezado `Authorization: Bearer <N8N_WEBHOOK_TOKEN>`. La configuración y autenticación descritas abajo son históricas y no se necesitan actualmente.

En la etapa anterior, cada nodo Webhook usó autenticación **Header Auth** con el nombre `Authorization` y el valor `Bearer <mismo token>`. La respuesta se configuraba como **When Last Node Finishes** para confirmar que el envío SMTP terminó.

| Ruta | Evento | Payload |
| --- | --- | --- |
| `verdia/welcome` | Registro terminado | `{ email, name, appUrl }` |
| `verdia/password-reset` | Solicitud de recuperación válida | `{ email, name, resetUrl }` |
| `verdia/monthly-report` | Reporte mensual para una persona que activó la opción | `{ email, name, period, reportUrl }` |

La API pública de recuperación es `POST /api/auth/password-recovery` con `{ email }`; siempre responde con el mismo mensaje para no revelar si la cuenta existe. `POST /api/auth/password-reset` recibe `{ token, newPassword }`. El token tiene 30 minutos de vigencia, solo puede usarse una vez y la base de datos conserva únicamente su hash. Al cambiar la contraseña se revocan las sesiones activas.

El reporte mensual queda desactivado por defecto en Perfil > Notificaciones. Históricamente el backend revisaba la preferencia el primer día del mes desde las 9:00 a. m. (hora de Costa Rica) y enviaba a n8n un enlace a `/reportes`; el correo no incluía importes ni datos financieros. La nueva implementación conserva ese comportamiento y envía por Gmail API desde el backend.
