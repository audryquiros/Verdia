import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, Circle, Eye, EyeOff, FileText, LockKeyhole, Mail, UserRound } from 'lucide-react';
import { useState } from 'react';
import Logo from '../../components/Logo/Logo.jsx';
import AuthLayout from '../../components/AuthLayout/AuthLayout.jsx';
import SocialAuthButtons from '../../components/SocialAuthButtons/SocialAuthButtons.jsx';
import TermsModal, { TERMS_VERSION } from '../../components/TermsModal/TermsModal.jsx';
import { register } from '../../services/auth.js';
import { getPasswordRequirements, isStrongPassword } from '../../utils/passwordPolicy.js';
import { PRIVACY_NOTICE_VERSION } from '../../config/legalPrivacy.js';
import '../Login/Auth.css';

export default function Register() {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [adultConfirmed, setAdultConfirmed] = useState(false);
  const [privacyNoticeRead, setPrivacyNoticeRead] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const passwordRequirements = getPasswordRequirements(password);
  const passwordIsStrong = isStrongPassword(password);
  const navigate = useNavigate();

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    if (!termsAccepted) {
      setError('Lee y acepta los Términos y condiciones antes de crear tu cuenta.');
      return;
    }
    if (!adultConfirmed) {
      setError('Debes confirmar que tienes 18 años o más para crear una cuenta.');
      return;
    }
    if (!privacyNoticeRead) {
      setError('Confirma que leíste el Aviso de privacidad antes de crear tu cuenta.');
      return;
    }

    if (!passwordIsStrong) {
      setError('La contraseña debe cumplir todos los requisitos indicados.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    const [nombre, ...apellidoParts] = name.trim().split(/\s+/);
    setLoading(true);
    try {
      await register({ email, password, nombre, apellido: apellidoParts.join(' '), termsAccepted: true, termsVersion: TERMS_VERSION, privacyNoticeVersion: PRIVACY_NOTICE_VERSION, adultConfirmed });
      navigate('/login', { replace: true, state: { registrationSuccess: true } });
    } catch (submitError) {
      setError(submitError.message || 'No se pudo crear la cuenta.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      copy={{
        title: <>Comienza a<br />organizarte.</>,
        description: 'Tu información financiera, clara y bajo tu control.',
      }}
    >
      <div className="auth-logo">
        <Logo />
      </div>

      <form className="auth-card auth-register-card" onSubmit={handleSubmit}>
        <div className="auth-title">
          <h1>Crear cuenta</h1>
          <p>Comienza a organizar tus finanzas</p>
        </div>

        <label>
          <UserRound size={17} aria-hidden="true" />
          <input
            placeholder="Nombre completo"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="name"
            required
          />
        </label>

        <label>
          <Mail size={17} aria-hidden="true" />
          <input
            placeholder="Correo electrónico"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            required
          />
        </label>

        <label>
          <LockKeyhole size={17} aria-hidden="true" />
          <input
            placeholder="Contraseña"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            minLength={12}
            aria-describedby="register-password-rules"
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword((current) => !current)}
            aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          >
            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </label>

        <ul className="register-password-rules" id="register-password-rules" aria-label="Requisitos de la contraseña">
          {passwordRequirements.map((requirement) => (
            <li key={requirement.id} className={requirement.met ? 'is-met' : ''}>
              {requirement.met ? <CheckCircle2 size={13} aria-hidden="true" /> : <Circle size={13} aria-hidden="true" />}
              <span>{requirement.label}</span>
            </li>
          ))}
        </ul>

        <label>
          <LockKeyhole size={17} aria-hidden="true" />
          <input
            placeholder="Confirmar contraseña"
            type={showConfirmPassword ? 'text' : 'password'}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            autoComplete="new-password"
            required
          />
          <button
            type="button"
            onClick={() => setShowConfirmPassword((current) => !current)}
            aria-label={showConfirmPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          >
            {showConfirmPassword ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </label>

        {error && <p className="auth-error" role="alert">{error}</p>}

        <div className={`register-terms-consent ${termsAccepted ? 'is-accepted' : ''}`}>
          <span className="register-terms-icon" aria-hidden="true">
            {termsAccepted ? <CheckCircle2 size={19} /> : <FileText size={19} />}
          </span>
          <div className="register-terms-copy">
            <strong>{termsAccepted ? 'Términos aceptados' : 'Antes de crear tu cuenta'}</strong>
            <p>{termsAccepted ? 'Puedes volver a leerlos cuando quieras.' : 'Lee y acepta los términos para habilitar el registro.'}</p>
          </div>
          <button type="button" className="register-terms-link" onClick={() => setTermsOpen(true)}>
            {termsAccepted ? 'Leer de nuevo' : 'Leer términos'}
          </button>
        </div>
        <label className="register-age-confirm">
          <input type="checkbox" checked={privacyNoticeRead} onChange={(event) => setPrivacyNoticeRead(event.target.checked)} />
          <span>Leí el <Link to="/privacidad" target="_blank" rel="noreferrer">Aviso de privacidad</Link>.</span>
        </label>

        <label className="register-age-confirm">
          <input type="checkbox" checked={adultConfirmed} onChange={(event) => setAdultConfirmed(event.target.checked)} />
          <span>Confirmo que tengo 18 años o más.</span>
        </label>

        <button className="btn btn-primary auth-submit" type="submit" disabled={loading || !termsAccepted || !adultConfirmed || !privacyNoticeRead || !passwordIsStrong}>
          {loading ? 'Creando cuenta…' : 'Registrarme'}
        </button>

        <SocialAuthButtons disabled={!termsAccepted || !adultConfirmed || !privacyNoticeRead} termsVersion={termsAccepted ? TERMS_VERSION : undefined} adultConfirmed={adultConfirmed} privacyNoticeVersion={privacyNoticeRead ? PRIVACY_NOTICE_VERSION : undefined} />

        <p className="auth-footer">
          ¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link>
        </p>
      </form>
      {termsOpen && <TermsModal onClose={() => setTermsOpen(false)} onAccept={() => setTermsAccepted(true)} />}
    </AuthLayout>
  );
}
