import { useCallback, useEffect, useRef, useState } from 'react';
import { Send, Eraser, LifeBuoy, Paperclip, X, Bot, RefreshCw } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import PageHeader from '../../components/PageHeader/PageHeader.jsx';
import CustomSelect from '../../components/CustomSelect/CustomSelect.jsx';
import VeraResponse from '../../components/VeraResponse/VeraResponse.jsx';
import {
  closeVeraConversation,
  confirmVeraProposal,
  getVeraConversation,
  getPendingVeraProposals,
  getVeraProposalOptions,
  listVeraConversations,
  rejectVeraProposal,
  sendVeraMessage,
} from '../../services/vera.js';
import { getMailConnections, processBankMessagesNow } from '../../services/mail.js';
import './Vera.css';

const VERA_IMAGES = {
  ready: '/vera-robot-saludando.png',
  // Cuando agreguemos estos dos assets al /public, Vera cambiará de imagen según su estado.
  thinking: '/Vera-robot-pensando.png',
  analyzing: '/Vera-robot-analizando.png',
};

function getVeraImage(status) {
  return VERA_IMAGES[status] || VERA_IMAGES.ready;
}

function getSystemToday() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

const examples = [
  '¿Cuánto gasté este mes?',
  '¿En qué estoy gastando más?',
  'Gasté ₡8.000 en comida',
];

function MovementProposalCard({ proposal, options, onResolved }) {
  const [kind, setKind] = useState(proposal.kind);
  const [accountId, setAccountId] = useState('');
  const [originAccountId, setOriginAccountId] = useState('');
  const [destinationAccountId, setDestinationAccountId] = useState('');
  const [categoryId, setCategoryId] = useState(proposal.categoryId ? String(proposal.categoryId) : '');
  const [date, setDate] = useState(proposal.date || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const eligibleAccounts = (options?.accounts || []).filter((account) => account.moneda === proposal.currency);
  const eligibleCategories = (options?.categories || []).filter((category) => category.tipo === (kind === 'income' ? 'INGRESO' : 'GASTO'));
  const isTransfer = proposal.kind === 'transfer';
  const pending = proposal.status === 'PENDIENTE';
  const today = getSystemToday();
  const futureDate = Boolean(date && date > today);
  const amount = new Intl.NumberFormat('es-CR', { style: 'currency', currency: proposal.currency }).format(proposal.amount);

  useEffect(() => {
    if (isTransfer || !eligibleCategories.length) return;
    if (!eligibleCategories.some((category) => String(category.id) === categoryId)) {
      setCategoryId(String(eligibleCategories[0].id));
    }
  }, [categoryId, eligibleCategories, isTransfer]);

  function changeKind(nextKind) {
    setKind(nextKind);
    const nextCategories = (options?.categories || []).filter((category) => category.tipo === (nextKind === 'income' ? 'INGRESO' : 'GASTO'));
    setCategoryId((current) => nextCategories.some((category) => String(category.id) === current)
      ? current
      : String(nextCategories[0]?.id || ''));
  }

  useEffect(() => {
    if (!isTransfer && !accountId && eligibleAccounts.length) setAccountId(String(eligibleAccounts[0].id));
  }, [accountId, eligibleAccounts, isTransfer]);

  useEffect(() => {
    if (!isTransfer && !originAccountId && eligibleAccounts.length) setOriginAccountId(String(eligibleAccounts[0].id));
  }, [isTransfer, originAccountId, eligibleAccounts]);

  useEffect(() => {
    if (!isTransfer || eligibleAccounts.length < 2) return;
    if (!destinationAccountId || destinationAccountId === originAccountId) {
      const next = eligibleAccounts.find((item) => String(item.id) !== originAccountId);
      if (next) setDestinationAccountId(String(next.id));
    }
  }, [destinationAccountId, eligibleAccounts, originAccountId, isTransfer]);

  async function confirm() {
    setSaving(true);
    setError('');
    try {
      await confirmVeraProposal(proposal.id, isTransfer
        ? { originAccountId, destinationAccountId, date }
        : { accountId, categoryId, date, kind });
      onResolved(proposal.id, 'CONFIRMADA');
    } catch (err) {
      setError(err.message || 'No se pudo registrar el movimiento.');
    } finally {
      setSaving(false);
    }
  }

  async function reject() {
    setSaving(true);
    setError('');
    try {
      await rejectVeraProposal(proposal.id);
      onResolved(proposal.id, 'RECHAZADA');
    } catch (err) {
      setError(err.message || 'No se pudo descartar la propuesta.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="vera-proposal">
      <strong className="vera-proposal-label">{isTransfer ? 'Revisa la transferencia sugerida' : 'Revisa el movimiento sugerido'}</strong>
      <p className="vera-proposal-amount">{isTransfer ? 'Transferencia entre cuentas' : kind === 'income' ? 'Ingreso' : 'Gasto'} · {amount}</p>
      <p className="vera-proposal-detail">{proposal.description}{proposal.merchant ? ` · ${proposal.merchant}` : ''}</p>
      {proposal.source?.type === 'email' && [proposal.source].map((source, index) => (
        <p className="vera-proposal-origin" key={`source-${index}`}>
          <strong>Origen:</strong> {source.provider === 'OUTLOOK' ? 'Outlook' : 'Gmail'} · {source.sender}
          {source.subject ? ` · ${source.subject}` : ''}
          {source.receivedAt && Number.isFinite(new Date(source.receivedAt).getTime())
            ? ` · ${new Intl.DateTimeFormat('es-CR', { dateStyle: 'medium' }).format(new Date(source.receivedAt))}` : ''}
        </p>
      ))}
      {proposal.source?.type === 'email_transfer' && proposal.source.emails?.map((source, index) => (
        <p className="vera-proposal-origin" key={`transfer-source-${index}`}>
          <strong>Aviso {index + 1}:</strong> {source.provider === 'OUTLOOK' ? 'Outlook' : 'Gmail'} · {source.sender}
          {source.subject ? ` · ${source.subject}` : ''}
          {source.accountHint ? ` · Cuenta: ${source.accountHint}` : ''}
          {source.receivedAt && Number.isFinite(new Date(source.receivedAt).getTime())
            ? ` · ${new Intl.DateTimeFormat('es-CR', { dateStyle: 'medium' }).format(new Date(source.receivedAt))}` : ''}
        </p>
      ))}
      {pending ? (
        <>
          {isTransfer ? (eligibleAccounts.length >= 2 ? (
            <div className="vera-proposal-fields is-transfer">
              <label>Sale de
                <CustomSelect value={originAccountId} options={eligibleAccounts.map((item) => ({ value: String(item.id), label: item.nombre }))} onChange={setOriginAccountId} ariaLabel="Cuenta de origen de la transferencia" portalMenu />
                {proposal.transfer?.originAccountHint && <small>El aviso menciona: {proposal.transfer.originAccountHint}</small>}
              </label>
              <label>Llega a
                <CustomSelect value={destinationAccountId} options={eligibleAccounts.filter((item) => String(item.id) !== originAccountId).map((item) => ({ value: String(item.id), label: item.nombre }))} onChange={setDestinationAccountId} ariaLabel="Cuenta de destino de la transferencia" portalMenu />
                {proposal.transfer?.destinationAccountHint && <small>El aviso menciona: {proposal.transfer.destinationAccountHint}</small>}
              </label>
              <label>Fecha<input type="date" value={date} max={today} onChange={(event) => setDate(event.target.value)} /></label>
            </div>
          ) : <p className="vera-proposal-detail">Necesitas dos cuentas activas en {proposal.currency} para confirmar esta transferencia.</p>) : eligibleAccounts.length > 0 && eligibleCategories.length > 0 ? (
            <div className="vera-proposal-fields">
              <label>Tipo de movimiento
                <CustomSelect value={kind} options={[{ value: 'income', label: 'Ingreso' }, { value: 'expense', label: 'Gasto' }]} onChange={changeKind} ariaLabel="Tipo de movimiento" portalMenu />
              </label>
              <label>Cuenta
                <CustomSelect value={accountId} options={eligibleAccounts.map((item) => ({ value: String(item.id), label: item.nombre }))} onChange={setAccountId} ariaLabel="Cuenta del movimiento" portalMenu />
              </label>
              <label>{kind === 'income' ? 'Tipo de ingreso' : 'Categoría'}
                <CustomSelect value={categoryId} options={eligibleCategories.map((item) => ({ value: String(item.id), label: item.nombre }))} onChange={setCategoryId} ariaLabel={kind === 'income' ? 'Tipo de ingreso' : 'Categoría del movimiento'} portalMenu />
              </label>
              <label>Fecha
                <input type="date" value={date} max={today} onChange={(event) => setDate(event.target.value)} />
              </label>
            </div>
          ) : <p className="vera-proposal-detail">Agrega una cuenta y una categoría de esta moneda para confirmar.</p>}
          {futureDate && <p className="vera-proposal-error">La fecha no puede ser posterior a hoy. Corrígela para confirmar el movimiento.</p>}
          {error && <p className="vera-proposal-error">{error}</p>}
          <div className="vera-actions">
            <button className="btn btn-primary" type="button" disabled={saving || !date || futureDate || (isTransfer ? !originAccountId || !destinationAccountId || originAccountId === destinationAccountId : !accountId || !categoryId)} onClick={confirm}>
              {saving ? 'Guardando…' : 'Confirmar movimiento'}
            </button>
            <button className="btn btn-outline" type="button" disabled={saving} onClick={reject}>Descartar</button>
          </div>
        </>
      ) : <p className="vera-proposal-status">{proposal.status === 'CONFIRMADA' ? 'Movimiento registrado.' : proposal.status === 'RECHAZADA' ? 'Propuesta descartada.' : 'Esta propuesta ya no está disponible.'}</p>}
    </div>
  );
}

function ServiceProposalCard({ proposal, onResolved }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const pending = proposal.status === 'PENDIENTE';
  const amount = new Intl.NumberFormat('es-CR', { style: 'currency', currency: proposal.currency || 'CRC' }).format(Number(proposal.amount || 0));
  const frequencies = { monthly: 'Mensual', bimonthly: 'Cada dos meses', weekly: 'Semanal', yearly: 'Anual' };

  async function resolve(accept) {
    setSaving(true);
    setError('');
    try {
      if (accept) await confirmVeraProposal(proposal.id, {});
      else await rejectVeraProposal(proposal.id);
      onResolved(proposal.id, accept ? 'CONFIRMADA' : 'RECHAZADA');
    } catch (err) {
      setError(err.message || 'No se pudo actualizar el servicio.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="vera-proposal">
      <strong className="vera-proposal-label">Revisa el servicio sugerido</strong>
      <p className="vera-proposal-amount">{proposal.name} · {amount}</p>
      <p className="vera-proposal-detail">
        {frequencies[proposal.frequency] || proposal.frequency} · Próximo vencimiento {proposal.dueDate ? new Intl.DateTimeFormat('es-CR', { dateStyle: 'medium' }).format(new Date(`${proposal.dueDate}T12:00:00`)) : 'por definir'} · Recordatorio {proposal.reminderDays} días antes
      </p>
      {pending ? <>
        {error && <p className="vera-proposal-error" role="alert">{error}</p>}
        <div className="vera-actions">
          <button className="btn btn-primary" type="button" disabled={saving} onClick={() => resolve(true)}>{saving ? 'Guardando…' : 'Agregar servicio'}</button>
          <button className="btn btn-outline" type="button" disabled={saving} onClick={() => resolve(false)}>Descartar</button>
        </div>
      </> : <p className="vera-proposal-status">{proposal.status === 'CONFIRMADA' ? 'Servicio agregado a Verdia.' : proposal.status === 'RECHAZADA' ? 'Propuesta descartada.' : 'Esta propuesta ya no está disponible.'}</p>}
    </div>
  );
}

function EntityProposalCard({ proposal, onResolved }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [accountId, setAccountId] = useState('');
  const labels = { account: 'cuenta', debt: 'deuda', goal: 'meta', budget: 'presupuesto' };
  const label = labels[proposal.type] || 'registro';
  const eligibleAccounts = (proposal.options?.accounts || []).filter((account) => account.moneda === proposal.currency);
  const selectedAccountId = accountId || String(eligibleAccounts[0]?.id || '');
  const money = (value) => new Intl.NumberFormat('es-CR', { style: 'currency', currency: proposal.currency || 'CRC' }).format(Number(value || 0));
  const details = {
    account: `${proposal.accountType === 'bank' ? 'Cuenta bancaria' : proposal.accountType === 'cash' ? 'Efectivo' : proposal.accountType === 'savings' ? 'Ahorro' : 'Otra cuenta'} · Saldo inicial ${money(proposal.initialBalance)}${proposal.institution ? ` · ${proposal.institution}` : ''}`,
    debt: `${proposal.direction === 'receivable' ? 'Te deben' : 'Debes'} ${money(proposal.total)}${proposal.counterparty ? ` · ${proposal.counterparty}` : ''}`,
    goal: `${proposal.category} · Objetivo ${money(proposal.target)}${proposal.targetDate ? ` · Fecha objetivo ${proposal.targetDate}` : ''}`,
    budget: `${proposal.period} · Límite ${money(proposal.limit)} · ${proposal.budgetType === 'TEMPORAL' ? 'Temporal' : 'Fijo'}`,
  }[proposal.type];

  async function resolve(accept) {
    setSaving(true);
    setError('');
    try {
      if (accept) await confirmVeraProposal(proposal.id, proposal.type === 'goal' ? { accountId: selectedAccountId } : {});
      else await rejectVeraProposal(proposal.id);
      onResolved(proposal.id, accept ? 'CONFIRMADA' : 'RECHAZADA');
    } catch (err) {
      setError(err.message || `No se pudo actualizar la ${label}.`);
    } finally {
      setSaving(false);
    }
  }

  return <div className="vera-proposal">
    <strong className="vera-proposal-label">Revisa la {label} sugerida</strong>
    <p className="vera-proposal-amount">{proposal.name || proposal.title || proposal.category}</p>
    <p className="vera-proposal-detail">{details}</p>
    {proposal.type === 'goal' && proposal.status === 'PENDIENTE' && eligibleAccounts.length > 0 && <label className="vera-proposal-account">Cuenta para guardar el ahorro
      <CustomSelect value={selectedAccountId} options={eligibleAccounts.map((account) => ({ value: String(account.id), label: account.nombre }))} onChange={setAccountId} ariaLabel="Cuenta donde guardar el ahorro" portalMenu />
    </label>}
    {proposal.type === 'goal' && proposal.status === 'PENDIENTE' && eligibleAccounts.length === 0 && <p className="vera-proposal-detail">No hay una cuenta activa en {proposal.currency}. Agrega una cuenta de esa moneda y vuelve a pedir la propuesta.</p>}
    {proposal.status === 'PENDIENTE' ? <>
      {error && <p className="vera-proposal-error" role="alert">{error}</p>}
      <div className="vera-actions">
        <button className="btn btn-primary" type="button" disabled={saving || (proposal.type === 'goal' && !eligibleAccounts.length)} onClick={() => resolve(true)}>{saving ? 'Guardando…' : `Agregar ${label}`}</button>
        <button className="btn btn-outline" type="button" disabled={saving} onClick={() => resolve(false)}>Descartar</button>
      </div>
    </> : <p className="vera-proposal-status">{proposal.status === 'CONFIRMADA' ? `${label[0].toUpperCase()}${label.slice(1)} agregada a Verdia.` : proposal.status === 'RECHAZADA' ? 'Propuesta descartada.' : 'Esta propuesta ya no está disponible.'}</p>}
  </div>;
}

function VeraProposalCard({ proposal, options, onResolved }) {
  return proposal.type === 'service'
    ? <ServiceProposalCard proposal={proposal} onResolved={onResolved} />
    : ['account', 'debt', 'goal', 'budget'].includes(proposal.type)
      ? <EntityProposalCard proposal={{ ...proposal, options }} onResolved={onResolved} />
    : <MovementProposalCard proposal={proposal} options={options} onResolved={onResolved} />;
}

export default function Vera() {
  const [searchParams] = useSearchParams();
  const [activeSection, setActiveSection] = useState(() => searchParams.get('view') === 'proposals' ? 'proposals' : 'chat');
  const [query, setQuery] = useState('');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [veraStatus, setVeraStatus] = useState('ready');
  const [error, setError] = useState('');
  const [conversationId, setConversationId] = useState(null);
  const [proposalOptions, setProposalOptions] = useState(null);
  const [restoring, setRestoring] = useState(true);
  const latestMessageRef = useRef(null);
  const conversationScrollRef = useRef(null);
  const attachmentInputRef = useRef(null);
  const [attachment, setAttachment] = useState(null);
  const [pendingProposals, setPendingProposals] = useState([]);
  const [proposalsLoading, setProposalsLoading] = useState(true);
  const [proposalsError, setProposalsError] = useState('');
  const [emailScanLoading, setEmailScanLoading] = useState(false);
  const [emailScanNotice, setEmailScanNotice] = useState('');
  const [emailScanError, setEmailScanError] = useState('');

  const refreshProposals = useCallback(async () => {
    try {
      const result = await getPendingVeraProposals();
      setPendingProposals(result.proposals || []);
      setProposalOptions(result.options || null);
      setProposalsError('');
    } catch (err) {
      setProposalsError(err.message || 'No se pudieron cargar las propuestas.');
    } finally {
      setProposalsLoading(false);
    }
  }, []);

  async function reviewConnectedEmail() {
    setEmailScanLoading(true);
    setEmailScanNotice('');
    setEmailScanError('');
    try {
      const { connections = [] } = await getMailConnections();
      const readyConnections = connections.filter((connection) => connection.allowedSenders?.length);
      if (!readyConnections.length) {
        setEmailScanNotice('Conecta tu correo y guarda los remitentes bancarios para que Vera pueda revisar avisos.');
        return;
      }

      let found = 0;
      let reviewed = 0;
      let created = 0;
      let failed = 0;
      const errors = [];
      for (const connection of readyConnections) {
        try {
          const result = await processBankMessagesNow(connection.provider);
          found += Number(result.found || 0);
          reviewed += Number(result.processed || 0);
          created += Number(result.proposals || 0);
          failed += Number(result.failed || 0);
          if (result.error) errors.push(result.error);
        } catch (err) {
          errors.push(err.message || 'No se pudo revisar una de tus cuentas de correo.');
        }
      }
      await refreshProposals();
      window.dispatchEvent(new CustomEvent('verdia:vera-proposals-updated'));
      if (errors.length) {
        if (found) setEmailScanNotice(`Encontré ${found} aviso${found === 1 ? '' : 's'}; revisé ${reviewed} y preparé ${created} propuesta${created === 1 ? '' : 's'}.`);
        setEmailScanError(errors.join(' '));
      } else if (found === 0) setEmailScanNotice('No encontré avisos nuevos de tus remitentes autorizados en los últimos 30 días. La búsqueda incluye correos archivados, pero no Spam ni Papelera.');
      else if (reviewed < found || failed > 0) setEmailScanNotice(`Encontré ${found} aviso${found === 1 ? '' : 's'}; revisé ${reviewed} y preparé ${created} propuesta${created === 1 ? '' : 's'}. Vera revisa hasta 10 avisos por intento y 30 cada 24 horas; puedes volver a pulsar el botón.`);
      else setEmailScanNotice(`Encontré y revisé ${reviewed} aviso${reviewed === 1 ? '' : 's'}; preparé ${created} propuesta${created === 1 ? '' : 's'}.`);
    } catch (err) {
      setEmailScanError(err.message || 'No se pudo revisar el correo. Inténtalo de nuevo.');
    } finally {
      setEmailScanLoading(false);
    }
  }

  useEffect(() => {
    refreshProposals();
    const timer = window.setInterval(refreshProposals, 30_000);
    window.addEventListener('verdia:vera-proposals-updated', refreshProposals);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('verdia:vera-proposals-updated', refreshProposals);
    };
  }, [refreshProposals]);

  useEffect(() => {
    latestMessageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, loading]);

  useEffect(() => {
    if (activeSection !== 'chat') return undefined;
    const frame = window.requestAnimationFrame(() => {
      const conversationElement = conversationScrollRef.current;
      if (conversationElement) conversationElement.scrollTop = conversationElement.scrollHeight;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeSection]);

  useEffect(() => {
    let active = true;
    async function restoreLatestConversation() {
      try {
        const { conversations } = await listVeraConversations();
        if (!active || !conversations?.length) return;
        const latest = await getVeraConversation(conversations[0].id);
        if (!active) return;
        setConversationId(latest.conversation.id);
        setMessages((latest.messages || []).map((item) => ({
          role: item.rol === 'USUARIO' ? 'user' : item.rol === 'SISTEMA' ? 'system' : 'vera',
          text: item.contenido,
          proposal: item.proposal,
          proposals: item.proposals || (item.proposal ? [item.proposal] : []),
        })));
        if (latest.messages?.some((item) => (item.proposals || (item.proposal ? [item.proposal] : [])).some((proposal) => proposal.status === 'PENDIENTE'))) {
          setProposalOptions(await getVeraProposalOptions());
        }
      } catch (err) {
        if (active) setError(err.message || 'No se pudo recuperar la conversación.');
      } finally {
        if (active) setRestoring(false);
      }
    }
    restoreLatestConversation();
    return () => { active = false; };
  }, []);

  async function askVera(event) {
    event.preventDefault();
    const text = query.trim() || (attachment ? 'Analiza el documento adjunto y resume la información financiera relevante.' : '');
    if ((!text && !attachment) || loading || restoring) return;

    setQuery('');
    setError('');
    setLoading(true);
    setVeraStatus('thinking');

    const analyzingTimer = window.setTimeout(() => setVeraStatus('analyzing'), 650);

    try {
      const encodedAttachment = attachment ? await readAttachment(attachment) : null;
      const result = await sendVeraMessage({
        message: text,
        conversationId,
        attachment: encodedAttachment,
      });

      const startsFreshThread = !conversationId || result.conversationId !== conversationId;
      setMessages((current) => [
        ...(startsFreshThread ? [] : current),
        { role: 'user', text: attachment ? `${text}\n📎 ${attachment.name}` : text },
        { role: 'vera', text: result.message?.content || 'Puedo ayudarte con esa consulta.', proposal: result.proposal, proposals: result.proposals || (result.proposal ? [result.proposal] : []), navigation: result.navigation },
      ]);
      setConversationId(result.conversationClosed ? null : result.conversationId);
      if (result.proposalOptions) setProposalOptions(result.proposalOptions);
      if (result.proposal || result.proposals?.length) {
        window.dispatchEvent(new CustomEvent('verdia:vera-proposals-updated'));
        refreshProposals();
      }
      setAttachment(null);
    } catch (err) {
      setMessages((current) => [...current, { role: 'user', text: attachment ? `${text}\n📎 ${attachment.name}` : text }]);
      setError(err.message || 'No fue posible consultar la información de Vera.');
    } finally {
      window.clearTimeout(analyzingTimer);
      setLoading(false);
      setVeraStatus('ready');
    }
  }

  function useExample(example) {
    setQuery(example);
    setError('');
  }

  async function startNewConversation() {
    const previousConversationId = conversationId;
    setConversationId(null);
    setMessages([]);
    setError('');
    setAttachment(null);
    if (previousConversationId) {
      try {
        await closeVeraConversation(previousConversationId);
      } catch (err) {
        setError(err.message || 'No se pudo cerrar la conversación anterior.');
      }
    }
  }

  function chooseAttachment(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const extension = file.name.split('.').pop()?.toLowerCase();
    const supported = ['pdf', 'docx', 'txt', 'csv', 'json', 'xml'];
    if (!supported.includes(extension)) {
      setAttachment(null);
      setError('Adjunta un PDF, DOCX, TXT, CSV, JSON o XML.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setAttachment(null);
      setError('El archivo debe pesar como máximo 5 MB.');
      return;
    }
    setError('');
    setAttachment(file);
  }

  function updateProposalStatus(proposalId, status) {
    setMessages((current) => current.map((message) => {
      const proposals = message.proposals?.map((proposal) => proposal.id === proposalId ? { ...proposal, status } : proposal);
      const proposal = message.proposal?.id === proposalId ? { ...message.proposal, status } : message.proposal;
      return proposals || proposal !== message.proposal ? { ...message, ...(proposals ? { proposals } : {}), proposal } : message;
    }));
    setPendingProposals((current) => current.filter((proposal) => String(proposal.id) !== String(proposalId)));
    window.dispatchEvent(new CustomEvent('verdia:vera-proposals-updated'));
  }

  const showWelcome = messages.length === 0 && !loading && !error;

  return (
    <div className="vera-page">
      <PageHeader />

      <main className="vera-layout">
        <section className="vera-chat-card card">
          <div className="vera-section-bar">
            <div className="vera-section-tabs" role="tablist" aria-label="Secciones de Vera">
              <button type="button" role="tab" aria-selected={activeSection === 'chat'} className={activeSection === 'chat' ? 'active' : ''} onClick={() => setActiveSection('chat')}>Conversación</button>
              <button type="button" role="tab" aria-selected={activeSection === 'proposals'} className={activeSection === 'proposals' ? 'active' : ''} onClick={() => setActiveSection('proposals')}>Propuestas{pendingProposals.length > 0 && <span>{pendingProposals.length}</span>}</button>
            </div>
            {activeSection === 'chat' && <div className="vera-new-conversation-row">
              <Link className="btn btn-outline" to="/soporte">
                <LifeBuoy size={16} /> Contactar soporte
              </Link>
              {messages.length > 0 && (
                <button className="btn btn-outline" type="button" onClick={startNewConversation}>
                  <Eraser size={16} /> Limpiar conversación
                </button>
              )}
            </div>}
          </div>
          {activeSection === 'proposals' ? (
            <section className="vera-proposals-section" role="tabpanel" aria-label="Propuestas pendientes">
              <header><div><h2>Propuestas para revisar</h2><p>Vera puede preparar movimientos y otros registros. Nada cambia hasta que confirmes cada propuesta.</p></div><div className="vera-proposals-tools"><button className="btn btn-outline" type="button" onClick={reviewConnectedEmail} disabled={emailScanLoading}><RefreshCw size={16} className={emailScanLoading ? 'is-spinning' : ''}/>{emailScanLoading ? 'Revisando correo…' : 'Revisar correo'}</button><strong>{pendingProposals.length} pendientes</strong></div></header>
              {emailScanError && <p className="vera-proposals-feedback is-error" role="alert">{emailScanError}</p>}
              {emailScanNotice && <p className="vera-proposals-feedback" role="status">{emailScanNotice}</p>}
              {proposalsLoading ? <p className="vera-proposals-state">Cargando propuestas…</p>
                : proposalsError ? <p className="vera-proposals-state is-error" role="alert">{proposalsError}</p>
                  : pendingProposals.length === 0 ? <div className="vera-proposals-empty"><Bot size={25}/><strong>No tienes propuestas pendientes</strong><p>Cuando Vera prepare algo para revisar, aparecerá aquí antes de modificar tus registros.</p></div>
                    : <div className="vera-proposals-list">{pendingProposals.map((proposal) => <article key={proposal.id} className="vera-pending-proposal"><div className="vera-pending-proposal-heading"><div><strong>{proposal.type === 'service' ? proposal.name : ['account', 'debt', 'goal', 'budget'].includes(proposal.type) ? (proposal.name || proposal.title || proposal.category) : proposal.description || (proposal.kind === 'income' ? 'Ingreso sugerido' : 'Gasto sugerido')}</strong><span>{proposal.conversationTitle || 'Propuesta de Vera'}{proposal.createdAt ? ` · ${new Intl.DateTimeFormat('es-CR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(proposal.createdAt))}` : ''}</span></div></div><VeraProposalCard proposal={proposal} options={proposalOptions} onResolved={updateProposalStatus}/></article>)}</div>}
            </section>
          ) : <>
          <div className="vera-conversation" ref={conversationScrollRef}>
            {showWelcome && (
              <div className="vera-welcome">
                <div className="vera-welcome-visual">
                  <img
                    src={getVeraImage(veraStatus)}
                    alt="Vera"
                    onError={(event) => { event.currentTarget.src = VERA_IMAGES.ready; }}
                  />
                </div>
                <div className="vera-welcome-copy">
                  <div>
                    <strong>¿En qué te ayudo?</strong>
                    <p>Puedo ayudarte a entender tus finanzas y preparar propuestas para que tú decidas.</p>
                  </div>
                </div>
              </div>
            )}

            {messages.map((message, index) => (
              <div key={`${message.role}-${index}`} className={`vera-message-row ${message.role === 'user' ? 'user' : message.role === 'system' ? 'system' : 'vera'}`}>
                {message.role === 'vera' && (
                  <div className="vera-mini-avatar">
                    <img
                    src={getVeraImage(veraStatus)}
                    alt=""
                    onError={(event) => { event.currentTarget.src = VERA_IMAGES.ready; }}
                  />
                  </div>
                )}
                <div className={message.role === 'user' ? 'vera-user-message' : message.role === 'system' ? 'vera-system-message' : 'vera-message-stack'}>
                  {message.role === 'vera' ? (
                    <div className="vera-answer"><strong>Vera</strong><VeraResponse text={message.text} /></div>
                  ) : <p>{message.text}</p>}
                  {message.role === 'vera' && (message.proposals?.length ? message.proposals : message.proposal ? [message.proposal] : []).map((proposal) => (
                    <VeraProposalCard key={proposal.id} proposal={proposal} options={proposalOptions} onResolved={updateProposalStatus} />
                  ))}
                  {message.role === 'vera' && message.navigation && <Link className="btn btn-primary vera-navigation-action" to={message.navigation.to}>{message.navigation.label}</Link>}
                </div>
              </div>
            ))}

            {loading && (
              <div className="vera-message-row vera">
                <div className="vera-mini-avatar">
                  <img
                    src={getVeraImage(veraStatus)}
                    alt=""
                    onError={(event) => { event.currentTarget.src = VERA_IMAGES.ready; }}
                  />
                </div>
                <div className="vera-loading">
                  <span>{veraStatus === 'thinking' ? 'Estoy pensando…' : 'Estoy analizando la información…'}</span>
                  <div className="vera-dots"><i /><i /><i /></div>
                </div>
              </div>
            )}

            {error && (
              <div className="vera-error-message">
                <strong>No pude completar la consulta.</strong>
                <span>{error}</span>
              </div>
            )}
            <div ref={latestMessageRef} aria-hidden="true" />
          </div>

          {showWelcome && (
            <div className="vera-examples">
              <span>Prueba con:</span>
              {examples.map((example) => (
                <button key={example} type="button" onClick={() => useExample(example)}>{example}</button>
              ))}
            </div>
          )}

          {attachment && (
            <div className="vera-attachment-chip">
              <Paperclip size={15} aria-hidden="true" />
              <span title={attachment.name}>{attachment.name}</span>
              <button type="button" onClick={() => setAttachment(null)} aria-label="Quitar archivo adjunto"><X size={15} /></button>
            </div>
          )}

          <form className="vera-input" onSubmit={askVera}>
            <input
              ref={attachmentInputRef}
              className="vera-file-input"
              type="file"
              accept=".pdf,.docx,.txt,.csv,.json,.xml,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/csv,application/json,application/xml"
              onChange={chooseAttachment}
              tabIndex={-1}
              aria-hidden="true"
            />
            <button className="vera-attach-button" type="button" onClick={() => attachmentInputRef.current?.click()} disabled={loading || restoring} aria-label="Adjuntar documento">
              <Paperclip size={19} />
            </button>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Escribe un mensaje a Vera…"
              aria-label="Escribir un mensaje a Vera"
            />
            <button type="submit" disabled={loading || restoring || (!query.trim() && !attachment)} aria-label="Enviar mensaje">
              <Send size={18} />
            </button>
          </form>
          </>}
        </section>
      </main>
    </div>
  );
}

function readAttachment(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const contentBase64 = result.includes(',') ? result.slice(result.indexOf(',') + 1) : '';
      const mimeByExtension = {
        pdf: 'application/pdf',
        docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        txt: 'text/plain',
        csv: 'text/csv',
        json: 'application/json',
        xml: 'application/xml',
      };
      const extension = file.name.split('.').pop()?.toLowerCase();
      resolve({ fileName: file.name, mimeType: mimeByExtension[extension], contentBase64 });
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo adjunto.'));
    reader.readAsDataURL(file);
  });
}
