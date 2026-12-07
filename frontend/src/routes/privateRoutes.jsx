import { Navigate } from 'react-router-dom';
import { getSession, isAuthenticated } from '../services/auth.js';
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
import AdminDashboard from '../pages/AdminDashboard/AdminDashboard.jsx';
import AdminUsers from '../pages/AdminUsers/AdminUsers.jsx';
import AdminRag from '../pages/AdminRag/AdminRag.jsx';
import AdminSupport from '../pages/AdminSupport/AdminSupport.jsx';
import AdminMessaging from '../pages/AdminMessaging/AdminMessaging.jsx';
import AdminAudit from '../pages/AdminAudit/AdminAudit.jsx';
import AdminAnalytics from '../pages/AdminAnalytics/AdminAnalytics.jsx';
import AdminProduct from '../pages/AdminProduct/AdminProduct.jsx';
import AdminSecurity from '../pages/AdminSecurity/AdminSecurity.jsx';
import AdminSettings from '../pages/AdminSettings/AdminSettings.jsx';
import AdminAccount from '../pages/AdminAccount/AdminAccount.jsx';

function ProtectedRoute({ children }) {
  return isAuthenticated() ? children : <Navigate to="/401" replace />;
}

function AdminRoute({ children }) {
  return getSession()?.user?.rol === 'ADMIN' ? children : <Navigate to="/403" replace />;
}

function UserRoute({ children }) {
  return getSession()?.user?.rol === 'ADMIN' ? <Navigate to="/admin" replace /> : children;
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
    ],
  },
  {
    element: <ProtectedRoute><AdminRoute><AdminShell /></AdminRoute></ProtectedRoute>,
    children: [
      { path: '/admin', element: <AdminDashboard /> },
      { path: '/admin/usuarios', element: <AdminUsers /> },
      { path: '/admin/analitica', element: <AdminAnalytics /> },
      { path: '/admin/producto', element: <AdminProduct /> },
      { path: '/admin/vera', element: <AdminRag /> },
      { path: '/admin/mensajeria', element: <AdminMessaging /> },
      { path: '/admin/soporte', element: <AdminSupport /> },
      { path: '/admin/seguridad', element: <AdminSecurity /> },
      { path: '/admin/auditoria', element: <AdminAudit /> },
      { path: '/admin/configuracion', element: <AdminSettings /> },
      { path: '/admin/cuenta', element: <AdminAccount /> },
    ],
  },
];
