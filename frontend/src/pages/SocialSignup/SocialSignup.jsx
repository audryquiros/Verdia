import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AuthLayout from '../../components/AuthLayout/AuthLayout.jsx';
import Logo from '../../components/Logo/Logo.jsx';
import TermsModal from '../../components/TermsModal/TermsModal.jsx';
import { registerOAuthAccount } from '../../services/auth.js';
import { adminHomePath, isAdminRole } from '../../utils/adminPermissions.js';
import '../Login/Auth.css';

export default function SocialSignup() {
  const navigate = useNavigate();
  const started = useRef(false);
  const [ticket, setTicket] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const value = params.get('ticket') || '';
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}`);
    if (!value || value.length > 8192) {
      navigate('/login?oauth_error=signup_expired', { replace: true });
      return;
    }
    setTicket(value);
  }, [navigate]);

  async function handleAccept(consent) {
    if (!ticket || loading || started.current) return;
    started.current = true;
    setLoading(true);
    setError('');
    try {
      const session = await registerOAuthAccount({ ticket, ...consent });
      navigate(isAdminRole(session?.user?.rol) ? adminHomePath(session?.user?.rol) : '/inicio', { replace: true });
      return true;
    } catch (requestError) {
      started.current = false;
      setError(requestError.message || 'No se pudo crear la cuenta. Vuelve a intentarlo.');
      return false;
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <div className="auth-logo"><Logo /></div>
      <section className="auth-card" aria-live="polite">
        <div className="auth-title">
          <h1>{loading ? 'Creando tu cuenta' : 'Termina tu registro'}</h1>
          <p>{loading ? 'Estamos guardando tus datos y preparando Verdia.' : 'Revisa y acepta la información para crear tu cuenta.'}</p>
        </div>
        {!loading && <button className="btn btn-outline auth-submit" type="button" onClick={() => navigate('/login', { replace: true })}>Cancelar y volver</button>}
      </section>
      {ticket && <TermsModal
        signupConsent
        errorMessage={error}
        submitting={loading}
        onClose={() => {
          if (!started.current) navigate('/login', { replace: true });
        }}
        onAccept={handleAccept}
      />}
    </AuthLayout>
  );
}
