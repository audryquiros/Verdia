import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import db from '../src/models/index.js';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const databaseDir = path.resolve(scriptDir, '../database');

const tableDescriptions = {
  auditoria: 'Acciones del usuario o sistema y su resultado para trazabilidad.',
  casos_soporte: 'Solicitudes de soporte, prioridad, estado y asignación administrativa.',
  catalogo_tarjetas: 'Diseños visuales disponibles para tarjetas.',
  categorias: 'Categorías de ingresos y gastos; admite categorías de sistema y jerarquías.',
  conversaciones: 'Conversaciones de una persona con Vera.',
  cuentas: 'Cuentas bancarias, de efectivo o ahorro dentro de un espacio.',
  deudas: 'Obligaciones por pagar o derechos por cobrar.',
  documento_versiones: 'Historial de textos extraídos de cada documento.',
  documentos: 'Metadatos, procedencia, estado y alcance de documentos, incluidos los del RAG.',
  espacios_financieros: 'Contenedor propietario de los datos financieros de uno o más flujos.',
  eventos: 'Eventos de dominio que esperan procesamiento.',
  fragmentos: 'Fragmentos de texto indexados para recuperar información documental.',
  fuentes_mensaje: 'Referencias que respaldan una respuesta de Vera.',
  membresias: 'Asignación de un usuario a una organización y rol.',
  mensajes: 'Mensajes de usuario, Vera o sistema en una conversación.',
  mensajes_soporte: 'Mensajes de seguimiento de un caso de soporte.',
  metas: 'Objetivos de ahorro y su progreso.',
  movimientos: 'Libro de ingresos, gastos, transferencias, pagos, cobros y ajustes.',
  organizaciones: 'Agrupación administrativa que puede definir roles y políticas.',
  pagos_servicio: 'Pagos registrados para un servicio y su movimiento relacionado.',
  politica_versiones: 'Contenido y estado de cada versión de una política.',
  politicas: 'Políticas administradas por organización.',
  presupuestos: 'Límites de gasto por categoría y periodo.',
  propuestas_vera: 'Acciones estructuradas sugeridas por Vera y su estado de confirmación.',
  roles: 'Roles globales o asociados a una organización.',
  servicios: 'Compromisos de pago recurrentes o puntuales.',
  sesiones: 'Sesiones autenticadas, expiración y revocación.',
  tarjetas: 'Tarjetas de crédito asociadas con un espacio y opcionalmente una cuenta/diseño.',
  tipos_cambio: 'Tasas históricas entre monedas.',
  usuarios: 'Identidad de acceso, perfil y rol global de cada persona.',
};

const fieldDescriptions = {
  'usuarios.email': 'Correo de acceso; debe ser único.',
  'usuarios.password_hash': 'Hash de contraseña, nunca la contraseña en texto claro.',
  'usuarios.rol_id': 'Rol global asignado al usuario.',
  'usuarios.email_verificado_at': 'Momento de verificación del correo.',
  'sesiones.token_hash': 'Hash del token de sesión; no almacena el token original.',
  'sesiones.expira_at': 'Momento en que vence la sesión.',
  'sesiones.revocada_at': 'Momento de revocación; NULL mientras siga vigente.',
  'roles.organizacion_id': 'Organización propietaria; NULL para roles globales.',
  'espacios_financieros.usuario_id': 'Usuario propietario del espacio.',
  'espacios_financieros.moneda_principal': 'Moneda base del espacio, por ejemplo CRC.',
  'cuentas.saldo_inicial': 'Saldo declarado al abrir la cuenta.',
  'catalogo_tarjetas.codigo': 'Código único y estable del diseño.',
  'tarjetas.cuenta_id': 'Cuenta asociada para registrar pagos; es opcional.',
  'tarjetas.catalogo_tarjeta_id': 'Diseño visual seleccionado del catálogo.',
  'tarjetas.ultimos_4': 'Últimos cuatro dígitos; no guarda el número completo.',
  'categorias.espacio_financiero_id': 'Espacio propietario; NULL representa categoría de sistema.',
  'categorias.categoria_padre_id': 'Categoría padre para formar jerarquías.',
  'categorias.sistema': 'Indica si la categoría es provista por el sistema.',
  'tipos_cambio.tasa': 'Unidades de moneda destino por una unidad de moneda origen.',
  'tipos_cambio.fecha_tasa': 'Fecha efectiva de la tasa.',
  'deudas.tipo': 'Dirección de la deuda: por pagar o por cobrar.',
  'deudas.monto_original': 'Monto inicial de la deuda.',
  'deudas.saldo_actual': 'Saldo pendiente actual.',
  'metas.monto_objetivo': 'Monto total que se desea alcanzar.',
  'metas.monto_actual': 'Progreso de ahorro acumulado.',
  'movimientos.cuenta_origen_id': 'Cuenta de origen, cuando aplica.',
  'movimientos.cuenta_destino_id': 'Cuenta de destino, cuando aplica.',
  'movimientos.categoria_id': 'Categoría para clasificar el movimiento.',
  'movimientos.tipo_cambio_id': 'Tasa usada para conversión, cuando aplica.',
  'movimientos.documento_id': 'Documento asociado como respaldo, cuando aplica.',
  'movimientos.movimiento_origen_id': 'Movimiento del que deriva una operación.',
  'movimientos.correccion_de_id': 'Movimiento corregido o revertido.',
  'movimientos.monto': 'Importe en la moneda indicada.',
  'movimientos.monto_base': 'Importe convertido a moneda base, si fue calculado.',
  'presupuestos.periodo_inicio': 'Primer día cubierto por el presupuesto.',
  'presupuestos.periodo_fin': 'Último día cubierto por el presupuesto.',
  'presupuestos.monto_limite': 'Tope de gasto planeado.',
  'servicios.clave_local': 'Clave de sincronización idempotente del almacenamiento local.',
  'servicios.fecha_vencimiento': 'Próxima fecha de pago prevista.',
  'servicios.dias_recordatorio': 'Anticipación del recordatorio de vencimiento.',
  'pagos_servicio.movimiento_id': 'Movimiento contable generado al confirmar, si existe.',
  'pagos_servicio.periodo_clave': 'Periodo del servicio al que corresponde el pago.',
  'pagos_servicio.nombre_comprobante': 'Nombre del archivo comprobante; no implica que su binario esté en la BD.',
  'mensajes.rol': 'Emisor lógico del mensaje: usuario, Vera o sistema.',
  'fuentes_mensaje.documento_version_id': 'Versión documental que respalda el mensaje, si aplica.',
  'propuestas_vera.contenido_estructurado': 'Payload JSON de la acción sugerida, pendiente de confirmación.',
  'documentos.organizacion_id': 'Organización propietaria, si aplica; hoy no tiene FK física.',
  'documentos.espacio_financiero_id': 'Espacio propietario; NULL admite documentos globales publicados.',
  'documentos.fuente_externa_id': 'Identificador estable en Drive u otra fuente externa.',
  'documentos.fuente_externa_modificada_at': 'Última modificación reportada por la fuente externa.',
  'documentos.estado': 'Estado editorial/operativo que controla la recuperación RAG.',
  'documentos.subido_por_usuario_id': 'Usuario que subió el documento; hoy no tiene FK física.',
  'documento_versiones.version': 'Número secuencial de versión por documento.',
  'documento_versiones.texto_extraido': 'Texto completo extraído para búsqueda y trazabilidad.',
  'documento_versiones.hash_contenido': 'Hash usado para detectar cambios en el texto.',
  'fragmentos.indice': 'Orden del fragmento dentro de la versión.',
  'fragmentos.contenido': 'Texto indexado por búsqueda full-text.',
  'fragmentos.metadata': 'Metadatos JSON de extracción y posición del fragmento.',
  'politica_versiones.fecha_vigencia': 'Fecha desde la que la versión entra en vigor.',
  'casos_soporte.mensaje_inicial': 'Descripción inicial del problema.',
  'mensajes_soporte.autor_usuario_id': 'Usuario emisor, si aplica; puede ser NULL al conservar el historial.',
  'auditoria.entidad_id': 'ID de entidad afectada; referencia polimórfica sin FK física.',
  'eventos.entidad_id': 'ID de entidad relacionada; referencia polimórfica sin FK física.',
  'eventos.payload': 'Datos del evento en formato JSON.',
};

const md = (value) => String(value ?? '—').replaceAll('|', '\\|').replaceAll('\n', ' ');

function describeField(table, column, fk) {
  const exact = fieldDescriptions[`${table}.${column}`];
  if (exact) return exact;
  if (column === 'id') return 'Identificador primario autogenerado.';
  if (fk) return `Referencia física a \`${fk.REFERENCED_TABLE_NAME}.${fk.REFERENCED_COLUMN_NAME}\`.`;
  if (column.endsWith('_id')) return 'Identificador relacionado; no tiene FK física en el esquema actual.';
  if (column === 'created_at') return 'Fecha y hora de creación del registro.';
  if (column === 'updated_at') return 'Fecha y hora de la última actualización.';
  if (column.endsWith('_at') || column.startsWith('fecha_')) return 'Fecha o fecha y hora del evento.';
  if (column === 'estado') return 'Estado actual del registro según el flujo del dominio.';
  if (column === 'activa' || column === 'activo') return 'Indica si el registro está habilitado.';
  if (column === 'moneda' || column.endsWith('_moneda')) return 'Código de moneda ISO 4217.';
  if (/^(monto|saldo|limite|tasa)/.test(column)) return 'Valor financiero; su unidad o moneda depende del campo asociado.';
  if (/^(nombre|alias|titulo|asunto)/.test(column)) return 'Nombre o etiqueta para identificar el registro.';
  if (/^(descripcion|detalle|contenido|mensaje)/.test(column)) return 'Texto descriptivo asociado al registro.';
  if (column === 'tipo') return 'Clasificación del registro dentro del dominio.';
  if (/(metadata|metadatos|datos_adicionales|payload|ajustes|historial)/.test(column)) return 'Información complementaria estructurada en JSON.';
  if (column.startsWith('clave_')) return 'Clave funcional para identificar o sincronizar el registro.';
  return `Dato complementario de ${tableDescriptions[table] || `la tabla ${table}`}`;
}

try {
  const [tables] = await db.sequelize.query(`
    SELECT table_name AS "TABLE_NAME" FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
    ORDER BY table_name
  `);
  const appTables = tables.filter(({ TABLE_NAME }) => TABLE_NAME !== 'sequelizemeta');
  const [columns] = await db.sequelize.query(`
    SELECT c.table_name AS "TABLE_NAME", c.column_name AS "COLUMN_NAME",
      CASE
        WHEN c.character_maximum_length IS NOT NULL THEN c.data_type || '(' || c.character_maximum_length || ')'
        WHEN c.data_type = 'numeric' THEN c.data_type || '(' || c.numeric_precision || COALESCE(',' || c.numeric_scale, '') || ')'
        ELSE c.data_type
      END AS "COLUMN_TYPE",
      c.is_nullable AS "IS_NULLABLE", c.column_default AS "COLUMN_DEFAULT", '' AS "EXTRA",
      CASE WHEN EXISTS (
        SELECT 1 FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu USING (constraint_catalog, constraint_schema, constraint_name, table_catalog, table_schema, table_name)
        WHERE tc.constraint_type = 'PRIMARY KEY' AND kcu.column_name = c.column_name
          AND kcu.table_schema = c.table_schema AND kcu.table_name = c.table_name
      ) THEN 'PRI' ELSE '' END AS "COLUMN_KEY",
      COALESCE(col_description(format('%I.%I', c.table_schema, c.table_name)::regclass::oid, c.ordinal_position), '') AS "COLUMN_COMMENT",
      c.ordinal_position AS "ORDINAL_POSITION"
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'
    ORDER BY c.table_name, c.ordinal_position
  `);
  const [foreignKeys] = await db.sequelize.query(`
    SELECT k.table_name AS "TABLE_NAME", k.column_name AS "COLUMN_NAME", k.constraint_name AS "CONSTRAINT_NAME",
      ref.table_name AS "REFERENCED_TABLE_NAME", ref.column_name AS "REFERENCED_COLUMN_NAME",
      rc.delete_rule AS "DELETE_RULE", rc.update_rule AS "UPDATE_RULE"
    FROM information_schema.key_column_usage k
    JOIN information_schema.table_constraints tc USING (constraint_catalog, constraint_schema, constraint_name, table_catalog, table_schema, table_name)
    JOIN information_schema.constraint_column_usage ref
      ON ref.constraint_catalog = k.constraint_catalog AND ref.constraint_schema = k.constraint_schema AND ref.constraint_name = k.constraint_name
    JOIN information_schema.referential_constraints rc
      ON rc.constraint_catalog = k.constraint_catalog AND rc.constraint_schema = k.constraint_schema AND rc.constraint_name = k.constraint_name
    WHERE k.table_schema = 'public' AND tc.constraint_type = 'FOREIGN KEY'
    ORDER BY k.table_name, k.constraint_name, k.ordinal_position
  `);
  const [uniqueIndexes] = await db.sequelize.query(`
    SELECT k.table_name AS "TABLE_NAME", k.column_name AS "COLUMN_NAME", k.constraint_name AS "INDEX_NAME"
    FROM information_schema.key_column_usage k
    JOIN information_schema.table_constraints tc USING (constraint_catalog, constraint_schema, constraint_name, table_catalog, table_schema, table_name)
    WHERE k.table_schema = 'public' AND tc.constraint_type = 'UNIQUE'
  `);
  const colsByTable = new Map();
  for (const row of columns.filter(({ TABLE_NAME }) => TABLE_NAME !== 'sequelizemeta')) {
    const rows = colsByTable.get(row.TABLE_NAME) || [];
    rows.push(row);
    colsByTable.set(row.TABLE_NAME, rows);
  }
  const fksByTable = new Map();
  const fkByField = new Map();
  for (const fk of foreignKeys.filter(({ TABLE_NAME }) => TABLE_NAME !== 'sequelizemeta')) {
    const rows = fksByTable.get(fk.TABLE_NAME) || [];
    rows.push(fk);
    fksByTable.set(fk.TABLE_NAME, rows);
    fkByField.set(`${fk.TABLE_NAME}.${fk.COLUMN_NAME}`, fk);
  }
  const uniqueFields = new Set(uniqueIndexes.filter(({ INDEX_NAME }) => INDEX_NAME !== 'PRIMARY').map(({ TABLE_NAME, COLUMN_NAME }) => `${TABLE_NAME}.${COLUMN_NAME}`));

  const dictionary = [
    '# Diccionario de datos de Verdia', '',
    `> Generado desde la base PostgreSQL activa el ${new Date().toISOString().slice(0, 10)}. Incluye ${appTables.length} tablas de aplicación; excluye \`sequelizemeta\`, tabla técnica de migraciones.`, '',
    'Describe el esquema físico vigente luego de ejecutar `backend/database/schema.sql` y las migraciones. Solo se leen metadatos de `information_schema`; no se incluyen filas de usuarios ni datos financieros.', '',
    '## Convenciones', '',
    '- `PK`: clave primaria; `FK → tabla.campo`: clave foránea física; `UQ`: índice único.',
    '- `Nulo` indica si se admite `NULL`. `Default` muestra el valor configurado en PostgreSQL.',
    '- Una referencia sin FK se identifica explícitamente en la descripción del campo.', '',
  ];
  for (const { TABLE_NAME: table } of appTables) {
    dictionary.push(`## \`${table}\``, '', tableDescriptions[table] || 'Tabla de aplicación; revisar campos y relaciones para su alcance funcional.', '',
      '| Campo | Tipo PostgreSQL | Nulo | Clave | Default | Descripción |', '|---|---|---:|---|---|---|');
    for (const col of colsByTable.get(table) || []) {
      const fk = fkByField.get(`${table}.${col.COLUMN_NAME}`);
      const keys = [];
      if (col.COLUMN_KEY === 'PRI') keys.push('PK');
      if (fk) keys.push(`FK → ${fk.REFERENCED_TABLE_NAME}.${fk.REFERENCED_COLUMN_NAME}`);
      if (uniqueFields.has(`${table}.${col.COLUMN_NAME}`)) keys.push('UQ');
      const def = col.COLUMN_DEFAULT === null ? (col.IS_NULLABLE === 'YES' ? 'NULL' : '—') : `\`${col.COLUMN_DEFAULT}\``;
      dictionary.push(`| \`${col.COLUMN_NAME}\` | \`${col.COLUMN_TYPE}\` | ${col.IS_NULLABLE === 'YES' ? 'Sí' : 'No'} | ${md(keys.join('; ') || '—')} | ${def} | ${md(col.COLUMN_COMMENT || describeField(table, col.COLUMN_NAME, fk))} |`);
    }
    dictionary.push('', 'Restricciones FK:', '');
    const refs = fksByTable.get(table) || [];
    if (!refs.length) dictionary.push('- No tiene claves foráneas físicas.', '');
    for (const fk of refs) dictionary.push(`- \`${fk.CONSTRAINT_NAME}\`: \`${fk.COLUMN_NAME}\` → \`${fk.REFERENCED_TABLE_NAME}.${fk.REFERENCED_COLUMN_NAME}\` (ON DELETE ${fk.DELETE_RULE || 'NO ACTION'}; ON UPDATE ${fk.UPDATE_RULE || 'NO ACTION'}).`);
    if (['servicios', 'pagos_servicio'].includes(table)) dictionary.push('', 'Nota: esta tabla se incorpora mediante la migración `202612050002-relational-finance-and-user-roles.cjs`, no en el SQL base.', '');
  }

  const entities = appTables.map(({ TABLE_NAME: table }) => {
    const cols = colsByTable.get(table) || [];
    const visible = new Set(cols.filter(({ COLUMN_KEY }) => COLUMN_KEY === 'PRI').map(({ COLUMN_NAME }) => COLUMN_NAME));
    for (const { COLUMN_NAME } of fksByTable.get(table) || []) visible.add(COLUMN_NAME);
    const label = cols.find(({ COLUMN_NAME }) => ['nombre', 'alias', 'titulo', 'email', 'tipo'].includes(COLUMN_NAME));
    if (label) visible.add(label.COLUMN_NAME);
    const attrs = [...visible].map((name) => {
      const col = cols.find(({ COLUMN_NAME }) => COLUMN_NAME === name);
      const key = col.COLUMN_KEY === 'PRI' ? ' PK' : fkByField.has(`${table}.${name}`) ? ' FK' : uniqueFields.has(`${table}.${name}`) ? ' UK' : '';
      return `    ${col.COLUMN_TYPE.replace(/[^A-Za-z0-9_]/g, '_')} ${name}${key}`;
    });
    return `  ${table.toUpperCase()} {\n${attrs.join('\n')}\n  }`;
  });
  const relations = foreignKeys.filter((fk) => fk.TABLE_NAME !== 'sequelizemeta' && colsByTable.has(fk.REFERENCED_TABLE_NAME)).map((fk) => {
    const col = (colsByTable.get(fk.TABLE_NAME) || []).find(({ COLUMN_NAME }) => COLUMN_NAME === fk.COLUMN_NAME);
    const parent = col?.IS_NULLABLE === 'YES' ? 'o|' : '||';
    const child = uniqueFields.has(`${fk.TABLE_NAME}.${fk.COLUMN_NAME}`) ? 'o|' : 'o{';
    const deleteRule = fk.DELETE_RULE && fk.DELETE_RULE !== 'NO ACTION' ? ` / DELETE ${fk.DELETE_RULE}` : '';
    return `  ${fk.REFERENCED_TABLE_NAME.toUpperCase()} ${parent}--${child} ${fk.TABLE_NAME.toUpperCase()} : "${fk.COLUMN_NAME}${deleteRule}"`;
  });
  const der = [
    '# DER — Modelo entidad-relación de Verdia', '',
    `> Esquema físico de PostgreSQL al ${new Date().toISOString().slice(0, 10)}. Incluye ${appTables.length} entidades de aplicación y excluye \`sequelizemeta\`.`, '',
    'El diagrama representa claves foráneas físicas. El detalle completo de columnas, tipos, nulabilidad, defaults, índices únicos y reglas de borrado está en [Diccionario de datos](./diccionario-de-datos.md).', '',
    '## Diagrama físico', '', '```mermaid', 'erDiagram', ...entities, ...relations, '```', '',
    '## Dominios', '',
    '| Dominio | Entidades principales | Propósito |', '|---|---|---|',
    '| Identidad y acceso | `usuarios`, `roles`, `sesiones`, `organizaciones`, `membresias` | Autenticación, roles y membresía organizacional. |',
    '| Finanzas | `espacios_financieros`, `cuentas`, `movimientos`, `categorias`, `tipos_cambio` | Propiedad y registro de actividad financiera. |',
    '| Planificación | `presupuestos`, `metas`, `deudas`, `servicios`, `pagos_servicio` | Límites, objetivos, obligaciones y compromisos. |',
    '| Tarjetas | `tarjetas`, `catalogo_tarjetas` | Tarjetas de crédito y diseños visuales. |',
    '| Vera | `conversaciones`, `mensajes`, `fuentes_mensaje`, `propuestas_vera` | Historial, referencias y acciones sugeridas. |',
    '| RAG y políticas | `documentos`, `documento_versiones`, `fragmentos`, `politicas`, `politica_versiones` | Ingesta, versionado, recuperación documental y políticas. |',
    '| Operación | `casos_soporte`, `mensajes_soporte`, `auditoria`, `eventos` | Soporte, trazabilidad y eventos procesables. |', '',
    '## Referencias sin FK física', '',
    '- `documentos.organizacion_id` y `documentos.subido_por_usuario_id` están en la tabla, pero no tienen FK física en la BD actual.',
    '- `auditoria.entidad` + `entidad_id` y `eventos.entidad` + `entidad_id` son referencias polimórficas; el destino depende del valor de `entidad`.',
    '- Los documentos del RAG global usan `documentos.espacio_financiero_id = NULL`; el recuperador los combina con el contexto financiero de cada usuario.', '',
    '## Fuente y actualización', '',
    'La BD instalada se obtiene ejecutando `database/schema.sql` y las migraciones. `servicios`, `pagos_servicio` y parte de las columnas relacionales se incorporan mediante migraciones posteriores al SQL base. Tras cambiar el esquema, ejecutar `npm run db:docs` desde `backend` para regenerar estos archivos.', '',
  ];
  fs.writeFileSync(path.join(databaseDir, 'diccionario-de-datos.md'), `${dictionary.join('\n')}\n`, 'utf8');
  fs.writeFileSync(path.join(databaseDir, 'DER.md'), `${der.join('\n')}\n`, 'utf8');

  const domainColumns = [
    { title: 'Identidad y acceso', tables: ['organizaciones', 'roles', 'usuarios', 'sesiones', 'membresias', 'casos_soporte', 'mensajes_soporte', 'auditoria'] },
    { title: 'Espacios y finanzas', tables: ['espacios_financieros', 'cuentas', 'categorias', 'tipos_cambio'] },
    { title: 'Planificación', tables: ['deudas', 'metas', 'presupuestos', 'servicios', 'pagos_servicio'] },
    { title: 'Movimientos', tables: ['movimientos'] },
    { title: 'Tarjetas', tables: ['catalogo_tarjetas', 'tarjetas'] },
    { title: 'Vera', tables: ['conversaciones', 'mensajes', 'fuentes_mensaje', 'propuestas_vera'] },
    { title: 'RAG y políticas', tables: ['documentos', 'documento_versiones', 'fragmentos', 'politicas', 'politica_versiones', 'eventos'] },
  ];
  const esc = (value) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  const columnWidth = 330;
  const columnGap = 38;
  const left = 36;
  const top = 100;
  const rowGap = 22;
  const boxHead = 38;
  const lineHeight = 19;
  const nodeMap = new Map();
  let maxBottom = top;

  for (let column = 0; column < domainColumns.length; column += 1) {
    const group = domainColumns[column];
    let y = top;
    for (const table of group.tables.filter((name) => colsByTable.has(name))) {
      const x = left + column * (columnWidth + columnGap);
      const cols = colsByTable.get(table);
      const fkRows = fksByTable.get(table) || [];
      const nameField = cols.find(({ COLUMN_NAME }) => ['nombre', 'alias', 'titulo', 'email', 'tipo'].includes(COLUMN_NAME));
      const visible = [
        ...cols.filter(({ COLUMN_KEY }) => COLUMN_KEY === 'PRI'),
        ...fkRows.map((fk) => cols.find(({ COLUMN_NAME }) => COLUMN_NAME === fk.COLUMN_NAME)),
        nameField,
      ].filter(Boolean).filter((item, index, list) => list.findIndex((other) => other.COLUMN_NAME === item.COLUMN_NAME) === index);
      const height = boxHead + Math.max(1, visible.length) * lineHeight + 14;
      nodeMap.set(table, { x, y, width: columnWidth, height, fields: visible, fks: fkRows });
      y += height + rowGap;
    }
    maxBottom = Math.max(maxBottom, y - rowGap);
  }

  const svgWidth = left * 2 + domainColumns.length * columnWidth + (domainColumns.length - 1) * columnGap;
  const svgHeight = maxBottom + 70;
  const colors = ['#285E45', '#3E7760', '#5876A8', '#D96845', '#8068B8', '#3E9B8F', '#7658C7'];
  const xml = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${svgWidth}" height="${svgHeight}" viewBox="0 0 ${svgWidth} ${svgHeight}" role="img" aria-labelledby="title desc">`,
    '<title id="title">Diagrama entidad-relación de Verdia</title>',
    '<desc id="desc">Modelo de datos físico de Verdia, agrupado por dominio. Las flechas representan claves foráneas.</desc>',
    '<defs><marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#7b8b83"/></marker></defs>',
    `<rect width="100%" height="100%" fill="#f3f6ef"/>`,
    `<text x="${left}" y="42" font-family="Arial,sans-serif" font-size="27" font-weight="700" fill="#26342b">Verdia · Modelo entidad-relación</text>`,
    `<text x="${left}" y="68" font-family="Arial,sans-serif" font-size="14" fill="#53645a">${appTables.length} entidades · esquema PostgreSQL vigente · líneas = claves foráneas físicas</text>`,
  ];

  domainColumns.forEach((group, index) => {
    const x = left + index * (columnWidth + columnGap);
    xml.push(`<rect x="${x}" y="${top - 42}" width="${columnWidth}" height="30" rx="8" fill="${colors[index]}"/>`);
    xml.push(`<text x="${x + 12}" y="${top - 22}" font-family="Arial,sans-serif" font-size="14" font-weight="700" fill="#fff">${esc(group.title)}</text>`);
  });

  for (const fk of foreignKeys.filter(({ TABLE_NAME, REFERENCED_TABLE_NAME }) => TABLE_NAME !== 'sequelizemeta' && nodeMap.has(TABLE_NAME) && nodeMap.has(REFERENCED_TABLE_NAME))) {
    const source = nodeMap.get(fk.TABLE_NAME);
    const target = nodeMap.get(fk.REFERENCED_TABLE_NAME);
    const fromRight = source.x < target.x || (source.x === target.x && fk.TABLE_NAME !== fk.REFERENCED_TABLE_NAME);
    const sx = fromRight ? source.x + source.width : source.x;
    const tx = fromRight ? target.x : target.x + target.width;
    const sy = source.y + source.height / 2;
    const ty = target.y + target.height / 2;
    const bend = Math.max(24, Math.abs(tx - sx) * 0.42);
    const c1 = sx + (fromRight ? bend : -bend);
    const c2 = tx - (fromRight ? bend : -bend);
    if (fk.TABLE_NAME === fk.REFERENCED_TABLE_NAME) {
      xml.push(`<path d="M ${sx} ${sy} C ${sx + 48} ${sy - 25}, ${sx + 48} ${sy + 25}, ${sx} ${sy + 38}" fill="none" stroke="#7b8b83" stroke-width="1.2" opacity=".7" marker-end="url(#arrow)"/>`);
    } else {
      xml.push(`<path d="M ${sx} ${sy} C ${c1} ${sy}, ${c2} ${ty}, ${tx} ${ty}" fill="none" stroke="#7b8b83" stroke-width="1.1" opacity=".45" marker-end="url(#arrow)"/>`);
    }
  }

  for (const [table, node] of nodeMap) {
    const column = domainColumns.findIndex((group) => group.tables.includes(table));
    const color = colors[column];
    xml.push(`<rect x="${node.x}" y="${node.y}" width="${node.width}" height="${node.height}" rx="9" fill="#fff" stroke="#cbd7cd" stroke-width="1.2"/>`);
    xml.push(`<path d="M ${node.x + 9} ${node.y} H ${node.x + node.width - 9} Q ${node.x + node.width} ${node.y} ${node.x + node.width} ${node.y + 9} V ${node.y + boxHead} H ${node.x} V ${node.y + 9} Q ${node.x} ${node.y} ${node.x + 9} ${node.y}" fill="${color}"/>`);
    xml.push(`<text x="${node.x + 12}" y="${node.y + 25}" font-family="Arial,sans-serif" font-size="13" font-weight="700" fill="#fff">${esc(table)}</text>`);
    node.fields.forEach((field, index) => {
      const fk = node.fks.find((item) => item.COLUMN_NAME === field.COLUMN_NAME);
      const key = field.COLUMN_KEY === 'PRI' ? 'PK' : fk ? `FK → ${fk.REFERENCED_TABLE_NAME}` : uniqueFields.has(`${table}.${field.COLUMN_NAME}`) ? 'UQ' : '';
      const label = `${field.COLUMN_NAME}${key ? `  ·  ${key}` : ''}`;
      xml.push(`<text x="${node.x + 12}" y="${node.y + boxHead + 19 + index * lineHeight}" font-family="Arial,sans-serif" font-size="11.5" fill="#33463a">${esc(label)}</text>`);
    });
  }

  xml.push(`<text x="${left}" y="${svgHeight - 24}" font-family="Arial,sans-serif" font-size="12" fill="#53645a">Las referencias polimórficas y lógicas sin FK física se explican en DER.md. Generado ${new Date().toISOString().slice(0, 10)}.</text>`, '</svg>');
  fs.writeFileSync(path.join(databaseDir, 'DER-visual.svg'), `${xml.join('\n')}\n`, 'utf8');
  console.log(`Generados DER.md, DER-visual.svg y diccionario-de-datos.md para ${appTables.length} tablas.`);
} finally {
  await db.sequelize.close();
}
