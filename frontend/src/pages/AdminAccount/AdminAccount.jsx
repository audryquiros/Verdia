import { useEffect, useMemo, useState } from 'react';
import { Check, KeyRound, Link2, LockKeyhole, Pencil, Save, ShieldCheck, Unlink, UserRound, X } from 'lucide-react';
import { beginOAuthLink, changeAccountPassword, getOAuthIdentities, getSession, unlinkOAuthProvider, updateAccountProfile } from '../../services/auth.js';
import './AdminAccount.css';

const sections = [
  { id: 'profile', label: 'Información personal', icon: UserRound },
  { id: 'security', label: 'Seguridad', icon: ShieldCheck },
];

export default function AdminAccount() {
  const sessionUser = getSession()?.user || {};
  const [account, setAccount] = useState(sessionUser);
  const [section, setSection] = useState('profile');
  const [profile, setProfile] = useState({ nombre: account.nombre || '', apellido: account.apellido || '' });
  const [editingProfile, setEditingProfile] = useState(false);
  const [password, setPassword] = useState({ current: '', next: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [oauthIdentities, setOauthIdentities] = useState([]);
  const [oauthIdentitiesLoading, setOauthIdentitiesLoading] = useState(false);
  const [oauthLinkBusy, setOauthLinkBusy] = useState('');
  const [oauthLinkError, setOauthLinkError] = useState('');
  const [oauthLinkNotice, setOauthLinkNotice] = useState('');
  const displayName = [account.nombre, account.apellido].filter(Boolean).join(' ') || 'Equipo Verdia';
  const initials = useMemo(() => displayName.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase(), [displayName]);
  const ActiveIcon = sections.find((item) => item.id === section)?.icon || UserRound;

  useEffect(() => {
    if (section !== 'security') return undefined;
    let active = true;
    setOauthIdentitiesLoading(true);
    setOauthLinkError('');
    getOAuthIdentities()
      .then(({ identities = [] }) => { if (active) setOauthIdentities(identities); })
      .catch((reason) => { if (active) setOauthLinkError(reason.message || 'No se pudieron consultar tus accesos vinculados.'); })
      .finally(() => { if (active) setOauthIdentitiesLoading(false); });
    return () => { active = false; };
  }, [section]);

  function clearMessages() { setNotice(''); setError(''); }

  async function linkOAuthLogin(provider) {
    setOauthLinkBusy(provider);
    setOauthLinkError('');
    setOauthLinkNotice('');
    try { await beginOAuthLink(provider); }
    catch (reason) {
      setOauthLinkError(reason.message || 'No se pudo iniciar la vinculación.');
      setOauthLinkBusy('');
    }
  }

  async function unlinkOAuthLogin(provider) {
    const label = provider === 'microsoft' ? 'Microsoft' : 'Google';
    setOauthLinkBusy(provider);
    setOauthLinkError('');
    setOauthLinkNotice('');
    try {
      await unlinkOAuthProvider(provider);
      setOauthIdentities((current) => current.filter((identity) => identity.provider !== provider));
      setOauthLinkNotice(`${label} se desvinculó de tu cuenta.`);
    } catch (reason) {
      setOauthLinkError(reason.message || `No se pudo desvincular ${label}.`);
    } finally { setOauthLinkBusy(''); }
  }

  async function saveProfile(event) {
    event.preventDefault();
    clearMessages();
    setBusy(true);
    try {
      const saved = await updateAccountProfile(profile);
      setAccount((current) => ({ ...current, ...saved }));
      setProfile({ nombre: saved.nombre || '', apellido: saved.apellido || '' });
      setEditingProfile(false);
      setNotice('Tu información se guardó correctamente.');
    } catch (reason) {
      setError(reason.message || 'No se pudo guardar tu información.');
    } finally { setBusy(false); }
  }

  async function savePassword(event) {
    event.preventDefault();
    clearMessages();
    if (password.next !== password.confirm) {
      setError('La nueva contraseña y su confirmación no coinciden.');
      return;
    }
    setBusy(true);
    try {
      const result = await changeAccountPassword(password.current, password.next);
      setPassword({ current: '', next: '', confirm: '' });
      setNotice(result.message || 'Tu contraseña se actualizó.');
    } catch (reason) {
      setError(reason.message || 'No se pudo cambiar la contraseña.');
    } finally { setBusy(false); }
  }

  return <div className="admin-simple-page admin-account-page">
    <main className="admin-account-content">
      <section className={`admin-account-card admin-account-card-${section}`}>
        <header className="admin-account-card-heading">
          <span className="admin-account-heading-icon"><ActiveIcon size={21}/></span>
          <div>
            <h2>{sections.find((item) => item.id === section)?.label}</h2>
            <p>{section === 'profile' ? 'Consulta y actualiza la información de tu cuenta administrativa.' : 'Administra las credenciales de acceso al CRM.'}</p>
          </div>
        </header>

        {section === 'profile' && <>
          <div className="admin-account-information-grid">
            <div className="admin-account-photo-column">
              <div className="admin-account-avatar" aria-label={`Iniciales de ${displayName}`}>{initials}</div>
              <span>Cuenta administrativa</span>
            </div>
            <form className="admin-account-profile-form" onSubmit={saveProfile}>
              <div className="admin-account-fields">
                <label><span>Nombre</span><input value={profile.nombre} disabled={!editingProfile} required maxLength={120} onChange={(event) => setProfile((current) => ({ ...current, nombre: event.target.value }))}/></label>
                <label><span>Apellido</span><input value={profile.apellido} disabled={!editingProfile} maxLength={120} onChange={(event) => setProfile((current) => ({ ...current, apellido: event.target.value }))}/></label>
                <div className="admin-account-field"><span>Correo electrónico</span><div className="admin-account-readonly-field">{account.email || 'No disponible'}</div><small>El correo se administra desde el proveedor de acceso.</small></div>
              </div>
              <Feedback notice={notice} error={error}/>
              <div className="admin-account-actions">
                {editingProfile ? <>
                  <button className="admin-account-secondary" type="button" onClick={() => { setProfile({ nombre: account.nombre || '', apellido: account.apellido || '' }); setEditingProfile(false); clearMessages(); }}><X size={15}/>Cancelar</button>
                  <button className="admin-account-primary" type="submit" disabled={busy || !profile.nombre.trim()}>{busy ? 'Guardando…' : <><Save size={15}/>Guardar cambios</>}</button>
                </> : <button className="admin-account-primary" type="button" onClick={() => { clearMessages(); setEditingProfile(true); }}><Pencil size={15}/>Editar información</button>}
              </div>
            </form>
          </div>
          <div className="admin-account-privacy-banner">
            <span><ShieldCheck size={20}/></span>
            <div><strong>Cuenta de equipo</strong><p>Esta ficha contiene únicamente la información necesaria para identificar tu acceso administrativo.</p></div>
          </div>
        </>}

        {section === 'security' && <div className="admin-account-security-content">
          <div className="admin-account-security-banner"><span><LockKeyhole size={27}/></span><div><strong>Protege tu acceso al CRM</strong><p>Usa una contraseña exclusiva para Verdia y actualízala si crees que alguien más pudo conocerla.</p></div></div>
          <section className="admin-account-login-methods" aria-labelledby="admin-account-login-title">
            <div className="admin-account-login-heading"><span><Link2 size={19}/></span><div><h3 id="admin-account-login-title">Métodos para iniciar sesión</h3><p>Vincula Google o Microsoft para acceder a tu cuenta administrativa.</p></div></div>
            <div className="admin-account-login-list">
              {['google', 'microsoft'].map((provider) => {
                const identity = oauthIdentities.find((item) => item.provider === provider);
                const label = provider === 'google' ? 'Google' : 'Microsoft';
                return <div className="admin-account-login-row" key={provider}>
                  <span className={`admin-account-provider-mark admin-account-provider-${provider}`}>{provider === 'google' ? 'G' : <MicrosoftMark/>}</span>
                  <div className="admin-account-login-copy"><strong>{label}</strong><small>{oauthIdentitiesLoading ? 'Consultando estado…' : identity ? identity.email : 'Todavía no vinculado'}</small></div>
                  {identity
                    ? <button type="button" className="admin-account-login-button unlink" disabled={oauthIdentitiesLoading || Boolean(oauthLinkBusy)} onClick={() => unlinkOAuthLogin(provider)}><Unlink size={14}/>{oauthLinkBusy === provider ? 'Desvinculando…' : 'Desvincular'}</button>
                    : <button type="button" className="admin-account-login-button" disabled={oauthIdentitiesLoading || Boolean(oauthLinkBusy)} onClick={() => linkOAuthLogin(provider)}>{oauthLinkBusy === provider ? 'Abriendo…' : `Vincular ${label}`}</button>}
                </div>;
              })}
            </div>
            <p className="admin-account-login-help">El correo de Google o Microsoft debe coincidir con el correo de tu cuenta Verdia ({account.email || 'no disponible'}). Esta validación aplica al acceso; Gmail u Outlook conectados para analizar remitentes pueden usar otra dirección.</p>
            {oauthLinkError && <p className="admin-account-feedback error" role="alert">{oauthLinkError}</p>}
            {oauthLinkNotice && <p className="admin-account-feedback" role="status"><Check size={15}/>{oauthLinkNotice}</p>}
          </section>
          <div className="admin-account-security-grid">
            <article><span><KeyRound size={20}/></span><div><h3>Credenciales personales</h3><p>Tu contraseña es privada. El equipo de soporte nunca debe solicitarla.</p></div></article>
            <article><span><ShieldCheck size={20}/></span><div><h3>Actividad administrativa</h3><p>Los cambios de acceso y las acciones administrativas quedan registrados en Auditoría.</p></div></article>
          </div>
          <form className="admin-account-password-form" onSubmit={savePassword}>
            <div><h3>Cambiar contraseña</h3><p>Usa 12 caracteres o más, con mayúscula, minúscula, número y carácter especial.</p></div>
            <label>Contraseña actual<input type="password" autoComplete="current-password" required value={password.current} onChange={(event) => setPassword((current) => ({ ...current, current: event.target.value }))}/></label>
            <div className="admin-account-password-fields">
              <label>Nueva contraseña<input type="password" autoComplete="new-password" minLength={12} required value={password.next} onChange={(event) => setPassword((current) => ({ ...current, next: event.target.value }))}/></label>
              <label>Confirmar contraseña<input type="password" autoComplete="new-password" minLength={12} required value={password.confirm} onChange={(event) => setPassword((current) => ({ ...current, confirm: event.target.value }))}/></label>
            </div>
            <Feedback notice={notice} error={error}/>
            <div className="admin-account-actions"><button className="admin-account-primary" type="submit" disabled={busy}>{busy ? 'Actualizando…' : <><KeyRound size={15}/>Actualizar contraseña</>}</button></div>
          </form>
        </div>}
      </section>
    </main>

    <nav className="admin-account-rail" aria-label="Secciones de mi cuenta">
      {sections.map(({ id, label, icon: Icon }) => <button key={id} type="button" className={`admin-account-rail-tab ${section === id ? 'active' : ''}`} onClick={() => { setSection(id); clearMessages(); }} aria-label={label} aria-current={section === id ? 'page' : undefined}>
        <span className="admin-account-rail-icon"><Icon size={20}/></span><span className="admin-account-rail-label">{label}</span>
      </button>)}
    </nav>
  </div>;
}

function MicrosoftMark() {
  return <span className="admin-account-microsoft-mark" aria-label="Microsoft"><i/><i/><i/><i/></span>;
}

function Feedback({ notice, error }) {
  if (error) return <p className="admin-account-feedback error" role="alert">{error}</p>;
  if (notice) return <p className="admin-account-feedback" role="status"><Check size={15}/>{notice}</p>;
  return null;
}
