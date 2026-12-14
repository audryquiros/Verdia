import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { PRIVACY_NOTICE_VERSION } from '../../config/legalPrivacy.js';
import './PrivacyNotice.css';

const retentionRows = [
  ['Conversaciones con Vera, mensajes y propuestas', '12 meses desde la última actividad'],
  ['Casos y mensajes de soporte', '24 meses desde la creación del caso'],
  ['Auditoría administrativa', '24 meses desde el evento'],
  ['Eventos operativos', '30 días desde su creación'],
  ['Metadatos de avisos de correo analizados', '90 días desde el análisis'],
  ['Documentos RAG publicados', 'Revisión a los 12 meses; si no se revisan, se retiran'],
  ['Documentos RAG retirados', '90 días desde el retiro'],
  ['Cierre voluntario', '3 meses para restaurar; luego se purgan cuenta y respaldo'],
  ['Bloqueo permanente por abuso técnico verificable', '7 días para descargar el reporte; luego se purgan los datos de cuenta'],
  ['Caché financiera del navegador', 'Se elimina al cerrar sesión o cambiar de cuenta'],
  ['Backups de infraestructura', '35 días; depende de la configuración del proveedor'],
];

export default function PrivacyNotice() {
  return (
    <main className="privacy-notice-page">
      <article className="privacy-notice-document">
        <Link className="privacy-notice-back" to="/"><ArrowLeft size={17} /> Volver a Verdia</Link>
        <p className="privacy-notice-eyebrow">Privacidad · Versión {PRIVACY_NOTICE_VERSION} · 10 de diciembre de 2026</p>
        <h1>Aviso de privacidad</h1>
        <p className="privacy-notice-lead">Verdia ofrece su demo en Costa Rica y Panamá. La edad mínima para crear una cuenta es 18 años.</p>

        <section><h2>Responsable y contacto</h2><p>Verdia gestiona las consultas relacionadas con el servicio. Para consultas de privacidad, solicitudes sobre tus datos o soporte, utiliza el formulario de soporte disponible en tu cuenta e indica que tu solicitud es sobre privacidad.</p></section>
        <section><h2>Datos y usos</h2><p>Tratamos los datos necesarios para crear y proteger tu cuenta, prestar las funciones que usas, mostrar reportes, responder consultas de Vera, atender soporte y proteger el servicio. Pueden incluir nombre, correo, sesiones, información financiera que registras, mensajes con Vera, propuestas, documentos que decides analizar, casos de soporte, datos de seguridad y preferencias.</p><p>No envíes números completos de tarjetas, CVV, PIN, contraseñas bancarias ni códigos de autenticación.</p></section>
        <section><h2>Vera e inteligencia artificial</h2><p>Al usar Vera, Verdia puede enviar a Groq tu consulta, hasta ocho mensajes previos pertinentes y el contexto requerido. Puede incluir fragmentos de documentos, resúmenes financieros agregados o texto extraído de un archivo o correo durante el análisis. Si seleccionas un comprobante en Pagos de servicios, se puede enviar a Groq la imagen o el texto extraído del PDF para detectar el monto, la moneda y la fecha del pago. Vera prepara propuestas que puedes revisar antes de confirmar cualquier movimiento.</p><p>El procesamiento puede ocurrir fuera de Costa Rica y Panamá. Las ubicaciones exactas, subencargados y condiciones vigentes del proveedor deben verificarse según el despliegue.</p></section>
        <section><h2>Correo conectado</h2><p>Conectar Gmail u Outlook es opcional. Gmail solicita lectura de correo y acceso al correo del perfil; Outlook solicita Mail.Read y datos básicos del perfil. Verdia revisa mensajes recientes (hasta 30 días) de remitentes que autorizas. El cuerpo se envía a Vera para analizarlo; Verdia no guarda el cuerpo completo en el historial, pero conserva un extracto mostrado de hasta 1.200 caracteres y metadatos. Puedes desconectar la integración desde tu cuenta; también puedes revocar el permiso desde Google o Microsoft.</p><p>Los tokens OAuth se almacenan cifrados y se eliminan al desconectar o cerrar la cuenta.</p></section>
        <section><h2>Proveedores y transferencias</h2><p>El servicio integra Groq para Vera, Google Drive para sincronizar conocimiento, Gmail y Microsoft Graph para correo opcional, Gmail API para enviar correos transaccionales desde la cuenta emisora de Verdia, PostgreSQL para persistencia y la API del Ministerio de Hacienda de Costa Rica para tipos de cambio. Las regiones reales de alojamiento, procesamiento, soporte y copias de seguridad dependen del despliegue. Algunos proveedores pueden procesar datos en otros países.</p></section>
        <section><h2>Plazos de conservación</h2><p>Estos son los periodos de producto. Las purgas de la base de datos no eliminan automáticamente copias externas o registros retenidos por proveedores.</p>
          <div className="privacy-retention-table-wrap"><table><thead><tr><th>Datos</th><th>Plazo</th></tr></thead><tbody>{retentionRows.map(([name, period]) => <tr key={name}><td>{name}</td><td>{period}</td></tr>)}</tbody></table></div>
          <p>Para un bloqueo permanente se conserva únicamente el hash del correo mientras la sanción siga vigente, para impedir el reingreso con esa dirección. El objetivo de 35 días para copias de infraestructura debe confirmarse con el proveedor y puede variar según el despliegue.</p>
        </section>
        <section><h2>Seguridad y almacenamiento local</h2><p>Verdia limita las funciones administrativas por permisos, cifra tokens OAuth y respaldos de cierre, y separa la información por cuenta/espacio financiero. Ningún control elimina todo riesgo. El navegador puede guardar sesión, preferencias, caché financiera y una cola de sincronización; al cerrar sesión o cambiar de cuenta se elimina la caché financiera local.</p></section>
        <section><h2>Solicitudes sobre tus datos</h2><p>Para consultar, corregir o solicitar la eliminación de tus datos, usa el formulario de soporte de tu cuenta e indica que es una solicitud de privacidad. Podemos pedir información proporcional para comprobar tu identidad. Revisaremos la solicitud según la normativa aplicable; ciertos datos permanecen durante los plazos descritos arriba.</p></section>
        <section><h2>Cambios</h2><p>La versión vigente y su fecha se indicarán en la aplicación. Los cambios materiales se comunicarán antes de aplicar tratamientos que requieran una nueva decisión.</p></section>
      </article>
    </main>
  );
}
