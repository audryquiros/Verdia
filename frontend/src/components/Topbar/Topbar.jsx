import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Menu, ChevronDown, UserRound, Settings, LogOut } from 'lucide-react';
import { getSession, logout } from '../../services/auth.js';
import CustomSelect from '../CustomSelect/CustomSelect.jsx';
import NotificationCenter from '../NotificationCenter/NotificationCenter.jsx';
import './Topbar.css';

const sectionInfo = {
  '/inicio': ['Resumen', ''],
  '/movimientos': ['Movimientos', 'Registra y revisa lo que realmente ocurrió.'],
  '/presupuestos': ['Presupuestos', 'Controla tus límites y tu progreso.'],
  '/tarjetas': ['Tarjetas', 'Mantén tus tarjetas y pagos bajo control.'],
  '/deudas': ['Deudas', 'Administra lo que debes y lo que te deben.'],
  '/metas': ['Metas de ahorro', 'Acompaña tus objetivos paso a paso.'],
  '/servicios': ['Pagos de servicios', 'Organiza tus pagos recurrentes.'],
  '/reportes': ['Reportes', 'Entiende cómo se mueve tu dinero.'],
  '/vera': ['Vera', 'Tu asistente financiera.'],
  '/ajustes': ['Ajustes', 'Personaliza tu experiencia en Verdia.'],
  '/correo': ['Integración con correo', 'Revisa las conexiones de tu correo.'],
  '/soporte': ['Soporte', 'Ayuda cuando Vera no tenga suficiente información.'],
};

export default function Topbar({ onMenu, dashboardPeriod }) {
  const location = useLocation();
  const navigate = useNavigate();
  const menuRef = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [user, setUser] = useState(() => getSession()?.user);
  const firstName = String(user?.nombre || '').trim().split(/\s+/)[0];
  const firstSurname = String(user?.apellido || '').trim().split(/\s+/)[0];
  const displayName = [firstName, firstSurname].filter(Boolean).join(' ') || 'Usuario Verdia';
  const initials = displayName.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase();
  const avatarUrl = typeof user?.foto_url === 'string' ? user.foto_url.trim() || null : null;
  const [title, subtitle] = sectionInfo[location.pathname] || ['Verdia', 'Tu espacio financiero.'];
  const isDashboard = location.pathname === '/inicio';
  const currentDate = new Intl.DateTimeFormat('es-CR', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());

  useEffect(() => {
    function handleOutside(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false);
    }
    function handleEscape(event) {
      if (event.key === 'Escape') setMenuOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  useEffect(() => {
    const syncUser = () => setUser(getSession()?.user);
    window.addEventListener('verdia:session-updated', syncUser);
    return () => window.removeEventListener('verdia:session-updated', syncUser);
  }, []);

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <header className={`topbar ${isDashboard ? 'topbar-dashboard' : ''}`}>
      <button className="menu-btn" onClick={onMenu} aria-label="Abrir menú">
        <Menu size={21} />
      </button>

      {isDashboard && <div className="dashboard-greeting">
        <h1>¡Hola, {user?.nombre || 'Usuario'}! 👋</h1>
        <p>Aquí está el resumen de tus finanzas.</p>
      </div>}

      <div className={`top-context ${isDashboard ? 'top-context-dashboard' : ''}`}>
        {!isDashboard && <><strong>{title}</strong><span>{subtitle}</span></>}
      </div>

      <div className="topbar-spacer" />
      {!isDashboard && <div className="top-period">{currentDate}</div>}
      {isDashboard && dashboardPeriod && (
        <div className="dashboard-topbar-period">
          <CustomSelect
            ariaLabel="Periodo del resumen"
            value={dashboardPeriod.value}
            onChange={dashboardPeriod.onChange}
            options={dashboardPeriod.options}
            portalMenu
          />
          <time>{dashboardPeriod.date}</time>
        </div>
      )}
      <NotificationCenter className="topbar-notifications" triggerClassName="icon-btn" />

      <div className="user-menu-wrap" ref={menuRef}>
        <button
          className={`user-trigger ${menuOpen ? 'open' : ''}`}
          onClick={() => setMenuOpen((value) => !value)}
          aria-expanded={menuOpen}
          aria-label={`Abrir menú de ${displayName}`}
        >
          <span className="avatar-wrap">
            <span className="avatar">
              {avatarUrl ? <img src={avatarUrl} alt="" /> : initials}
            </span>
            <span className="avatar-name">{displayName}</span>
          </span>
          <ChevronDown className="avatar-chevron" size={15} />
        </button>

        {menuOpen && (
          <div className="user-dropdown">
            <div className="dropdown-head">
              <div className="avatar large">{avatarUrl ? <img src={avatarUrl} alt="" /> : initials}</div>
              <div>
                <strong>{displayName}</strong>
                <span>{user?.email || 'Cuenta Verdia'}</span>
              </div>
            </div>
            <div className="dropdown-divider" />
            <button onClick={() => { setMenuOpen(false); navigate('/perfil'); }}>
              <UserRound size={17} />
              <span>Mi perfil</span>
            </button>
            <button onClick={() => { setMenuOpen(false); navigate('/ajustes'); }}>
              <Settings size={17} />
              <span>Configuración</span>
            </button>
            <div className="dropdown-divider" />
            <button className="logout-item" onClick={handleLogout}>
              <LogOut size={17} />
              <span>Cerrar sesión</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
