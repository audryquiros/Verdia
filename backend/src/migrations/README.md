# Migraciones de Verdia

## Flujo acordado

1. `database/schema.sql` crea la estructura base de PostgreSQL.
2. `npm run db:migrate` aplica cambios relacionales y crea los roles base.
3. `database/seed.sql` carga únicamente categorías globales de referencia.
4. `npm run db:setup` ejecuta esos pasos en ese orden; es idempotente y no borra datos.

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

La migración `202612070002-oauth-identities` almacena la relación segura entre usuarios y sus identidades de Google/Microsoft. El ingreso social usa los clientes OAuth configurados para correo cuando no hay credenciales separadas. Registra también estos URI de redirección en ambos proveedores: `http://localhost:4000/api/auth/oauth/google/callback` y `http://localhost:4000/api/auth/oauth/microsoft/callback`. En Azure, la app debe admitir cuentas personales Microsoft además de cuentas organizacionales si se quiere aceptar Outlook/Live.

La migración `202612070003-terms-acceptance` conserva en cada cuenta la versión y la fecha de aceptación de los Términos y condiciones. El registro por contraseña y la creación de cuentas mediante Google o Microsoft requieren aceptar la versión vigente.

La migración `202612070004-admin-team-permissions` agrega roles internos de soporte, analítica y contenido, junto con invitaciones de un solo uso al CRM con vencimiento. Después de desplegar el backend, ejecuta `npm run db:migrate` desde `backend` para crear estos roles y la tabla de invitaciones.

La migración `202612080002-technical-terms-enforcement` registra incidentes verificables de cuentas de usuario que alcanzan cinco solicitudes denegadas a rutas administrativas en diez minutos. El primer incidente deja una advertencia; el segundo suspende el acceso durante 24 horas; el tercero bloquea la cuenta, conserva la actividad financiera para un reporte CSV durante siete días y luego elimina los datos de la cuenta. Se conserva únicamente un hash del correo para impedir que se vuelva a registrar con la misma dirección. Los intentos de inicio de sesión fallidos y los errores generales no generan sanciones.

La migración `202612080003-minimum-age-attestation` agrega a `usuarios` las evidencias de confirmación de mayoría de edad y versión/fecha de aceptación del aviso de privacidad. Debe aplicarse antes de habilitar el registro actualizado. La retención fija de datos del sistema activo se ejecuta mediante una tarea diaria del backend y no requiere una migración propia; la retención de copias de infraestructura sí requiere configuración en el proveedor.

La migración `202612090001-password-reset-tokens` agrega tokens de recuperación de un solo uso, con vencimiento de 30 minutos. El backend guarda únicamente el hash del token; configura las variables SMTP documentadas en `backend/.env.example` para entregar correos desde el backend. El envío mensual es opcional desde Perfil > Notificaciones y se procesa el primer día de cada mes a partir de las 9:00 a. m. de Costa Rica. Los flujos n8n anteriores se conservan como documentación histórica en `src/services/n8nWebhook.README.md`; ya no se invocan.
