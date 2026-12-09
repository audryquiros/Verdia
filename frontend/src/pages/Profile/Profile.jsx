import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Bell, Camera, Check, KeyRound, LockKeyhole, Mail, Pencil, Save, X, Download, FileText, FileCode2, Unlink,
  ShieldCheck, UserRound, CalendarDays, Wallet, Info, SlidersHorizontal, BellRing, ArrowRight, Link2,
} from 'lucide-react';
import PageHeader from '../../components/PageHeader/PageHeader.jsx';
import { disconnectMail, getMailAuthorizationUrl, getMailConnections, processBankMessagesNow, saveMailSenders } from '../../services/mail.js';
import { beginOAuthLink, changeAccountPassword, downloadClosureReport, endSession, getAccountPreferences, getClosureReportData, getOAuthIdentities, getSession, requestAccountClosure, unlinkOAuthProvider, updateAccountPreferences, updateAccountProfile } from '../../services/auth.js';
import { readSettingsPreferences, saveSettingsPreferences } from '../../utils/settingsPreferences.js';
import { renderClosureReportPdf } from './closureReportExport.js';
import './Profile.css';

const tabs = [
  { id: 'information', label: 'Información personal', icon: UserRound },
  { id: 'emails', label: 'Correos conectados', icon: Mail },
  { id: 'security', label: 'Seguridad', icon: ShieldCheck },
  { id: 'notifications', label: 'Notificaciones', icon: Bell },
];

const notificationOptions = [
  { id: 'commitments', title: 'Recordatorios de compromisos', description: 'Avisos de vencimiento de deudas registradas.', icon: CalendarDays, defaultValue: true },
  { id: 'goals', title: 'Metas de ahorro', description: 'Avisos al alcanzar 50 %, 75 % o completar una meta.', icon: Wallet, defaultValue: true },
  { id: 'services', title: 'Pagos de servicios', description: 'Avisos antes del vencimiento de servicios registrados.', icon: BellRing, defaultValue: true },
  { id: 'monthlyReport', title: 'Resumen mensual por correo', description: 'Recibe una vez al mes un enlace privado para consultar tus reportes en Verdia.', icon: Mail, defaultValue: false },
];

function readNotificationPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem('verdia_profile_notifications') || '{}');
    return Object.fromEntries(notificationOptions.map((option) => [option.id, saved[option.id] ?? option.defaultValue]));
  } catch {
    return Object.fromEntries(notificationOptions.map((option) => [option.id, option.defaultValue]));
  }
}

export default function Profile() {
  const session = getSession();
  const user = session?.user || {};
  const [profileUser, setProfileUser] = useState(user);
  const profilePhotoUrl = typeof profileUser.foto_url === 'string' ? profileUser.foto_url.trim() || null : null;
  const initialName = [profileUser.nombre, profileUser.apellido].filter(Boolean).join(' ') || 'Usuario Verdia';
  const initials = useMemo(() => initialName.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase(), [initialName]);
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(() => searchParams.get('section') === 'emails' ? 'emails' : 'information');
  const [notifications, setNotifications] = useState(readNotificationPreferences);
  const [preferences, setPreferences] = useState(readSettingsPreferences);
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileDraft, setProfileDraft] = useState({ nombre: user.nombre || '', apellido: user.apellido || '' });
  const [profileSaving, setProfileSaving] = useState(false);
  const [passwordDraft, setPasswordDraft] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [oauthIdentities, setOauthIdentities] = useState([]);
  const [oauthIdentitiesLoading, setOauthIdentitiesLoading] = useState(false);
  const [oauthLinkBusy, setOauthLinkBusy] = useState('');
  const [oauthLinkError, setOauthLinkError] = useState('');
  const [oauthLinkNotice, setOauthLinkNotice] = useState('');
  const [emailConnection, setEmailConnection] = useState(null);
  const [emailConnections, setEmailConnections] = useState([]);
  const [emailProvider, setEmailProvider] = useState('google');
  const [emailConnectionsLoading, setEmailConnectionsLoading] = useState(false);
  const [emailConnectionError, setEmailConnectionError] = useState('');
  const [emailSendersDraft, setEmailSendersDraft] = useState('');
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailDisconnectConfirm, setEmailDisconnectConfirm] = useState(false);
  const [emailModalNotice, setEmailModalNotice] = useState('');
  const [emailProposalCount, setEmailProposalCount] = useState(0);
  const [emailBusy, setEmailBusy] = useState(false);
  const [closureStage, setClosureStage] = useState(null);
  const [closureConfirmation, setClosureConfirmation] = useState('');
  const [closureBusy, setClosureBusy] = useState(false);
  const [closureError, setClosureError] = useState('');
  const [reportBusy, setReportBusy] = useState(false);
  const closureDialogRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (searchParams.get('section') === 'emails') setActiveTab('emails');
    if (searchParams.get('section') === 'security') setActiveTab('security');
    const result = searchParams.get('mail');
    const linkedProvider = searchParams.get('oauth_link');
    const linkError = searchParams.get('oauth_link_error');
    if (result) {
      setActiveTab('emails');
      setEmailModalOpen(true);
      const provider = searchParams.get('provider') === 'outlook' ? 'outlook' : 'google';
      setEmailProvider(provider);
      if (result === 'connected') setEmailModalNotice(`${provider === 'outlook' ? 'Outlook' : 'Gmail'} quedó vinculado. Autoriza los remitentes bancarios que quieras revisar.`);
      else setEmailConnectionError(searchParams.get('message') || `No se pudo vincular ${provider === 'outlook' ? 'Outlook' : 'Gmail'}.`);
    }
    if (linkedProvider) {
      setActiveTab('security');
      setOauthLinkNotice(`${linkedProvider === 'microsoft' ? 'Microsoft' : 'Google'} quedó vinculado para iniciar sesión.`);
    }
    if (linkError) {
      setActiveTab('security');
      const messages = {
        cancelled: 'Cancelaste la vinculación. No se hicieron cambios.',
        already_linked: 'Ese acceso de Google o Microsoft ya está vinculado a otra cuenta de Verdia o ya tienes otro acceso del mismo proveedor.',
        account_unavailable: 'No se pudo vincular porque esta cuenta de Verdia no está disponible.',
      };
      setOauthLinkError(messages[linkError] || 'No se pudo vincular el acceso. Inténtalo de nuevo.');
    }
    if (result || linkedProvider || linkError) setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (activeTab !== 'security') return undefined;
    let active = true;
    setOauthIdentitiesLoading(true);
    setOauthLinkError('');
    getOAuthIdentities().then(({ identities = [] }) => { if (active) setOauthIdentities(identities); })
      .catch((error) => { if (active) setOauthLinkError(error.message || 'No se pudieron consultar tus accesos vinculados.'); })
      .finally(() => { if (active) setOauthIdentitiesLoading(false); });
    return () => { active = false; };
  }, [activeTab]);

  useEffect(() => {
    if (!closureStage) return undefined;
    const priorOverflow = document.body.style.overflow;
    const priorFocus = document.activeElement;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => closureDialogRef.current?.querySelector('button, input')?.focus(), 0);
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !closureBusy && !reportBusy) setClosureStage(null);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = priorOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      priorFocus?.focus?.();
    };
  }, [closureStage, closureBusy, reportBusy]);

  useEffect(() => {
    if (!emailModalOpen) return undefined;
    const priorOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event) => { if (event.key === 'Escape' && !emailBusy) { if (emailDisconnectConfirm) setEmailDisconnectConfirm(false); else setEmailModalOpen(false); } };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = priorOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [emailModalOpen, emailBusy, emailDisconnectConfirm]);

  useEffect(() => {
    let active = true;
    getAccountPreferences().then(async ({ preferences: stored, initialized }) => {
      if (!active) return;
      let next = stored;
      if (!initialized) {
        const local = readSettingsPreferences();
        next = { ...local, notifications: readNotificationPreferences() };
        await updateAccountPreferences(next);
      }
      if (!active) return;
      setPreferences(next);
      setNotifications(next.notifications);
      saveSettingsPreferences(next);
    }).catch((error) => {
      if (active) {
        setNotice(error.message || 'No se pudieron cargar las preferencias de la cuenta.');
      }
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (activeTab !== 'emails') return undefined;
    let active = true;
    setEmailConnectionsLoading(true);
    getMailConnections().then(({ connections = [] }) => {
      if (active) {
        setEmailConnections(connections);
        const callbackProvider = searchParams.get('provider');
        const connection = connections.find((item) => item.provider === callbackProvider) || connections[0] || null;
        setEmailConnection(connection);
        if (connection) setEmailProvider(connection.provider);
        setEmailSendersDraft((connection?.allowedSenders || []).join('\n'));
      }
    }).catch((error) => {
      if (active) setEmailConnectionError(error.message || 'No se pudo consultar el correo vinculado.');
    }).finally(() => { if (active) setEmailConnectionsLoading(false); });
    return () => { active = false; };
  }, [activeTab]);

  async function connectMail(provider = emailProvider) {
    setEmailProvider(provider);
    setEmailBusy(true); setEmailConnectionError(''); setEmailModalNotice('');
    try {
      const { url } = await getMailAuthorizationUrl(provider);
      window.location.assign(url);
    } catch (error) { setEmailConnectionError(error.message || 'No se pudo iniciar la vinculación de Gmail.'); setEmailBusy(false); }
  }

  async function saveEmailSenders() {
    setEmailBusy(true); setEmailConnectionError(''); setEmailModalNotice('');
    try {
      const senders = emailSendersDraft.split(/[\n,;]+/).map((sender) => sender.trim()).filter(Boolean);
      const result = await saveMailSenders(emailProvider, senders);
      setEmailConnection((current) => current ? { ...current, allowedSenders: result.allowedSenders } : current);
      setEmailConnections((current) => current.map((item) => item.provider === emailProvider ? { ...item, allowedSenders: result.allowedSenders } : item));
      setEmailModalNotice('Remitentes guardados. Vera revisará automáticamente cada 15 minutos, hasta 10 avisos por ciclo y 30 al día.');
    } catch (error) { setEmailConnectionError(error.message || 'No se pudieron guardar los remitentes.'); }
    finally { setEmailBusy(false); }
  }

  async function processEmailNow() {
    setEmailBusy(true); setEmailConnectionError(''); setEmailProposalCount(0); setEmailModalNotice('Revisando los avisos…');
    try {
      const result = await processBankMessagesNow(emailProvider);
      setEmailProposalCount(result.proposals || 0);
      if (result.failed && !result.processed) { setEmailModalNotice(''); setEmailConnectionError(result.error || 'No se pudieron analizar los avisos.'); }
      else if (!result.found) setEmailModalNotice('No encontré avisos nuevos de esos remitentes en Recibidos durante los últimos 30 días.');
      else setEmailModalNotice(`Revisé ${result.processed} aviso(s) y preparé ${result.proposals} propuesta(s).${result.proposals ? ' Puedes revisarlas en Vera → Propuestas.' : ' No encontré movimientos suficientemente claros para proponer.'}`);
      if (result.proposals) window.dispatchEvent(new CustomEvent('verdia:vera-proposals-updated'));
    } catch (error) { setEmailModalNotice(''); setEmailConnectionError(error.message || 'No se pudieron revisar los avisos.'); }
    finally { setEmailBusy(false); }
  }

  async function disconnectConnectedMail() {
    const providerName = emailProvider === 'outlook' ? 'Outlook' : 'Gmail';
    setEmailBusy(true); setEmailConnectionError(''); setEmailModalNotice('');
    try {
      await disconnectMail(emailProvider);
      const remaining = emailConnections.filter((item) => item.provider !== emailProvider);
      setEmailConnections(remaining);
      setEmailConnection(remaining[0] || null);
      if (remaining[0]) setEmailProvider(remaining[0].provider);
      setEmailSendersDraft((remaining[0]?.allowedSenders || []).join('\n'));
      setEmailDisconnectConfirm(false);
      setEmailModalNotice(`${providerName} quedó desconectado.`);
    } catch (error) { setEmailConnectionError(error.message || 'No se pudo desconectar Gmail.'); }
    finally { setEmailBusy(false); }
  }

  const changeNotification = (id) => {
    setNotifications((current) => ({ ...current, [id]: !current[id] }));
    setNotice('');
  };

  const saveNotifications = async () => {
    setNotice('Guardando preferencias…');
    try {
      const saved = await updateAccountPreferences({ notifications });
      setPreferences(saved);
      localStorage.setItem('verdia_profile_notifications', JSON.stringify(saved.notifications));
      saveSettingsPreferences({ ...preferences, notifications: saved.notifications });
      window.dispatchEvent(new Event('verdia:preferences-updated'));
      setNotice('Preferencias guardadas en tu cuenta.');
    } catch (error) { setNotice(error.message || 'No se pudieron guardar las preferencias.'); }
  };

  async function handleProfileSave(event) {
    event.preventDefault();
    setProfileSaving(true);
    setNotice('');
    try {
      const savedUser = await updateAccountProfile(profileDraft);
      setProfileUser((current) => ({ ...current, ...savedUser }));
      setProfileDraft({ nombre: savedUser.nombre || '', apellido: savedUser.apellido || '' });
      setEditingProfile(false);
      setNotice('Tu información personal se actualizó.');
    } catch (error) { setNotice(error.message || 'No se pudo actualizar tu información.'); }
    finally { setProfileSaving(false); }
  }

  async function handlePasswordChange(event) {
    event.preventDefault();
    if (passwordDraft.newPassword !== passwordDraft.confirmPassword) {
      setNotice('Las contraseñas nuevas no coinciden.');
      return;
    }
    setPasswordSaving(true);
    setNotice('');
    try {
      const result = await changeAccountPassword(passwordDraft.currentPassword, passwordDraft.newPassword);
      setPasswordDraft({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setNotice(result.message || 'Tu contraseña se actualizó.');
    } catch (error) { setNotice(error.message || 'No se pudo cambiar la contraseña.'); }
    finally { setPasswordSaving(false); }
  }

  async function linkOAuthProvider(provider) {
    setOauthLinkBusy(provider);
    setOauthLinkError('');
    setOauthLinkNotice('');
    try { await beginOAuthLink(provider); }
    catch (error) { setOauthLinkError(error.message || 'No se pudo iniciar la vinculación.'); setOauthLinkBusy(''); }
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
    } catch (error) {
      setOauthLinkError(error.message || `No se pudo desvincular ${label}.`);
    } finally {
      setOauthLinkBusy('');
    }
  }

  const emailVerified = Boolean(profileUser.email_verificado_at);

  async function handleDownloadClosureReport(format) {
    setClosureError('');
    setReportBusy(true);
    let printWindow = null;
    try {
      if (format === 'pdf') {
        printWindow = window.open('', '_blank');
        if (!printWindow) throw new Error('Permite las ventanas emergentes para preparar el PDF.');
        const report = await getClosureReportData();
        renderClosureReportPdf(report, printWindow);
      } else {
        await downloadClosureReport(format);
      }
      setClosureStage('confirm');
    } catch (error) {
      printWindow?.close();
      setClosureError(error.message || 'No se pudo descargar el reporte.');
    } finally {
      setReportBusy(false);
    }
  }

  async function handleAccountClosure(event) {
    event.preventDefault();
    if (closureConfirmation !== 'CERRAR CUENTA') return;
    setClosureBusy(true);
    setClosureError('');
    try {
      await requestAccountClosure(closureConfirmation);
      Object.keys(localStorage).filter((key) => key.startsWith('verdia.frontend.finance') || key === 'verdia_profile_notifications' || key === 'verdia_settings_preferences' || key === `verdia_notifications_read.${profileUser.id}` || key === `verdia_notification_browser_sent.${profileUser.id}`).forEach((key) => localStorage.removeItem(key));
      endSession();
      navigate('/login', { replace: true, state: { closureRequested: true, closureEmail: profileUser.email } });
    } catch (error) {
      setClosureError(error.message || 'No se pudo solicitar el cierre de la cuenta.');
    } finally {
      setClosureBusy(false);
    }
  }

  return (
    <div className="profile-page">
      <div className="profile-fireflies" aria-hidden="true">
        <span /><span /><span /><span /><span /><span /><span /><span />
      </div>
      <PageHeader />
      <main className="profile-content">
        <section className={`profile-card profile-card-${activeTab}`}>
          <header className="profile-card-heading">
            <span className="profile-heading-icon">{activeTab === 'information' ? <UserRound size={21} /> : activeTab === 'emails' ? <Mail size={21} /> : activeTab === 'security' ? <ShieldCheck size={21} /> : <Bell size={21} />}</span>
            <div>
              <h2>{tabs.find((tab) => tab.id === activeTab)?.label}</h2>
              <p>{tabDescription(activeTab)}</p>
            </div>
          </header>

          {activeTab === 'information' && (
            <>
              <div className="profile-information-grid">
                <div className="profile-photo-column">
                  <div className="profile-photo">
                    {profilePhotoUrl ? <img src={profilePhotoUrl} alt="Foto de perfil" /> : initials}
                    <span className="profile-photo-camera" aria-label="La edición de foto todavía no está disponible"><Camera size={17} /></span>
                  </div>
                  <span className="profile-photo-note">Foto de perfil</span>
                </div>
                <form className="profile-fields-form" onSubmit={handleProfileSave}>
                  <div className="profile-fields">
                    <label className="profile-field"><span>Nombre</span><input className="profile-readonly-field" value={profileDraft.nombre} disabled={!editingProfile} maxLength={120} onChange={(event) => setProfileDraft((current) => ({ ...current, nombre: event.target.value }))} /></label>
                    <label className="profile-field"><span>Apellido</span><input className="profile-readonly-field" value={profileDraft.apellido} disabled={!editingProfile} maxLength={120} onChange={(event) => setProfileDraft((current) => ({ ...current, apellido: event.target.value }))} /></label>
                    <div className="profile-field"><span>Correo electrónico</span><div className="profile-readonly-field profile-email-field">{profileUser.email || 'No disponible'}{emailVerified && <span className="profile-verified"><Check size={13} /> Verificado</span>}</div></div>
                    <div className="profile-field"><span>Idioma</span><div className="profile-readonly-field">{preferences.language === 'es' ? 'Español' : preferences.language}</div></div>
                    <div className="profile-field"><span>Moneda principal</span><div className="profile-readonly-field">{preferences.primaryCurrency === 'USD' ? 'Dólar estadounidense (USD)' : 'Colón costarricense (CRC)'}</div></div>
                  </div>
                  <div className="profile-edit-actions">
                    {editingProfile ? <>
                      <button type="button" className="profile-secondary" onClick={() => { setProfileDraft({ nombre: profileUser.nombre || '', apellido: profileUser.apellido || '' }); setEditingProfile(false); }}><X size={15}/> Cancelar</button>
                      <button type="submit" className="profile-primary" disabled={profileSaving || !profileDraft.nombre.trim()}>{profileSaving ? 'Guardando…' : <><Save size={15}/> Guardar cambios</>}</button>
                    </> : <button type="button" className="profile-primary" onClick={() => { setNotice(''); setEditingProfile(true); }}><Pencil size={15}/> Editar información</button>}
                  </div>
                </form>
              </div>
              <div className="profile-account-details">
                <h3>Datos de la cuenta</h3>
                <div className="profile-account-detail-grid">
                  <div className="profile-account-detail"><span className="profile-detail-icon"><UserRound size={18} /></span><div><small>Tipo de cuenta</small><strong>{profileUser.rol === 'ADMIN' ? 'Administración' : 'Cuenta personal'}</strong></div></div>
                  <div className="profile-account-detail"><span className="profile-detail-icon"><ShieldCheck size={18} /></span><div><small>Verificación de correo</small><strong>{emailVerified ? 'Correo verificado' : 'Pendiente de verificación'}</strong></div></div>
                </div>
              </div>
              <section className="profile-data-control" aria-labelledby="profile-data-control-title">
                <div className="profile-data-copy">
                  <h3 id="profile-data-control-title">Privacidad y datos de tu cuenta</h3>
                  <p>Puedes descargar tu reporte antes de cerrar. Al cerrar, podrás restaurar la cuenta durante tres meses.</p>
                </div>
                <button type="button" className="profile-danger-outline" onClick={() => { setClosureStage('ask'); setClosureConfirmation(''); setClosureError(''); }}>Cerrar cuenta</button>
                {closureError && !closureStage && <p className="profile-data-error" role="alert">{closureError}</p>}
              </section>
              {notice && activeTab === 'information' && <p className="profile-action-notice" role="status">{notice}</p>}
            </>
          )}

          {activeTab === 'emails' && (
            <div className="profile-email-content">
              <div className="profile-email-intro"><span className="profile-email-intro-icon"><Mail size={24} /></span><div><strong>Tú tienes el control</strong><p>Decide qué remitentes bancarios autorizas y retira el acceso cuando quieras.</p></div></div>
              {emailConnectionsLoading ? <div className="profile-email-empty"><span className="profile-empty-icon"><Mail size={32} /></span><h3>Revisando tu conexión</h3><p>Un momento, estamos consultando el estado de tu correo.</p></div>
                : emailConnection ? <div className="profile-email-empty profile-email-connected"><span className="profile-empty-icon"><Check size={30} /></span><h3>{emailConnection.provider === 'outlook' ? 'Outlook' : 'Gmail'} vinculado</h3><p>{emailConnection.email}</p><button type="button" className="profile-primary profile-email-link-button" onClick={() => { setEmailConnectionError(''); setEmailModalNotice(''); setEmailModalOpen(true); }}>Administrar correo <ArrowRight size={16} /></button></div>
                : <div className="profile-email-empty"><span className="profile-empty-icon"><Mail size={32} /></span><h3>No hay correos conectados</h3><p>Vincula Gmail u Outlook para que Vera pueda revisar los avisos bancarios que autorices.</p><button type="button" className="profile-primary profile-email-link-button" onClick={() => { setEmailConnectionError(''); setEmailModalNotice(''); setEmailModalOpen(true); }}>Administrar correo <ArrowRight size={16} /></button></div>}
              {emailConnectionError && <p className="profile-action-notice" role="alert">{emailConnectionError}</p>}
              <div className="profile-email-safety"><ShieldCheck size={19} /><p>La vinculación se realiza con Google o Microsoft mediante permiso de solo lectura. Verdia nunca te pedirá la contraseña de tu correo.</p></div>
            </div>
          )}

          {activeTab === 'security' && (
            <div className="profile-security-content">
              <div className="profile-security-banner"><span className="profile-security-banner-icon"><LockKeyhole size={30} /></span><div><strong>Tu seguridad es importante</strong><p>Estas son las medidas y principios que guían la protección de tu cuenta y tu información financiera.</p></div></div>
              <section className="profile-login-methods" aria-labelledby="profile-login-methods-title">
                <div className="profile-login-methods-heading"><span><Link2 size={20} /></span><div><h3 id="profile-login-methods-title">Métodos para iniciar sesión</h3><p>Vincula el proveedor que usas. Si ya tienes cuenta, primero entra con tu método actual.</p></div></div>
                <div className="profile-login-method-list">
                  {['google', 'microsoft'].map((provider) => {
                    const identity = oauthIdentities.find((item) => item.provider === provider);
                    const label = provider === 'google' ? 'Google' : 'Microsoft';
                    return <div className="profile-login-method" key={provider}>
                      <span className={`profile-login-provider-mark profile-login-provider-${provider}`}>{provider === 'google' ? 'G' : <MicrosoftMark />}</span>
                      <div className="profile-login-method-copy"><strong>{label}</strong><small>{oauthIdentitiesLoading ? 'Consultando estado…' : identity ? identity.email : 'Todavía no vinculado'}</small></div>
                      {identity ? <button type="button" className="profile-secondary profile-login-link-button profile-login-unlink-button" disabled={oauthIdentitiesLoading || Boolean(oauthLinkBusy)} onClick={() => unlinkOAuthLogin(provider)}><Unlink size={14} />{oauthLinkBusy === provider ? 'Desvinculando…' : 'Desvincular'}</button> : <button type="button" className="profile-secondary profile-login-link-button" disabled={oauthIdentitiesLoading || Boolean(oauthLinkBusy)} onClick={() => linkOAuthProvider(provider)}>{oauthLinkBusy === provider ? 'Abriendo…' : `Vincular ${label}`}</button>}
                    </div>;
                  })}
                </div>
                <p className="profile-login-method-help">Solo puedes vincular un proveedor que use el mismo correo de tu cuenta Verdia. Desvincularlo no cambia tu correo; debe quedar otro método disponible para iniciar sesión.</p>
                {oauthLinkError && <p className="profile-login-method-message profile-login-method-error" role="alert">{oauthLinkError}</p>}
                {oauthLinkNotice && <p className="profile-login-method-message" role="status">{oauthLinkNotice}</p>}
              </section>
              <div className="profile-security-grid">
                <article className="profile-security-item"><span><KeyRound size={21} /></span><div><h3>Acceso a tu cuenta</h3><p>El acceso se gestiona mediante el inicio de sesión de Verdia. Nunca reutilices contraseñas bancarias.</p><small><Check size={13} /> Acceso mediante cuenta Verdia</small></div></article>
                <article className="profile-security-item"><span><ShieldCheck size={21} /></span><div><h3>Protección de datos</h3><p>La información financiera debe tratarse como sensible y utilizarse solo para las funciones autorizadas.</p><small><Check size={13} /> Privacidad como principio</small></div></article>
              </div>
              <form className="profile-password-form" onSubmit={handlePasswordChange}>
                <div><h3>Cambiar contraseña</h3><p>Usa 12 caracteres o más, con mayúscula, minúscula, número y carácter especial. Las demás sesiones se cerrarán al guardarla.</p></div>
                <label>Contraseña actual<input type="password" autoComplete="current-password" required value={passwordDraft.currentPassword} onChange={(event) => setPasswordDraft((current) => ({ ...current, currentPassword: event.target.value }))}/></label>
                <div className="profile-password-fields">
                  <label>Nueva contraseña<input type="password" autoComplete="new-password" minLength={12} required value={passwordDraft.newPassword} onChange={(event) => setPasswordDraft((current) => ({ ...current, newPassword: event.target.value }))}/></label>
                  <label>Confirmar contraseña<input type="password" autoComplete="new-password" minLength={12} required value={passwordDraft.confirmPassword} onChange={(event) => setPasswordDraft((current) => ({ ...current, confirmPassword: event.target.value }))}/></label>
                </div>
                {notice && activeTab === 'security' && <p className="profile-action-notice" role="status">{notice}</p>}
                <div className="profile-edit-actions"><button type="submit" className="profile-primary" disabled={passwordSaving}>{passwordSaving ? 'Actualizando…' : <><KeyRound size={15}/> Actualizar contraseña</>}</button></div>
              </form>
            </div>
          )}

          {activeTab === 'notifications' && (
            <div className="profile-notifications-content">
              <div className="profile-notifications-intro"><SlidersHorizontal size={20} /><div><strong>Elige qué avisos quieres recibir</strong><p>Puedes activar o desactivar cada tipo de aviso. Estas preferencias se guardan en tu cuenta.</p></div></div>
              <div className="profile-notification-list">
                {notificationOptions.map(({ id, title, description, icon: Icon }) => (
                  <label className="profile-notification-row" key={id}>
                    <span className="profile-notification-icon"><Icon size={19} /></span>
                    <span className="profile-notification-copy"><strong>{title}</strong><small>{description}</small></span>
                    <input type="checkbox" role="switch" checked={Boolean(notifications[id])} onChange={() => changeNotification(id)} aria-label={title} />
                  </label>
                ))}
              </div>
              <div className="profile-notification-footer"><span className="profile-save-notice" role="status">{notice}</span><button type="button" className="profile-primary" onClick={saveNotifications}><Check size={16} /> Guardar preferencias</button></div>
              <p className="profile-feature-note"><Info size={14} /> Los avisos de vencimientos, compromisos y metas aparecen en la campana. El resumen mensual es opcional y contiene un enlace a Verdia, no cifras financieras en el correo.</p>
            </div>
          )}
        </section>
      </main>

      {emailModalOpen && (
        <div className="profile-mail-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !emailBusy) setEmailModalOpen(false); }}>
          <section className="profile-mail-dialog" role="dialog" aria-modal="true" aria-labelledby="profile-mail-title">
            <header className="profile-mail-header">
              <span className="profile-mail-header-icon"><Mail size={21}/></span>
              <div><h2 id="profile-mail-title">Administrar correo</h2><p>Autoriza solo lectura y elige qué avisos bancarios puede revisar Vera.</p></div>
              <button type="button" className="profile-mail-close" onClick={() => setEmailModalOpen(false)} disabled={emailBusy} aria-label="Cerrar diálogo"><X size={19}/></button>
            </header>
            <div className="profile-mail-body">
              <div className="profile-mail-privacy"><ShieldCheck size={19}/><p>Verdia solicita permiso de solo lectura. No puede enviar, mover ni borrar correos. Desconectar elimina los tokens guardados por Verdia.</p></div>
              {emailConnection ? <>
                <div className="profile-mail-account"><span className="profile-mail-google">{emailProvider === 'outlook' ? 'O' : 'G'}</span><div><strong>{emailProvider === 'outlook' ? 'Outlook' : 'Gmail'} conectado</strong><span>{emailConnection.email}</span></div><button type="button" className="profile-secondary" disabled={emailBusy} onClick={() => setEmailDisconnectConfirm(true)}>Desconectar</button></div>
                <label className="profile-mail-label" htmlFor="profile-mail-senders">Remitentes bancarios autorizados</label>
                <textarea id="profile-mail-senders" className="profile-mail-senders" rows="5" value={emailSendersDraft} onChange={(event) => setEmailSendersDraft(event.target.value)} placeholder={'avisos@banco.cr\n@banco.cr'} disabled={emailBusy}/>
                <small className="profile-mail-help">Uno por línea, máximo 30. Puedes escribir un correo o un dominio como @banco.cr.</small>
                <p className="profile-mail-schedule">Al guardar, Vera revisará cada 15 minutos los avisos de Recibidos de los últimos 30 días: hasta 10 por ciclo y 30 al día. Los movimientos solo se registran si tú confirmas una propuesta.</p>
                {emailConnectionError && <p className="profile-mail-error" role="alert">{emailConnectionError}</p>}
                {emailModalNotice && <div className="profile-mail-notice" role="status"><span>{emailModalNotice}</span>{emailProposalCount > 0 && <button type="button" className="profile-mail-notice-action" onClick={() => { setEmailModalOpen(false); navigate('/vera?view=proposals'); }}>Ir a propuestas <ArrowRight size={15}/></button>}</div>}
                <div className="profile-mail-actions"><button type="button" className="profile-secondary" disabled={emailBusy || !(emailConnection.allowedSenders || []).length} onClick={processEmailNow}>{emailBusy ? 'Revisando…' : 'Revisar ahora'}</button><button type="button" className="profile-primary" disabled={emailBusy} onClick={saveEmailSenders}>{emailBusy ? 'Guardando…' : 'Guardar remitentes'}</button></div>
                {emailConnections.length > 1 && <div className="profile-mail-actions" aria-label="Seleccionar cuenta conectada">{emailConnections.map((item) => <button key={item.provider} type="button" className={item.provider === emailProvider ? 'profile-primary' : 'profile-secondary'} disabled={emailBusy || item.provider === emailProvider} onClick={() => { setEmailProvider(item.provider); setEmailConnection(item); setEmailSendersDraft((item.allowedSenders || []).join('\n')); setEmailConnectionError(''); setEmailModalNotice(''); }}>{item.provider === 'outlook' ? 'Outlook' : 'Gmail'} · {item.email}</button>)}</div>}
                <div className="profile-mail-actions">{['google', 'outlook'].filter((provider) => !emailConnections.some((item) => item.provider === provider)).map((provider) => <button key={provider} type="button" className="profile-secondary" disabled={emailBusy} onClick={() => connectMail(provider)}>Vincular {provider === 'outlook' ? 'Outlook' : 'Gmail'} <ArrowRight size={15}/></button>)}</div>
              </> : <div className="profile-mail-connect-state"><span className="profile-empty-icon"><Mail size={31}/></span><h3>Vincula tu correo</h3><p>Elige un proveedor. Se abrirá su página para autorizar a Verdia a consultar mensajes en modo de solo lectura.</p>{emailConnectionError && <p className="profile-mail-error" role="alert">{emailConnectionError}</p>}{emailModalNotice && <p className="profile-mail-notice" role="status">{emailModalNotice}</p>}<div className="profile-mail-actions"><button type="button" className="profile-primary" onClick={() => connectMail('google')} disabled={emailBusy}>{emailBusy ? 'Conectando…' : 'Vincular Gmail'} <ArrowRight size={16}/></button><button type="button" className="profile-secondary" onClick={() => connectMail('outlook')} disabled={emailBusy}>{emailBusy ? 'Conectando…' : 'Vincular Outlook'} <ArrowRight size={16}/></button></div></div>}
            </div>
          </section>
          {emailDisconnectConfirm && <div className="profile-mail-confirm-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !emailBusy) setEmailDisconnectConfirm(false); }}><section className="profile-mail-confirm" role="alertdialog" aria-modal="true" aria-labelledby="profile-mail-confirm-title" aria-describedby="profile-mail-confirm-copy"><span className="profile-mail-confirm-icon"><ShieldCheck size={23}/></span><h3 id="profile-mail-confirm-title">¿Desconectar {emailProvider === 'outlook' ? 'Outlook' : 'Gmail'}?</h3><p id="profile-mail-confirm-copy">Verdia eliminará los permisos guardados y dejará de revisar los avisos de <strong>{emailConnection?.email}</strong>. Esto no borra mensajes de tu bandeja.</p><div className="profile-mail-actions"><button type="button" className="profile-secondary" disabled={emailBusy} onClick={() => setEmailDisconnectConfirm(false)}>Cancelar</button><button type="button" className="profile-danger" disabled={emailBusy} onClick={disconnectConnectedMail}>{emailBusy ? 'Desconectando…' : 'Sí, desconectar'}</button></div></section></div>}
        </div>
      )}

      {closureStage && (
        <div
          className="profile-closure-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !closureBusy && !reportBusy) setClosureStage(null);
          }}
        >
          <section className="profile-closure-dialog" role="dialog" aria-modal="true" aria-labelledby="closure-dialog-title" ref={closureDialogRef}>
            <header className="profile-closure-header">
              <span className="profile-closure-icon"><ShieldCheck size={23} /></span>
              <div>
                <h2 id="closure-dialog-title">
                  {closureStage === 'ask' ? '¿Deseas cerrar tu cuenta?' : closureStage === 'options' ? 'Guarda una copia de tu actividad' : 'Confirma el cierre de cuenta'}
                </h2>
                <p>{closureStage === 'ask' ? 'Revisa qué ocurrirá antes de continuar.' : closureStage === 'options' ? 'Puedes descargar los últimos tres meses en el formato que prefieras.' : 'Esta es la última confirmación antes de cerrar la cuenta.'}</p>
              </div>
              <button className="profile-closure-close" type="button" onClick={() => setClosureStage(null)} disabled={closureBusy || reportBusy} aria-label="Cerrar diálogo"><X size={19} /></button>
            </header>

            {closureStage === 'ask' && (
              <div className="profile-closure-body">
                <p>Al confirmar, se retirarán tus datos financieros de las tablas activas y se cerrará tu sesión. Se conservará un respaldo cifrado durante tres meses.</p>
                <p>Durante ese plazo puedes restaurar la cuenta iniciando sesión con el mismo correo y contraseña y eligiendo <strong>Restaurar cuenta y datos</strong>.</p>
                <div className="profile-data-actions">
                  <button type="button" className="profile-secondary" onClick={() => setClosureStage(null)}>Cancelar</button>
                  <button type="button" className="profile-danger" onClick={() => { setClosureError(''); setClosureStage('options'); }}>Continuar</button>
                </div>
              </div>
            )}

            {closureStage === 'options' && (
              <div className="profile-closure-body">
                <p>El reporte contiene los movimientos disponibles, sus categorías, estados, monedas y espacios financieros. Los montos de distintas monedas se mantienen separados.</p>
                {closureError && <p className="profile-data-error" role="alert">{closureError}</p>}
                <div className="profile-closure-formats">
                  <button type="button" className="profile-export-option" onClick={() => handleDownloadClosureReport('pdf')} disabled={reportBusy}>
                    <FileText size={20} /><strong>PDF</strong><small>Para leer o imprimir</small>
                  </button>
                  <button type="button" className="profile-export-option" onClick={() => handleDownloadClosureReport('csv')} disabled={reportBusy}>
                    <Download size={20} /><strong>CSV</strong><small>Para hojas de cálculo</small>
                  </button>
                  <button type="button" className="profile-export-option" onClick={() => handleDownloadClosureReport('xml')} disabled={reportBusy}>
                    <FileCode2 size={20} /><strong>XML</strong><small>Datos estructurados</small>
                  </button>
                </div>
                {reportBusy && <p className="profile-closure-progress" role="status">Preparando el reporte…</p>}
                <div className="profile-data-actions">
                  <button type="button" className="profile-secondary" disabled={reportBusy} onClick={() => setClosureStage('ask')}>Volver</button>
                  <button type="button" className="profile-secondary" disabled={reportBusy} onClick={() => { setClosureError(''); setClosureStage('confirm'); }}>Continuar sin descargar</button>
                </div>
              </div>
            )}

            {closureStage === 'confirm' && (
              <form className="profile-closure-body" onSubmit={handleAccountClosure}>
                <p>La cuenta quedará cerrada y se retirarán los datos activos. El respaldo cifrado podrá restaurarse durante tres meses desde la pantalla de inicio de sesión.</p>
                <label htmlFor="closure-confirmation">Escribe <strong>CERRAR CUENTA</strong> para confirmar</label>
                <input id="closure-confirmation" value={closureConfirmation} onChange={(event) => setClosureConfirmation(event.target.value)} autoComplete="off" />
                {closureError && <p className="profile-data-error" role="alert">{closureError}</p>}
                <div className="profile-data-actions">
                  <button type="button" className="profile-secondary" disabled={closureBusy} onClick={() => { setClosureError(''); setClosureStage('options'); }}>Volver</button>
                  <button type="submit" className="profile-danger" disabled={closureBusy || closureConfirmation !== 'CERRAR CUENTA'}>{closureBusy ? 'Cerrando…' : 'Confirmar cierre'}</button>
                </div>
              </form>
            )}
          </section>
        </div>
      )}

      <nav className="profile-rail" aria-label="Secciones de mi perfil">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" className={`profile-rail-tab ${activeTab === id ? 'active' : ''}`} onClick={() => { setActiveTab(id); setNotice(''); }} aria-label={label} aria-current={activeTab === id ? 'page' : undefined}>
            <span className="profile-rail-icon"><Icon size={20} /></span>
            <span className="profile-rail-label">{label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

function tabDescription(id) {
  if (id === 'emails') return 'Administra las cuentas de correo que quieras vincular con Verdia.';
  if (id === 'security') return 'Consulta cómo se protege el acceso y la información de tu cuenta.';
  if (id === 'notifications') return 'Personaliza los avisos relacionados con tu actividad financiera.';
  return 'Consulta tu información y los datos generales de tu cuenta.';
}

function MicrosoftMark() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"><path fill="#F25022" d="M2 2h9v9H2z"/><path fill="#7FBA00" d="M13 2h9v9h-9z"/><path fill="#00A4EF" d="M2 13h9v9H2z"/><path fill="#FFB900" d="M13 13h9v9h-9z"/></svg>;
}
