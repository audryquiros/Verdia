import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { completeOAuthSession } from '../../services/auth.js';
import { adminHomePath, isAdminRole } from '../../utils/adminPermissions.js';
import Logo from '../../components/Logo/Logo.jsx';
import AuthLayout from '../../components/AuthLayout/AuthLayout.jsx';
import '../Login/Auth.css';

export default function AuthCallback() {
  const navigate = useNavigate();
  const started = useRef(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    completeOAuthSession()
      .then((session) => navigate(isAdminRole(session?.user?.rol) ? adminHomePath(session?.user?.rol) : '/inicio', { replace: true }))
      .catch((err) => setError(err.message || 'No se pudo completar el inicio de sesión.'));
  }, [navigate]);

  return (
    <AuthLayout>
      <div className="auth-logo"><Logo /></div>
      <section className="auth-card" aria-live="polite">
        <div className="auth-title">
          <h1>{error ? 'No se pudo ingresar' : 'Verificando tu cuenta'}</h1>
          <p>{error || 'Un momento, estamos preparando tu sesión de Verdia.'}</p>
        </div>
        {error && <button className="btn btn-primary auth-submit" type="button" onClick={() => navigate('/login', { replace: true })}>Volver a iniciar sesión</button>}
      </section>
    </AuthLayout>
  );
}
