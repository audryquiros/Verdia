# Verdia

Verdia es una aplicación de finanzas personales para organizar cuentas, movimientos, presupuestos, tarjetas, deudas, metas y pagos de servicios. Vera ayuda a consultar la información y prepara propuestas que la persona revisa antes de confirmar.

## Arquitectura

- **Frontend:** React + Vite, publicado como sitio estático en Vercel.
- **API:** Node.js + Express + Sequelize, desplegada en Render.
- **Base de datos:** PostgreSQL en Supabase.
- **Autenticación:** JWT firmado en cookie `HttpOnly`, con sesiones revocables en PostgreSQL.
- **RAG documental:** Google Drive y Google Cloud; sus credenciales viven solo en el backend.

## Desarrollo local

Requiere Node.js y una base PostgreSQL. Consulta `backend/README.md` para variables de entorno, migraciones e integraciones.

```bash
cd backend
npm ci
cp .env.example .env
npm run db:setup
npm run dev
```

En otra terminal:

```bash
cd frontend
npm ci
cp .env.example .env
npm run dev
```

Vite sirve el frontend localmente; configura `VITE_API_URL` en `frontend/.env` para apuntar a la API local.

## Despliegue

La configuración del servicio API está en `render.yaml`; Vercel usa `frontend/` como directorio raíz y `frontend/vercel.json` redirige `/api/*` al backend. Consulta [DEPLOY.md](./DEPLOY.md) para la topología y configuración de producción.

## Documentación

- `AGENTS.md`: reglas de colaboración e interfaz vigentes.
- `.specify/`: arquitectura, decisiones, especificaciones y tareas del producto.
- `backend/README.md`: API, base de datos, autenticación e integraciones.
- `backend/src/rag/README.md`: flujo del RAG.
- `docs/pagos-de-servicios.md`: alcance y catálogo inicial de pagos de servicios.
- `backend/database/README.md`: esquema PostgreSQL y documentación histórica de MySQL.

Los archivos `backend/database/schema.mysql.sql`, `seed.mysql.sql`, `seed.dev.mysql.sql`, `DER.md` y `diccionario-de-datos.md` son material histórico del sistema anterior; no describen la base de producción PostgreSQL.
