import { lazy, Suspense } from 'react';
import { Navigate } from 'react-router-dom';
import { getSession, getWorkspaceMode, isAuthenticated } from '../services/auth.js';
import AppShell from '../components/AppShell/AppShell.jsx';
import AdminShell from '../components/AdminShell/AdminShell.jsx';
import Dashboard from '../pages/Dashboard/Dashboard.jsx';
import Movements from '../pages/Movements/Movements.jsx';
import Accounts from '../pages/Accounts/Accounts.jsx';
import Budgets from '../pages/Budgets/Budgets.jsx';
import Cards from '../pages/Cards/Cards.jsx';
import Debts from '../pages/Debts/Debts.jsx';
import Goals from '../pages/Goals/Goals.jsx';
import Services from '../pages/Services/Services.jsx';
import Vera from '../pages/Vera/Vera.jsx';
import Settings from '../pages/Settings/Settings.jsx';
import Profile from '../pages/Profile/Profile.jsx';
import Reports from '../pages/Reports/Reports.jsx';
import Support from '../pages/Support/Support.jsx';
import Guide from '../pages/Guide/Guide.jsx';
import AdminDashboard from '../pages/AdminDashboard/AdminDashboard.jsx';
import AdminUsers from '../pages/AdminUsers/AdminUsers.jsx';
import AdminTeam from '../pages/AdminTeam/AdminTeam.jsx';
const AdminRag = lazy(() => import('../pages/AdminRag/AdminRag.jsx'));
import AdminSupport from '../pages/AdminSupport/AdminSupport.jsx';
import AdminAudit from '../pages/AdminAudit/AdminAudit.jsx';
import AdminAnalytics from '../pages/AdminAnalytics/AdminAnalytics.jsx';
import AdminSecurity from '../pages/AdminSecurity/AdminSecurity.jsx';
import AdminSettings from '../pages/AdminSettings/AdminSettings.jsx';
import AdminAccount from '../pages/AdminAccount/AdminAccount.jsx';
import { adminHomePath, hasAdminPermission, isAdminRole } from '../utils/adminPermissions.js';

function ProtectedRoute({ children }) {
  return isAuthenticated() ? children : <Navigate to="/401" replace />;
}

function AdminRoute({ children }) {
  const role = getSession()?.user?.rol;
  if (!isAdminRole(role)) return <Navigate to="/403" replace />;
  return getWorkspaceMode() === 'user' ? <Navigate to="/inicio" replace /> : children;
}

function UserRoute({ children }) {
  const role = getSession()?.user?.rol;
  return isAdminRole(role) && getWorkspaceMode() !== 'user' ? <Navigate to={adminHomePath(role)} replace /> : children;
}

function AdminAccess({ permission, children }) {
  const role = getSession()?.user?.rol;
  if (!isAdminRole(role)) return <Navigate to="/403" replace />;
  if (!hasAdminPermission(role, permission)) return <Navigate to={adminHomePath(role)} replace />;
  return children;
}

function AdminHome() {
  const role = getSession()?.user?.rol;
  if (!hasAdminPermission(role, 'dashboard.read')) return <Navigate to={adminHomePath(role)} replace />;
  return <AdminDashboard />;
}

export const privateRoutes = [
  {
    element: <ProtectedRoute><UserRoute><AppShell /></UserRoute></ProtectedRoute>,
    children: [
      { path: '/inicio', element: <Dashboard /> },
      { path: '/movimientos', element: <Movements /> },
      { path: '/cuentas', element: <Accounts /> },
      { path: '/presupuestos', element: <Budgets /> },
      { path: '/tarjetas', element: <Cards /> },
      { path: '/deudas', element: <Debts /> },
      { path: '/metas', element: <Goals /> },
      { path: '/servicios', element: <Services /> },
      { path: '/vera', element: <Vera /> },
      { path: '/correo', element: <Navigate to="/perfil?section=emails" replace /> },
      { path: '/perfil', element: <Profile /> },
      { path: '/ajustes', element: <Settings /> },
      { path: '/reportes', element: <Reports /> },
      { path: '/soporte', element: <Support /> },
      { path: '/guia', element: <Guide /> },
    ],
  },
  {
    element: <ProtectedRoute><AdminRoute><AdminShell /></AdminRoute></ProtectedRoute>,
    children: [
      { path: '/admin', element: <AdminHome /> },
      { path: '/admin/usuarios', element: <AdminAccess permission="users.read"><AdminUsers /></AdminAccess> },
      { path: '/admin/equipo', element: <AdminAccess permission="team.manage"><AdminTeam /></AdminAccess> },
      { path: '/admin/analitica', element: <AdminAccess permission="analytics.read"><AdminAnalytics /></AdminAccess> },
      { path: '/admin/producto', element: <Navigate to={adminHomePath(getSession()?.user?.rol)} replace /> },
      { path: '/admin/vera', element: <AdminAccess permission="knowledge.manage"><Suspense fallback={<div className="admin-page" role="status">Cargando base de conocimiento…</div>}><AdminRag /></Suspense></AdminAccess> },
      { path: '/admin/mensajeria', element: <Navigate to="/admin/soporte" replace /> },
      { path: '/admin/soporte', element: <AdminAccess permission="support.manage"><AdminSupport /></AdminAccess> },
      { path: '/admin/seguridad', element: <AdminAccess permission="security.read"><AdminSecurity /></AdminAccess> },
      { path: '/admin/auditoria', element: <AdminAccess permission="audit.read"><AdminAudit /></AdminAccess> },
      { path: '/admin/configuracion', element: <AdminAccess permission="account.read"><AdminSettings /></AdminAccess> },
      { path: '/admin/cuenta', element: <AdminAccess permission="account.read"><AdminAccount /></AdminAccess> },
    ],
  },
];
