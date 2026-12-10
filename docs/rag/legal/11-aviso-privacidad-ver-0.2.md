# Aviso de privacidad de Verdia — versión 0.2

**Aprobación de producto:** 2026-12-08  
**Estado operativo:** borrador para integrar y mostrar en la aplicación. La revisión de proveedores externos y el plazo de backups del hosting siguen pendientes de evidencia.  
**Ámbito:** personas usuarias de Costa Rica y Panamá. Edad mínima configurada para producto: 18 años.

## Responsable y contacto

La responsable prevista del servicio es **Audry Quiros Chavarria**, como persona física. Para consultas de privacidad, solicitudes sobre datos o soporte: **audryquirosc@gmail.com** y **+506 6115-1187**. Domicilio indicado: Puntarenas, Costa Rica; no se publica una dirección más específica porque no está confirmada.

## Datos y usos

Verdia trata los datos necesarios para crear y proteger la cuenta, proporcionar las funciones financieras que la persona usa, mostrar reportes, responder consultas de Vera, atender soporte, procesar conexiones opcionales de correo y proteger el servicio. Pueden incluir nombre, correo, sesiones, datos financieros que la persona registra, consultas e historial de Vera, propuestas pendientes, archivos que decida analizar, casos de soporte, información de seguridad/auditoría y preferencias del producto.

La aplicación no solicita números completos de tarjetas, CVV, PIN, contraseñas bancarias ni códigos de autenticación. No envíes esa información en chats o solicitudes de soporte.

## Vera e inteligencia artificial

Cuando se utiliza Vera, Verdia puede enviar a **Groq** la consulta, hasta ocho mensajes previos pertinentes y el contexto necesario para la función solicitada. Ese contexto puede incluir fragmentos de documentos RAG, resúmenes financieros agregados o texto extraído de un archivo/correo durante el análisis. Vera prepara propuestas; la persona debe revisarlas y confirmar cualquier movimiento.

La razón social contratante, regiones efectivas, subencargados y condiciones actuales de retención del proveedor deben verificarse en la configuración productiva. El uso de Vera puede implicar procesamiento fuera de Costa Rica y Panamá.

## Correo conectado

Conectar Gmail u Outlook es opcional. Gmail requiere permiso de lectura del correo y acceso al correo del perfil; Outlook requiere `Mail.Read` y datos básicos del perfil. Verdia busca mensajes recientes (hasta 30 días) y solo considera remitentes que la persona autoriza. El cuerpo del mensaje se obtiene y se envía a Vera para analizarlo; el cuerpo completo no se guarda en el historial de Verdia. El chat conserva un extracto mostrado de hasta 1.200 caracteres y metadatos del aviso. Cualquier movimiento sugerido requiere revisión y confirmación.

Los tokens OAuth se almacenan cifrados. Al desconectar la integración, Verdia elimina sus credenciales locales; la persona también puede revocar el permiso desde Google o Microsoft.

## Proveedores y transferencias

El código del servicio integra Groq para Vera, Google Drive para sincronizar conocimiento, Gmail y Microsoft Graph para correo opcional, Gmail API para enviar correos transaccionales desde la cuenta emisora de Verdia, PostgreSQL para datos y la API del Ministerio de Hacienda de Costa Rica para tipos de cambio. Las ubicaciones exactas de hosting, base de datos, procesamiento, soporte y copias de seguridad dependen del despliegue y aún deben verificarse. Algunos proveedores pueden procesar datos en otros países.

## Plazos de conservación

Los periodos siguientes son reglas de producto. Salvo el cierre de cuenta y la sanción permanente, la aplicación elimina automáticamente los registros vencidos una vez al día.

| Datos | Plazo |
|---|---:|
| Perfil y datos financieros | Mientras la cuenta permanezca activa; al solicitar cierre se aplica la ventana de cierre. |
| Cierre voluntario | 3 meses desde la solicitud para restaurar la cuenta; luego se purgan cuenta y respaldo cifrado. |
| Bloqueo permanente por abuso técnico verificable | 7 días para descargar el reporte; luego se purgan cuenta y datos vinculados. Se conserva solo el hash del correo mientras siga vigente el bloqueo para impedir reingreso. |
| Conversaciones de Vera, mensajes y propuestas | 12 meses desde la última actividad de cada conversación. |
| Casos y mensajes de soporte | 24 meses desde la creación del caso, esté abierto o cerrado. |
| Auditoría administrativa | 24 meses desde el evento. |
| Eventos operativos | 30 días desde su creación. |
| Identificadores y metadatos de avisos de correo ya analizados | 90 días desde el análisis. El extracto del chat sigue el periodo de conversación. |
| Documentos RAG publicados | Revisión automática a los 12 meses; si no se vuelven a publicar, se retiran. |
| Documentos RAG retirados y sus fragmentos | 90 días desde el retiro; después se purgan del sistema activo. |
| Caché financiera del navegador | Se elimina al cerrar sesión o cambiar de cuenta. |
| Copias de seguridad de infraestructura | 35 días desde cada copia; este plazo requiere configuración y verificación con el proveedor de hosting. |

Las eliminaciones de la base de datos de Verdia no purgan automáticamente copias externas que controle el proveedor de infraestructura ni registros retenidos por otros proveedores. El proveedor y los plazos reales deben confirmarse antes de considerar cumplida la eliminación externa.

## Seguridad y privacidad

Verdia limita el acceso a funciones administrativas por autenticación y permisos; cifra tokens OAuth y respaldos de cierre; y separa datos por cuenta/espacio financiero. Ningún control elimina todo riesgo. No se exponen balances o montos financieros de clientes en el CRM administrativo.

El navegador puede guardar sesión, preferencias, caché financiera y una cola de sincronización. Cerrar sesión elimina la caché financiera y la cola de la cuenta local. El almacenamiento del navegador no equivale a una bóveda cifrada.

## Solicitudes y derechos

Para consultar, corregir o solicitar eliminación de tus datos, escribe a **audryquirosc@gmail.com** o utiliza el formulario de soporte de Verdia e indica que es una solicitud de privacidad. Verdia puede pedir información proporcional para comprobar que la solicitud corresponde a la persona titular. Las solicitudes se revisarán según la normativa aplicable; algunos datos pueden mantenerse durante el plazo indicado arriba para respaldos, seguridad o gestión de casos.

## Cambios

La versión vigente y su fecha se indicarán en la aplicación. Los cambios materiales se comunicarán antes de aplicar tratamientos que requieran una nueva decisión de la persona.
