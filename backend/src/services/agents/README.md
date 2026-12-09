# Orquestador y agentes de Vera

Vera se organiza como un chat conversacional dirigido por un orquestador y nueve perfiles especialistas. El orquestador enruta cada turno por intención; RAG, las consultas financieras, la importación de documentos y soporte son herramientas/capacidades, no el chat completo.

## Perfiles especialistas

| ID | Perfil | Responsabilidad |
| --- | --- | --- |
| `document_finance_ingestor` | Importador de documentos financieros | Interpretar facturas, comprobantes, estados de cuenta y reportes aportados por el usuario; resumir datos legibles y proponer un único movimiento cuando tipo, monto, moneda y fecha sean claros. |
| `transaction_classifier` | Clasificador de movimientos | Proponer tipo y categoría a partir de un movimiento descrito. |
| `spending_report_analyst` | Analista financiero y de reportes | Analizar gastos/ingresos y explicar comparaciones por periodo, categoría y moneda. |
| `budget_assistant` | Asistente de presupuestos | Comparar límites con gasto confirmado y explicar el disponible. |
| `savings_planner` | Planificador de metas | Revisar objetivo, avance, faltante y fecha. |
| `commitments_guide` | Orientador de deudas y servicios | Consultar deudas o servicios recurrentes según el tema de la consulta. |
| `knowledge_guide` | Guía de Verdia y políticas | Consultar RAG para producto, privacidad, términos y conocimiento aprobado. |
| `account_settings_guide` | Guía de cuenta y configuración | Orientar sobre perfil, cierre/restauración, tema, lectura, accesibilidad y preferencias actuales. |
| `support_coordinator` | Asistente de soporte | Ayudar a describir un problema y orientar su escalamiento al equipo. |

La asistencia para administradores reutilizará el chat, pero las herramientas para cargar/publicar contenido RAG deben estar protegidas por autorización de administrador en backend. El perfil conversacional nunca concede esos permisos.

## Estado de implementación

- El registro define nueve perfiles. El enrutador prioriza solicitudes de soporte y preguntas legales/de privacidad, distingue propuestas de registro de consultas analíticas y selecciona el perfil por reglas de texto. El endpoint conserva conversaciones y pasa hasta ocho mensajes recientes al proveedor.
- Vera está limitada al uso y las funciones de Verdia, a políticas respaldadas por fuentes y a datos financieros entregados por el perfil correspondiente. El proveedor no recibe herramientas de navegación; no se deben responder consultas ajenas a Verdia con conocimiento general del modelo. Las preguntas vagas se interpretan con el historial pertinente y, si no alcanza, Vera solicita una aclaración concreta.
- La guía de cuenta/configuración explica las funciones actuales y dirige a Perfil o Configuración. Vera no puede cambiar esos valores ni editar datos personales; las preferencias compatibles se guardan en la cuenta y se mantienen también en el navegador para aplicar la interfaz.
- Los resúmenes de gastos/reportes, presupuestos, metas, deudas y servicios consultan datos de solo lectura del espacio financiero autorizado.
- Los movimientos enviados al proveedor se agregan por periodo/moneda/categoría; no incluyen descripción, comercio, cuenta ni identificadores.
- Deudas y servicios comparten el perfil, pero solo se consulta el conjunto que corresponde al mensaje.
- Solo la guía de conocimiento consulta fragmentos RAG; los perfiles financieros reciben sus resúmenes calculados sin añadir documentos que no corresponden a esa consulta.
- El chat puede crear un caso de soporte cuando la persona pide explícitamente contactar al equipo; las respuestas del administrador se continúan desde el centro de soporte, todavía sin sincronización en tiempo real dentro del chat.
- Para texto que describe claramente un ingreso/gasto con monto, Vera puede crear una propuesta estructurada. El usuario debe seleccionar una cuenta y categoría válidas y confirmarla; solo entonces se crea el movimiento.
- En el chat se pueden adjuntar PDF, DOCX, TXT, CSV, JSON y XML de hasta 5 MB. El texto se extrae para el análisis de ese turno; el contenido y el archivo no se guardan, solo queda en el historial el nombre del adjunto. Vera puede resumirlo y, si contiene una sola transacción legible con tipo, monto, moneda y fecha inequívocos, prepara un borrador que requiere cuenta, categoría y confirmación de la persona. Nunca registra durante el análisis. Estados con varios movimientos no se proponen como una sola transacción. Imágenes/OCR aún no están disponibles.
- La conexión de correo y la importación automatizada de movimientos desde estados de cuenta aún necesitan integrarse. La subida al RAG administrativo no debe reutilizarse para guardar documentos financieros personales.
- Las acciones de escritura se validan en el backend y requieren confirmación explícita del usuario.

## Privacidad

Cuando Groq está habilitado, el proveedor recibe la consulta, hasta ocho mensajes previos y solo el contexto del perfil seleccionado: fragmentos RAG para la guía de conocimiento, o el resumen financiero agregado pertinente para perfiles financieros. Si la persona adjunta un documento, el texto extraído también se envía a ese proveedor para analizarlo durante el turno; no se persiste como archivo. Montos de distintas monedas no se convierten. Antes de habilitar estas funciones para usuarios finales, la política de privacidad y el consentimiento deben describir el tratamiento por el proveedor externo.
