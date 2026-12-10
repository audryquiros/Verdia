# Revisión interna de privacidad y términos — 2026-12-08

**Estado: CONTROL INTERNO · PLAZOS APROBADOS POR PRODUCTO · REVISIÓN JURÍDICA NO DISPONIBLE · NO ES CERTIFICACIÓN DE CUMPLIMIENTO**  
**Propósito:** registrar las decisiones de producto aplicadas y las evidencias operativas que aún deben comprobarse.  
**Límite:** no hay asesoría jurídica disponible para este trabajo. Esta revisión usa fuentes oficiales y decisiones conservadoras de producto, pero no certifica cumplimiento ni confirma qué variables están configuradas en producción.

## Resumen ejecutivo

Los borradores `03` y `04` son históricos y fueron reemplazados en la interfaz por los documentos vigentes `11` y `12`. La matriz fija de retención y las decisiones de producto de esta revisión ya están aplicadas al código y al aviso. Continúan pendientes las comprobaciones de despliegue/proveedor y la revisión jurídica independiente; esta aprobación de producto no certifica cumplimiento.

1. **Vera y Groq:** el repositorio contempla Groq como proveedor requerido en producción. El proveedor puede recibir la consulta, hasta ocho mensajes previos y el contexto de la función usada; también puede recibir texto extraído de adjuntos para analizarlos durante el turno.
2. **Correo conectado:** hay integración implementada para Gmail y Outlook/Microsoft Graph, con lectura de correo (`gmail.readonly` / `Mail.Read`), perfil de correo y tokens OAuth cifrados en base de datos. Hay que explicar claramente el alcance, el procesamiento, la desconexión y la eliminación; confirmar configuración y operación real antes de afirmar disponibilidad.
3. **Aceptación:** términos v2, aviso de privacidad v0.2 y confirmación de 18+ están incluidos en el registro; la evidencia de aviso y edad requiere la migración `202612080003` antes de operar el flujo nuevo contra la base de datos.
4. **Cierre y conservación:** la purga fija del sistema activo corre diariamente; el respaldo cifrado de cierre conserva su ventana aprobada de tres meses. Copias de hosting/backups y registros propios del proveedor quedan fuera de esa purga.
5. **Edad mínima:** producto fijó 18+ para el registro. No se habilita registro de menores.

## Contraste entre borradores y código

| Tema | Evidencia del repositorio | Consecuencia para los documentos |
|---|---|---|
| Términos | `backend/src/config/legalTerms.js` y el texto público usan `2026-12-08-v2`; el registro/OAuth exigen aceptación y almacenan la versión. | Aplicado en producto. La migración `202612080003` debe estar aplicada para guardar además mayoría de edad y aceptación/versionado del aviso. |
| IA / Vera | `backend/src/services/agents/README.md` describe envío a Groq de la consulta, hasta ocho mensajes previos y contexto pertinente; adjuntos pueden extraerse y enviarse durante el turno. `backend/src/config/env.js` incluye `GROQ_API_KEY` como requisito de producción. | Corregir 01 y 03: no afirmar que el proveedor no está definido o que no recibe datos. Registrar entidad contratante, producto, región, transferencias, conservación, subencargados y condiciones vigentes después de confirmarlas con cuenta/configuración contractual. |
| Correo | `backend/src/services/mailIntegration.service.js` implementa Google Gmail y Microsoft Outlook; solicita lectura de mensajes y correo de perfil, mantiene tokens cifrados, remitentes permitidos y metadatos de análisis. | Corregir 01 y el inventario interno: listar permisos exactos y datos leídos; verificar qué campos del mensaje/análisis se guardan y durante cuánto tiempo; explicar desconexión y revocación en el proveedor. La existencia de código no prueba que OAuth esté desplegado o habilitado. |
| Cierre de cuenta | `backend/src/services/accountClosure.service.js` elimina o anonimiza datos en varias tablas e intenta borrar integraciones de correo. El servidor purga respaldos vencidos cada 15 minutos. | Aplicado en código. Confirmar ejecución estable y cobertura real de tablas/proveedores antes de afirmar borrado total. La ventana de respaldo de 3 meses está aprobada como política de producto. |
| Datos guardados en navegador | `frontend/src/context/FinanceDataContext.jsx` mantiene caché financiera local por usuario; también se guardan sesión, preferencias y estados de notificación en `localStorage`. | Incluir almacenamiento local, sesión y datos/cachés de navegador en el aviso y en el procedimiento de cierre/salida, con detalle de qué se borra en cada caso. |
| Derechos de titulares | El aviso ofrece contacto por correo y formulario de soporte con verificación proporcional; cierre/exportación está disponible. | Canal de producto aplicado. Aún no hay un portal dedicado ni plazos legales publicados; revisar con asesoría cuando esté disponible. |
| Menores | El borrador 04 deja 16–17 condicionado a autorización de representante y revisión para Costa Rica y Panamá. El flujo actual revisado no muestra una verificación de edad/representación. | Tomar una decisión explícita antes de abrir registro. No aceptar 16–17 basándose únicamente en una casilla. |

## Inventario de datos que debe cubrir el aviso

Con base en los flujos identificados en el repositorio, el aviso debe revisar al menos estas categorías:

- **Cuenta e identidad:** nombre, correo, contraseña/hash, estado de cuenta, sesiones, roles y preferencias.
- **Información financiera que la persona registra o conecta:** cuentas, movimientos, categorías, presupuestos, metas, deudas, tarjetas enmascaradas y servicios. Debe describirse con cuidado qué procesa el backend y qué permanece como caché del navegador.
- **Uso de Vera:** mensajes, historial pertinente, propuestas y confirmaciones; resúmenes financieros agregados enviados al proveedor según la función; documentos adjuntos procesados durante el turno.
- **Correo conectado:** dirección autorizada, tokens OAuth cifrados, remitentes autorizados, identificadores/hash de idempotencia y registros de análisis; confirmar persistencia de contenido extraído y resultados.
- **Conocimiento de Vera:** documentos internos/globales, fragmentos y metadatos cargados o sincronizados. Separar el conocimiento global de la base financiera privada de cada usuario.
- **Soporte:** casos, categorías, prioridad, estado, responsable y mensajes asociados.
- **Seguridad y administración:** eventos de auditoría, intentos de acceso, sanciones, reportes técnicos y datos de operación.
- **Dispositivo/navegador:** sesión y preferencias, cachés y notificaciones guardadas localmente.

Para cada categoría faltan finalidad concreta, base jurídica validada, destinatarios, ubicación, plazo/criterio de conservación, controles de acceso y proceso de supresión.

## Flujo observado y límites de la evidencia

| Flujo | Lo que muestra el código | Límite / pendiente de operación |
|---|---|---|
| Correo bancario | Gmail busca mensajes recientes (últimos 30 días), excluye Spam y Papelera, y Outlook consulta la bandeja de entrada de los últimos 30 días. Ambos filtran por lista de remitentes autorizados. La lista muestra remitente, asunto, fecha y fragmento. Al analizar, obtiene el cuerpo, lo limita a 30.000 caracteres y lo envía como adjunto de texto a Vera; el mensaje visible que se conserva en la conversación incluye un extracto de hasta 1.200 caracteres. Guarda tokens cifrados, correo autorizado, remitentes, IDs ya procesados (hasta 500) y fecha del último análisis. | El código no permite determinar la región de procesamiento, retención de prompts del proveedor, logging del proveedor ni si las funciones están activas en producción. Confirmar si el cuerpo completo queda en logs/trazas y cómo se revocan permisos OAuth en Google/Microsoft. |
| Chat con Vera | El texto de usuario y respuestas se guardan por conversación; los adjuntos se extraen para el turno y el nombre puede quedar en el mensaje. | Se aplica purga a los 12 meses desde la última actividad. La política de logs/retención propia del proveedor requiere verificación externa. |
| Soporte | Casos y mensajes se guardan en tablas dedicadas con categoría, prioridad, estado, autor/responsable y fechas. | Se purgan a los 24 meses desde la creación del caso, abierto o cerrado. La tarea corre diariamente; falta comprobar una ejecución con la base conectada. |
| Auditoría y seguridad | Auditoría y eventos técnicos tienen datos separados; los incidentes vinculados a una cuenta se gestionan con el flujo de sanciones. | Auditoría: 24 meses. Incidentes técnicos anonimizados: hasta 24 meses. Eventos operativos: 30 días. La tarea corre diariamente; aún falta evidencia de ejecución real. |
| Conocimiento RAG | Documento, versión, texto extraído y fragmentos se almacenan en backend; los fragmentos pueden enviarse al proveedor para responder. | Se retiran documentos publicados que no se revisen a los 12 meses y se purga el contenido del sistema activo 90 días después del retiro. Backups/proveedor quedan fuera del control del job. |
| Cierre de cuenta | El respaldo cifrado usa `expira_at`; el servidor ejecuta purga al iniciar y cada 15 minutos. | Ventana de 3 meses aprobada y aplicada en código. Es evidencia de implementación, no de operación sin errores ni del ciclo de backups de infraestructura. |

### Inferencia técnica de retención

La tarea `purgeExpiredApplicationData` aplica los plazos aprobados al sistema activo una vez al día. Es evidencia de implementación, no una prueba de que una instancia productiva haya ejecutado correctamente la rutina ni de que cubra copias externas. El estado de los proveedores y sus respaldos sigue pendiente de confirmación.

## Propuesta de estructura documental

1. **Aviso de privacidad público:** responsable y contacto; categorías/finalidades; bases jurídicas revisadas; proveedores y transferencias; decisiones automatizadas o IA; conservación por categoría; seguridad explicada sin prometer infalibilidad; derechos y canal para ejercerlos; menores; cambios de versión.
2. **Términos públicos:** identidad del prestador y territorio; descripción real del servicio/demo y precio; cuenta y uso aceptable; alcance y límites de Vera; correo conectado; suspensión/cierre y exportación; soporte; propiedad intelectual; cambios; ley/controversias; vigencia y aceptación.
3. **Registro separado de decisiones/consentimientos:** aceptar términos, aceptar aviso cuando legalmente corresponda, conectar correo, habilitar funciones de IA y comunicaciones opcionales. No agrupar tratamientos opcionales con aceptación obligatoria.
4. **Registro de proveedores y transferencias (interno):** proveedor/entidad, función, datos, país/región, base contractual, subencargados, retención, eliminación, contacto de privacidad y evidencia de revisión.
5. **Matriz interna de retención y borrado:** evento de inicio, plazo o criterio, tabla/almacenamiento afectado, borrado en sistema activo, logs, proveedor y backups; responsable y evidencia de purga.
6. **Procedimiento de derechos e incidentes (interno):** recepción, verificación, evaluación, respuesta, excepciones, escalamiento, registro y preservación de evidencia.

## Retención: estado y decisiones

Los siguientes plazos son decisiones de producto, no plazos atribuidos a la ley. La purga de aplicación está implementada; la aplicación de migraciones y la operación real de base de datos no pudieron verificarse en este entorno.

| Categoría | Lo que sabemos | Decisión/evidencia necesaria |
|---|---|---|
| Cuenta cerrada y reporte | Existe flujo de cierre, reporte y restauración; los documentos internos describen respaldo cifrado de tres meses. | Confirmar fecha de purga, campos preservados, contenido del reporte, almacenamiento/clave, ejecuciones exitosas y qué se elimina definitivamente. |
| Datos financieros activos | Se guardan en backend y hay caché por usuario en el navegador. | Definir conservación mientras la cuenta está activa, exportación, cierre, salida del dispositivo y borrado de caché. |
| Vera y adjuntos | Se guarda historial; el texto extraído de adjuntos se envía durante el turno según el README, que dice que el archivo/texto no se persiste como archivo. | Verificar qué queda en mensajes/logs/trazas, plazo del historial, borrado por el usuario/cierre y plazo del proveedor LLM. |
| Correo | Tokens cifrados y configuración de remitentes se almacenan; el análisis es limitado por cantidad, no por plazo visible. | Verificar tablas/campos de resultados, datos derivados, logs, revocación, borrado al desconectar y purga al cerrar cuenta. |
| Soporte | Casos, mensajes y eventos administrativos se relacionan con personas. | Definir cuánto tiempo mantener casos cerrados, evidencia de sanción, separación de información sensible y borrado/anonimización. |
| Seguridad/auditoría | Hay eventos y contadores para seguridad y administración. | Retenciones diferenciadas implementadas: auditoría/incidentes anonimizados hasta 24 meses y eventos operativos 30 días. La prueba de purga requiere conexión a la base activa. |
| RAG global | Documentos y fragmentos publicados dan contexto a Vera; la sincronización se administra desde backend/Drive. | Definir revisión de vigencia, retirada, versionado, logs y plazos del proveedor al recuperar fragmentos. |

### Plazos fijos aprobados por producto

Estos son plazos de producto aprobados por la persona responsable y se expresan desde un evento verificable. No se presentan como plazos fijados por ley. El backend aplica los periodos de conversaciones, soporte, auditoría, eventos, correo procesado, documentos RAG retirados, cierre voluntario y bloqueo definitivo. Los plazos de infraestructura y otros controles externos requieren configuración comprobable.

| Datos | Plazo de producto aprobado | Evento que inicia el plazo / acción final |
|---|---:|---|
| Perfil, preferencias y datos financieros de cuenta activa | Durante la vigencia de la cuenta | Inicia con el registro; al solicitar cierre, pasa a la ventana de respaldo indicada abajo. |
| Cierre voluntario y respaldo cifrado | 90 días | Desde la solicitud de cierre. Al día 90, purga definitiva del respaldo y cuenta. |
| Bloqueo definitivo por tercera infracción técnica verificable | 7 días para exportar el reporte; luego purga | Desde que se notifica el bloqueo. Al día 7, borrar cuenta y datos vinculados; conservar solo lo que el usuario haya descargado. |
| Conversaciones con Vera, mensajes y propuestas | 12 meses | Desde la última actividad de cada conversación; después borrar mensajes, propuestas y referencias que ya no tengan finalidad activa. |
| Cuerpo de mensajes de correo conectados | Solo durante el análisis; no conservar el cuerpo íntegro | Tras analizar, descartar el cuerpo extraído. Mantener únicamente el extracto mostrado y metadatos hasta 12 meses como parte de la conversación. |
| Tokens OAuth de Gmail/Outlook | Hasta desconectar o cerrar la cuenta | Al desconectar, eliminar tokens y configuración de remitentes el mismo día y solicitar/indicar revocación al proveedor. |
| IDs de correos ya procesados | 90 días | Desde el análisis; luego borrar de la lista de idempotencia si no son necesarios para otra finalidad documentada. |
| Casos y mensajes de soporte | 24 meses | Desde la creación del caso, abierto o cerrado; al vencimiento borrar contenido y dejar solo conteo anónimo si se necesita para analítica. |
| Auditoría administrativa | 24 meses | Desde el evento; al vencimiento borrar detalle e IP y conservar solo estadísticas anónimas cuando sea posible. |
| Eventos de seguridad y abuso técnico | 24 meses, salvo cuenta con bloqueo definitivo | Desde el evento. Para bloqueo definitivo aplica la ventana de exportación de 7 días y purga definida arriba; no ampliar conservación identificable sin una decisión explícita. |
| Hash de correo de bloqueo permanente | Mientras el bloqueo permanente esté vigente | Se conserva únicamente el hash para impedir el reingreso con el mismo correo. No se conserva la cuenta financiera ni el correo en claro. El hash se elimina si se revoca el bloqueo. |
| Documento RAG publicado | Revisión cada 12 meses | Desde la última publicación; si no se vuelve a publicar/revisar, despublicar automáticamente. |
| Documento RAG retirado o reemplazado | 90 días | Desde su retiro; después purgar texto, fragmentos e índices del sistema activo. |
| Eventos operativos persistidos en la aplicación | 30 días | Purga diaria de la tabla `Evento`. No implica purga de logs del proceso, hosting o proveedor. |
| Logs y copias de seguridad de infraestructura | Objetivo de 35 días para backups; logs según proveedor | No controlado por este repositorio. Configurar y verificar antes de prometer plazo efectivo. |
| Caché financiera del navegador | Al cerrar sesión o cambiar de cuenta | Borrado local inmediato al evento; conservar solo preferencias no sensibles si siguen ligadas a una sesión válida. |
| Analítica agregada sin identificadores | 24 meses | Desde el periodo medido; después borrar o volver a agregar en periodos más amplios sin identificar personas. |

**Aplicación:** el backend ejecuta purgas automáticas diarias y registra conteos de filas, sin identificadores de persona. La rutina no pudo conectarse a la base de datos local para comprobar estado de migraciones; por tanto, todavía no hay evidencia de ejecución de purga en esa base. Los respaldos de infraestructura deben configurarse y verificarse con el proveedor; la aplicación no controla ese ciclo.

## Decisiones que necesitamos de producto antes de cerrar textos

| Decisión | Recomendación provisional | Estado |
|---|---|---|
| Edad mínima al lanzamiento | 18+; no habilitar registro de menores mientras no exista un proceso de autorización y verificación de representante legal. | **Confirmado por producto.** Aplicar como regla conservadora de producto y explicar de forma clara. |
| Territorios | El servicio se ofrecerá en Costa Rica y Panamá. | **Confirmado por producto.** Revisar por separado las fuentes oficiales de ambos países y no extender conclusiones de uno al otro. |
| Identidad pública del responsable | Persona física: Audry Quiros Chavarria. Contacto de privacidad/soporte: audryquirosc@gmail.com y +506 6115-1187. Domicilio indicado en el borrador: Puntarenas, Costa Rica; no hay dirección más específica confirmada. | **Autorizado por producto** para usar el nombre y los contactos anotados en los borradores. Confirmar que el nombre coincide con la identificación y decidir si se publica teléfono y domicilio; no inventar una dirección. |
| Proveedor LLM en producción | Confirmar si Groq está habilitado en producción, entidad contractual, región, retención, subencargados y condiciones de tratamiento aplicables. | Código encontrado; configuración/contrato pendiente de evidencia. |
| Correo | Confirmar si Gmail y Outlook están disponibles a usuarios reales, procesos habilitados y comportamiento exacto de extracción/almacenamiento. | Código encontrado; estado operacional pendiente. |
| Retenciones | Matriz de plazos fijos por categoría. | Aprobada por producto e implementada en el job del backend. La persona responsable confirma que la migración de consentimiento ya se aplicó a la BD local; el estado de una futura BD de producción se comprobará al elegir el despliegue. Proveedor/backups externos siguen pendientes. |
| Consentimiento | Separar aceptación obligatoria de términos/aviso de autorizaciones opcionales (correo, IA u otras integraciones), con revocación donde corresponda. | Recomendación para diseño y validación jurídica. |

## Fuentes oficiales consultadas y método de revisión

Consulta realizada el 2026-12-08. Como no hay asesoría jurídica disponible, usaremos estas fuentes oficiales como base de una revisión interna conservadora. Esto no permite asegurar que todas las obligaciones aplicables estén resueltas; las incertidumbres deben permanecer visibles y no convertirse en afirmaciones de cumplimiento.

- Costa Rica: [Ley 8968, texto vigente en PGR](https://pgrweb.go.cr/DOCS/NORMAS/1/VIGENTE/L/2010-2019/2010-2014/2011/1153F/DCEF7.HTML).
- Costa Rica: [Reglamento de la Ley 8968, artículo 5 sobre consentimiento](https://www.pgrweb.go.cr/DOCS/NORMAS/1/NOVIGEN/D/2010-2019/2010-2014/2012/12270/ECA61.HTML).
- Costa Rica: [Ley 10238, reforma penal relativa a datos personales de personas menores](https://www.pgrweb.go.cr/DOCS/NORMAS/1/VIGENTE/L/2020-2029/2020-2024/2022/17CE2/151A54.HTML).
- Panamá: [Ley 81 de 2019, protección de datos personales (ANTAI)](https://antai.gob.pa/wp-content/uploads/2019/09/Ley-81-de-2019-Proteccion-de-Datos-Personales.pdf).
- Panamá: [Decreto Ejecutivo 285 de 2021, reglamentación (ANTAI)](https://antai.gob.pa/wp-content/uploads/2021/05/Reglamentacio%CC%81n-de-Ley-81-de-Proteccio%CC%81n-de-Datos-Personales.pdf).
- Panamá: [Preguntas frecuentes de ANTAI sobre derechos de titulares](https://antai.gob.pa/preguntas-frecuentes-de-proteccion-de-datos-personales/).

## Pendientes operativos para cerrar evidencia

1. La persona responsable confirma que `202612080003-minimum-age-attestation` ya se aplicó en la BD local. Verificar el esquema al preparar la base del entorno de producción.
2. Confirmar Groq, Gmail, Outlook, Drive, hosting y regiones/backups en el despliegue real; el código no prueba su configuración ni sus contratos.
3. Configurar y comprobar el ciclo de 35 días de respaldos externos; hoy es objetivo de producto, no estado demostrado.
4. Revisar textos con asesoría jurídica independiente para Costa Rica y Panamá cuando esté disponible. No se afirma cumplimiento certificado.
5. El plan inicial de hosting contempla Vercel para frontend, Supabase para base y Render para backend, pero los proveedores siguen abiertos a alternativas. El backend actual usa Sequelize/MySQL y `mysql2`; Supabase entrega PostgreSQL, por lo que esa opción requiere migrar dialecto, SQL, migraciones y consultas antes de conectarla. También hay que resolver la persistencia de archivos RAG guardados en el filesystem del backend antes de elegir hosting. Referencia: [documentación oficial de Supabase Database](https://supabase.com/docs/guides/database/overview).
6. Pendientes de producto del inventario: restablecimiento/verificación de correo, una identidad con roles de usuario y CRM realmente separados, solicitud trazable de derechos y chat público de soporte. El selector visual de espacio administrativo ya existe; el modelo de `usuarios.rol_id` continúa siendo de un solo rol.
7. **Nota histórica de seguimiento (2026-12-10):** los tres flujos n8n previstos (recuperación, bienvenida y reporte mensual opcional) fueron implementados y verificados en su etapa anterior. La aplicación ya no los invoca: sus equivalentes se ejecutan desde el backend y envían mediante Gmail API HTTPS, autorizada con alcance `gmail.send` en una cuenta emisora Personal mode. Ver `backend/src/services/n8nWebhook.README.md` para el registro histórico. El aviso de privacidad debe mantener informado este tratamiento y la retención depende de la cuenta emisora de Google; el backend conserva la emisión/validación de tokens y la preferencia para activar/desactivar el reporte.
