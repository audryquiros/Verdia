import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { KeyRound, Mail } from 'lucide-react';
import Logo from '../../components/Logo/Logo.jsx';
import AuthLayout from '../../components/AuthLayout/AuthLayout.jsx';
import { requestPasswordRecovery, resetPassword } from '../../services/auth.js';
import './PasswordRecovery.css';

export default function PasswordRecovery({ mode = 'request' }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const token = new URLSearchParams(location.search).get('token') || '';
  const isReset = mode === 'reset';

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    if (isReset && password !== confirmation) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    if (isReset && !token) {
      setError('El enlace no es válido. Solicita uno nuevo.');
      return;
    }
    setLoading(true);
    try {
      if (isReset) {
        const result = await resetPassword(token, password);
        setMessage(result.message || 'La contraseña se actualizó.');
      } else {
        const result = await requestPasswordRecovery(email);
        setMessage(result.message || 'Si existe una cuenta activa con ese correo, recibirás instrucciones para recuperar el acceso.');
      }
    } catch (submitError) {
      setError(submitError.message || 'No se pudo completar la solicitud.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <div className="auth-logo"><Logo /></div>
      <form className="auth-card password-recovery-card" onSubmit={handleSubmit}>
        <div className="auth-title">
          <h1>{isReset ? 'Crear contraseña nueva' : 'Recuperar contraseña'}</h1>
          <p>{isReset ? 'Elige una contraseña segura para tu cuenta.' : 'Te enviaremos un enlace si encontramos una cuenta activa con ese correo.'}</p>
        </div>

        {isReset ? (
          <>
            <label>
              <KeyRound size={17} aria-hidden="true" />
              <input type="password" placeholder="Nueva contraseña" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" required />
            </label>
            <label>
              <KeyRound size={17} aria-hidden="true" />
              <input type="password" placeholder="Confirmar contraseña" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="new-password" required />
            </label>
            <p className="password-recovery-hint">Usa al menos 12 caracteres, con mayúscula, minúscula, número y símbolo.</p>
          </>
        ) : (
          <label>
            <Mail size={17} aria-hidden="true" />
            <input type="email" placeholder="Correo electrónico" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required />
          </label>
        )}

        {message && <p className="auth-success" role="status">{message}</p>}
        {error && <p className="auth-error" role="alert">{error}</p>}

        {isReset && message ? (
          <button className="btn btn-primary auth-submit" type="button" onClick={() => navigate('/login', { replace: true })}>Volver a iniciar sesión</button>
        ) : (
          <button className="btn btn-primary auth-submit" type="submit" disabled={loading}>
            {loading ? 'Procesando…' : isReset ? 'Actualizar contraseña' : 'Enviar instrucciones'}
          </button>
        )}

        <p className="auth-footer"><Link to="/login">Volver a iniciar sesión</Link></p>
      </form>
    </AuthLayout>
  );
}
