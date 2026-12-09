import { NavLink, useNavigate } from 'react-router-dom';
import { ArrowLeftRight, LayoutDashboard, Users, UserCog, BarChart3, Sparkles, LifeBuoy, Shield, ClipboardList, X } from 'lucide-react';
import { getSession, setWorkspaceMode } from '../../services/auth.js';
import { hasAdminPermission } from '../../utils/adminPermissions.js';
import sidebarLogo from '../../assets/brand/logos/verdia-sidebar-logo.png';
import './AdminSidebar.css';

const items = [
  ['/admin', 'Dashboard', LayoutDashboard, 'dashboard.read'],
  ['/admin/usuarios', 'Usuarios', Users, 'users.read'],
  ['/admin/equipo', 'Equipo y permisos', UserCog, 'team.manage'],
  ['/admin/analitica', 'Analítica', BarChart3, 'analytics.read'],
  ['/admin/vera', 'Vera / RAG', Sparkles, 'knowledge.manage'],
  ['/admin/soporte', 'Soporte', LifeBuoy, 'support.manage'],
  ['/admin/seguridad', 'Seguridad', Shield, 'security.read'],
  ['/admin/auditoria', 'Auditoría', ClipboardList, 'audit.read'],
];

export default function AdminSidebar({ open, onClose }) {
  const navigate = useNavigate();
  const role = getSession()?.user?.rol;
  const visibleItems = items.filter(([, , , permission]) => hasAdminPermission(role, permission));
  return (
    <aside className={`admin-sidebar ${open ? 'open' : ''}`}>
      <div className="admin-sidebar-vine" aria-hidden="true" />
      <div className="admin-sidebar-fireflies" aria-hidden="true">
        <span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/>
      </div>
      <div className="admin-sidebar-head">
        <img className="admin-sidebar-logo" src={sidebarLogo} alt="Verdia" />
        <button className="admin-mobile-close" onClick={onClose} aria-label="Cerrar menú"><X size={19} /></button>
      </div>

      <div className="admin-nav-label">CRM de Verdia</div>
      <nav className="admin-nav" aria-label="CRM de Verdia">
        {visibleItems.map(([to, label, Icon]) => (
          <NavLink key={to} to={to} end={to === '/admin'} onClick={onClose} className={({ isActive }) => `admin-side-link ${isActive ? 'active' : ''}`}>
            <Icon size={18} strokeWidth={1.9} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <button className="admin-workspace-switch" type="button" onClick={() => { setWorkspaceMode('user'); onClose?.(); navigate('/inicio', { replace: true }); }} aria-label="Cambiar al espacio personal de Verdia">
        <ArrowLeftRight size={18} />
        <span><strong>Verdia personal</strong><small>Ir a mi espacio financiero</small></span>
      </button>

      <div className="admin-sidebar-status">
        <span className="admin-status-dot" />
        <div><strong>Entorno protegido</strong><small>Acceso seguro al CRM</small></div>
      </div>
    </aside>
  );
}
