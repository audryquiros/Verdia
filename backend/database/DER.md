# DER — Modelo entidad-relación de Verdia

> Esquema físico de MySQL al 2026-12-07. Incluye 31 entidades de aplicación y excluye `sequelizemeta`.

El diagrama representa claves foráneas físicas. El detalle completo de columnas, tipos, nulabilidad, defaults, índices únicos y reglas de borrado está en [Diccionario de datos](./diccionario-de-datos.md).

## Diagrama físico

```mermaid
erDiagram
  AUDITORIA {
    bigint id PK
    bigint usuario_id FK
  }
  CASOS_SOPORTE {
    bigint id PK
    bigint asignado_a_usuario_id FK
    bigint usuario_id FK
  }
  CATALOGO_TARJETAS {
    bigint_unsigned id PK
    enum__CREDITO__ tipo
  }
  CATEGORIAS {
    bigint id PK
    bigint espacio_financiero_id FK
    bigint categoria_padre_id FK
    varchar_100_ nombre
  }
  CONVERSACIONES {
    bigint id PK
    bigint usuario_id FK
    varchar_160_ titulo
  }
  CUENTAS {
    bigint id PK
    bigint espacio_financiero_id FK
    varchar_120_ nombre
  }
  DEUDAS {
    bigint id PK
    bigint cuenta_id FK
    bigint espacio_financiero_id FK
    enum__POR_PAGAR___POR_COBRAR__ tipo
  }
  DOCUMENTO_VERSIONES {
    bigint id PK
    bigint documento_id FK
  }
  DOCUMENTOS {
    bigint id PK
    bigint usuario_id FK
    bigint espacio_financiero_id FK
    varchar_80_ tipo
  }
  ESPACIOS_FINANCIEROS {
    bigint id PK
    bigint usuario_id FK
    varchar_120_ nombre
  }
  EVENTOS {
    bigint id PK
    varchar_100_ tipo
  }
  FRAGMENTOS {
    bigint id PK
    bigint documento_version_id FK
  }
  FUENTES_MENSAJE {
    bigint id PK
    bigint documento_version_id FK
    bigint mensaje_id FK
    varchar_40_ tipo
  }
  MEMBRESIAS {
    bigint id PK
    bigint organizacion_id FK
    bigint rol_id FK
    bigint usuario_id FK
  }
  MENSAJES {
    bigint id PK
    bigint conversacion_id FK
  }
  MENSAJES_SOPORTE {
    bigint id PK
    bigint autor_usuario_id FK
    bigint caso_soporte_id FK
  }
  METAS {
    bigint id PK
    bigint cuenta_id FK
    bigint espacio_financiero_id FK
    varchar_160_ nombre
  }
  MOVIMIENTOS {
    bigint id PK
    bigint categoria_id FK
    bigint correccion_de_id FK
    bigint cuenta_destino_id FK
    bigint deuda_id FK
    bigint documento_id FK
    bigint espacio_financiero_id FK
    bigint meta_id FK
    bigint cuenta_origen_id FK
    bigint movimiento_origen_id FK
    bigint servicio_id FK
    bigint tarjeta_id FK
    bigint tipo_cambio_id FK
    enum__INGRESO___GASTO___TRANSFERENCIA___PRESTAMO_RECIBIDO___PRESTAMO_DADO___COBRO_DEUDA___PAGO_DEUDA__ tipo
  }
  ORGANIZACIONES {
    bigint id PK
    varchar_160_ nombre
  }
  PAGOS_SERVICIO {
    bigint id PK
    bigint espacio_financiero_id FK
    bigint servicio_id FK
    bigint movimiento_id FK
  }
  POLITICA_VERSIONES {
    bigint id PK
    bigint documento_version_id FK
    bigint politica_id FK
  }
  POLITICAS {
    bigint id PK
    bigint organizacion_id FK
    varchar_160_ nombre
  }
  PRESUPUESTOS {
    bigint id PK
    bigint categoria_id FK
    bigint espacio_financiero_id FK
  }
  PROPUESTAS_VERA {
    bigint id PK
    bigint mensaje_id FK
    bigint confirmada_por_usuario_id FK
    varchar_40_ tipo
  }
  RESPALDOS_CIERRE_CUENTA {
    bigint_unsigned id PK
    bigint usuario_id FK
  }
  ROLES {
    bigint id PK
    bigint organizacion_id FK
    varchar_80_ nombre
  }
  SERVICIOS {
    bigint id PK
    bigint espacio_financiero_id FK
    varchar_255_ nombre
  }
  SESIONES {
    bigint id PK
    bigint usuario_id FK
  }
  TARJETAS {
    bigint id PK
    bigint cuenta_id FK
    bigint espacio_financiero_id FK
    bigint_unsigned catalogo_tarjeta_id FK
    varchar_80_ alias
  }
  TIPOS_CAMBIO {
    bigint id PK
  }
  USUARIOS {
    bigint id PK
    bigint rol_id FK
    varchar_255_ email UK
  }
  USUARIOS o|--o{ AUDITORIA : "usuario_id"
  USUARIOS o|--o{ CASOS_SOPORTE : "asignado_a_usuario_id / DELETE SET NULL"
  USUARIOS ||--o{ CASOS_SOPORTE : "usuario_id / DELETE CASCADE"
  ESPACIOS_FINANCIEROS o|--o{ CATEGORIAS : "espacio_financiero_id"
  CATEGORIAS o|--o{ CATEGORIAS : "categoria_padre_id"
  USUARIOS ||--o{ CONVERSACIONES : "usuario_id"
  ESPACIOS_FINANCIEROS ||--o| CUENTAS : "espacio_financiero_id"
  CUENTAS o|--o{ DEUDAS : "cuenta_id / DELETE SET NULL"
  ESPACIOS_FINANCIEROS ||--o| DEUDAS : "espacio_financiero_id"
  DOCUMENTOS ||--o| DOCUMENTO_VERSIONES : "documento_id"
  USUARIOS o|--o{ DOCUMENTOS : "usuario_id"
  ESPACIOS_FINANCIEROS o|--o| DOCUMENTOS : "espacio_financiero_id / DELETE CASCADE"
  USUARIOS ||--o{ ESPACIOS_FINANCIEROS : "usuario_id"
  DOCUMENTO_VERSIONES ||--o{ FRAGMENTOS : "documento_version_id"
  DOCUMENTO_VERSIONES o|--o{ FUENTES_MENSAJE : "documento_version_id"
  MENSAJES ||--o{ FUENTES_MENSAJE : "mensaje_id"
  ORGANIZACIONES ||--o{ MEMBRESIAS : "organizacion_id"
  ROLES ||--o{ MEMBRESIAS : "rol_id"
  USUARIOS ||--o{ MEMBRESIAS : "usuario_id"
  CONVERSACIONES ||--o{ MENSAJES : "conversacion_id"
  USUARIOS o|--o{ MENSAJES_SOPORTE : "autor_usuario_id / DELETE SET NULL"
  CASOS_SOPORTE ||--o{ MENSAJES_SOPORTE : "caso_soporte_id / DELETE CASCADE"
  CUENTAS o|--o{ METAS : "cuenta_id / DELETE SET NULL"
  ESPACIOS_FINANCIEROS ||--o| METAS : "espacio_financiero_id"
  CATEGORIAS o|--o{ MOVIMIENTOS : "categoria_id"
  MOVIMIENTOS o|--o{ MOVIMIENTOS : "correccion_de_id"
  CUENTAS o|--o{ MOVIMIENTOS : "cuenta_destino_id"
  DEUDAS o|--o{ MOVIMIENTOS : "deuda_id"
  DOCUMENTOS o|--o{ MOVIMIENTOS : "documento_id"
  ESPACIOS_FINANCIEROS ||--o| MOVIMIENTOS : "espacio_financiero_id"
  METAS o|--o{ MOVIMIENTOS : "meta_id / DELETE SET NULL"
  CUENTAS o|--o{ MOVIMIENTOS : "cuenta_origen_id"
  MOVIMIENTOS o|--o{ MOVIMIENTOS : "movimiento_origen_id"
  SERVICIOS o|--o{ MOVIMIENTOS : "servicio_id / DELETE SET NULL"
  TARJETAS o|--o{ MOVIMIENTOS : "tarjeta_id"
  TIPOS_CAMBIO o|--o{ MOVIMIENTOS : "tipo_cambio_id"
  ESPACIOS_FINANCIEROS ||--o| PAGOS_SERVICIO : "espacio_financiero_id / DELETE CASCADE"
  SERVICIOS ||--o| PAGOS_SERVICIO : "servicio_id / DELETE CASCADE"
  MOVIMIENTOS o|--o{ PAGOS_SERVICIO : "movimiento_id / DELETE SET NULL"
  DOCUMENTO_VERSIONES o|--o{ POLITICA_VERSIONES : "documento_version_id"
  POLITICAS ||--o{ POLITICA_VERSIONES : "politica_id"
  ORGANIZACIONES ||--o{ POLITICAS : "organizacion_id"
  CATEGORIAS ||--o{ PRESUPUESTOS : "categoria_id"
  ESPACIOS_FINANCIEROS ||--o| PRESUPUESTOS : "espacio_financiero_id"
  MENSAJES ||--o{ PROPUESTAS_VERA : "mensaje_id"
  USUARIOS o|--o{ PROPUESTAS_VERA : "confirmada_por_usuario_id"
  USUARIOS ||--o| RESPALDOS_CIERRE_CUENTA : "usuario_id / DELETE CASCADE"
  ORGANIZACIONES o|--o{ ROLES : "organizacion_id"
  ESPACIOS_FINANCIEROS ||--o| SERVICIOS : "espacio_financiero_id / DELETE CASCADE"
  USUARIOS ||--o{ SESIONES : "usuario_id"
  CUENTAS o|--o{ TARJETAS : "cuenta_id"
  ESPACIOS_FINANCIEROS ||--o| TARJETAS : "espacio_financiero_id"
  CATALOGO_TARJETAS o|--o{ TARJETAS : "catalogo_tarjeta_id / DELETE SET NULL"
  ROLES ||--o{ USUARIOS : "rol_id / DELETE RESTRICT"
```

## Dominios

| Dominio | Entidades principales | Propósito |
|---|---|---|
| Identidad y acceso | `usuarios`, `roles`, `sesiones`, `organizaciones`, `membresias` | Autenticación, roles y membresía organizacional. |
| Finanzas | `espacios_financieros`, `cuentas`, `movimientos`, `categorias`, `tipos_cambio` | Propiedad y registro de actividad financiera. |
| Planificación | `presupuestos`, `metas`, `deudas`, `servicios`, `pagos_servicio` | Límites, objetivos, obligaciones y compromisos. |
| Tarjetas | `tarjetas`, `catalogo_tarjetas` | Tarjetas de crédito y diseños visuales. |
| Vera | `conversaciones`, `mensajes`, `fuentes_mensaje`, `propuestas_vera` | Historial, referencias y acciones sugeridas. |
| RAG y políticas | `documentos`, `documento_versiones`, `fragmentos`, `politicas`, `politica_versiones` | Ingesta, versionado, recuperación documental y políticas. |
| Operación | `casos_soporte`, `mensajes_soporte`, `auditoria`, `eventos` | Soporte, trazabilidad y eventos procesables. |

## Referencias sin FK física

- `documentos.organizacion_id` y `documentos.subido_por_usuario_id` están en la tabla, pero no tienen FK física en la BD actual.
- `auditoria.entidad` + `entidad_id` y `eventos.entidad` + `entidad_id` son referencias polimórficas; el destino depende del valor de `entidad`.
- Los documentos del RAG global usan `documentos.espacio_financiero_id = NULL`; el recuperador los combina con el contexto financiero de cada usuario.

## Fuente y actualización

La BD instalada se obtiene ejecutando `database/schema.sql` y las migraciones. `servicios`, `pagos_servicio` y parte de las columnas relacionales se incorporan mediante migraciones posteriores al SQL base. Tras cambiar el esquema, ejecutar `npm run db:docs` desde `backend` para regenerar estos archivos.

