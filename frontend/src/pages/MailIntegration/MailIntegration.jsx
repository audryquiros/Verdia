import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, ArrowRight, Check, CircleCheck, ExternalLink, LoaderCircle, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import SectionCard from '../../components/SectionCard/SectionCard.jsx';
import PageHeader from '../../components/PageHeader/PageHeader.jsx';
import { analyzeBankMessage, disconnectMail, getBankMessages, getMailAuthorizationUrl, getMailConnections, processBankMessagesNow, saveMailSenders } from '../../services/mail.js';
import '../SimplePage.css';
import './MailIntegration.css';

const providers = [
  { id: 'google', title: 'Gmail', sub: 'Cuenta de Google', icon: 'G', className: 'gmail' },
  { id: 'outlook', title: 'Outlook', sub: 'Outlook.com o Live', icon: 'O', className: 'outlook' },
];

function relativeDate(value) {
  if (!value) return 'Fecha no disponible';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

export default function MailIntegration() {
  const [connections, setConnections] = useState([]);
  const [sendersDraft, setSendersDraft] = useState({});
  const [messages, setMessages] = useState({});
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [sendersFeedback, setSendersFeedback] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const loadConnections = useCallback(async () => {
    try {
      const result = await getMailConnections();
      setConnections(result.connections || []);
      setSendersDraft(Object.fromEntries((result.connections || []).map((connection) => [connection.provider, (connection.allowedSenders || []).join('\n')])));
      setError('');
    } catch (loadError) { setError(loadError.message || 'No se pudo cargar el estado de tus correos.'); }
  }, []);

  useEffect(() => { loadConnections(); }, [loadConnections]);
  useEffect(() => {
    const result = searchParams.get('mail');
    if (!result) return;
    if (result === 'connected') setNotice(`Conectaste ${searchParams.get('provider') === 'outlook' ? 'Outlook' : 'Gmail'}. Agrega los remitentes bancarios que quieres revisar.`);
    else setError(searchParams.get('message') || 'No se pudo conectar la cuenta.');
    setSearchParams({}, { replace: true });
    loadConnections();
  }, [searchParams, setSearchParams, loadConnections]);

  const connectionByProvider = useMemo(() => new Map(connections.map((connection) => [connection.provider, connection])), [connections]);

  async function connect(provider) {
    setBusy(`connect-${provider}`); setError(''); setNotice('');
    try {
      const { url } = await getMailAuthorizationUrl(provider);
      window.location.assign(url);
    } catch (requestError) { setError(requestError.message || 'No se pudo iniciar la conexión.'); setBusy(''); }
  }

  async function disconnect(provider) {
    if (!window.confirm('¿Desconectar esta cuenta? Verdia eliminará los tokens guardados y dejará de consultar sus mensajes.')) return;
    setBusy(`disconnect-${provider}`); setError(''); setNotice('');
    try {
      await disconnectMail(provider);
      setConnections((current) => current.filter((connection) => connection.provider !== provider));
      setMessages((current) => ({ ...current, [provider]: [] }));
      setNotice('La cuenta quedó desconectada y se eliminaron los tokens guardados por Verdia.');
    } catch (requestError) { setError(requestError.message || 'No se pudo desconectar la cuenta.'); }
    finally { setBusy(''); }
  }

  async function saveSenders(provider) {
    const senders = (sendersDraft[provider] || '').split(/[\n,;]+/).map((sender) => sender.trim()).filter(Boolean);
    setBusy(`senders-${provider}`); setError(''); setNotice('');
    setSendersFeedback({ message: 'Guardando remitentes…', error: false });
    try {
      const result = await saveMailSenders(provider, senders);
      setConnections((current) => current.map((connection) => connection.provider === provider ? { ...connection, allowedSenders: result.allowedSenders } : connection));
      setSendersFeedback({ message: 'Remitentes guardados correctamente.', error: false });
    } catch (requestError) {
      setSendersFeedback({ message: requestError.message || 'No se pudo guardar la lista.', error: true });
    }
    finally { setBusy(''); }
  }

  async function processMessages(provider) {
    setBusy(`scan-${provider}`); setError(''); setNotice('');
    try {
      const result = await processBankMessagesNow(provider);
      try {
        const remaining = await getBankMessages(provider);
        setMessages((current) => ({ ...current, [provider]: remaining.messages || [] }));
      } catch { /* El análisis ya terminó; no ocultamos su resultado si falla la lista opcional. */ }
      if (result.failed && !result.processed) setError(result.error || 'No se pudieron analizar los avisos.');
      else if (!result.found) setNotice('No encontré avisos nuevos de esos remitentes en Recibidos durante los últimos 30 días.');
      else if (result.failed) setNotice(`Analicé ${result.processed} aviso(s) y preparé ${result.proposals} propuesta(s). ${result.failed} aviso(s) no se pudieron procesar; ${result.error || 'puedes volver a intentarlo.'}`);
      else setNotice(`Revisé ${result.processed} aviso(s) y preparé ${result.proposals} propuesta(s) para Vera. ${result.proposals ? 'Puedes revisarlas en Vera → Propuestas.' : 'No encontré movimientos suficientemente claros para proponer.'}`);
      if (result.proposals) window.dispatchEvent(new CustomEvent('verdia:vera-proposals-updated'));
      if (result.processed) setConnections((current) => current.map((connection) => connection.provider === provider ? { ...connection, lastAnalyzedAt: new Date().toISOString() } : connection));
    } catch (requestError) { setError(requestError.message || 'No se pudieron revisar los avisos.'); }
    finally { setBusy(''); }
  }

  async function analyze(provider, messageId) {
    setBusy(`analyze-${messageId}`); setError(''); setNotice('');
    try {
      const result = await analyzeBankMessage(provider, messageId);
      setNotice(result.proposal ? 'Vera preparó un borrador para revisar y confirmar.' : 'Vera analizó el correo. Abre la conversación para revisar el resultado.');
      setMessages((current) => ({ ...current, [provider]: (current[provider] || []).filter((message) => message.id !== messageId) }));
      if (result.conversationId) navigate(`/vera?conversation=${result.conversationId}`);
    } catch (requestError) { setError(requestError.message || 'Vera no pudo analizar este correo.'); }
    finally { setBusy(''); }
  }

  return <div className="simple-page mail-integration-page">
    <PageHeader />
    <div className="page-head"><div><h1>Correos conectados</h1><p>Autoriza solo lectura y elige qué avisos bancarios revisará Vera automáticamente.</p></div></div>
    {(error || notice) && <div className={`mail-integration-notice ${error ? 'is-error' : 'is-success'}`} role={error ? 'alert' : 'status'}>{error || notice}</div>}

    <SectionCard title="Conecta una cuenta de correo" subtitle="No compartas tu contraseña. Autoriza tu cuenta de forma segura con su proveedor.">
      <div className="mail-consent-note"><ShieldCheck size={20}/><p>Verdia solicita permiso de <strong>solo lectura</strong>. No puede enviar, mover ni borrar correos. Desconectar elimina los tokens de Verdia; para retirar también el consentimiento, revoca el acceso desde la seguridad de Google o Microsoft.</p></div>
      <div className="mail-provider-list">
        {providers.map((provider) => {
          const connection = connectionByProvider.get(provider.id);
          return <article className="mail-provider-card" key={provider.id}>
            <span className={`mail-provider-mark ${provider.className}`}>{provider.icon}</span>
            <div className="mail-provider-identity"><strong>{provider.title}</strong><span>{connection?.email || provider.sub}</span></div>
            {connection ? <><span className="mail-connected-state"><Check size={14}/> Conectado</span><button type="button" className="mail-icon-button" aria-label={`Desconectar ${provider.title}`} title="Desconectar" disabled={Boolean(busy)} onClick={() => disconnect(provider.id)}><Trash2 size={17}/></button></>
              : <button type="button" className="btn btn-outline mail-connect-button" disabled={Boolean(busy)} onClick={() => connect(provider.id)}>{busy === `connect-${provider.id}` ? <LoaderCircle className="mail-spin" size={16}/> : <ExternalLink size={16}/>} Conectar</button>}
          </article>;
        })}
      </div>
    </SectionCard>

    {providers.filter((provider) => connectionByProvider.has(provider.id)).map((provider) => {
      const connection = connectionByProvider.get(provider.id);
      const found = messages[provider.id] || [];
      return <SectionCard key={provider.id} title={`Remitentes bancarios · ${provider.title}`} subtitle="Solo se buscarán mensajes de estas direcciones o dominios. Añade aquí los remitentes que aparecen en los avisos de tu banco.">
        <div className="mail-auto-scan-note"><RefreshCw size={18}/><p>Al guardar estos remitentes, Verdia revisará automáticamente cada 15 minutos los avisos recibidos en los últimos 30 días (hasta 10 por ciclo y 30 al día). Vera preparará propuestas para que las aceptes o descartes; no se registrará ningún movimiento sin tu confirmación.</p></div>
        <label className="mail-senders-label" htmlFor={`senders-${provider.id}`}>Remitentes autorizados</label>
        <textarea id={`senders-${provider.id}`} className="mail-senders-input" rows="3" value={sendersDraft[provider.id] || ''} onChange={(event) => { setSendersDraft((current) => ({ ...current, [provider.id]: event.target.value })); setSendersFeedback(null); }} placeholder={'avisos@banco.cr\n@banco.com'} />
        <p className="mail-field-help">Uno por línea, máximo 30. Puedes usar correos o dominios como @banco.cr.</p>
        {sendersFeedback && <div className={`mail-save-feedback${sendersFeedback.error ? ' is-error' : ''}`} role={sendersFeedback.error ? 'alert' : 'status'}>{sendersFeedback.error ? <AlertCircle size={20}/> : <CircleCheck size={20}/>}<span>{sendersFeedback.message}</span></div>}
        <div className="mail-actions"><button type="button" className="btn btn-outline" disabled={Boolean(busy)} onClick={() => saveSenders(provider.id)}>{busy === `senders-${provider.id}` ? 'Guardando…' : 'Guardar remitentes'}</button><button type="button" className="btn btn-primary" disabled={Boolean(busy) || !(connection.allowedSenders || []).length} onClick={() => processMessages(provider.id)}><RefreshCw size={16}/> {busy === `scan-${provider.id}` ? 'Revisando y analizando…' : 'Revisar y analizar ahora'}</button></div>
        {found.length > 0 && <div className="mail-message-list"><h3>Mensajes encontrados</h3>{found.map((message) => <article className="mail-message-item" key={message.id}><div className="mail-message-copy"><strong>{message.subject}</strong><span>{message.sender} · {relativeDate(message.date)}</span>{message.snippet && <small>{message.snippet}</small>}</div><button type="button" className="btn btn-primary" disabled={Boolean(busy)} onClick={() => analyze(provider.id, message.id)}>{busy === `analyze-${message.id}` ? 'Analizando…' : 'Analizar con Vera'}</button></article>)}</div>}
        {connection.lastAnalyzedAt && <p className="mail-last-sync">Último análisis: {relativeDate(connection.lastAnalyzedAt)}</p>}
      </SectionCard>;
    })}

    <SectionCard title="¿Prefieres no conectar tu correo?" subtitle="No hay problema: tus movimientos se pueden agregar manualmente.">
      <div className="mail-manual-option"><div><strong>Registra tus movimientos desde Movimientos</strong><p>Sin vincular el correo, puedes ingresar tus ingresos y gastos manualmente. También puedes adjuntar una factura o estado de cuenta en Vera para que te ayude a revisarlo.</p></div><button type="button" className="btn btn-outline" onClick={() => navigate('/movimientos')}>Ir a Movimientos <ArrowRight size={16}/></button></div>
    </SectionCard>
  </div>;
}
