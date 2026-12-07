import { FinanceDataProvider } from '../context/FinanceDataContext.jsx';
import AppRoutes from '../routes/appRoutes.jsx';
import { useLocation } from 'react-router-dom';
import { getSession } from '../services/auth.js';
import ErrorBoundary from '../components/ErrorBoundary/ErrorBoundary.jsx';

function UserScopedFinanceProvider({ children }) {
  const location = useLocation();
  const userId = getSession()?.user?.id ?? null;
  const providerKey = userId == null ? `anonymous:${location.pathname}` : String(userId);
  return <FinanceDataProvider key={providerKey} userId={userId}>{children}</FinanceDataProvider>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <UserScopedFinanceProvider>
        <AppRoutes />
      </UserScopedFinanceProvider>
    </ErrorBoundary>
  );
}
