# Verdia Backend

Node.js + Express + Sequelize + PostgreSQL.

## Sesiones para producción

La API entrega JWT de sesión en la cookie `verdia_session` (`HttpOnly`, `Secure` en producción) y exige protección CSRF en rutas autenticadas que modifican datos. Define `SESSION_JWT_SECRET` como 64 caracteres hexadecimales aleatorios y `CORS_ORIGIN` como el origen HTTPS exacto del frontend. Usa `AUTH_COOKIE_SAME_SITE=Lax` cuando frontend y API comparten sitio. El token JWT queda asociado a una sesión en PostgreSQL para permitir revocación inmediata.

Al actualizar desde el esquema anterior de bearer token, las sesiones existentes deberán iniciar sesión otra vez. El frontend debe apuntar a la API pública mediante `VITE_API_URL`.

## Base de datos

La BD se administra desde VS Code mediante:

- `database/schema.sql`: estructura inicial PostgreSQL.
- `database/seed.sql`: categorías globales idempotentes; no crea usuarios demo.
- `src/migrations/`: cambios estructurales posteriores.
- `src/models/`: modelos Sequelize.

`npm run db:setup` aplica esquema, migraciones y categorías globales. Los SQL de MySQL se conservan únicamente como archivos históricos y no se ejecutan.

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

El flujo de cuenta ofrece una descarga CSV de la actividad financiera disponible de los últimos tres meses. Al confirmar el cierre, el backend guarda un respaldo cifrado con AES-256-GCM, elimina los datos asociados de las tablas activas y deja una referencia mínima de cuenta en estado `CIERRE_PENDIENTE`. La persona puede restaurarla con sus credenciales durante tres meses; después, el proceso periódico elimina el respaldo y la referencia de cuenta. Esta implementación cubre la base PostgreSQL de la aplicación; el almacenamiento externo, logs y respaldos operativos deben revisarse por separado antes de prometer eliminación integral.

Configura `ACCOUNT_CLOSURE_ENCRYPTION_KEY` en el `.env` del backend o en un gestor de secretos con 64 caracteres hexadecimales aleatorios (32 bytes); puedes generarla con `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. No la compartas, guardes en el repositorio ni la cambies mientras existan respaldos pendientes: perderla o reemplazarla hace imposible restaurarlos. Aplica la migración con `npm run db:migrate` antes de habilitar el flujo. La tarea de expiración corre al iniciar el backend y luego cada hora.

Rutas: `GET /api/account/closure-report`, `POST /api/account/closure` (requiere `confirmationText: "CERRAR CUENTA"`) y `POST /api/account/restore`.

### Tipo de cambio USD/CRC

`GET /api/exchange-rate` consulta el tipo de cambio de compra y venta publicado por la API pública del Ministerio de Hacienda de Costa Rica. La respuesta incluye los valores, la fecha de vigencia, la hora de consulta y si se está usando un valor almacenado por una falla temporal del proveedor. El backend conserva el último resultado en memoria por una hora y limita cada solicitud externa a siete segundos. No se usa esta tasa para recalcular ni modificar los saldos de las cuentas.

### Integración de correo

Los correos transaccionales de bienvenida, recuperación de contraseña y reporte mensual opcional salen desde el backend mediante Gmail API por HTTPS, compatible con Render Free. La cuenta emisora se autoriza una sola vez con un cliente OAuth en **Personal mode**, separado del login de usuarios y de la lectura de correos bancarios. Solo solicita el alcance `gmail.send`; no puede leer la bandeja. Los workflows n8n previos están documentados como referencia histórica en `src/services/n8nWebhook.README.md`; ya no se ejecutan.

#### Configurar la cuenta emisora

1. En Google Cloud, crea una aplicación nueva en **Personal mode** para la misma cuenta Gmail que enviará los mensajes. No reutilices ni cambies el proyecto OAuth externo de Verdia; Personal mode queda limitado permanentemente a una sola cuenta.
2. Crea un cliente OAuth de tipo **Desktop app**, habilita Gmail API en ese proyecto y guarda su Client ID, Client Secret y correo emisor en `backend/.env` como `GMAIL_SENDER_CLIENT_ID`, `GMAIL_SENDER_CLIENT_SECRET` y `GMAIL_SENDER_EMAIL`.
3. Desde la carpeta `backend`, ejecuta `npm run mail:authorize-sender`. Abre el enlace que imprime, autoriza con esa misma cuenta y vuelve al terminal. El script guarda el refresh token en `backend/.env`; no lo imprime.
4. En Render, configura `GMAIL_SENDER_CLIENT_ID`, `GMAIL_SENDER_CLIENT_SECRET`, `GMAIL_SENDER_REFRESH_TOKEN` y `GMAIL_SENDER_EMAIL` con esos valores. Nunca publiques el archivo `.env` ni compartas el refresh token.

El usuario final no da permiso a Gmail: la autorización pertenece únicamente a la cuenta de Verdia que envía los mensajes. Si la cuenta revoca el permiso, vuelve a ejecutar el script y actualiza el refresh token en Render. Gmail mantiene sus propios límites diarios de envío.

La conexión a Gmail y Outlook usa OAuth con permiso de lectura. Antes de habilitarla, configura en el `.env` del backend `MAIL_OAUTH_STATE_SECRET` y `MAIL_TOKEN_ENCRYPTION_KEY` como claves aleatorias de 32 bytes codificadas en hexadecimal (64 caracteres), además de los IDs y secretos OAuth de cada proveedor. Puedes generar cada clave ejecutando `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` desde `backend`; agrega el resultado directamente al `.env`, no lo compartas ni lo guardes en el repositorio. Estas credenciales OAuth son independientes de la cuenta de servicio de Google Drive para el RAG. Los URI de callback locales están en `backend/.env.example`; los de producción se registran bajo el dominio Vercel según `DEPLOY.md`.

Al conectar, el usuario registra una lista de remitentes permitidos. La revisión automática busca mensajes del mes actual; el proceso corre al iniciar la API y luego cada 15 minutos, con límites de 10 avisos por ciclo y 30 por día por persona. Los avisos elegibles se analizan para preparar borradores, que no se registran hasta que la persona los revisa y confirma. Desconectar elimina los tokens cifrados de Verdia; para retirar el consentimiento OAuth completo, el usuario también debe revocar Verdia desde la configuración de seguridad del proveedor. El cierre de cuenta elimina las conexiones locales; al restaurar, se deben autorizar de nuevo.

La tabla de conexiones se crea con `npm run db:migrate`. Sin credenciales OAuth configuradas, la página informa que el proveedor todavía no está disponible. Los permisos Gmail `gmail.readonly` y Microsoft Graph `Mail.Read` pueden requerir configuración y revisión del consentimiento en las consolas de sus proveedores antes del uso público.

## RAG

El RAG pertenece a Verdia y utiliza Google Drive como origen documental y Google Cloud como infraestructura RAG. PostgreSQL conserva metadata y entidades de aplicación/documentos.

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
