# Migraciones de Verdia

## Flujo acordado

1. `database/schema.sql` crea la estructura base de MySQL.
2. `npm run db:migrate` aplica cambios relacionales y crea los roles base.
3. `database/seed.sql` carga datos de referencia y datos de demostración.
4. `npm run db:setup` ejecuta esos pasos en ese orden.

No se debe usar `sequelize.sync()` para crear la estructura de producción. La estructura se controla con SQL + migrations.

## Comandos

```bash
npm run db:setup
npm run db:migrate
npm run db:migrate:undo
npm run db:status
```

La migración `202611170001-baseline-indexes` representa el primer cambio controlado sobre el esquema base: índices necesarios para consultas financieras y documentales.

La migración financiera `202612050002` normaliza los datos locales en tablas relacionales, agrega servicios y pagos de servicios, y enlaza `usuarios.rol_id` con `roles.id`. La migración `202612050003` elimina la tabla temporal de estado JSON una vez terminada la importación.

La importación inicial se ejecutó de forma transaccional. Conservó las tablas `usuarios` y `roles`, mantuvo cualquier organización aún referenciada por un rol, limpió datos de trabajo y cargó los registros financieros existentes. Las sesiones se limpiaron; los usuarios deberán iniciar sesión otra vez. Para sincronización y carga inicial, el frontend usa `GET/PUT /api/finance/state`; los cambios financieros relacionados usan `POST /api/finance/commands` dentro de una transacción.

La migración `202612060001-account-closure-backups` añade el estado `CIERRE_PENDIENTE` y la tabla de respaldos cifrados para el flujo de cierre/restauración. Antes de habilitarlo, configura `ACCOUNT_CLOSURE_ENCRYPTION_KEY` (32 bytes aleatorios codificados como 64 caracteres hexadecimales) en el entorno del backend. Conserva la misma clave mientras haya respaldos vigentes; no la guardes en el repositorio.

La migración `202612060003-account-preferences` agrega las preferencias regionales, visuales, de accesibilidad y notificaciones al usuario para conservarlas al cambiar de navegador o dispositivo.

La migración `202612060004-email-integrations` crea las conexiones OAuth de correo con tokens cifrados, remitentes bancarios permitidos y registro de mensajes ya analizados. Configura las credenciales de proveedores y las claves de cifrado antes de habilitar las conexiones.

La migración `202612070001-email-proposal-idempotency` agrega una clave única por aviso bancario y el índice para limitar el análisis de correo por usuario. Evita crear más de una propuesta desde el mismo mensaje incluso si coinciden el escaneo automático y el manual.
