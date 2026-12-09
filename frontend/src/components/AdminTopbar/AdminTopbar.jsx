import { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogOut, Menu, Settings, UserRound } from 'lucide-react';
import { getSession, logout } from '../../services/auth.js';
import { hasAdminPermission } from '../../utils/adminPermissions.js';
import { useLocation, useNavigate } from 'react-router-dom';
import './AdminTopbar.css';
import AdminNotifications from '../AdminNotifications/AdminNotifications.jsx';

export default function AdminTopbar({ onMenu }) {
  const navigate = useNavigate();
  const location = useLocation();
  const menuRef = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const user = getSession()?.user;
  const canAccessAccountSettings = hasAdminPermission(user?.rol, 'account.read');
  const displayName = [user?.nombre, user?.apellido].filter(Boolean).join(' ') || 'Administrador';
  const initials = displayName.split(' ').map(p => p[0]).slice(0,2).join('').toUpperCase();
  const avatarUrl = typeof user?.foto_url === 'string' ? user.foto_url.trim() || null : null;
  const currentDate = new Intl.DateTimeFormat('es-CR', { day:'numeric', month:'long', year:'numeric' }).format(new Date());
  const isDashboard = location.pathname === '/admin' || location.pathname === '/admin/';
  const isUsersPage = location.pathname === '/admin/usuarios';
  const isAuditPage = location.pathname === '/admin/auditoria';
  const isTeamPage = location.pathname === '/admin/equipo';
  const isAnalyticsPage = location.pathname === '/admin/analitica';
  const isSupportPage = location.pathname === '/admin/soporte' || location.pathname === '/admin/mensajeria';
  const isVeraPage = location.pathname === '/admin/vera';
  const isSecurityPage = location.pathname === '/admin/seguridad';
  const isAccountPage = location.pathname === '/admin/cuenta';
  const isSettingsPage = location.pathname === '/admin/configuracion';
  const showHeading = isDashboard || isUsersPage || isAuditPage || isTeamPage || isAnalyticsPage || isSupportPage || isVeraPage || isSecurityPage || isAccountPage || isSettingsPage;
  const heading = isDashboard ? `¡Hola, ${displayName.split(/\s+/)[0]}! 👋` : isUsersPage ? 'Usuarios' : isAuditPage ? 'Auditoría' : isTeamPage ? 'Equipo y permisos' : isAnalyticsPage ? 'Analítica' : isVeraPage ? 'Vera / RAG' : isSecurityPage ? 'Seguridad' : isAccountPage ? 'Mi cuenta' : isSettingsPage ? 'Configuración' : 'Soporte';
  const description = isDashboard ? 'Relación con clientes, solicitudes y actividad de Vera.' : isUsersPage ? 'Directorio de cuentas y seguimiento de soporte.' : isAuditPage ? 'Revisa quién hizo cada cambio administrativo, cuándo y por qué.' : isTeamPage ? 'Consulta quién tiene acceso administrativo y qué permite cada rol.' : isAnalyticsPage ? 'Uso del producto, activación, Vera y soporte.' : isVeraPage ? 'Administra el conocimiento y revisa cómo responde Vera.' : isSecurityPage ? 'Estado de la base de datos, privacidad y controles de acceso.' : isAccountPage ? 'Administra tu información personal y seguridad de acceso.' : isSettingsPage ? 'Preferencias de visualización y accesibilidad del CRM.' : 'Gestiona solicitudes, responsables y respuestas a las personas.';

  useEffect(() => {
    function outside(e){ if(menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false); }
    function escape(e){ if(e.key === 'Escape') setMenuOpen(false); }
    document.addEventListener('mousedown', outside); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('mousedown', outside); document.removeEventListener('keydown', escape); };
  }, []);

  async function handleLogout(){ await logout(); navigate('/login', {replace:true}); }

  return <header className={`admin-topbar${isDashboard ? ' admin-topbar-dashboard' : ''}${isUsersPage ? ' admin-topbar-users' : ''}${isAuditPage ? ' admin-topbar-audit' : ''}${isTeamPage ? ' admin-topbar-team' : ''}${isAnalyticsPage ? ' admin-topbar-analytics' : ''}${isSupportPage ? ' admin-topbar-support' : ''}${isVeraPage ? ' admin-topbar-vera' : ''}${isSecurityPage ? ' admin-topbar-security' : ''}${isAccountPage ? ' admin-topbar-account' : ''}${isSettingsPage ? ' admin-topbar-settings' : ''}`}>
    {showHeading && <div className="admin-topbar-greeting"><h1>{heading}</h1><p>{description}</p></div>}
    <button className="admin-menu-btn" onClick={onMenu} aria-label="Abrir menú"><Menu size={21}/></button>
    <div className="admin-topbar-controls">
      <div className="admin-top-period">{currentDate}</div>
      <AdminNotifications />
      <div className="admin-user-wrap" ref={menuRef}>
      <button
        className={`admin-user-trigger ${menuOpen ? 'open' : ''}`}
        onClick={()=>setMenuOpen(v=>!v)}
        aria-expanded={menuOpen}
        aria-label={`Abrir menú de ${displayName}`}
      >
        <span className="admin-avatar-wrap">
          <span className="admin-avatar-top">{avatarUrl ? <img src={avatarUrl} alt="" /> : initials}</span>
          <span className="admin-user-name">{displayName}</span>
        </span>
        <ChevronDown className="admin-avatar-chevron" size={15}/>
      </button>
      {menuOpen && <div className="admin-user-dropdown">
        <div className="admin-drop-head"><div className="admin-avatar-top large">{avatarUrl ? <img src={avatarUrl} alt="" /> : initials}</div><div><strong>{displayName}</strong><span>{user?.email || 'Cuenta administrativa'}</span></div></div>
        <div className="admin-drop-divider"/>
        <button className="admin-drop-action" onClick={() => { setMenuOpen(false); navigate('/admin/cuenta'); }}><UserRound size={17}/><span>Mi cuenta</span></button>
        {canAccessAccountSettings && <button className="admin-drop-action" onClick={() => { setMenuOpen(false); navigate('/admin/configuracion'); }}><Settings size={17}/><span>Configuración</span></button>}
        <div className="admin-drop-divider"/>
        <button className="admin-drop-logout" onClick={handleLogout}><LogOut size={17}/><span>Cerrar sesión</span></button>
      </div>}
      </div>
    </div>
  </header>;
}
