# Verdia Backend

Node.js + Express + Sequelize + MySQL.

## Sesiones para producción

La API entrega JWT de sesión en la cookie `verdia_session` (`HttpOnly`, `Secure` en producción) y exige protección CSRF en rutas autenticadas que modifican datos. Define `SESSION_JWT_SECRET` como 64 caracteres hexadecimales aleatorios y `CORS_ORIGIN` como el origen HTTPS exacto del frontend. Usa `AUTH_COOKIE_SAME_SITE=Lax` cuando frontend y API comparten sitio; usa `None` para sitios distintos, siempre con HTTPS. El token JWT también queda asociado a una sesión en MySQL para permitir revocación inmediata.

Al actualizar desde el esquema anterior de bearer token, las sesiones existentes deberán iniciar sesión otra vez. El frontend debe apuntar a la API pública mediante `VITE_API_URL`.

## Base de datos

La BD se administra desde VS Code mediante:

- `database/schema.sql`: estructura inicial.
- `database/seed.sql`: datos de demostración bajo IDs reservados `900001+`.
- `src/migrations/`: cambios estructurales posteriores.
- `src/models/`: modelos Sequelize.

`npm run db:setup` también ejecuta el seed de desarrollo. No lo uses sobre una base con datos que quieras conservar: el seed elimina y vuelve a crear los registros de desarrollo de esos rangos, incluidos usuarios y roles.

### Primera instalación

```bash
npm install
cp .env.example .env
npm run db:setup
npm run dev
```

### Migraciones

```bash
npm run db:migrate
npm run db:migrate:undo
npm run db:status
```

No usar `sequelize.sync()`.

### Cierre y restauración de cuenta

El flujo de cuenta ofrece una descarga CSV de la actividad financiera disponible de los últimos tres meses. Al confirmar el cierre, el backend guarda un respaldo cifrado con AES-256-GCM, elimina los datos asociados de las tablas activas y deja una referencia mínima de cuenta en estado `CIERRE_PENDIENTE`. La persona puede restaurarla con sus credenciales durante tres meses; después, el proceso periódico elimina el respaldo y la referencia de cuenta. Esta implementación cubre la base MySQL de la aplicación; el almacenamiento externo, logs y respaldos operativos deben revisarse por separado antes de prometer eliminación integral.

Configura `ACCOUNT_CLOSURE_ENCRYPTION_KEY` en el `.env` del backend o en un gestor de secretos con 64 caracteres hexadecimales aleatorios (32 bytes); puedes generarla con `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. No la compartas, guardes en el repositorio ni la cambies mientras existan respaldos pendientes: perderla o reemplazarla hace imposible restaurarlos. Aplica la migración con `npm run db:migrate` antes de habilitar el flujo. La tarea de expiración corre al iniciar el backend y luego cada hora.

Rutas: `GET /api/account/closure-report`, `POST /api/account/closure` (requiere `confirmationText: "CERRAR CUENTA"`) y `POST /api/account/restore`.

### Tipo de cambio USD/CRC

`GET /api/exchange-rate` consulta el tipo de cambio de compra y venta publicado por la API pública del Ministerio de Hacienda de Costa Rica. La respuesta incluye los valores, la fecha de vigencia, la hora de consulta y si se está usando un valor almacenado por una falla temporal del proveedor. El backend conserva el último resultado en memoria por una hora y limita cada solicitud externa a siete segundos. No se usa esta tasa para recalcular ni modificar los saldos de las cuentas.

### Integración de correo

La conexión a Gmail y Outlook usa OAuth con permiso de lectura. Antes de habilitarla, configura en el `.env` del backend `MAIL_OAUTH_STATE_SECRET` y `MAIL_TOKEN_ENCRYPTION_KEY` como claves aleatorias de 32 bytes codificadas en hexadecimal (64 caracteres), además de los IDs y secretos OAuth de cada proveedor. Puedes generar cada clave ejecutando `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` desde `backend`; agrega el resultado directamente al `.env`, no lo compartas ni lo guardes en el repositorio. Estas credenciales OAuth son independientes de la cuenta de servicio de Google Drive para el RAG. Registra estos URI de redirección en las aplicaciones OAuth: `http://localhost:4000/api/mail/oauth/google/callback` y `http://localhost:4000/api/mail/oauth/outlook/callback`.

Al conectar, el usuario registra una lista de remitentes permitidos. La búsqueda se limita a los mensajes recientes de esa lista y Vera solo recibe el cuerpo de un mensaje cuando el usuario pulsa **Analizar con Vera**. El resultado queda como borrador de movimiento para revisión y confirmación. Desconectar elimina los tokens cifrados de Verdia; para retirar el consentimiento OAuth completo, el usuario también debe revocar Verdia desde la configuración de seguridad del proveedor. El cierre de cuenta elimina las conexiones locales; al restaurar, se deben autorizar de nuevo.

La tabla de conexiones se crea con `npm run db:migrate`. Sin credenciales OAuth configuradas, la página informa que el proveedor todavía no está disponible. Los permisos Gmail `gmail.readonly` y Microsoft Graph `Mail.Read` pueden requerir configuración y revisión del consentimiento en las consolas de sus proveedores antes del uso público.

## RAG

El RAG pertenece a Verdia y utiliza Google Drive como origen documental y Google Cloud como infraestructura RAG. MySQL conserva metadata y entidades de aplicación/documentos.

## CRM administrativo

El CRM se habilita según el rol relacionado por `usuarios.rol_id` con `roles.id`. El backend deriva el nombre del rol (`ADMIN` o `USUARIO`) para la autorización de las rutas.

Incluye:
- Dashboard administrativo y directorio mínimo de usuarios.
- Base de conocimiento RAG con carga directa desde el CRM.
- Publicación/despublicación de documentos RAG.
- Bandeja de soporte y respuestas del administrador.
- Soporte para el usuario final.
- Auditoría de acciones administrativas.

Los documentos cargados desde CRM usan `origen='CRM_ADMIN'`, quedan asociados globalmente (sin espacio financiero) y solo entran al RAG cuando están `PUBLICADO`.
