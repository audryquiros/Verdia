import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react';
import { useState } from 'react';
import { downloadPermanentBanReport, login, restoreClosedAccount } from '../../services/auth.js';
import { adminHomePath, isAdminRole } from '../../utils/adminPermissions.js';
import Logo from '../../components/Logo/Logo.jsx';
import SocialAuthButtons from '../../components/SocialAuthButtons/SocialAuthButtons.jsx';
import vine from '../../assets/landing/botanical/enredadera-corner.svg';
import './Auth.css';

export default function Login() {
  const location = useLocation();
  const navigate = useNavigate();
  const [show, setShow] = useState(false);
  const [email, setEmail] = useState(location.state?.closureEmail || 'demo@verdia.test');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [closurePending, setClosurePending] = useState(false);
  const [permanentTermsBlock, setPermanentTermsBlock] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const registrationSuccess = Boolean(location.state?.registrationSuccess);
  const closureRequested = Boolean(location.state?.closureRequested);
  const oauthErrorCode = new URLSearchParams(location.search).get('oauth_error');
  const oauthErrorMessages = {
    not_configured: 'El ingreso con Google o Microsoft todavía no está configurado en el servidor.',
    cancelled: 'Cancelaste el ingreso con el proveedor.',
    account_unavailable: 'Esta cuenta no está disponible. Contacta soporte si necesitas ayuda.',
    temporary_suspension: 'Tu acceso está suspendido durante 24 horas por reincidencia en intentos de acceso administrativo no autorizado.',
    email_exists: 'Ya existe una cuenta con este correo. Ingresa con tu método actual y luego vincula Google o Microsoft desde Perfil → Seguridad.',
    terms_required: 'Para crear una cuenta con Google o Microsoft, completa la aceptación de términos, privacidad y edad.',
    signup_expired: 'El registro venció antes de aceptar los avisos. Inicia sesión con Google o Microsoft para intentarlo de nuevo.',
    login_failed: 'No se pudo validar tu cuenta con el proveedor. Inténtalo de nuevo.',
    start_failed: 'No se pudo iniciar la conexión con el proveedor.',
  };

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setClosurePending(false);
    setPermanentTermsBlock(false);
    setLoading(true);
    try {
      const data = await login(email, password);
      navigate(isAdminRole(data?.user?.rol) ? adminHomePath(data?.user?.rol) : '/inicio');
    } catch (submitError) {
      setError(submitError.message || 'No se pudo iniciar sesión.');
      setClosurePending(submitError.status === 423 && !['PERMANENT_TERMS_BLOCK', 'TEMPORARY_TERMS_SUSPENSION'].includes(submitError.code));
      setPermanentTermsBlock(submitError.code === 'PERMANENT_TERMS_BLOCK');
    } finally {
      setLoading(false);
    }
  }

  async function handlePermanentReport() {
    setError('');
    setReportLoading(true);
    try { await downloadPermanentBanReport(email, password); }
    catch (reportError) { setError(reportError.message || 'No se pudo descargar el reporte.'); }
    finally { setReportLoading(false); }
  }

  async function handleRestore() {
    setError('');
    setLoading(true);
    try {
      await restoreClosedAccount(email, password);
      navigate('/inicio');
    } catch (restoreError) {
      setError(restoreError.message || 'No se pudo restaurar la cuenta.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <div className="auth-logo">
        <Logo />
      </div>

      <form className="auth-card" onSubmit={handleSubmit}>
        <div className="auth-title">
          <h1>Iniciar sesión</h1>
          <p>Ingresa a tu cuenta</p>
        </div>

        <label>
          <Mail size={17} aria-hidden="true" />
          <input
            placeholder="Correo electrónico"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
          />
        </label>

        <label>
          <LockKeyhole size={17} aria-hidden="true" />
          <input
            placeholder="Contraseña"
            type={show ? 'text' : 'password'}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
          />
          <button
            type="button"
            onClick={() => setShow((current) => !current)}
            aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          >
            {show ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </label>

        <div className="auth-row">
          <label className="check">
            <input type="checkbox" defaultChecked />
            <span>Recordarme</span>
          </label>
          <Link to="/recuperar">¿Olvidaste tu contraseña?</Link>
        </div>

        {registrationSuccess && <p className="auth-success" role="status">Registro exitoso. Ya puedes iniciar sesión con tu correo y contraseña.</p>}
        {oauthErrorCode && <p className="auth-error" role="alert">{oauthErrorMessages[oauthErrorCode] || oauthErrorMessages.login_failed}</p>}
        {closureRequested && <p className="auth-success auth-closure-success" role="status">El cierre quedó pendiente. Para restaurar tu cuenta durante los próximos tres meses, inicia sesión con el mismo correo y contraseña que usabas. Verdia te mostrará la opción <strong>Restaurar cuenta y datos</strong>.</p>}
        {error && <p className="auth-error" role="alert">{error}</p>}
        {closurePending && <p className="auth-restore-note">Tu cuenta está en cierre pendiente. Pulsa “Restaurar cuenta y datos” para recuperar tu cuenta y su información. Esta opción estará disponible durante tres meses desde el cierre.</p>}
        {closurePending && <button className="btn btn-secondary auth-submit" type="button" disabled={loading} onClick={handleRestore}>Restaurar cuenta y datos</button>}
        {permanentTermsBlock && <div className="auth-restore-note"><strong>Acceso permanente bloqueado.</strong> Solo puedes descargar el reporte de actividad de los últimos tres meses. La cuenta y sus datos se eliminarán al terminar el plazo de siete días. Si ingresabas con Google o Microsoft, usa ese botón para validar tu identidad y descargar el reporte.</div>}
        {permanentTermsBlock && <button className="btn btn-secondary auth-submit" type="button" disabled={loading || reportLoading} onClick={handlePermanentReport}>{reportLoading ? 'Preparando reporte…' : 'Descargar reporte de actividad'}</button>}

        <button className="btn btn-primary auth-submit" type="submit" disabled={loading}>
          {loading ? 'Ingresando…' : 'Ingresar'}
        </button>

        <SocialAuthButtons />

        <p className="auth-footer">
          ¿Aún no tienes cuenta? <Link to="/registro">Regístrate</Link>
        </p>
      </form>
    </AuthLayout>
  );
}

function AuthLayout({ children }) {
  return (
    <div className="auth-page">
      <div className="auth-ornament">
        <Link to="/" className="auth-home" aria-label="Volver al inicio">
          <span aria-hidden="true">←</span>
          <span>Volver al inicio</span>
        </Link>
        <img className="auth-vine" src={vine} alt="" aria-hidden="true" />
        <div className="leaf-orb" />
        <div className="leaf-copy">
          <h2>Tu dinero,<br />tus decisiones,<br /><span className="accent">más tranquilidad.</span></h2>
          <p>Organiza tus finanzas, entiende tu situación y avanza hacia tus metas, en un solo lugar.</p>
        </div>
      </div>

      <div className="auth-side">{children}</div>
    </div>
  );
}
