import { useEffect, useMemo, useState } from 'react';
import {
  Zap, Droplets, Wifi, Phone, Monitor, MoreHorizontal, CalendarDays,
  CircleCheck, Plus, ReceiptText, ArrowRight, Clock3, ExternalLink,
  Upload, Bell, X, Eye, Check, Pencil, Trash2, History, Info,
} from 'lucide-react';
import SectionCard from '../../components/SectionCard/SectionCard.jsx';
import PageHeader from '../../components/PageHeader/PageHeader.jsx';
import Modal from '../../components/Modal/Modal.jsx';
import Toast from '../../components/Toast/Toast.jsx';
import MoneyInput, { parseMoneyInput } from '../../components/MoneyInput/MoneyInput.jsx';
import CustomSelect from '../../components/CustomSelect/CustomSelect.jsx';
import DatePicker from '../../components/DatePicker/DatePicker.jsx';
import { formatMoney, useFinanceData } from '../../context/FinanceDataContext.jsx';
import { analyzeServiceReceipt } from '../../services/vera.js';
import '../SimplePage.css';
import './Services.css';

const categories = [
  { value: 'electricity', label: 'Electricidad', Icon: Zap },
  { value: 'water', label: 'Agua', Icon: Droplets },
  { value: 'internet', label: 'Internet', Icon: Wifi },
  { value: 'phone', label: 'Telefonía', Icon: Phone },
  { value: 'tv', label: 'Cable / TV', Icon: Monitor },
  { value: 'other', label: 'Otros', Icon: MoreHorizontal },
];
const frequencies = [{ value: 'monthly', label: 'Mensual' }, { value: 'bimonthly', label: 'Cada dos meses' }, { value: 'weekly', label: 'Semanal' }, { value: 'yearly', label: 'Anual' }];
const providersByCategory = {
  electricity: ['ICE', 'CNFL', 'ESPH', 'JASEC', 'Coopelesca', 'Coopesantos', 'Coopeguanacaste', 'Coopealfaro'],
  water: ['AyA', 'ESPH', 'Municipalidad / Acueducto', 'ASADA'],
  internet: ['Kölbi', 'Claro', 'Liberty', 'Telecable', 'Metrocom', 'Otro'],
  phone: ['Kölbi', 'Claro', 'Liberty'],
  tv: ['Liberty', 'Telecable', 'Tigo', 'Claro', 'Sky', 'Cabletica'],
  other: [],
};


// Catálogo inicial de accesos oficiales para proveedores de Costa Rica.
// Solo se incluyen destinos oficiales identificados; no se inventan enlaces.
const providerPaymentCatalog = {
  ice: { url: 'https://www.grupoice.com/', action: 'Ir al sitio oficial' },
  cnfl: { url: 'https://www.cnfl.go.cr/', action: 'Consultar y pagar' },
  esph: { url: 'https://www.esph-sa.com/tramites/otras-formas-de-pago', action: 'Ver opciones de pago' },
  jasec: { url: 'https://www.jasec.go.cr/index.php/puntos-pago/', action: 'Ver opciones de pago' },
  coopelesca: { url: 'https://coopelesca.com/', action: 'Ir al sitio oficial' },
  coopesantos: { url: 'https://www.coopesantos.com/servicio-al-asociado/puntos-de-cobro/', action: 'Ver opciones de pago' },
  aya: { url: 'https://www.aya.go.cr/', action: 'Consultar opciones de pago' },
  kolbi: { url: 'https://www.kolbi.cr/', action: 'Consultar y pagar' },
  claro: { url: 'https://www.claro.cr/personas/ayuda/lugares-medios-pago/', action: 'Ver opciones de pago' },
  liberty: { url: 'https://libertycr.com/web/centro-de-ayuda/pagos', action: 'Consultar y pagar' },
  telecable: { url: 'https://pago.telecablecr.com/', action: 'Pagar en línea' },
};
const normalizeProvider = (provider = '') => provider.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const getProviderPaymentInfo = (provider) => providerPaymentCatalog[normalizeProvider(provider)] || null;

const todayISO = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const addMonths = (date, months) => {
  const d = new Date(`${date}T12:00:00`);
  const day = d.getDate();
  d.setMonth(d.getMonth() + months);
  if (d.getDate() < day) d.setDate(0);
  return d.toISOString().slice(0, 10);
};
const nextDueDate = (service) => {
  const due = service.dueDate;
  if (!due) return null;
  if (due >= todayISO()) return due;
  if (service.frequency === 'weekly') {
    const d = new Date(`${due}T12:00:00`);
    while (d.toISOString().slice(0, 10) < todayISO()) d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  }
  const step = service.frequency === 'bimonthly' ? 2 : service.frequency === 'yearly' ? 12 : 1;
  let next = due;
  while (next < todayISO()) next = addMonths(next, step);
  return next;
};
const periodKey = (date) => String(date || todayISO()).slice(0, 7);
const dateLabel = (date) => date ? new Date(`${date}T12:00:00`).toLocaleDateString('es-CR', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Sin fecha';
const daysUntil = (date) => Math.ceil((new Date(`${date}T12:00:00`) - new Date(`${todayISO()}T12:00:00`)) / 86400000);
const emptyService = { name: '', provider: '', category: 'electricity', reference: '', amount: '', currency: 'CRC', frequency: 'monthly', dueDate: todayISO(), reminderDays: '3' };
const validPaymentAmount = (amount) => Number.isFinite(amount) && amount > 0 && amount < 1e13;
const validPaymentDate = (date) => Boolean(date && date <= todayISO());

function receiptMessage(result, estimated, currency) {
  if (!result) return '';
  if (result.status === 'loading') return 'Vera está leyendo el comprobante…';
  if (result.status === 'too_large') return 'Vera puede leer archivos de hasta 3 MB. Ingresa el monto manualmente.';
  if (result.status === 'invalid') return 'Vera puede leer JPG, PNG, WebP y PDF con texto. Ingresa el monto manualmente.';
  if (result.status === 'unavailable') return 'El análisis de Vera no está disponible. Ingresa el monto manualmente.';
  if (result.status !== 'detected' || result.amount == null) return 'Vera no pudo identificar el monto y su moneda. Ingresa el monto manualmente.';
  const detected = `Vera detectó ${formatMoney(result.amount, result.currency)} (${result.currency}).`;
  if (result.currency !== currency) return `${detected} La moneda es distinta a la del servicio (${currency}). Revisa el monto manualmente.`;
  if (!(estimated > 0)) return `${detected} Este servicio tiene monto variable.`;
  const difference = Math.round((result.amount - estimated) * 100);
  const reference = formatMoney(estimated, currency);
  if (difference === 0) return `${detected} Coincide con el monto estimado de ${reference}.`;
  return `${detected} Son ${formatMoney(Math.abs(difference) / 100, currency)} de ${difference > 0 ? 'más' : 'menos'} respecto al monto estimado de ${reference}.`;
}

export default function Services() {
  const { data, addService, updateService, removeService, registerServicePayment, reviewServicePayment, applyFinanceCommand, getPeriodCalculations, periodCalculationsVersion } = useFinanceData();
  const services = data.services || [];
  const referenceDate = todayISO();
  const currentPeriod = periodKey(referenceDate);
  const [remoteServiceSummary, setRemoteServiceSummary] = useState(null);
  const [selectedId, setSelectedId] = useState('');
  const [tab, setTab] = useState('services');
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(emptyService);
  const [providerIsOther, setProviderIsOther] = useState(false);
  const [customProvider, setCustomProvider] = useState('');
  const [paymentForm, setPaymentForm] = useState({ amount: '', date: todayISO(), file: null, accountId: '' });
  const [paymentReview, setPaymentReview] = useState({ amount: '', date: '' });
  const [savingPayment, setSavingPayment] = useState(false);
  const [toast, setToast] = useState(null);
  const [activeInfo, setActiveInfo] = useState(null);

  useEffect(() => {
    let active = true;
    getPeriodCalculations([currentPeriod], { referenceDate }).then((result) => {
      if (active) setRemoteServiceSummary(result?.serviceSummary || null);
    });
    return () => { active = false; };
  }, [currentPeriod, data, getPeriodCalculations, periodCalculationsVersion, referenceDate]);

  const validServiceSummary = remoteServiceSummary?.referenceDate === referenceDate ? remoteServiceSummary : null;

  const selected = services.find((item) => item.id === selectedId) || services[0] || null;
  const modalService = services.find((item) => item.id === modal?.serviceId);
  const paymentToReview = modalService?.payments?.find((item) => item.id === modal?.paymentId);
  const receiptFile = modal?.type === 'payment' ? paymentForm.file : null;
  const paymentCurrency = modalService?.currency || 'CRC';

  useEffect(() => {
    if (!receiptFile) return;
    const controller = new AbortController();
    const showResult = (analysis) => {
      if (controller.signal.aborted) return;
      const date = validPaymentDate(analysis.date) ? analysis.date : null;
      setPaymentForm((current) => current.file === receiptFile ? {
        ...current,
        analysis: { ...analysis, date },
        amount: analysis.amount != null && analysis.currency === paymentCurrency
          ? String(analysis.amount)
          : current.amount,
        date: !current.dateEdited && date ? date : current.date,
      } : current);
    };
    analyzeServiceReceipt(receiptFile, controller.signal).then(showResult).catch((error) => {
      showResult({ status: error.status === 400 ? 'invalid' : 'unavailable' });
    });
    return () => controller.abort();
  }, [receiptFile, paymentCurrency]);
  const activeServices = services.filter((item) => item.active !== false);
  const enriched = useMemo(() => activeServices.map((service) => {
    const dueDate = nextDueDate(service);
    const days = dueDate ? daysUntil(dueDate) : null;
    const currentPeriod = dueDate ? periodKey(dueDate) : periodKey(todayISO());
    const submitted = (service.payments || []).some((payment) => payment.periodKey === currentPeriod && payment.status !== 'rejected');
    const serverState = validServiceSummary?.serviceStates?.[service.id];
    return serverState
      ? { ...service, ...serverState }
      : { ...service, dueDate, days, currentPeriod: dueDate ? periodKey(dueDate) : currentPeriod, submitted };
  }), [activeServices, currentPeriod, validServiceSummary]);
  const unpaid = enriched.filter((item) => !item.submitted && item.dueDate);
  const dueSoon = unpaid.filter((item) => item.days >= 0 && item.days <= 7);
  const unpaidCount = validServiceSummary?.unpaidCount ?? unpaid.length;
  const dueSoonCount = validServiceSummary?.dueSoonCount ?? dueSoon.length;
  const totalDueCRC = validServiceSummary?.totalDue?.CRC ?? unpaid.filter((item) => (item.currency || 'CRC') === 'CRC').reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const totalDueUSD = validServiceSummary?.totalDue?.USD ?? unpaid.filter((item) => item.currency === 'USD').reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const paidThisMonth = services.flatMap((item) => item.payments || []).filter((payment) => payment.status === 'confirmed' && String(payment.date).slice(0, 7) === currentPeriod);
  const paidCRC = validServiceSummary?.paidThisMonth?.CRC ?? paidThisMonth.filter((payment) => payment.currency === 'CRC').reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const paidUSD = validServiceSummary?.paidThisMonth?.USD ?? paidThisMonth.filter((payment) => payment.currency === 'USD').reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const formatCurrencyPair = (crc, usd) => [crc ? formatMoney(crc, 'CRC') : null, usd ? formatMoney(usd, 'USD') : null].filter(Boolean).join(' · ') || formatMoney(0, 'CRC');
  const accounts = (data.accounts || []).filter((account) => !account.archived);

  const openCreate = (category = 'electricity') => {
    setForm({ ...emptyService, category, provider: '' });
    setProviderIsOther(false);
    setCustomProvider('');
    setModal({ type: 'service' });
  };
  const openEdit = (service) => {
    const knownProviders = providersByCategory[service.category] || [];
    const isCustom = Boolean(service.provider) && !knownProviders.includes(service.provider);
    setForm({ ...emptyService, ...service, provider: isCustom ? '' : (service.provider || ''), amount: String(service.amount ?? '') });
    setProviderIsOther(isCustom);
    setCustomProvider(isCustom ? service.provider : '');
    setModal({ type: 'service', id: service.id });
  };
  const saveService = async (event) => {
    event.preventDefault();
    const provider = providerIsOther ? customProvider.trim() : form.provider.trim();
    if (!provider || !form.dueDate) {
      setToast({ message: 'Selecciona o escribe el proveedor y define la próxima fecha de pago.', type: 'warning' });
      return;
    }
    const categoryLabel = categories.find((item) => item.value === form.category)?.label || 'Servicio';
    const paymentInfo = getProviderPaymentInfo(provider);
    const payload = { ...form, name: form.name.trim() || `${categoryLabel} · ${provider}`, provider, amount: parseMoneyInput(form.amount), reminderDays: Number(form.reminderDays || 3), paymentUrl: paymentInfo?.url || '', active: true };
    const remote = await applyFinanceCommand({ action: 'save_service', id: modal.id, service: payload });
    if (remote.available) {
      if (!remote.success) {
        setToast({ message: remote.message || 'No se pudo guardar el servicio.', type: 'error' });
        return;
      }
      if (!modal.id) setSelectedId('');
      setModal(null);
      setToast({ message: modal.id ? 'El servicio se actualizó correctamente.' : 'El servicio se agregó correctamente.', type: 'success' });
      return;
    }
    if (modal.id) updateService(modal.id, payload);
    else {
      addService(payload);
      setSelectedId('');
    }
    setModal(null);
    setToast({ message: modal.id ? 'El servicio se actualizó correctamente.' : 'El servicio se agregó correctamente.', type: 'success' });
  };
  const openPayment = (service) => {
    setSelectedId(service.id);
    setPaymentForm({ id: `service-${crypto.randomUUID()}`, amount: '', date: todayISO(), file: null, accountId: '', analysis: null });
    setModal({ type: 'payment', serviceId: service.id });
  };
  const submitPayment = async (event) => {
    event.preventDefault();
    const service = modalService;
    const amount = Number(paymentForm.amount);
    if (savingPayment || paymentForm.analysis?.status === 'loading' || !service || !validPaymentAmount(amount)
      || !validPaymentDate(paymentForm.date) || !paymentForm.file || !paymentForm.accountId) return;
    const paymentId = paymentForm.id;
    const movement = {
      id: paymentId,
      date: paymentForm.date,
      name: `Pago de servicio: ${service.name}`,
      category: 'Servicios',
      type: 'expense',
      amount,
      currency: service.currency || 'CRC',
      status: 'planned',
      originAccountId: paymentForm.accountId,
      paymentMethod: 'account',
      serviceId: service.id,
      servicePaymentId: paymentId,
      receiptName: paymentForm.file.name,
      note: `Comprobante adjunto: ${paymentForm.file.name}`,
    };
    const payment = {
      id: paymentId, amount, date: paymentForm.date, currency: service.currency || 'CRC',
      periodKey: periodKey(nextDueDate(service) || todayISO()),
      receiptName: paymentForm.file.name, status: 'pending_confirmation',
    };
    setSavingPayment(true);
    const remote = await applyFinanceCommand({ action: 'create_service_payment', serviceId: service.id, payment, movement });
    setSavingPayment(false);
    if (remote.available && !remote.success) {
      setToast({ message: remote.message || 'No se pudo registrar el comprobante.', type: 'error' });
      return;
    }
    if (!remote.available) registerServicePayment(service.id, payment, movement);
    setModal(null);
    setToast({ message: 'Comprobante registrado. El pago queda pendiente de tu confirmación.', type: 'success' });
  };
  const openPaymentReview = (service, payment) => {
    setPaymentReview({ amount: String(payment.amount), date: payment.date });
    setModal({ type: 'review-payment', serviceId: service.id, paymentId: payment.id });
  };
  const savePaymentReview = async (confirm) => {
    const amount = Number(paymentReview.amount);
    const { date } = paymentReview;
    if (savingPayment || paymentToReview?.status !== 'pending_confirmation' || !validPaymentAmount(amount) || !validPaymentDate(date)) return;
    setSavingPayment(true);
    const remote = await applyFinanceCommand({
      action: confirm ? 'confirm_service_payment' : 'update_service_payment',
      serviceId: modalService.id, paymentId: paymentToReview.id, amount, date,
    });
    setSavingPayment(false);
    if (remote.available && !remote.success) {
      setToast({ message: remote.message || 'No se pudo actualizar el pago.', type: 'error' });
      return;
    }
    if (!remote.available) {
      const movement = data.movements.find((item) => item.id === paymentToReview.movementId && item.status === 'planned');
      if (!movement) {
        setToast({ message: 'El movimiento del pago ya no está disponible para revisar.', type: 'error' });
        return;
      }
      reviewServicePayment(modalService.id, paymentToReview.id, { amount, date, confirm });
    }
    setModal(null);
    setToast({ message: confirm ? 'El pago fue confirmado y agregado a tus movimientos.' : 'Cambios guardados. El pago sigue pendiente de confirmar.', type: 'success' });
  };
  const serviceIcon = (category) => categories.find((item) => item.value === category) || categories[5];
  const latestPayments = (service) => [...(service.payments || [])].sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 3);
  const pendingReview = services.flatMap((service) => (service.payments || []).filter((payment) => payment.status === 'pending_confirmation').map((payment) => ({ service, payment })));

  return (
    <div className="simple-page services-page services-redesign">
      <PageHeader />
      <div className="services-heading-row">
        <div className="services-summary-grid">
          <article className="services-summary-card">
            <span className="services-summary-icon services-summary-green"><CalendarDays size={21} /></span>
            <div><small>Por pagar</small><strong>{formatCurrencyPair(totalDueCRC, totalDueUSD)}</strong><span>{unpaidCount} servicios</span></div>
          </article>
          <article className="services-summary-card">
            <span className="services-summary-icon services-summary-amber"><Clock3 size={21} /></span>
            <div><small>Próximos vencimientos</small><strong>{dueSoonCount}</strong><span>en los próximos 7 días</span></div>
          </article>
          <article className="services-summary-card">
            <span className="services-summary-icon services-summary-green"><CircleCheck size={21} /></span>
            <div><small>Pagados este mes</small><strong>{formatCurrencyPair(paidCRC, paidUSD)}</strong><span>pagos confirmados</span></div>
          </article>
        </div>
        <button type="button" className="primary-button services-add-button" onClick={() => openCreate()}>
          <Plus size={18} /> Agregar servicio
        </button>
      </div>

      <div className="services-workspace">
        <section className="services-list-column">
          <div className="services-tabs" role="tablist" aria-label="Secciones de servicios">
            <button type="button" className={tab === 'services' ? 'active' : ''} onClick={() => setTab('services')}>Mis servicios</button>
            <button type="button" className={tab === 'upcoming' ? 'active' : ''} onClick={() => setTab('upcoming')}>Próximos pagos <span>{dueSoonCount}</span></button>
            <button type="button" className={tab === 'history' ? 'active' : ''} onClick={() => setTab('history')}>Historial</button>
          </div>
          {pendingReview.length > 0 && (
            <div className="services-review-notice"><Info size={17} /> Tienes {pendingReview.length} {pendingReview.length === 1 ? 'pago pendiente' : 'pagos pendientes'} de confirmar.</div>
          )}
          <div className="services-record-list">
            {(tab === 'history' ? [] : enriched.filter((item) => tab !== 'upcoming' || (item.days !== null && item.days <= 7))).map((service) => {
              const { Icon, label } = serviceIcon(service.category);
              const isSelected = selected?.id === service.id;
              const periodPayments = (service.payments || []).filter((payment) => payment.periodKey === service.currentPeriod);
              const isPaid = periodPayments.some((payment) => payment.status === 'confirmed');
              const needsConfirmation = periodPayments.some((payment) => payment.status === 'pending_confirmation');
              const isDue = service.days !== null && service.days <= 3;
              const status = isPaid ? 'paid' : needsConfirmation ? 'pending' : isDue ? 'due' : 'upcoming';
              const statusLabel = { paid: 'Pagado', pending: 'Por confirmar', due: 'Por pagar', upcoming: 'Próximo' }[status];
              const dueLabel = service.days === null ? 'Sin fecha' : service.days === 0 ? 'Vence hoy' : service.days > 0 ? `Vence en ${service.days} días` : `Venció hace ${Math.abs(service.days)} días`;
              return (
                <button type="button" key={service.id} className={`services-record ${isSelected ? 'selected' : ''}`} onClick={() => setSelectedId(service.id)}>
                  <span className={`services-record-icon services-tone-${service.category}`}><Icon size={21} /></span>
                  <span className="services-record-copy"><strong>{service.name}</strong><small>{service.provider || 'Proveedor por definir'}</small></span>
                  <span className="services-record-due"><CalendarDays size={15} />{isPaid ? 'Pago confirmado' : needsConfirmation ? 'Falta confirmar el pago' : dueLabel}</span>
                  <strong className="services-record-amount">{service.amount ? formatMoney(service.amount, service.currency) : 'Monto variable'}</strong>
                  <span className={`services-status status-${status}`}>{statusLabel}</span>
                  <ArrowRight size={17} className="services-record-arrow" />
                </button>
              );
            })}
            {tab === 'history' && services.flatMap((service) => (service.payments || []).map((payment) => ({ service, payment }))).sort((a,b) => String(b.payment.date).localeCompare(String(a.payment.date))).map(({ service, payment }) => (
              <article className="services-history-row" key={payment.id}>
                <span><strong>{service.name}</strong><small>{dateLabel(payment.date)} · {payment.status === 'confirmed' ? 'Confirmado' : 'Pendiente de confirmar'}</small></span>
                <strong>{formatMoney(payment.amount, payment.currency)}</strong>
                {payment.status === 'pending_confirmation' && <button type="button" onClick={() => openPaymentReview(service, payment)}>Revisar pago</button>}
              </article>
            ))}
            {((tab === 'history' && services.every((service) => !(service.payments || []).length)) || (tab !== 'history' && !enriched.some((item) => tab !== 'upcoming' || (item.days !== null && item.days <= 7)))) && (
              <div className="services-empty"><ReceiptText size={26} /><strong>{tab === 'history' ? 'Aún no hay pagos registrados' : 'Todavía no tienes servicios'}</strong><span>{tab === 'history' ? 'Los pagos y sus comprobantes aparecerán aquí.' : 'Agrega tu primer servicio para organizar sus vencimientos.'}</span>{tab !== 'history' && <button type="button" onClick={() => openCreate()}>Agregar servicio</button>}</div>
            )}
          </div>
        </section>

        <aside className="services-detail-panel">
          {selected ? (() => {
            const { Icon, label } = serviceIcon(selected.category);
            const selectedDerived = enriched.find((item) => item.id === selected.id) || selected;
            const dueDate = selectedDerived.dueDate ?? nextDueDate(selected);
            const days = selectedDerived.days ?? (dueDate ? daysUntil(dueDate) : null);
            const latest = latestPayments(selected);
            const currentPending = (selected.payments || []).find((payment) => payment.status === 'pending_confirmation');
            return <>
              <div className="services-detail-header">
                <span className={`services-detail-icon services-tone-${selected.category}`}><Icon size={27} /></span>
                <div><h2>{selected.name}</h2><span>{selected.provider}{selected.reference ? ` · ${selected.reference}` : ''}</span></div>
                <button type="button" className="action-hover-button action-edit services-action-hover" aria-label="Editar servicio" onClick={() => openEdit(selected)}><Pencil size={17} /><span>Editar</span></button>
                <button type="button" className="action-hover-button action-delete action-danger services-action-hover" aria-label="Eliminar servicio" onClick={() => setModal({ type: 'delete', serviceId: selected.id })}><Trash2 size={17} /><span>Eliminar</span></button>
              </div>
              {currentPending ? (
                <div className="services-alert services-alert-review"><Clock3 size={20} /><div><strong>Comprobante pendiente de confirmar</strong><span>{currentPending.receiptName} · {dateLabel(currentPending.date)}</span></div></div>
              ) : (
                <div className={`services-alert ${days !== null && days <= 3 ? 'services-alert-due' : 'services-alert-info'}`}>
                  <Bell size={20} /><div><strong>{days === 0 ? 'Vence hoy' : days !== null && days < 0 ? 'Fecha de pago vencida' : `Próximo vencimiento: ${dateLabel(dueDate)}`}</strong><span>{days !== null && days > 0 ? `Te avisaremos ${selected.reminderDays} días antes y el día del vencimiento.` : 'Registra el pago para mantener tu control al día.'}</span></div>
                </div>
              )}
              <div className="services-detail-stats">
                <div><small>Monto estimado</small><strong>{selected.amount ? formatMoney(selected.amount, selected.currency) : 'Variable'}</strong></div>
                <div><small>Frecuencia</small><strong>{frequencies.find((item) => item.value === selected.frequency)?.label || 'Mensual'}</strong></div>
                <div><small>Próximo vencimiento</small><strong>{dateLabel(dueDate)}</strong></div>
              </div>
              <div className="services-detail-actions">
                {(() => {
                  const paymentInfo = getProviderPaymentInfo(selected.provider);
                  const paymentUrl = paymentInfo?.url || selected.paymentUrl;
                  return paymentUrl
                    ? <a className="services-pay-link" href={paymentUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={18} /> {paymentInfo?.action || `Cómo pagar en ${selected.provider}`}</a>
                    : <button type="button" className="services-pay-link services-pay-link-unavailable" onClick={() => setToast({ message: `Aún no tenemos un acceso oficial verificado para ${selected.provider}.`, type: 'info' })}><ExternalLink size={18} /> Cómo pagar</button>;
                })()}
                <button type="button" className="services-upload-button" onClick={() => openPayment(selected)}><Upload size={18} /> Subir comprobante</button>
              </div>
              <div className="services-payment-hint"><Info size={17} /><span>Al adjuntar el comprobante se detienen los avisos de este periodo. El movimiento queda planificado hasta que confirmes el pago.</span></div>
              <div className="services-history-header"><h3>Últimos pagos</h3><button type="button" onClick={() => setTab('history')}>Ver historial <ArrowRight size={15} /></button></div>
              {latest.length ? <div className="services-latest-list">{latest.map((payment) => (
                <article className="services-latest-row" key={payment.id}>
                  <span className={`services-latest-check ${payment.status === 'confirmed' ? 'confirmed' : ''}`}>{payment.status === 'confirmed' ? <Check size={15} /> : <Clock3 size={15} />}</span>
                  <span className="services-latest-copy"><strong>{payment.status === 'confirmed' ? 'Pagado' : 'Pendiente de confirmar'}</strong><small>{dateLabel(payment.date)}</small></span>
                  <strong>{formatMoney(payment.amount, payment.currency)}</strong>
                  {payment.status === 'pending_confirmation' && <button type="button" onClick={() => openPaymentReview(selected, payment)}>Revisar pago</button>}
                </article>
              ))}</div> : <p className="services-no-history">Los pagos registrados aparecerán aquí.</p>}
            </>;
          })() : <div className="services-empty services-detail-empty"><ReceiptText size={30} /><strong>Selecciona un servicio</strong><span>Consulta sus vencimientos, registra pagos y revisa el historial.</span></div>}
        </aside>
      </div>

      {modal?.type === 'service' && (
        <Modal title={modal.id ? 'Editar servicio' : 'Agregar servicio'} description="Guarda los datos necesarios para organizar sus pagos y vencimientos." size="large" onClose={() => setModal(null)} className="services-modal">
          <form className="services-form" onSubmit={saveService}>
            <div className="services-form-grid">
              <label>Categoría<CustomSelect value={form.category} options={categories.map(({ value, label }) => ({ value, label }))} onChange={(value) => { setForm({ ...form, category: value, provider: '' }); setProviderIsOther(false); setCustomProvider(''); }} ariaLabel="Categoría del servicio" className="modal-select" /></label>
              <label><span className="services-field-heading">Proveedor<button type="button" className={`services-info-tip ${activeInfo === 'provider' ? 'is-open' : ''}`} onClick={() => setActiveInfo(activeInfo === 'provider' ? null : 'provider')} data-tooltip="Cuando exista un acceso oficial identificado para el proveedor, Verdia lo mostrará en el detalle del servicio." aria-label="Más información sobre el acceso oficial del proveedor"><Info size={14} /></button></span><CustomSelect value={providerIsOther ? '__other__' : form.provider} options={[{ value: '', label: 'Selecciona un proveedor' }, ...(providersByCategory[form.category] || []).filter((provider) => provider !== 'Otro').map((provider) => ({ value: provider, label: provider })), { value: '__other__', label: 'Otro' }]} onChange={(value) => { setProviderIsOther(value === '__other__'); setCustomProvider(''); setForm({ ...form, provider: value === '__other__' ? '' : value }); }} ariaLabel="Proveedor del servicio" className="modal-select" /></label>
              {providerIsOther && <label>Nombre del proveedor<input autoFocus required value={customProvider} onChange={(e) => setCustomProvider(e.target.value)} placeholder="Escribe el proveedor" /></label>}
              <label><span className="services-field-heading">Nombre para identificarlo <span className="services-optional">(opcional)</span></span><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={providerIsOther && customProvider ? `${categories.find((item) => item.value === form.category)?.label} · ${customProvider}` : `Ej. ${categories.find((item) => item.value === form.category)?.label} de mi casa`} /></label>
              <label><span className="services-field-heading">Número de contrato o referencia <span className="services-optional">(opcional)</span></span><input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} placeholder="Número de abonado o contrato" /></label>
              <label><span className="services-field-heading">Monto estimado <span className="services-optional">(opcional)</span><button type="button" className={`services-info-tip ${activeInfo === 'amount' ? 'is-open' : ''}`} onClick={() => setActiveInfo(activeInfo === 'amount' ? null : 'amount')} data-tooltip="Es un monto de referencia. Al registrar cada pago podrás indicar el importe real. Verdia no realiza el pago por ti." aria-label="Más información sobre el monto estimado"><Info size={14} /></button></span><MoneyInput value={form.amount} onChange={(value) => setForm({ ...form, amount: value })} currency={form.currency} placeholder="0" /></label>
              <label>Moneda<CustomSelect value={form.currency} options={[{ value: 'CRC', label: 'CRC · Colones' }, { value: 'USD', label: 'USD · Dólares' }]} onChange={(value) => setForm({ ...form, currency: value })} ariaLabel="Moneda" className="modal-select" /></label>
              <label>Frecuencia<CustomSelect value={form.frequency} options={frequencies} onChange={(value) => setForm({ ...form, frequency: value })} ariaLabel="Frecuencia de pago" className="modal-select" /></label>
              <label>Próxima fecha de pago<DatePicker value={form.dueDate} onChange={(value) => setForm({ ...form, dueDate: value })} ariaLabel="Próxima fecha de pago" /></label>
              <label>Recordarme con anticipación<CustomSelect value={form.reminderDays} options={[{ value: '1', label: '1 día antes' }, { value: '3', label: '3 días antes' }, { value: '5', label: '5 días antes' }, { value: '7', label: '7 días antes' }]} onChange={(value) => setForm({ ...form, reminderDays: value })} ariaLabel="Anticipación del recordatorio" className="modal-select" /></label>
            </div>
            <div className="services-form-footer"><button type="button" className="secondary-button" onClick={() => setModal(null)}>Cancelar</button><button type="submit" className="primary-button">{modal.id ? 'Guardar cambios' : 'Agregar servicio'}</button></div>
          </form>
        </Modal>
      )}

      {modal?.type === 'payment' && modalService && (
        <Modal title="Registrar pago" description={`Adjunta el comprobante de ${modalService.name}. El pago quedará pendiente de tu confirmación.`} size="large" onClose={() => !savingPayment && setModal(null)} className="services-modal">
          <form className="services-form" onSubmit={submitPayment}>
            <p className="services-form-note">Vera lee el comprobante para detectar el monto y la fecha del pago. Puedes revisarlos y editarlos antes de registrarlo.</p>
            <div className="services-form-grid">
              <label>Monto pagado<MoneyInput required disabled={paymentForm.analysis?.status === 'loading' || savingPayment} value={paymentForm.amount} onChange={(amount) => setPaymentForm((current) => ({ ...current, amount }))} currency={paymentCurrency} placeholder="0" /></label>
              <label>Fecha del pago<DatePicker value={paymentForm.date} onChange={(date) => setPaymentForm((current) => ({ ...current, date, dateEdited: true }))} ariaLabel="Fecha del pago" /></label>
              <label>Cuenta de origen<select value={paymentForm.accountId} onChange={(e) => { const accountId = e.target.value; setPaymentForm((current) => ({ ...current, accountId })); }}><option value="">Selecciona una cuenta</option>{accounts.filter((account) => account.currency === paymentCurrency).map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}</select></label>
              <label>Comprobante<input required disabled={savingPayment} type="file" accept="image/*,.pdf" onChange={(e) => {
                const file = e.target.files?.[0] || null;
                setPaymentForm((current) => ({
                  ...current, file, amount: '',
                  date: current.analysis?.date && !current.dateEdited ? todayISO() : current.date,
                  dateEdited: false,
                  analysis: file ? { status: 'loading' } : null,
                }));
              }} /></label>
            </div>
            {paymentForm.analysis && <p className="services-form-note" role="status">
              {receiptMessage(paymentForm.analysis, Number(modalService.amount), paymentCurrency)}
              {paymentForm.analysis.status !== 'loading' && (paymentForm.analysis.date
                ? ` Fecha detectada: ${dateLabel(paymentForm.analysis.date)}.`
                : ' Revisa la fecha del pago.')}
            </p>}
            {paymentForm.date > referenceDate && <p className="services-form-note" role="status">La fecha del pago no puede ser posterior a hoy.</p>}
            <div className="services-form-footer"><button type="button" className="secondary-button" disabled={savingPayment} onClick={() => setModal(null)}>Cancelar</button><button type="submit" className="primary-button" disabled={savingPayment || paymentForm.analysis?.status === 'loading' || !paymentForm.file || !paymentForm.accountId || !validPaymentAmount(Number(paymentForm.amount)) || !validPaymentDate(paymentForm.date)}>Registrar comprobante</button></div>
          </form>
        </Modal>
      )}

      {modal?.type === 'review-payment' && paymentToReview?.status === 'pending_confirmation' && (
        <Modal title="Revisar pago" description={`Verifica el monto y la fecha del pago a ${modalService.name}.`} onClose={() => !savingPayment && setModal(null)} className="services-modal">
          <form className="services-form" onSubmit={(event) => {
            event.preventDefault();
            savePaymentReview(false);
          }}>
            {paymentToReview.receiptName && <div className="services-file-selected"><ReceiptText size={18} /><span>{paymentToReview.receiptName}</span></div>}
            <div className="services-form-grid">
              <label>Monto pagado<MoneyInput required value={paymentReview.amount} onChange={(amount) => setPaymentReview((current) => ({ ...current, amount }))} currency={paymentToReview.currency} /></label>
              <label>Fecha del pago<DatePicker value={paymentReview.date} onChange={(date) => setPaymentReview((current) => ({ ...current, date }))} ariaLabel="Fecha del pago" /></label>
            </div>
            {paymentReview.date > referenceDate && <p className="services-form-note" role="status">La fecha del pago no puede ser posterior a hoy.</p>}
            <div className="services-form-footer services-review-footer">
              <button type="submit" className="secondary-button" disabled={savingPayment || !validPaymentAmount(Number(paymentReview.amount)) || !validPaymentDate(paymentReview.date)}>Guardar cambios</button>
              <button type="button" className="primary-button" disabled={savingPayment || !validPaymentAmount(Number(paymentReview.amount)) || !validPaymentDate(paymentReview.date)} onClick={() => savePaymentReview(true)}>Confirmar pago</button>
            </div>
          </form>
        </Modal>
      )}

      {modal?.type === 'delete' && (
        <Modal title="Eliminar servicio" description="Se eliminará de tu lista de servicios. Los movimientos e historial existentes se conservarán." onClose={() => setModal(null)}>
        <div className="services-delete-confirm"><p>¿Deseas eliminar <strong>{selected?.name}</strong>?</p><div className="services-form-footer"><button type="button" className="secondary-button" onClick={() => setModal(null)}>Cancelar</button><button type="button" className="primary-button" onClick={async () => { const remote = await applyFinanceCommand({ action: 'delete_service', id: modal.serviceId }); if (remote.available && !remote.success) { setToast({ message: remote.message || 'No se pudo eliminar el servicio.', type: 'error' }); return; } if (!remote.available) removeService(modal.serviceId); setSelectedId(''); setModal(null); setToast({ message: 'El servicio fue eliminado.', type: 'success' }); }}>Eliminar servicio</button></div></div>
        </Modal>
      )}
      <Toast message={toast?.message} type={toast?.type || 'success'} onClose={() => setToast(null)} />
    </div>
  );
}
