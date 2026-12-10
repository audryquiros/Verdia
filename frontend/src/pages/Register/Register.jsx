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
  const [submitted, setSubmitted] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const passwordRequirements = getPasswordRequirements(password);
  const passwordIsStrong = isStrongPassword(password);
  const socialSignupMissing = [
    !termsAccepted && 'acepta los Términos y condiciones',
    !privacyNoticeRead && 'confirma la lectura del Aviso de privacidad',
    !adultConfirmed && 'confirma que tienes 18 años o más',
  ].filter(Boolean);
  const socialSignupReason = socialSignupMissing.length
    ? `Para continuar con Google o Microsoft, ${socialSignupMissing.join('; ')}.`
    : '';
  const navigate = useNavigate();

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitted(true);
    setError('');

    const missing = [];
    if (!name.trim()) missing.push('nombre');
    if (!email.trim()) missing.push('correo electrónico');
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) missing.push('un correo electrónico válido');
    if (!password) missing.push('contraseña');
    else if (!passwordIsStrong) missing.push(`completar la contraseña: ${passwordRequirements.filter((item) => !item.met).map((item) => item.label.toLowerCase()).join(', ')}`);
    if (!confirmPassword) missing.push('confirmación de contraseña');
    else if (password !== confirmPassword) missing.push('confirmar la misma contraseña');
    if (!termsAccepted) missing.push('aceptar los Términos y condiciones');
    if (!privacyNoticeRead) missing.push('confirmar la lectura del Aviso de privacidad');
    if (!adultConfirmed) missing.push('confirmar que tienes 18 años o más');
    if (missing.length) {
      setError(`Revisa lo que falta para crear tu cuenta: ${missing.join('; ')}.`);
      return;
    }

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

      <form className="auth-card auth-register-card" onSubmit={handleSubmit} noValidate>
        <div className="auth-title">
          <h1>Crear cuenta</h1>
          <p>Comienza a organizar tus finanzas</p>
        </div>

        <label>
          <UserRound size={17} aria-hidden="true" />
          <input
            placeholder="Nombre completo"
            value={name}
            onChange={(event) => { setName(event.target.value); if (submitted) setError(''); }}
            autoComplete="name"
            required
            aria-invalid={submitted && !name.trim()}
          />
        </label>
        {submitted && !name.trim() && <p className="register-field-error" role="alert">Escribe tu nombre completo.</p>}

        <label>
          <Mail size={17} aria-hidden="true" />
          <input
            placeholder="Correo electrónico"
            type="email"
            value={email}
            onChange={(event) => { setEmail(event.target.value); if (submitted) setError(''); }}
            autoComplete="email"
            required
            aria-invalid={submitted && (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))}
          />
        </label>
        {submitted && (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) && <p className="register-field-error" role="alert">{email.trim() ? 'Escribe un correo electrónico válido.' : 'Escribe tu correo electrónico.'}</p>}

        <label>
          <LockKeyhole size={17} aria-hidden="true" />
          <input
            placeholder="Contraseña"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(event) => { setPassword(event.target.value); if (submitted) setError(''); }}
            autoComplete="new-password"
            minLength={12}
            aria-describedby="register-password-rules"
            required
            aria-invalid={submitted && (!password || !passwordIsStrong)}
          />
          <button
            type="button"
            onClick={() => setShowPassword((current) => !current)}
            aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          >
            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </label>
        {submitted && (!password || !passwordIsStrong) && <p className="register-field-error" role="alert">{password ? `A la contraseña le falta: ${passwordRequirements.filter((item) => !item.met).map((item) => item.label.toLowerCase()).join(', ')}.` : 'Crea una contraseña.'}</p>}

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
            onChange={(event) => { setConfirmPassword(event.target.value); if (submitted) setError(''); }}
            autoComplete="new-password"
            required
            aria-invalid={submitted && (!confirmPassword || password !== confirmPassword)}
          />
          <button
            type="button"
            onClick={() => setShowConfirmPassword((current) => !current)}
            aria-label={showConfirmPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          >
            {showConfirmPassword ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </label>
        {submitted && (!confirmPassword || password !== confirmPassword) && <p className="register-field-error" role="alert">{confirmPassword ? 'Las contraseñas no coinciden.' : 'Confirma tu contraseña.'}</p>}

        {error && <p className="auth-error" role="alert">{error}</p>}

        <div className={`register-terms-consent ${termsAccepted ? 'is-accepted' : ''} ${submitted && !termsAccepted ? 'needs-attention' : ''}`}>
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
        {submitted && !termsAccepted && <p className="register-field-error" role="alert">Lee y acepta los Términos y condiciones.</p>}
        <label className={`register-age-confirm ${submitted && !privacyNoticeRead ? 'needs-attention' : ''}`}>
          <input type="checkbox" checked={privacyNoticeRead} onChange={(event) => { setPrivacyNoticeRead(event.target.checked); if (submitted) setError(''); }} aria-invalid={submitted && !privacyNoticeRead} />
          <span>Leí el <Link to="/privacidad" target="_blank" rel="noreferrer">Aviso de privacidad</Link>.</span>
        </label>
        {submitted && !privacyNoticeRead && <p className="register-field-error" role="alert">Confirma que leíste el Aviso de privacidad.</p>}

        <label className={`register-age-confirm ${submitted && !adultConfirmed ? 'needs-attention' : ''}`}>
          <input type="checkbox" checked={adultConfirmed} onChange={(event) => { setAdultConfirmed(event.target.checked); if (submitted) setError(''); }} aria-invalid={submitted && !adultConfirmed} />
          <span>Confirmo que tengo 18 años o más.</span>
        </label>
        {submitted && !adultConfirmed && <p className="register-field-error" role="alert">Confirma que tienes 18 años o más.</p>}

        <button className="btn btn-primary auth-submit" type="submit" disabled={loading}>
          {loading ? 'Creando cuenta…' : 'Registrarme'}
        </button>

        <SocialAuthButtons disabled={Boolean(socialSignupReason)} disabledReason={socialSignupReason} termsVersion={termsAccepted ? TERMS_VERSION : undefined} adultConfirmed={adultConfirmed} privacyNoticeVersion={privacyNoticeRead ? PRIVACY_NOTICE_VERSION : undefined} />

        <p className="auth-footer">
          ¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link>
        </p>
      </form>
      {termsOpen && <TermsModal onClose={() => setTermsOpen(false)} onAccept={() => { setTermsAccepted(true); if (submitted) setError(''); }} />}
    </AuthLayout>
  );
}
