# Base de datos PostgreSQL

## Instalación

```bash
npm run db:setup
```

El comando aplica `schema.sql`, las migraciones y `seed.sql`. El seed solo agrega categorías globales de referencia, se puede repetir y no elimina ni inserta usuarios de demostración.

## Archivos históricos de MySQL

`schema.mysql.sql`, `seed.mysql.sql`, `seed.dev.mysql.sql`, `DER.md` y `diccionario-de-datos.md` describen o conservan referencias del sistema MySQL anterior. No forman parte de los comandos de la aplicación ni del deploy y no son documentación del esquema PostgreSQL actual. El generador `npm run db:docs` puede producir documentación de la base configurada en `DATABASE_URL`; ejecútalo solo después de conectar al entorno correcto.

## CRM, RAG y soporte

El CRM administrativo utiliza `usuarios.rol_id` relacionado con `roles.id`. Los documentos administrados desde el CRM quedan en borrador hasta que un administrador los publique. El conocimiento publicado global puede ser recuperado por Vera sin mezclarlo con la información financiera privada de un espacio.
