# Database

## Setup

```bash
npm run db:setup
```

`db:setup` ejecuta el esquema, las migraciones y `seed.sql`. El seed es para desarrollo: borra y vuelve a crear los registros con IDs `900001+`, incluidos usuarios y roles. No lo ejecutes sobre una base existente con datos que deban conservarse.

## Development data

Para poblar una base local con datos coherentes de prueba de los principales dominios de Verdia:

```bash
npm run db:seed
```

El seed crea datos para usuarios, sesiones, espacios financieros, cuentas, tarjetas,
categorías, tipos de cambio, deudas, metas, movimientos, presupuestos, conversaciones de Vera,
mensajes, fuentes, propuestas, documentos/RAG, organizaciones, roles, membresías, políticas,
versiones de políticas, auditoría y eventos.

Los registros del seed usan IDs `900001+` y correos `@verdia.test`, y se eliminan/recrean solo esos
registros al volver a ejecutar el seed. **No ejecutar en producción.**

El usuario principal de prueba es:

- Email: `demo@verdia.test`
- Usuario ID: `900001`
- Espacio financiero ID: `900001`

Los usuarios demo se crean sin una contraseña de acceso. Asigna credenciales locales de forma
segura antes de iniciar sesión; no reutilices credenciales de demostración en otros entornos.

## CRM, RAG y soporte

El CRM administrativo utiliza `usuarios.rol_id` relacionado con `roles.id`. El backend deriva `USUARIO` o `ADMIN` desde esa relación. También utiliza `documentos` con `origen='CRM_ADMIN'` para conocimiento global de Vera y las tablas `casos_soporte` / `mensajes_soporte` para soporte. Los documentos administrados desde el CRM quedan en borrador hasta que un administrador los publique. El conocimiento publicado global puede ser recuperado por Vera sin mezclarlo con la información financiera privada de un espacio.
