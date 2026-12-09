# Correos enviados por n8n

El backend envía los eventos a n8n con `POST /webhook/<ruta>` y el encabezado `Authorization: Bearer <N8N_WEBHOOK_TOKEN>`. Configura en el backend `N8N_WEBHOOK_BASE_URL` (por ejemplo, `http://localhost:5678` en local) y `N8N_WEBHOOK_TOKEN`. En producción la URL debe usar HTTPS y el token debe tener al menos 32 caracteres.

Cada nodo Webhook de n8n debe usar autenticación **Header Auth** con el nombre `Authorization` y el valor `Bearer <mismo token>`. Configura la respuesta como **When Last Node Finishes** para que el backend confirme que el envío SMTP terminó. Publica los flujos solo después de establecer la autenticación.

| Ruta | Evento | Payload |
| --- | --- | --- |
| `verdia/welcome` | Registro terminado | `{ email, name, appUrl }` |
| `verdia/password-reset` | Solicitud de recuperación válida | `{ email, name, resetUrl }` |
| `verdia/monthly-report` | Reporte mensual para una persona que activó la opción | `{ email, name, period, reportUrl }` |

La API pública de recuperación es `POST /api/auth/password-recovery` con `{ email }`; siempre responde con el mismo mensaje para no revelar si la cuenta existe. `POST /api/auth/password-reset` recibe `{ token, newPassword }`. El token tiene 30 minutos de vigencia, solo puede usarse una vez y la base de datos conserva únicamente su hash. Al cambiar la contraseña se revocan las sesiones activas.

El reporte mensual queda desactivado por defecto en Perfil > Notificaciones. El backend revisa la preferencia el primer día del mes desde las 9:00 a. m. (hora de Costa Rica) y envía a n8n un enlace a `/reportes`; el correo no incluye importes ni datos financieros.
