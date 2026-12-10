# Despliegue de Verdia

## Topología configurada

| Parte | Proveedor | Configuración del repositorio |
|---|---|---|
| Frontend | Vercel | Root Directory `frontend`; salida Vite `dist`; `frontend/vercel.json` reescribe `/api/*` hacia la API. |
| API | Render | Blueprint `render.yaml`; servicio `verdia-api`; raíz `backend`; Node.js. |
| PostgreSQL | Supabase | `DATABASE_URL` suministrada a Render; activar SSL. |

El Blueprint está conectado a `codex/deploy-free-hosting`. Vercel y Render deben tener habilitado Auto-Deploy para la rama que publica cada servicio. Una vista previa de Vercel no equivale a un deploy de producción.

## Variables de entorno

### Render

`render.yaml` declara las variables del servicio; los valores secretos se agregan en Render y no se guardan en Git.

- **Base y sesión:** `DATABASE_URL`, `DB_SSL=true`, `CORS_ORIGIN`, `SESSION_JWT_SECRET`, `AUTH_COOKIE_SAME_SITE=Lax`.
- **Vera:** `GROQ_API_KEY`.
- **Cierre/restauración:** `ACCOUNT_CLOSURE_ENCRYPTION_KEY`.
- **Login social:** `OAUTH_STATE_SECRET` y las credenciales OAuth Google/Microsoft con sus respectivos URI de callback.
- **Lectura de correo:** `MAIL_OAUTH_STATE_SECRET`, `MAIL_TOKEN_ENCRYPTION_KEY` y credenciales OAuth Google/Microsoft de correo, si se habilita esta función.
- **RAG con Drive:** `GOOGLE_DRIVE_FOLDER_ID`, `RAG_SPACE_ID` y un Secret File con la cuenta de servicio en `/etc/secrets/google-service-account.json`.
- **Correo transaccional del backend:** `GMAIL_SENDER_CLIENT_ID`, `GMAIL_SENDER_CLIENT_SECRET`, `GMAIL_SENDER_REFRESH_TOKEN` y `GMAIL_SENDER_EMAIL`. Usa Gmail API por HTTPS con un cliente OAuth Personal mode separado, dedicado a la cuenta emisora. No son los tokens OAuth que cada usuario conecta para analizar sus propios correos. Sigue `backend/README.md` para autorizar la cuenta y proteger estas variables.

Genera cada secreto criptográfico como valor aleatorio independiente. No reutilices las claves de cifrado entre propósitos ni las guardes en el repositorio.

### Vercel

En producción no se necesita configurar `VITE_API_URL`: `frontend/src/services/api.js` usa `/api` y `frontend/vercel.json` envía esa ruta a Render. En desarrollo local, `VITE_API_URL` sí apunta a `http://localhost:4000/api`.

No agregues secretos backend ni credenciales OAuth a variables `VITE_*`; quedan expuestas en el bundle del navegador.

## Base de datos y deploys

El comando configurado en Render es `npm ci && npm run db:setup`. `db:setup` crea el esquema PostgreSQL, ejecuta migraciones y carga categorías globales idempotentes. No ejecuta datos demo. Antes de cambiar o borrar una base con datos, crea y valida un respaldo por separado; el deploy no migra datos desde la antigua instancia MySQL.

Las migraciones nuevas se versionan en `backend/src/migrations/`. Los cambios de producción deben conservar los datos existentes y ser compatibles con PostgreSQL/Supabase.

## Cookies y OAuth

El frontend llama a `/api` en el mismo dominio Vercel; el rewrite envía la solicitud a Render. Las cookies de sesión son `HttpOnly`, `Secure` en producción y `SameSite=Lax`. `CORS_ORIGIN` en Render debe contener el origen exacto de producción, sin ruta ni barra final.

Registra en cada proveedor los callbacks HTTPS bajo el dominio de producción de Vercel:

- `/api/auth/oauth/google/callback`
- `/api/auth/oauth/microsoft/callback`
- `/api/mail/oauth/google/callback` y `/api/mail/oauth/outlook/callback`, si se activa OAuth de correo.

Los URI locales correspondientes están documentados en `backend/.env.example`.

## Límites del plan gratuito

Render puede suspender el servicio cuando no recibe tráfico; la primera solicitud posterior puede tardar alrededor de 50 segundos o más. El plan gratuito sirve para pruebas, pero no garantiza disponibilidad continua. Confirma también los límites y políticas de almacenamiento/retención vigentes en los paneles de Render, Vercel y Supabase.

## Referencias oficiales

- [Conectar con PostgreSQL en Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres)
- [SSL en Supabase](https://supabase.com/docs/guides/platform/ssl-enforcement)
- [Blueprints de Render](https://render.com/docs/infrastructure-as-code)
- [Health checks de Render](https://render.com/docs/health-checks)
- [Vite en Vercel](https://vercel.com/docs/frameworks/frontend/vite)
