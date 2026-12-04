import { useMemo, useState } from 'react';
import {
  Bell, Camera, Check, Clock3, KeyRound, Laptop, LockKeyhole, Mail,
  ShieldCheck, UserRound, CalendarDays, Wallet, Info, SlidersHorizontal, Leaf, BellRing,
} from 'lucide-react';
import PageHeader from '../../components/PageHeader/PageHeader.jsx';
import { getSession } from '../../services/auth.js';
import './Profile.css';

const tabs = [
  { id: 'information', label: 'Información personal', icon: UserRound },
  { id: 'emails', label: 'Correos conectados', icon: Mail },
  { id: 'security', label: 'Seguridad', icon: ShieldCheck },
  { id: 'notifications', label: 'Notificaciones', icon: Bell },
];

const notificationOptions = [
  { id: 'commitments', title: 'Recordatorios de compromisos', description: 'Avisos sobre vencimientos y compromisos próximos.', icon: CalendarDays, defaultValue: true },
  { id: 'goals', title: 'Metas de ahorro', description: 'Actualizaciones sobre el progreso de tus metas.', icon: Wallet, defaultValue: true },
  { id: 'services', title: 'Pagos de servicios', description: 'Recordatorios de pagos de servicios registrados.', icon: BellRing, defaultValue: true },
  { id: 'vera', title: 'Sugerencias de Vera', description: 'Sugerencias e información para entender mejor tus finanzas.', icon: Leaf, defaultValue: true },
  { id: 'product', title: 'Novedades de Verdia', description: 'Información sobre mejoras y nuevas funciones.', icon: Info, defaultValue: false },
];

function readNotificationPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem('verdia_profile_notifications') || '{}');
    return Object.fromEntries(notificationOptions.map((option) => [option.id, saved[option.id] ?? option.defaultValue]));
  } catch {
    return Object.fromEntries(notificationOptions.map((option) => [option.id, option.defaultValue]));
  }
}

export default function Profile() {
  const session = getSession();
  const user = session?.user || {};
  const initialName = [user.nombre, user.apellido].filter(Boolean).join(' ') || 'Usuario Verdia';
  const initials = useMemo(() => initialName.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase(), [initialName]);
  const [activeTab, setActiveTab] = useState('information');
  const [notifications, setNotifications] = useState(readNotificationPreferences);
  const [notice, setNotice] = useState('');

  const changeNotification = (id) => {
    setNotifications((current) => ({ ...current, [id]: !current[id] }));
    setNotice('');
  };

  const saveNotifications = () => {
    localStorage.setItem('verdia_profile_notifications', JSON.stringify(notifications));
    setNotice('Preferencias guardadas en este navegador.');
  };

  const emailVerified = Boolean(user.email_verificado_at);

  return (
    <div className="profile-page">
      <PageHeader />
      <main className="profile-content">
        <section className={`profile-card profile-card-${activeTab}`}>
          <header className="profile-card-heading">
            <span className="profile-heading-icon">{activeTab === 'information' ? <UserRound size={21} /> : activeTab === 'emails' ? <Mail size={21} /> : activeTab === 'security' ? <ShieldCheck size={21} /> : <Bell size={21} />}</span>
            <div>
              <h2>{tabs.find((tab) => tab.id === activeTab)?.label}</h2>
              <p>{tabDescription(activeTab)}</p>
            </div>
          </header>

          {activeTab === 'information' && (
            <>
              <div className="profile-information-grid">
                <div className="profile-photo-column">
                  <div className="profile-photo">
                    {user.foto_url ? <img src={user.foto_url} alt="Foto de perfil" /> : initials}
                    <span className="profile-photo-camera" aria-label="Cambio de foto no disponible todavía"><Camera size={17} /></span>
                  </div>
                  <span className="profile-photo-note">Foto de perfil</span>
                </div>
                <div className="profile-fields">
                  <div className="profile-field"><span>Nombre completo</span><div className="profile-readonly-field">{initialName}</div></div>
                  <div className="profile-field"><span>Correo electrónico</span><div className="profile-readonly-field profile-email-field">{user.email || 'No disponible'}{emailVerified && <span className="profile-verified"><Check size={13} /> Verificado</span>}</div></div>
                  <div className="profile-field"><span>Idioma</span><div className="profile-readonly-field">Español</div></div>
                  <div className="profile-field"><span>Moneda principal</span><div className="profile-readonly-field">Colón costarricense (CRC)</div></div>
                </div>
              </div>
              <div className="profile-account-details">
                <h3>Datos de la cuenta</h3>
                <div className="profile-account-detail-grid">
                  <div className="profile-account-detail"><span className="profile-detail-icon"><UserRound size={18} /></span><div><small>Tipo de cuenta</small><strong>{user.rol || 'Personal'}</strong></div></div>
                  <div className="profile-account-detail"><span className="profile-detail-icon"><ShieldCheck size={18} /></span><div><small>Verificación de correo</small><strong>{emailVerified ? 'Correo verificado' : 'Pendiente de verificación'}</strong></div></div>
                  <div className="profile-account-detail"><span className="profile-detail-icon"><Wallet size={18} /></span><div><small>Espacio financiero</small><strong>Finanzas personales</strong></div></div>
                </div>
              </div>
              <div className="profile-privacy-banner"><span><ShieldCheck size={22} /></span><div><strong>Tu información está bajo tu control</strong><p>Verdia utiliza tus datos para ofrecerte la experiencia financiera que solicitas. No compartas credenciales bancarias, PIN ni CVV.</p></div><Leaf className="profile-privacy-leaf" size={54} /></div>
              <p className="profile-feature-note"><Info size={14} /> La edición de datos personales y foto se habilitará cuando esté disponible la gestión de perfil en el servicio de cuenta.</p>
            </>
          )}

          {activeTab === 'emails' && (
            <div className="profile-email-content">
              <div className="profile-email-intro"><span className="profile-email-intro-icon"><Mail size={24} /></span><div><strong>Tú tienes el control</strong><p>Cuando conectes una cuenta de correo, podrás decidir qué información autorizas a Verdia a consultar y retirar el acceso cuando quieras.</p></div></div>
              <div className="profile-email-empty"><span className="profile-empty-icon"><Mail size={32} /></span><h3>No hay correos conectados</h3><p>Actualmente no tienes cuentas de correo vinculadas a Verdia.</p><span>La conexión automática y la administración de permisos estarán disponibles cuando se integre este servicio.</span></div>
              <div className="profile-email-safety"><ShieldCheck size={19} /><p>Verdia nunca debe pedirte la contraseña de tu correo. Las conexiones futuras deberán utilizar autorización segura del proveedor.</p></div>
            </div>
          )}

          {activeTab === 'security' && (
            <div className="profile-security-content">
              <div className="profile-security-banner"><span className="profile-security-banner-icon"><LockKeyhole size={30} /></span><div><strong>Tu seguridad es importante</strong><p>Estas son las medidas y principios que guían la protección de tu cuenta y tu información financiera.</p></div></div>
              <div className="profile-security-grid">
                <article className="profile-security-item"><span><KeyRound size={21} /></span><div><h3>Acceso a tu cuenta</h3><p>El acceso se gestiona mediante el inicio de sesión de Verdia. Nunca reutilices contraseñas bancarias.</p><small><Check size={13} /> Acceso mediante cuenta Verdia</small></div></article>
                <article className="profile-security-item"><span><ShieldCheck size={21} /></span><div><h3>Protección de datos</h3><p>La información financiera debe tratarse como sensible y utilizarse solo para las funciones autorizadas.</p><small><Check size={13} /> Privacidad como principio</small></div></article>
                <article className="profile-security-item"><span><Laptop size={21} /></span><div><h3>Sesiones y dispositivos</h3><p>La administración de sesiones y dispositivos todavía no está disponible en esta versión.</p><small className="profile-pending"><Clock3 size={13} /> Próximamente</small></div></article>
                <article className="profile-security-item"><span><LockKeyhole size={21} /></span><div><h3>Verificación adicional</h3><p>La autenticación en dos pasos podrá añadirse cuando esté implementada en el servicio de acceso.</p><small className="profile-pending"><Clock3 size={13} /> Próximamente</small></div></article>
              </div>
              <div className="profile-security-footer"><ShieldCheck size={20} /><div><strong>Tu información financiera merece tranquilidad</strong><p>Verdia no necesita tus contraseñas bancarias, PIN ni CVV para ayudarte a organizar tu dinero.</p></div></div>
            </div>
          )}

          {activeTab === 'notifications' && (
            <div className="profile-notifications-content">
              <div className="profile-notifications-intro"><SlidersHorizontal size={20} /><div><strong>Elige qué avisos quieres recibir</strong><p>Puedes activar o desactivar cada tipo de aviso. Estas opciones se guardan en este navegador.</p></div></div>
              <div className="profile-notification-list">
                {notificationOptions.map(({ id, title, description, icon: Icon }) => (
                  <label className="profile-notification-row" key={id}>
                    <span className="profile-notification-icon"><Icon size={19} /></span>
                    <span className="profile-notification-copy"><strong>{title}</strong><small>{description}</small></span>
                    <input type="checkbox" role="switch" checked={Boolean(notifications[id])} onChange={() => changeNotification(id)} aria-label={title} />
                  </label>
                ))}
              </div>
              <div className="profile-notification-footer"><span className="profile-save-notice" role="status">{notice}</span><button type="button" className="profile-primary" onClick={saveNotifications}><Check size={16} /> Guardar preferencias</button></div>
              <p className="profile-feature-note"><Info size={14} /> Estas preferencias guardan tu selección en el navegador. La entrega de avisos se habilitará conforme cada módulo tenga su servicio de notificaciones integrado.</p>
            </div>
          )}
        </section>
      </main>

      <nav className="profile-rail" aria-label="Secciones de mi perfil">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" className={`profile-rail-tab ${activeTab === id ? 'active' : ''}`} onClick={() => { setActiveTab(id); setNotice(''); }} aria-label={label} aria-current={activeTab === id ? 'page' : undefined}>
            <span className="profile-rail-icon"><Icon size={20} /></span>
            <span className="profile-rail-label">{label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

function tabDescription(id) {
  if (id === 'emails') return 'Administra las cuentas de correo que quieras vincular con Verdia.';
  if (id === 'security') return 'Consulta cómo se protege el acceso y la información de tu cuenta.';
  if (id === 'notifications') return 'Personaliza los avisos relacionados con tu actividad financiera.';
  return 'Consulta tu información y los datos generales de tu cuenta.';
}
