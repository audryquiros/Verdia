# Preparación de despliegue de Verdia

Arquitectura prevista: frontend estático en Vercel, API en Render y PostgreSQL en Supabase.

## 1. Supabase

1. Crear un proyecto y guardar la contraseña de base de datos en un gestor de secretos.
2. En **Connect**, copiar la conexión **Session pooler** para Render. Usar el host, puerto y usuario exactos que entrega Supabase; codificar los caracteres reservados de la contraseña dentro de `DATABASE_URL`.
3. Usar `sslmode=require` o configurar `DB_SSL=true` en Render. No exponer esta URL en el frontend.
4. Antes de pasar datos reales, definir el procedimiento de importación desde la base local y validar un respaldo.

El backend es un servicio persistente, por lo que la conexión directa también es apropiada cuando la red de Render puede alcanzar el endpoint IPv6 de Supabase. La sesión del pooler es una alternativa compatible con redes IPv4. No usar Transaction pooler para el backend persistente sin validar sus limitaciones.

## 2. Render

1. Conectar el repositorio y crear el servicio desde el Blueprint `render.yaml`.
2. Configurar los valores secretos solicitados por Render:
   - `DATABASE_URL`: conexión de Supabase.
   - `CORS_ORIGIN`: origen HTTPS exacto del frontend, sin ruta ni barra final.
   - `SESSION_JWT_SECRET`: 32 bytes aleatorios en hexadecimal (64 caracteres).
   - `GROQ_API_KEY`, `N8N_WEBHOOK_BASE_URL` y `N8N_WEBHOOK_TOKEN`.
   - `ACCOUNT_CLOSURE_ENCRYPTION_KEY`: clave distinta de 32 bytes en hexadecimal (64 caracteres), necesaria para respaldos de cierre.
   - OAuth de Google/Microsoft para iniciar sesión y OAuth de correo si se habilitan esas funciones; cada proveedor debe tener sus URI HTTPS de callback registradas.
   - Si se habilita Google Drive, cargar la cuenta de servicio como **Secret File** en Render en `/etc/secrets/google-service-account.json` y configurar `GOOGLE_DRIVE_FOLDER_ID`.
3. El plan Free ejecuta `npm ci && npm run db:setup` durante el build y luego inicia con `npm start`. Render no ofrece `preDeployCommand` en servicios gratuitos; las variables de entorno están disponibles durante el build. El esquema usa `CREATE TABLE/INDEX IF NOT EXISTS`, las migraciones mantienen su historial y el seed es idempotente.
4. Render usa `/healthz` para comprobar que la API está disponible. Los pre-deploy commands requieren un servicio de pago en Render.

No ejecutar los seeds de demostración en producción. `npm run db:seed` solo agrega categorías globales de referencia.

## 3. Vercel

1. Importar el mismo repositorio con **Root Directory** `frontend`.
2. Usar `npm run build` y la salida `dist` (Vite).
3. Configurar `VITE_API_URL` como `https://api.tudominio.com/api` y volver a desplegar tras cambiarla. Las variables `VITE_*` son públicas y quedan incorporadas al bundle.
4. `frontend/vercel.json` reenvía `/api/*` por Vercel al servicio `https://verdia-api.onrender.com/api/*`. Así navegador y API usan el mismo origen `*.vercel.app`, y la cookie permanece first-party con `AUTH_COOKIE_SAME_SITE=Lax`. Si Render asigna otro subdominio, actualizar el destino de la primera regla antes de desplegar Vercel.
5. Actualizar `CORS_ORIGIN` en Render con el dominio de producción de Vercel.

## 4. Autenticación y proveedores OAuth

- La sesión JWT se guarda en cookie `HttpOnly`, `Secure` y `SameSite=Lax`; el frontend usa el proxy same-origin de Vercel y conserva `credentials: include`.
- Registrar los callbacks HTTPS de Google y Microsoft en sus consolas y configurar los `*_AUTH_*_CLIENT_ID`, `*_CLIENT_SECRET` y `*_REDIRECT_URI` correspondientes en Render.
- Las credenciales de Drive, correo, Groq, n8n, cifrado y Supabase pertenecen al backend. No poner secretos en Vercel ni en variables `VITE_*`.

## Bloqueos antes de publicar

- Confirmar la URL `*.vercel.app` y `verdia-api.onrender.com`; configurar CORS con el origen Vercel, `VITE_API_URL=/api` y callbacks OAuth bajo `https://<dominio-vercel>/api/auth/oauth/...` y `/api/mail/oauth/...`.
- Revisar que todas las migraciones actuales puedan correr en una base Supabase vacía. El repositorio conserva los SQL MySQL previos como `schema.mysql.sql`; la conversión a PostgreSQL y el paso de datos existentes aún requieren una prueba con una instancia PostgreSQL limpia y una fuente de datos real.
- Rotar claves y contraseñas que hayan sido usadas localmente; introducirlas en los paneles secretos de cada proveedor.
- Acordar copias de seguridad, retención y monitoreo.

El plan gratuito de Render puede suspender la API tras inactividad y producir una espera en la primera petición. Supabase Free y Render Free son adecuados para una primera prueba, no para garantizar disponibilidad continua.

## Referencias oficiales

- [Conectar con PostgreSQL en Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres)
- [SSL en Supabase](https://supabase.com/docs/guides/platform/ssl-enforcement)
- [Blueprints de Render](https://render.com/docs/infrastructure-as-code)
- [Health checks de Render](https://render.com/docs/health-checks)
- [Deploys y pre-deploy commands de Render](https://render.com/docs/deploys)
- [Vite en Vercel](https://vercel.com/docs/frameworks/frontend/vite)
- [Variables de entorno en Vercel](https://vercel.com/docs/environment-variables)
