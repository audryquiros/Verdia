# Diccionario de datos de Verdia

> Generado desde la base MySQL activa el 2026-12-07. Incluye 31 tablas de aplicación; excluye `sequelizemeta`, tabla técnica de migraciones.

Describe el esquema físico vigente luego de ejecutar `backend/database/schema.sql` y las migraciones. Solo se leen metadatos de `information_schema`; no se incluyen filas de usuarios ni datos financieros.

## Convenciones

- `PK`: clave primaria; `FK → tabla.campo`: clave foránea física; `UQ`: índice único.
- `Nulo` indica si se admite `NULL`. `Default` muestra el valor configurado en MySQL.
- Una referencia sin FK se identifica explícitamente en la descripción del campo.

## `auditoria`

Acciones del usuario o sistema y su resultado para trazabilidad.

| Campo | Tipo MySQL | Nulo | Clave | Default | Descripción |
|---|---|---:|---|---|---|
| `id` | `bigint` | No | PK | — | Identificador primario autogenerado. |
| `usuario_id` | `bigint` | Sí | FK → usuarios.id | NULL | Referencia física a `usuarios.id`. |
| `accion` | `varchar(100)` | No | — | — | Dato complementario de Acciones del usuario o sistema y su resultado para trazabilidad. |
| `entidad` | `varchar(100)` | Sí | — | NULL | Dato complementario de Acciones del usuario o sistema y su resultado para trazabilidad. |
| `entidad_id` | `bigint` | Sí | — | NULL | ID de entidad afectada; referencia polimórfica sin FK física. |
| `detalle` | `json` | Sí | — | NULL | Texto descriptivo asociado al registro. |
| `ip` | `varchar(45)` | Sí | — | NULL | Dato complementario de Acciones del usuario o sistema y su resultado para trazabilidad. |
| `resultado` | `varchar(30)` | Sí | — | NULL | Dato complementario de Acciones del usuario o sistema y su resultado para trazabilidad. |
| `metadatos` | `json` | Sí | — | NULL | Información complementaria estructurada en JSON. |
| `created_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de creación del registro. |

Restricciones FK:

- `fk_aud_usuario`: `usuario_id` → `usuarios.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
## `casos_soporte`

Solicitudes de soporte, prioridad, estado y asignación administrativa.

| Campo | Tipo MySQL | Nulo | Clave | Default | Descripción |
|---|---|---:|---|---|---|
| `id` | `bigint` | No | PK | — | Identificador primario autogenerado. |
| `usuario_id` | `bigint` | No | FK → usuarios.id | — | Referencia física a `usuarios.id`. |
| `asignado_a_usuario_id` | `bigint` | Sí | FK → usuarios.id | NULL | Referencia física a `usuarios.id`. |
| `asunto` | `varchar(180)` | No | — | — | Nombre o etiqueta para identificar el registro. |
| `estado` | `enum('NUEVO','EN_PROGRESO','ESPERANDO_USUARIO','RESUELTO','CERRADO')` | No | — | `NUEVO` | Estado actual del registro según el flujo del dominio. |
| `prioridad` | `enum('BAJA','NORMAL','ALTA','URGENTE')` | No | — | `NORMAL` | Dato complementario de Solicitudes de soporte, prioridad, estado y asignación administrativa. |
| `origen` | `enum('USUARIO','VERA','SISTEMA')` | No | — | `USUARIO` | Dato complementario de Solicitudes de soporte, prioridad, estado y asignación administrativa. |
| `mensaje_inicial` | `text` | No | — | — | Descripción inicial del problema. |
| `resuelto_at` | `datetime` | Sí | — | NULL | Fecha o fecha y hora del evento. |
| `created_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de creación del registro. |
| `updated_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de la última actualización. |

Restricciones FK:

- `fk_soporte_asignado`: `asignado_a_usuario_id` → `usuarios.id` (ON DELETE SET NULL; ON UPDATE NO ACTION).
- `fk_soporte_usuario`: `usuario_id` → `usuarios.id` (ON DELETE CASCADE; ON UPDATE NO ACTION).
## `catalogo_tarjetas`

Diseños visuales disponibles para tarjetas.

| Campo | Tipo MySQL | Nulo | Clave | Default | Descripción |
|---|---|---:|---|---|---|
| `id` | `bigint unsigned` | No | PK | — | Identificador primario autogenerado. |
| `codigo` | `varchar(120)` | No | UQ | — | Código único y estable del diseño. |
| `banco` | `varchar(120)` | No | — | — | Dato complementario de Diseños visuales disponibles para tarjetas. |
| `marca` | `varchar(30)` | No | — | — | Dato complementario de Diseños visuales disponibles para tarjetas. |
| `tipo` | `enum('CREDITO')` | No | — | — | Clasificación del registro dentro del dominio. |
| `nombre` | `varchar(160)` | No | — | — | Nombre o etiqueta para identificar el registro. |
| `estilo` | `varchar(60)` | Sí | — | NULL | Dato complementario de Diseños visuales disponibles para tarjetas. |
| `categoria` | `varchar(40)` | No | — | `Naturales` | Dato complementario de Diseños visuales disponibles para tarjetas. |
| `moneda` | `char(3)` | No | — | `CRC` | Código de moneda ISO 4217. |
| `imagen_url` | `varchar(1000)` | Sí | — | NULL | Dato complementario de Diseños visuales disponibles para tarjetas. |
| `activa` | `tinyint(1)` | No | — | `1` | Indica si el registro está habilitado. |
| `created_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de creación del registro. |
| `updated_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de la última actualización. |

Restricciones FK:

- No tiene claves foráneas físicas.

## `categorias`

Categorías de ingresos y gastos; admite categorías de sistema y jerarquías.

| Campo | Tipo MySQL | Nulo | Clave | Default | Descripción |
|---|---|---:|---|---|---|
| `id` | `bigint` | No | PK | — | Identificador primario autogenerado. |
| `espacio_financiero_id` | `bigint` | Sí | FK → espacios_financieros.id | NULL | Espacio propietario; NULL representa categoría de sistema. |
| `nombre` | `varchar(100)` | No | — | — | Nombre o etiqueta para identificar el registro. |
| `tipo` | `enum('INGRESO','GASTO')` | No | — | — | Clasificación del registro dentro del dominio. |
| `categoria_padre_id` | `bigint` | Sí | FK → categorias.id | NULL | Categoría padre para formar jerarquías. |
| `sistema` | `tinyint(1)` | No | — | `0` | Indica si la categoría es provista por el sistema. |
| `color` | `varchar(20)` | Sí | — | NULL | Dato complementario de Categorías de ingresos y gastos; admite categorías de sistema y jerarquías. |
| `icono` | `varchar(60)` | Sí | — | NULL | Dato complementario de Categorías de ingresos y gastos; admite categorías de sistema y jerarquías. |
| `activa` | `tinyint(1)` | No | — | `1` | Indica si el registro está habilitado. |
| `created_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de creación del registro. |
| `updated_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de la última actualización. |

Restricciones FK:

- `fk_categorias_espacio`: `espacio_financiero_id` → `espacios_financieros.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
- `fk_categorias_padre`: `categoria_padre_id` → `categorias.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
## `conversaciones`

Conversaciones de una persona con Vera.

| Campo | Tipo MySQL | Nulo | Clave | Default | Descripción |
|---|---|---:|---|---|---|
| `id` | `bigint` | No | PK | — | Identificador primario autogenerado. |
| `usuario_id` | `bigint` | No | FK → usuarios.id | — | Referencia física a `usuarios.id`. |
| `titulo` | `varchar(160)` | Sí | — | NULL | Nombre o etiqueta para identificar el registro. |
| `estado` | `enum('ACTIVA','CERRADA')` | No | — | `ACTIVA` | Estado actual del registro según el flujo del dominio. |
| `created_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de creación del registro. |
| `updated_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de la última actualización. |

Restricciones FK:

- `fk_conv_usuario`: `usuario_id` → `usuarios.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
## `cuentas`

Cuentas bancarias, de efectivo o ahorro dentro de un espacio.

| Campo | Tipo MySQL | Nulo | Clave | Default | Descripción |
|---|---|---:|---|---|---|
| `id` | `bigint` | No | PK | — | Identificador primario autogenerado. |
| `espacio_financiero_id` | `bigint` | No | FK → espacios_financieros.id; UQ | — | Referencia física a `espacios_financieros.id`. |
| `nombre` | `varchar(120)` | No | — | — | Nombre o etiqueta para identificar el registro. |
| `tipo` | `enum('EFECTIVO','BANCO','AHORRO','OTRO')` | No | — | `BANCO` | Clasificación del registro dentro del dominio. |
| `institucion` | `varchar(160)` | Sí | — | NULL | Dato complementario de Cuentas bancarias, de efectivo o ahorro dentro de un espacio. |
| `moneda` | `char(3)` | No | — | `CRC` | Código de moneda ISO 4217. |
| `saldo_inicial` | `decimal(19,4)` | No | — | `0.0000` | Saldo declarado al abrir la cuenta. |
| `activa` | `tinyint(1)` | No | — | `1` | Indica si el registro está habilitado. |
| `created_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de creación del registro. |
| `updated_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de la última actualización. |
| `clave_local` | `varchar(100)` | Sí | UQ | NULL | Clave funcional para identificar o sincronizar el registro. |
| `fecha_apertura` | `date` | Sí | — | NULL | Fecha o fecha y hora del evento. |

Restricciones FK:

- `fk_cuentas_espacio`: `espacio_financiero_id` → `espacios_financieros.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
## `deudas`

Obligaciones por pagar o derechos por cobrar.

| Campo | Tipo MySQL | Nulo | Clave | Default | Descripción |
|---|---|---:|---|---|---|
| `id` | `bigint` | No | PK | — | Identificador primario autogenerado. |
| `espacio_financiero_id` | `bigint` | No | FK → espacios_financieros.id; UQ | — | Referencia física a `espacios_financieros.id`. |
| `tipo` | `enum('POR_PAGAR','POR_COBRAR')` | No | — | — | Dirección de la deuda: por pagar o por cobrar. |
| `nombre` | `varchar(160)` | No | — | — | Nombre o etiqueta para identificar el registro. |
| `tercero_alias` | `varchar(120)` | Sí | — | NULL | Dato complementario de Obligaciones por pagar o derechos por cobrar. |
| `monto_original` | `decimal(19,4)` | No | — | — | Monto inicial de la deuda. |
| `moneda` | `char(3)` | No | — | `CRC` | Código de moneda ISO 4217. |
| `saldo_actual` | `decimal(19,4)` | No | — | — | Saldo pendiente actual. |
| `fecha_inicio` | `date` | Sí | — | NULL | Fecha o fecha y hora del evento. |
| `fecha_vencimiento` | `date` | Sí | — | NULL | Fecha o fecha y hora del evento. |
| `tasa_interes` | `decimal(9,4)` | Sí | — | NULL | Valor financiero; su unidad o moneda depende del campo asociado. |
| `estado` | `enum('ACTIVA','PAGADA','CANCELADA')` | No | — | `ACTIVA` | Estado actual del registro según el flujo del dominio. |
| `created_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de creación del registro. |
| `updated_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de la última actualización. |
| `clave_local` | `varchar(100)` | Sí | UQ | NULL | Clave funcional para identificar o sincronizar el registro. |
| `categoria_nombre` | `varchar(100)` | Sí | — | NULL | Dato complementario de Obligaciones por pagar o derechos por cobrar. |
| `detalle` | `text` | Sí | — | NULL | Texto descriptivo asociado al registro. |
| `saldo_inicial` | `decimal(19,4)` | Sí | — | NULL | Valor financiero; su unidad o moneda depende del campo asociado. |
| `cuenta_id` | `bigint` | Sí | FK → cuentas.id | NULL | Referencia física a `cuentas.id`. |

Restricciones FK:

- `fk_deudas_cuenta`: `cuenta_id` → `cuentas.id` (ON DELETE SET NULL; ON UPDATE CASCADE).
- `fk_deudas_espacio`: `espacio_financiero_id` → `espacios_financieros.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
## `documento_versiones`

Historial de textos extraídos de cada documento.

| Campo | Tipo MySQL | Nulo | Clave | Default | Descripción |
|---|---|---:|---|---|---|
| `id` | `bigint` | No | PK | — | Identificador primario autogenerado. |
| `documento_id` | `bigint` | No | FK → documentos.id; UQ | — | Referencia física a `documentos.id`. |
| `version` | `int unsigned` | No | UQ | — | Número secuencial de versión por documento. |
| `texto_extraido` | `longtext` | Sí | — | NULL | Texto completo extraído para búsqueda y trazabilidad. |
| `hash_contenido` | `varchar(128)` | Sí | — | NULL | Hash usado para detectar cambios en el texto. |
| `ubicacion` | `varchar(1000)` | Sí | — | NULL | Dato complementario de Historial de textos extraídos de cada documento. |
| `tamano_bytes` | `bigint unsigned` | Sí | — | NULL | Dato complementario de Historial de textos extraídos de cada documento. |
| `created_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de creación del registro. |

Restricciones FK:

- `fk_docver_doc`: `documento_id` → `documentos.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
## `documentos`

Metadatos, procedencia, estado y alcance de documentos, incluidos los del RAG.

| Campo | Tipo MySQL | Nulo | Clave | Default | Descripción |
|---|---|---:|---|---|---|
| `id` | `bigint` | No | PK | — | Identificador primario autogenerado. |
| `usuario_id` | `bigint` | Sí | FK → usuarios.id | NULL | Referencia física a `usuarios.id`. |
| `organizacion_id` | `bigint` | Sí | — | NULL | Organización propietaria, si aplica; hoy no tiene FK física. |
| `tipo` | `varchar(80)` | No | — | — | Clasificación del registro dentro del dominio. |
| `origen` | `varchar(80)` | No | — | — | Dato complementario de Metadatos, procedencia, estado y alcance de documentos, incluidos los del RAG. |
| `nombre` | `varchar(255)` | No | — | — | Nombre o etiqueta para identificar el registro. |
| `ruta_url` | `varchar(1000)` | Sí | — | NULL | Dato complementario de Metadatos, procedencia, estado y alcance de documentos, incluidos los del RAG. |
| `mime_type` | `varchar(120)` | Sí | — | NULL | Dato complementario de Metadatos, procedencia, estado y alcance de documentos, incluidos los del RAG. |
| `fecha_documento` | `date` | Sí | — | NULL | Fecha o fecha y hora del evento. |
| `estado` | `varchar(30)` | No | — | `ACTIVO` | Estado editorial/operativo que controla la recuperación RAG. |
| `created_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de creación del registro. |
| `updated_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de la última actualización. |
| `espacio_financiero_id` | `bigint` | Sí | FK → espacios_financieros.id; UQ | NULL | Espacio propietario; NULL admite documentos globales publicados. |
| `fuente_externa_id` | `varchar(255)` | Sí | UQ | NULL | Identificador estable en Drive u otra fuente externa. |
| `fuente_externa_modificada_at` | `datetime` | Sí | — | NULL | Última modificación reportada por la fuente externa. |
| `descripcion` | `varchar(500)` | Sí | — | NULL | Texto descriptivo asociado al registro. |
| `subido_por_usuario_id` | `bigint unsigned` | Sí | — | NULL | Usuario que subió el documento; hoy no tiene FK física. |
| `publicado_at` | `datetime` | Sí | — | NULL | Fecha o fecha y hora del evento. |

Restricciones FK:

- `fk_doc_usuario`: `usuario_id` → `usuarios.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
- `fk_documentos_espacio`: `espacio_financiero_id` → `espacios_financieros.id` (ON DELETE CASCADE; ON UPDATE CASCADE).
## `espacios_financieros`

Contenedor propietario de los datos financieros de uno o más flujos.

| Campo | Tipo MySQL | Nulo | Clave | Default | Descripción |
|---|---|---:|---|---|---|
| `id` | `bigint` | No | PK | — | Identificador primario autogenerado. |
| `usuario_id` | `bigint` | No | FK → usuarios.id | — | Usuario propietario del espacio. |
| `nombre` | `varchar(120)` | No | — | — | Nombre o etiqueta para identificar el registro. |
| `tipo` | `varchar(40)` | No | — | `PERSONAL` | Clasificación del registro dentro del dominio. |
| `moneda_principal` | `char(3)` | No | — | `CRC` | Moneda base del espacio, por ejemplo CRC. |
| `saldo_inicial` | `decimal(19,4)` | No | — | `0.0000` | Valor financiero; su unidad o moneda depende del campo asociado. |
| `saldo_inicial_fecha` | `date` | Sí | — | NULL | Valor financiero; su unidad o moneda depende del campo asociado. |
| `activo` | `tinyint(1)` | No | — | `1` | Indica si el registro está habilitado. |
| `created_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de creación del registro. |
| `updated_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de la última actualización. |

Restricciones FK:

- `fk_espacios_usuario`: `usuario_id` → `usuarios.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
## `eventos`

Eventos de dominio que esperan procesamiento.

| Campo | Tipo MySQL | Nulo | Clave | Default | Descripción |
|---|---|---:|---|---|---|
| `id` | `bigint` | No | PK | — | Identificador primario autogenerado. |
| `tipo` | `varchar(100)` | No | — | — | Clasificación del registro dentro del dominio. |
| `entidad` | `varchar(100)` | Sí | — | NULL | Dato complementario de Eventos de dominio que esperan procesamiento. |
| `entidad_id` | `bigint` | Sí | — | NULL | ID de entidad relacionada; referencia polimórfica sin FK física. |
| `payload` | `json` | Sí | — | NULL | Datos del evento en formato JSON. |
| `estado` | `varchar(30)` | No | — | `PENDIENTE` | Estado actual del registro según el flujo del dominio. |
| `procesado_at` | `datetime` | Sí | — | NULL | Fecha o fecha y hora del evento. |
| `created_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de creación del registro. |

Restricciones FK:

- No tiene claves foráneas físicas.

## `fragmentos`

Fragmentos de texto indexados para recuperar información documental.

| Campo | Tipo MySQL | Nulo | Clave | Default | Descripción |
|---|---|---:|---|---|---|
| `id` | `bigint` | No | PK | — | Identificador primario autogenerado. |
| `documento_version_id` | `bigint` | No | FK → documento_versiones.id | — | Referencia física a `documento_versiones.id`. |
| `indice` | `int unsigned` | No | — | — | Orden del fragmento dentro de la versión. |
| `contenido` | `text` | No | — | — | Texto indexado por búsqueda full-text. |
| `metadata` | `json` | Sí | — | NULL | Metadatos JSON de extracción y posición del fragmento. |
| `created_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de creación del registro. |

Restricciones FK:

- `fk_frag_version`: `documento_version_id` → `documento_versiones.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
## `fuentes_mensaje`

Referencias que respaldan una respuesta de Vera.

| Campo | Tipo MySQL | Nulo | Clave | Default | Descripción |
|---|---|---:|---|---|---|
| `id` | `bigint` | No | PK | — | Identificador primario autogenerado. |
| `mensaje_id` | `bigint` | No | FK → mensajes.id | — | Referencia física a `mensajes.id`. |
| `documento_version_id` | `bigint` | Sí | FK → documento_versiones.id | NULL | Versión documental que respalda el mensaje, si aplica. |
| `tipo` | `varchar(40)` | No | — | — | Clasificación del registro dentro del dominio. |
| `referencia` | `varchar(255)` | Sí | — | NULL | Dato complementario de Referencias que respaldan una respuesta de Vera. |
| `confianza` | `decimal(5,2)` | Sí | — | NULL | Dato complementario de Referencias que respaldan una respuesta de Vera. |
| `metadatos` | `json` | Sí | — | NULL | Información complementaria estructurada en JSON. |
| `created_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de creación del registro. |

Restricciones FK:

- `fk_fuente_docver`: `documento_version_id` → `documento_versiones.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
- `fk_fuente_mensaje`: `mensaje_id` → `mensajes.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
## `membresias`

Asignación de un usuario a una organización y rol.

| Campo | Tipo MySQL | Nulo | Clave | Default | Descripción |
|---|---|---:|---|---|---|
| `id` | `bigint` | No | PK | — | Identificador primario autogenerado. |
| `organizacion_id` | `bigint` | No | FK → organizaciones.id | — | Referencia física a `organizaciones.id`. |
| `usuario_id` | `bigint` | No | FK → usuarios.id | — | Referencia física a `usuarios.id`. |
| `rol_id` | `bigint` | No | FK → roles.id | — | Referencia física a `roles.id`. |
| `estado` | `varchar(30)` | No | — | `ACTIVA` | Estado actual del registro según el flujo del dominio. |
| `created_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de creación del registro. |

Restricciones FK:

- `fk_mem_org`: `organizacion_id` → `organizaciones.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
- `fk_mem_rol`: `rol_id` → `roles.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
- `fk_mem_usuario`: `usuario_id` → `usuarios.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
## `mensajes`

Mensajes de usuario, Vera o sistema en una conversación.

| Campo | Tipo MySQL | Nulo | Clave | Default | Descripción |
|---|---|---:|---|---|---|
| `id` | `bigint` | No | PK | — | Identificador primario autogenerado. |
| `conversacion_id` | `bigint` | No | FK → conversaciones.id | — | Referencia física a `conversaciones.id`. |
| `rol` | `enum('USUARIO','VERA','SISTEMA')` | No | — | — | Emisor lógico del mensaje: usuario, Vera o sistema. |
| `contenido` | `text` | No | — | — | Texto descriptivo asociado al registro. |
| `tokens` | `int unsigned` | Sí | — | NULL | Dato complementario de Mensajes de usuario, Vera o sistema en una conversación. |
| `created_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de creación del registro. |

Restricciones FK:

- `fk_mensajes_conv`: `conversacion_id` → `conversaciones.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
## `mensajes_soporte`

Mensajes de seguimiento de un caso de soporte.

| Campo | Tipo MySQL | Nulo | Clave | Default | Descripción |
|---|---|---:|---|---|---|
| `id` | `bigint` | No | PK | — | Identificador primario autogenerado. |
| `caso_soporte_id` | `bigint` | No | FK → casos_soporte.id | — | Referencia física a `casos_soporte.id`. |
| `autor_tipo` | `enum('USUARIO','ADMIN','SISTEMA')` | No | — | — | Dato complementario de Mensajes de seguimiento de un caso de soporte. |
| `autor_usuario_id` | `bigint` | Sí | FK → usuarios.id | NULL | Usuario emisor, si aplica; puede ser NULL al conservar el historial. |
| `contenido` | `text` | No | — | — | Texto descriptivo asociado al registro. |
| `created_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de creación del registro. |
| `updated_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de la última actualización. |

Restricciones FK:

- `fk_soporte_mensaje_autor`: `autor_usuario_id` → `usuarios.id` (ON DELETE SET NULL; ON UPDATE NO ACTION).
- `fk_soporte_mensaje_caso`: `caso_soporte_id` → `casos_soporte.id` (ON DELETE CASCADE; ON UPDATE NO ACTION).
## `metas`

Objetivos de ahorro y su progreso.

| Campo | Tipo MySQL | Nulo | Clave | Default | Descripción |
|---|---|---:|---|---|---|
| `id` | `bigint` | No | PK | — | Identificador primario autogenerado. |
| `espacio_financiero_id` | `bigint` | No | FK → espacios_financieros.id; UQ | — | Referencia física a `espacios_financieros.id`. |
| `nombre` | `varchar(160)` | No | — | — | Nombre o etiqueta para identificar el registro. |
| `descripcion` | `text` | Sí | — | NULL | Texto descriptivo asociado al registro. |
| `monto_objetivo` | `decimal(19,4)` | No | — | — | Monto total que se desea alcanzar. |
| `monto_actual` | `decimal(19,4)` | No | — | `0.0000` | Progreso de ahorro acumulado. |
| `moneda` | `char(3)` | No | — | `CRC` | Código de moneda ISO 4217. |
| `fecha_objetivo` | `date` | Sí | — | NULL | Fecha o fecha y hora del evento. |
| `estado` | `enum('ACTIVA','CUMPLIDA','PAUSADA','CANCELADA')` | No | — | `ACTIVA` | Estado actual del registro según el flujo del dominio. |
| `institucion` | `varchar(160)` | Sí | — | NULL | Dato complementario de Objetivos de ahorro y su progreso. |
| `tipo_cuenta` | `varchar(60)` | Sí | — | NULL | Dato complementario de Objetivos de ahorro y su progreso. |
| `saldo_actual` | `decimal(19,4)` | Sí | — | NULL | Valor financiero; su unidad o moneda depende del campo asociado. |
| `tasa_interes` | `decimal(9,4)` | Sí | — | NULL | Valor financiero; su unidad o moneda depende del campo asociado. |
| `beneficio_estimado` | `decimal(19,4)` | Sí | — | NULL | Dato complementario de Objetivos de ahorro y su progreso. |
| `created_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de creación del registro. |
| `updated_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de la última actualización. |
| `clave_local` | `varchar(100)` | Sí | UQ | NULL | Clave funcional para identificar o sincronizar el registro. |
| `categoria_nombre` | `varchar(100)` | Sí | — | NULL | Dato complementario de Objetivos de ahorro y su progreso. |
| `cuenta_id` | `bigint` | Sí | FK → cuentas.id | NULL | Referencia física a `cuentas.id`. |
| `monto_inicial` | `decimal(19,4)` | No | — | `0.0000` | Valor financiero; su unidad o moneda depende del campo asociado. |
| `datos_adicionales` | `json` | Sí | — | NULL | Información complementaria estructurada en JSON. |

Restricciones FK:

- `fk_metas_cuenta`: `cuenta_id` → `cuentas.id` (ON DELETE SET NULL; ON UPDATE CASCADE).
- `fk_metas_espacio`: `espacio_financiero_id` → `espacios_financieros.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
## `movimientos`

Libro de ingresos, gastos, transferencias, pagos, cobros y ajustes.

| Campo | Tipo MySQL | Nulo | Clave | Default | Descripción |
|---|---|---:|---|---|---|
| `id` | `bigint` | No | PK | — | Identificador primario autogenerado. |
| `espacio_financiero_id` | `bigint` | No | FK → espacios_financieros.id; UQ | — | Referencia física a `espacios_financieros.id`. |
| `cuenta_origen_id` | `bigint` | Sí | FK → cuentas.id | NULL | Cuenta de origen, cuando aplica. |
| `cuenta_destino_id` | `bigint` | Sí | FK → cuentas.id | NULL | Cuenta de destino, cuando aplica. |
| `tarjeta_id` | `bigint` | Sí | FK → tarjetas.id | NULL | Referencia física a `tarjetas.id`. |
| `deuda_id` | `bigint` | Sí | FK → deudas.id | NULL | Referencia física a `deudas.id`. |
| `categoria_id` | `bigint` | Sí | FK → categorias.id | NULL | Categoría para clasificar el movimiento. |
| `tipo_cambio_id` | `bigint` | Sí | FK → tipos_cambio.id | NULL | Tasa usada para conversión, cuando aplica. |
| `tipo` | `enum('INGRESO','GASTO','TRANSFERENCIA','PRESTAMO_RECIBIDO','PRESTAMO_DADO','COBRO_DEUDA','PAGO_DEUDA')` | No | — | — | Clasificación del registro dentro del dominio. |
| `estado` | `enum('PLANIFICADO','CONFIRMADO','CANCELADO')` | No | — | `PLANIFICADO` | Estado actual del registro según el flujo del dominio. |
| `fecha` | `datetime` | No | — | — | Dato complementario de Libro de ingresos, gastos, transferencias, pagos, cobros y ajustes. |
| `descripcion` | `varchar(255)` | Sí | — | NULL | Texto descriptivo asociado al registro. |
| `comercio` | `varchar(160)` | Sí | — | NULL | Dato complementario de Libro de ingresos, gastos, transferencias, pagos, cobros y ajustes. |
| `monto` | `decimal(19,4)` | No | — | — | Importe en la moneda indicada. |
| `moneda` | `char(3)` | No | — | `CRC` | Código de moneda ISO 4217. |
| `monto_base` | `decimal(19,4)` | Sí | — | NULL | Importe convertido a moneda base, si fue calculado. |
| `metodo_pago` | `varchar(40)` | Sí | — | NULL | Dato complementario de Libro de ingresos, gastos, transferencias, pagos, cobros y ajustes. |
| `movimiento_origen_id` | `bigint` | Sí | FK → movimientos.id | NULL | Movimiento del que deriva una operación. |
| `correccion_de_id` | `bigint` | Sí | FK → movimientos.id | NULL | Movimiento corregido o revertido. |
| `fuente_tipo` | `varchar(30)` | Sí | — | NULL | Dato complementario de Libro de ingresos, gastos, transferencias, pagos, cobros y ajustes. |
| `documento_id` | `bigint` | Sí | FK → documentos.id | NULL | Documento asociado como respaldo, cuando aplica. |
| `created_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de creación del registro. |
| `updated_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de la última actualización. |
| `clave_local` | `varchar(100)` | Sí | UQ | NULL | Clave funcional para identificar o sincronizar el registro. |
| `tipo_aplicacion` | `varchar(40)` | Sí | — | NULL | Dato complementario de Libro de ingresos, gastos, transferencias, pagos, cobros y ajustes. |
| `estado_aplicacion` | `varchar(40)` | Sí | — | NULL | Dato complementario de Libro de ingresos, gastos, transferencias, pagos, cobros y ajustes. |
| `meta_id` | `bigint` | Sí | FK → metas.id | NULL | Referencia física a `metas.id`. |
| `servicio_id` | `bigint` | Sí | FK → servicios.id | NULL | Referencia física a `servicios.id`. |
| `pago_servicio_clave` | `varchar(100)` | Sí | — | NULL | Dato complementario de Libro de ingresos, gastos, transferencias, pagos, cobros y ajustes. |
| `historial` | `json` | Sí | — | NULL | Información complementaria estructurada en JSON. |
| `datos_adicionales` | `json` | Sí | — | NULL | Información complementaria estructurada en JSON. |

Restricciones FK:

- `fk_mov_categoria`: `categoria_id` → `categorias.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
- `fk_mov_correccion`: `correccion_de_id` → `movimientos.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
- `fk_mov_destino`: `cuenta_destino_id` → `cuentas.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
- `fk_mov_deuda`: `deuda_id` → `deudas.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
- `fk_mov_documento`: `documento_id` → `documentos.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
- `fk_mov_espacio`: `espacio_financiero_id` → `espacios_financieros.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
- `fk_mov_meta`: `meta_id` → `metas.id` (ON DELETE SET NULL; ON UPDATE CASCADE).
- `fk_mov_origen`: `cuenta_origen_id` → `cuentas.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
- `fk_mov_origen_mov`: `movimiento_origen_id` → `movimientos.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
- `fk_mov_servicio`: `servicio_id` → `servicios.id` (ON DELETE SET NULL; ON UPDATE CASCADE).
- `fk_mov_tarjeta`: `tarjeta_id` → `tarjetas.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
- `fk_mov_tipo_cambio`: `tipo_cambio_id` → `tipos_cambio.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
## `organizaciones`

Agrupación administrativa que puede definir roles y políticas.

| Campo | Tipo MySQL | Nulo | Clave | Default | Descripción |
|---|---|---:|---|---|---|
| `id` | `bigint` | No | PK | — | Identificador primario autogenerado. |
| `nombre` | `varchar(160)` | No | — | — | Nombre o etiqueta para identificar el registro. |
| `descripcion` | `varchar(255)` | Sí | — | NULL | Texto descriptivo asociado al registro. |
| `activa` | `tinyint(1)` | No | — | `1` | Indica si el registro está habilitado. |
| `created_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de creación del registro. |
| `updated_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de la última actualización. |

Restricciones FK:

- No tiene claves foráneas físicas.

## `pagos_servicio`

Pagos registrados para un servicio y su movimiento relacionado.

| Campo | Tipo MySQL | Nulo | Clave | Default | Descripción |
|---|---|---:|---|---|---|
| `id` | `bigint` | No | PK | — | Identificador primario autogenerado. |
| `espacio_financiero_id` | `bigint` | No | FK → espacios_financieros.id; UQ | — | Referencia física a `espacios_financieros.id`. |
| `servicio_id` | `bigint` | No | FK → servicios.id; UQ | — | Referencia física a `servicios.id`. |
| `movimiento_id` | `bigint` | Sí | FK → movimientos.id | NULL | Movimiento contable generado al confirmar, si existe. |
| `clave_local` | `varchar(100)` | No | UQ | — | Clave funcional para identificar o sincronizar el registro. |
| `monto` | `decimal(19,4)` | No | — | — | Valor financiero; su unidad o moneda depende del campo asociado. |
| `fecha` | `date` | No | — | — | Dato complementario de Pagos registrados para un servicio y su movimiento relacionado. |
| `moneda` | `char(3)` | No | — | `CRC` | Código de moneda ISO 4217. |
| `periodo_clave` | `varchar(7)` | No | — | — | Periodo del servicio al que corresponde el pago. |
| `nombre_comprobante` | `varchar(255)` | Sí | — | NULL | Nombre del archivo comprobante; no implica que su binario esté en la BD. |
| `estado` | `varchar(40)` | No | — | `pending_confirmation` | Estado actual del registro según el flujo del dominio. |
| `enviado_at` | `datetime` | Sí | — | NULL | Fecha o fecha y hora del evento. |
| `confirmado_at` | `datetime` | Sí | — | NULL | Fecha o fecha y hora del evento. |
| `created_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de creación del registro. |
| `updated_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de la última actualización. |

Restricciones FK:

- `pagos_servicio_ibfk_1`: `espacio_financiero_id` → `espacios_financieros.id` (ON DELETE CASCADE; ON UPDATE CASCADE).
- `pagos_servicio_ibfk_2`: `servicio_id` → `servicios.id` (ON DELETE CASCADE; ON UPDATE CASCADE).
- `pagos_servicio_ibfk_3`: `movimiento_id` → `movimientos.id` (ON DELETE SET NULL; ON UPDATE CASCADE).

Nota: esta tabla se incorpora mediante la migración `202612050002-relational-finance-and-user-roles.cjs`, no en el SQL base.

## `politica_versiones`

Contenido y estado de cada versión de una política.

| Campo | Tipo MySQL | Nulo | Clave | Default | Descripción |
|---|---|---:|---|---|---|
| `id` | `bigint` | No | PK | — | Identificador primario autogenerado. |
| `politica_id` | `bigint` | No | FK → politicas.id | — | Referencia física a `politicas.id`. |
| `documento_version_id` | `bigint` | Sí | FK → documento_versiones.id | NULL | Referencia física a `documento_versiones.id`. |
| `version` | `int unsigned` | No | — | — | Dato complementario de Contenido y estado de cada versión de una política. |
| `contenido` | `longtext` | Sí | — | NULL | Texto descriptivo asociado al registro. |
| `fecha_vigencia` | `date` | Sí | — | NULL | Fecha desde la que la versión entra en vigor. |
| `estado` | `varchar(30)` | No | — | `BORRADOR` | Estado actual del registro según el flujo del dominio. |
| `created_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de creación del registro. |

Restricciones FK:

- `fk_polver_docver`: `documento_version_id` → `documento_versiones.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
- `fk_polver_pol`: `politica_id` → `politicas.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
## `politicas`

Políticas administradas por organización.

| Campo | Tipo MySQL | Nulo | Clave | Default | Descripción |
|---|---|---:|---|---|---|
| `id` | `bigint` | No | PK | — | Identificador primario autogenerado. |
| `organizacion_id` | `bigint` | No | FK → organizaciones.id | — | Referencia física a `organizaciones.id`. |
| `nombre` | `varchar(160)` | No | — | — | Nombre o etiqueta para identificar el registro. |
| `descripcion` | `text` | Sí | — | NULL | Texto descriptivo asociado al registro. |
| `estado` | `varchar(30)` | No | — | `ACTIVA` | Estado actual del registro según el flujo del dominio. |
| `created_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de creación del registro. |
| `updated_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de la última actualización. |

Restricciones FK:

- `fk_pol_org`: `organizacion_id` → `organizaciones.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
## `presupuestos`

Límites de gasto por categoría y periodo.

| Campo | Tipo MySQL | Nulo | Clave | Default | Descripción |
|---|---|---:|---|---|---|
| `id` | `bigint` | No | PK | — | Identificador primario autogenerado. |
| `espacio_financiero_id` | `bigint` | No | FK → espacios_financieros.id; UQ | — | Referencia física a `espacios_financieros.id`. |
| `categoria_id` | `bigint` | No | FK → categorias.id | — | Referencia física a `categorias.id`. |
| `periodo_inicio` | `date` | No | — | — | Primer día cubierto por el presupuesto. |
| `periodo_fin` | `date` | No | — | — | Último día cubierto por el presupuesto. |
| `monto_limite` | `decimal(19,4)` | No | — | — | Tope de gasto planeado. |
| `moneda` | `char(3)` | No | — | `CRC` | Código de moneda ISO 4217. |
| `umbral_alerta_1` | `decimal(5,2)` | No | — | `80.00` | Dato complementario de Límites de gasto por categoría y periodo. |
| `umbral_alerta_2` | `decimal(5,2)` | No | — | `100.00` | Dato complementario de Límites de gasto por categoría y periodo. |
| `activo` | `tinyint(1)` | No | — | `1` | Indica si el registro está habilitado. |
| `created_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de creación del registro. |
| `updated_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de la última actualización. |
| `clave_local` | `varchar(100)` | Sí | UQ | NULL | Clave funcional para identificar o sincronizar el registro. |
| `categoria_nombre` | `varchar(100)` | Sí | — | NULL | Dato complementario de Límites de gasto por categoría y periodo. |
| `periodo_clave` | `varchar(7)` | Sí | — | NULL | Dato complementario de Límites de gasto por categoría y periodo. |
| `tipo_presupuesto` | `enum('FIJO','TEMPORAL')` | No | — | `FIJO` | Dato complementario de Límites de gasto por categoría y periodo. |
| `ajustes` | `json` | Sí | — | NULL | Información complementaria estructurada en JSON. |
| `datos_adicionales` | `json` | Sí | — | NULL | Información complementaria estructurada en JSON. |

Restricciones FK:

- `fk_pres_categoria`: `categoria_id` → `categorias.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
- `fk_pres_espacio`: `espacio_financiero_id` → `espacios_financieros.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
## `propuestas_vera`

Acciones estructuradas sugeridas por Vera y su estado de confirmación.

| Campo | Tipo MySQL | Nulo | Clave | Default | Descripción |
|---|---|---:|---|---|---|
| `id` | `bigint` | No | PK | — | Identificador primario autogenerado. |
| `mensaje_id` | `bigint` | No | FK → mensajes.id | — | Referencia física a `mensajes.id`. |
| `tipo` | `varchar(40)` | No | — | — | Clasificación del registro dentro del dominio. |
| `contenido_estructurado` | `json` | Sí | — | NULL | Payload JSON de la acción sugerida, pendiente de confirmación. |
| `confianza` | `decimal(5,2)` | Sí | — | NULL | Dato complementario de Acciones estructuradas sugeridas por Vera y su estado de confirmación. |
| `estado` | `enum('PENDIENTE','CONFIRMADA','RECHAZADA','EXPIRADA')` | No | — | `PENDIENTE` | Estado actual del registro según el flujo del dominio. |
| `expira_en` | `datetime` | Sí | — | NULL | Dato complementario de Acciones estructuradas sugeridas por Vera y su estado de confirmación. |
| `version_modelo` | `varchar(80)` | Sí | — | NULL | Dato complementario de Acciones estructuradas sugeridas por Vera y su estado de confirmación. |
| `confirmada_por_usuario_id` | `bigint` | Sí | FK → usuarios.id | NULL | Referencia física a `usuarios.id`. |
| `confirmada_at` | `datetime` | Sí | — | NULL | Fecha o fecha y hora del evento. |
| `created_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de creación del registro. |
| `updated_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de la última actualización. |

Restricciones FK:

- `fk_prop_mensaje`: `mensaje_id` → `mensajes.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
- `fk_prop_usuario`: `confirmada_por_usuario_id` → `usuarios.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
## `respaldos_cierre_cuenta`

Tabla de aplicación; revisar campos y relaciones para su alcance funcional.

| Campo | Tipo MySQL | Nulo | Clave | Default | Descripción |
|---|---|---:|---|---|---|
| `id` | `bigint unsigned` | No | PK | — | Identificador primario autogenerado. |
| `usuario_id` | `bigint` | No | FK → usuarios.id; UQ | — | Referencia física a `usuarios.id`. |
| `backup_cifrado` | `longblob` | No | — | — | Dato complementario de la tabla respaldos_cierre_cuenta |
| `iv` | `varchar(24)` | No | — | — | Dato complementario de la tabla respaldos_cierre_cuenta |
| `auth_tag` | `varchar(32)` | No | — | — | Dato complementario de la tabla respaldos_cierre_cuenta |
| `expira_at` | `datetime` | No | — | — | Fecha o fecha y hora del evento. |
| `created_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de creación del registro. |

Restricciones FK:

- `fk_respaldo_cierre_usuario`: `usuario_id` → `usuarios.id` (ON DELETE CASCADE; ON UPDATE CASCADE).
## `roles`

Roles globales o asociados a una organización.

| Campo | Tipo MySQL | Nulo | Clave | Default | Descripción |
|---|---|---:|---|---|---|
| `id` | `bigint` | No | PK | — | Identificador primario autogenerado. |
| `organizacion_id` | `bigint` | Sí | FK → organizaciones.id | NULL | Organización propietaria; NULL para roles globales. |
| `nombre` | `varchar(80)` | No | — | — | Nombre o etiqueta para identificar el registro. |
| `descripcion` | `varchar(255)` | Sí | — | NULL | Texto descriptivo asociado al registro. |

Restricciones FK:

- `fk_roles_org`: `organizacion_id` → `organizaciones.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
## `servicios`

Compromisos de pago recurrentes o puntuales.

| Campo | Tipo MySQL | Nulo | Clave | Default | Descripción |
|---|---|---:|---|---|---|
| `id` | `bigint` | No | PK | — | Identificador primario autogenerado. |
| `espacio_financiero_id` | `bigint` | No | FK → espacios_financieros.id; UQ | — | Referencia física a `espacios_financieros.id`. |
| `clave_local` | `varchar(100)` | No | UQ | — | Clave de sincronización idempotente del almacenamiento local. |
| `nombre` | `varchar(255)` | No | — | — | Nombre o etiqueta para identificar el registro. |
| `proveedor` | `varchar(255)` | Sí | — | NULL | Dato complementario de Compromisos de pago recurrentes o puntuales. |
| `categoria` | `varchar(40)` | No | — | — | Dato complementario de Compromisos de pago recurrentes o puntuales. |
| `referencia` | `varchar(255)` | Sí | — | NULL | Dato complementario de Compromisos de pago recurrentes o puntuales. |
| `monto_estimado` | `decimal(19,4)` | No | — | `0.0000` | Valor financiero; su unidad o moneda depende del campo asociado. |
| `moneda` | `char(3)` | No | — | `CRC` | Código de moneda ISO 4217. |
| `frecuencia` | `varchar(30)` | No | — | `monthly` | Dato complementario de Compromisos de pago recurrentes o puntuales. |
| `fecha_vencimiento` | `date` | Sí | — | NULL | Próxima fecha de pago prevista. |
| `dias_recordatorio` | `smallint unsigned` | No | — | `3` | Anticipación del recordatorio de vencimiento. |
| `url_pago` | `varchar(1000)` | Sí | — | NULL | Dato complementario de Compromisos de pago recurrentes o puntuales. |
| `activa` | `tinyint(1)` | No | — | `1` | Indica si el registro está habilitado. |
| `datos_adicionales` | `json` | Sí | — | NULL | Información complementaria estructurada en JSON. |
| `created_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de creación del registro. |
| `updated_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de la última actualización. |

Restricciones FK:

- `servicios_ibfk_1`: `espacio_financiero_id` → `espacios_financieros.id` (ON DELETE CASCADE; ON UPDATE CASCADE).

Nota: esta tabla se incorpora mediante la migración `202612050002-relational-finance-and-user-roles.cjs`, no en el SQL base.

## `sesiones`

Sesiones autenticadas, expiración y revocación.

| Campo | Tipo MySQL | Nulo | Clave | Default | Descripción |
|---|---|---:|---|---|---|
| `id` | `bigint` | No | PK | — | Identificador primario autogenerado. |
| `usuario_id` | `bigint` | No | FK → usuarios.id | — | Referencia física a `usuarios.id`. |
| `token_hash` | `varchar(255)` | No | UQ | — | Hash del token de sesión; no almacena el token original. |
| `ip` | `varchar(45)` | Sí | — | NULL | Dato complementario de Sesiones autenticadas, expiración y revocación. |
| `user_agent` | `varchar(500)` | Sí | — | NULL | Dato complementario de Sesiones autenticadas, expiración y revocación. |
| `expira_at` | `datetime` | No | — | — | Momento en que vence la sesión. |
| `revocada_at` | `datetime` | Sí | — | NULL | Momento de revocación; NULL mientras siga vigente. |
| `created_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de creación del registro. |

Restricciones FK:

- `fk_sesiones_usuario`: `usuario_id` → `usuarios.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
## `tarjetas`

Tarjetas de crédito asociadas con un espacio y opcionalmente una cuenta/diseño.

| Campo | Tipo MySQL | Nulo | Clave | Default | Descripción |
|---|---|---:|---|---|---|
| `id` | `bigint` | No | PK | — | Identificador primario autogenerado. |
| `espacio_financiero_id` | `bigint` | No | FK → espacios_financieros.id; UQ | — | Referencia física a `espacios_financieros.id`. |
| `cuenta_id` | `bigint` | Sí | FK → cuentas.id | NULL | Cuenta asociada para registrar pagos; es opcional. |
| `banco` | `varchar(120)` | No | — | `Otro` | Dato complementario de Tarjetas de crédito asociadas con un espacio y opcionalmente una cuenta/diseño. |
| `alias` | `varchar(80)` | No | — | — | Nombre o etiqueta para identificar el registro. |
| `tipo` | `enum('CREDITO')` | No | — | — | Clasificación del registro dentro del dominio. |
| `ultimos_4` | `char(4)` | Sí | — | NULL | Últimos cuatro dígitos; no guarda el número completo. |
| `fecha_corte` | `tinyint unsigned` | Sí | — | NULL | Fecha o fecha y hora del evento. |
| `fecha_vencimiento_pago` | `tinyint unsigned` | Sí | — | NULL | Fecha o fecha y hora del evento. |
| `fecha_vencimiento_minimo` | `tinyint unsigned` | Sí | — | NULL | Fecha o fecha y hora del evento. |
| `tasa_interes_actual` | `decimal(9,4)` | Sí | — | NULL | Valor financiero; su unidad o moneda depende del campo asociado. |
| `tasa_penalizacion` | `decimal(9,4)` | Sí | — | NULL | Valor financiero; su unidad o moneda depende del campo asociado. |
| `limite_credito` | `decimal(19,4)` | Sí | — | NULL | Valor financiero; su unidad o moneda depende del campo asociado. |
| `activa` | `tinyint(1)` | No | — | `1` | Indica si el registro está habilitado. |
| `created_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de creación del registro. |
| `updated_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de la última actualización. |
| `catalogo_tarjeta_id` | `bigint unsigned` | Sí | FK → catalogo_tarjetas.id | NULL | Diseño visual seleccionado del catálogo. |
| `clave_local` | `varchar(100)` | Sí | UQ | NULL | Clave funcional para identificar o sincronizar el registro. |
| `marca` | `varchar(30)` | Sí | — | NULL | Dato complementario de Tarjetas de crédito asociadas con un espacio y opcionalmente una cuenta/diseño. |
| `moneda` | `char(3)` | No | — | `CRC` | Código de moneda ISO 4217. |
| `pago_minimo` | `decimal(19,4)` | No | — | `0.0000` | Dato complementario de Tarjetas de crédito asociadas con un espacio y opcionalmente una cuenta/diseño. |
| `saldo_inicial` | `decimal(19,4)` | No | — | `0.0000` | Valor financiero; su unidad o moneda depende del campo asociado. |
| `vencimiento_mes` | `tinyint unsigned` | Sí | — | NULL | Dato complementario de Tarjetas de crédito asociadas con un espacio y opcionalmente una cuenta/diseño. |
| `vencimiento_anio` | `smallint unsigned` | Sí | — | NULL | Dato complementario de Tarjetas de crédito asociadas con un espacio y opcionalmente una cuenta/diseño. |
| `catalogo_codigo` | `varchar(120)` | Sí | — | NULL | Dato complementario de Tarjetas de crédito asociadas con un espacio y opcionalmente una cuenta/diseño. |
| `datos_adicionales` | `json` | Sí | — | NULL | Información complementaria estructurada en JSON. |

Restricciones FK:

- `fk_tarjetas_cuenta`: `cuenta_id` → `cuentas.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
- `fk_tarjetas_espacio`: `espacio_financiero_id` → `espacios_financieros.id` (ON DELETE NO ACTION; ON UPDATE NO ACTION).
- `tarjetas_catalogo_tarjeta_id_foreign_idx`: `catalogo_tarjeta_id` → `catalogo_tarjetas.id` (ON DELETE SET NULL; ON UPDATE CASCADE).
## `tipos_cambio`

Tasas históricas entre monedas.

| Campo | Tipo MySQL | Nulo | Clave | Default | Descripción |
|---|---|---:|---|---|---|
| `id` | `bigint` | No | PK | — | Identificador primario autogenerado. |
| `moneda_origen` | `char(3)` | No | UQ | — | Dato complementario de Tasas históricas entre monedas. |
| `moneda_destino` | `char(3)` | No | UQ | — | Dato complementario de Tasas históricas entre monedas. |
| `tasa` | `decimal(19,8)` | No | — | — | Unidades de moneda destino por una unidad de moneda origen. |
| `fuente` | `varchar(120)` | Sí | UQ | NULL | Dato complementario de Tasas históricas entre monedas. |
| `fecha_tasa` | `date` | No | UQ | — | Fecha efectiva de la tasa. |
| `created_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de creación del registro. |

Restricciones FK:

- No tiene claves foráneas físicas.

## `usuarios`

Identidad de acceso, perfil y rol global de cada persona.

| Campo | Tipo MySQL | Nulo | Clave | Default | Descripción |
|---|---|---:|---|---|---|
| `id` | `bigint` | No | PK | — | Identificador primario autogenerado. |
| `email` | `varchar(255)` | No | UQ | — | Correo de acceso; debe ser único. |
| `password_hash` | `varchar(255)` | Sí | — | NULL | Hash de contraseña, nunca la contraseña en texto claro. |
| `nombre` | `varchar(120)` | Sí | — | NULL | Nombre o etiqueta para identificar el registro. |
| `apellido` | `varchar(120)` | Sí | — | NULL | Dato complementario de Identidad de acceso, perfil y rol global de cada persona. |
| `foto_url` | `varchar(500)` | Sí | — | NULL | Dato complementario de Identidad de acceso, perfil y rol global de cada persona. |
| `estado` | `enum('ACTIVO','BLOQUEADO','ELIMINADO','CIERRE_PENDIENTE')` | No | — | `ACTIVO` | Estado actual del registro según el flujo del dominio. |
| `email_verificado_at` | `datetime` | Sí | — | NULL | Momento de verificación del correo. |
| `created_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de creación del registro. |
| `updated_at` | `datetime` | No | — | `CURRENT_TIMESTAMP` | Fecha y hora de la última actualización. |
| `rol_id` | `bigint` | No | FK → roles.id | — | Rol global asignado al usuario. |
| `preferencias` | `json` | Sí | — | NULL | Dato complementario de Identidad de acceso, perfil y rol global de cada persona. |

Restricciones FK:

- `fk_usuarios_rol`: `rol_id` → `roles.id` (ON DELETE RESTRICT; ON UPDATE CASCADE).
