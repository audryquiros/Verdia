import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Car, Gamepad2, LockKeyhole, Pencil, PiggyBank, Plus, SlidersHorizontal, Trash2, Utensils } from 'lucide-react';
import PageHeader from '../../components/PageHeader/PageHeader.jsx';
import ProgressBar from '../../components/ProgressBar/ProgressBar.jsx';
import ViewSwitcher from '../../components/ViewSwitcher/ViewSwitcher.jsx';
import Modal from '../../components/Modal/Modal.jsx';
import Toast from '../../components/Toast/Toast.jsx';
import CustomSelect from '../../components/CustomSelect/CustomSelect.jsx';
import { formatMoney, useFinanceData } from '../../context/FinanceDataContext.jsx';
import { calculateSummary, getCurrentPeriodKey } from '../../utils/financeCalculations.js';
import '../SimplePage.css';
import './Budgets.css';
import { getCategoryColor } from '../../utils/categoryColors.js';
import MoneyInput from '../../components/MoneyInput/MoneyInput.jsx';

const icons = { Alimentación: Utensils, Transporte: Car, Entretenimiento: Gamepad2 };
const categoryOptions = ['Alimentación', 'Transporte', 'Entretenimiento', 'Salud', 'Hogar', 'Otros'].map((value) => ({ value, label: value }));
const typeOptions = [
  { value: 'FIJO', label: 'Fijo' },
  { value: 'TEMPORAL', label: 'Temporal' },
];
const emptyForm = { name: 'Alimentación', limit: '', type: 'FIJO' };

function BudgetIcon({ name }) {
  const Icon = icons[name] || Utensils;
  const visual = getCategoryColor(name);
  return <div className="budget-icon" style={{ background: visual.background, color: visual.color }} aria-hidden="true"><Icon size={19} strokeWidth={2} /></div>;
}

function formatPeriod(period) {
  const [year, month] = String(period).split('-').map(Number);
  if (!year || !month) return period;
  const label = new Intl.DateTimeFormat('es-CR', { month: 'long', year: 'numeric' }).format(new Date(year, month - 1, 1));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function comparePeriods(a, b) {
  return String(b).localeCompare(String(a));
}

function isCurrentPeriod(period) {
  return period === getCurrentPeriodKey();
}

export default function Budgets() {
  const { data, summary, addBudget, updateBudget, adjustBudget, removeBudget, ensureFixedBudgetsForPeriod, getPeriodCalculations, periodCalculationsVersion } = useFinanceData();
  const currentPeriod = getCurrentPeriodKey();
  const availablePeriods = Array.from(new Set([currentPeriod, ...(data.budgets || []).map((item) => item.period).filter(Boolean)])).sort(comparePeriods);
  const [selectedPeriod, setSelectedPeriod] = useState(currentPeriod);
  const [view, setView] = useState('cards');
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [pendingSave, setPendingSave] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [pendingAdjustment, setPendingAdjustment] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [comparisonModal, setComparisonModal] = useState(null);
  const feedbackTimer = useRef(null);

  const selectedPeriodDate = new Date(Number(selectedPeriod.slice(0, 4)), Number(selectedPeriod.slice(5, 7)) - 2, 1);
  const previousPeriod = `${selectedPeriodDate.getFullYear()}-${String(selectedPeriodDate.getMonth() + 1).padStart(2, '0')}`;
  const comparisonBasePeriod = comparisonModal?.basePeriod || previousPeriod;
  const comparisonCurrentPeriod = comparisonModal?.currentPeriod || selectedPeriod;
  const analysisPeriods = useMemo(() => [...new Set([selectedPeriod, previousPeriod, comparisonBasePeriod, comparisonCurrentPeriod])], [selectedPeriod, previousPeriod, comparisonBasePeriod, comparisonCurrentPeriod]);
  const [remoteAnalysis, setRemoteAnalysis] = useState(null);

  useEffect(() => {
    let active = true;
    getPeriodCalculations(analysisPeriods, { currency: summary.baseCurrency }).then((result) => {
      if (active) setRemoteAnalysis(result);
    });
    return () => { active = false; };
  }, [analysisPeriods, data, getPeriodCalculations, periodCalculationsVersion, summary.baseCurrency]);

  useEffect(() => {
    if (!availablePeriods.includes(selectedPeriod)) setSelectedPeriod(currentPeriod);
  }, [availablePeriods.join('|'), currentPeriod, selectedPeriod]);

  useEffect(() => {
    ensureFixedBudgetsForPeriod(selectedPeriod);
  }, [selectedPeriod, ensureFixedBudgetsForPeriod]);

  useEffect(() => () => feedbackTimer.current && clearTimeout(feedbackTimer.current), []);

  const localPeriodSummary = calculateSummary(data, selectedPeriod);
  const validRemoteAnalysis = remoteAnalysis?.currency === summary.baseCurrency ? remoteAnalysis : null;
  const selectedServerPeriod = validRemoteAnalysis?.periodSummaries?.[selectedPeriod];
  const periodSummary = selectedServerPeriod ? { ...localPeriodSummary, spentByCategory: selectedServerPeriod.spentByCategory, periodPlanned: [] } : localPeriodSummary;
  const selectedIsCurrent = isCurrentPeriod(selectedPeriod);
  const selectedIsPast = selectedPeriod < currentPeriod;
  const selectedIsFuture = selectedPeriod > currentPeriod;

  const showFeedback = (message, tone = 'success') => {
    setFeedback({ message, tone });
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    feedbackTimer.current = setTimeout(() => setFeedback(null), 3200);
  };

  const openCreate = () => {
    setForm({ ...emptyForm });
    setModal({ mode: 'create' });
  };

  const openEdit = (item) => {
    if (!selectedIsFuture) return;
    setForm({ name: item.name, limit: item.limit, type: item.type || 'FIJO' });
    setModal({ mode: 'edit', id: item.id });
  };

  const openAdjustment = (item, suggestedLimit = '') => {
    if (!selectedIsCurrent) return;
    setPendingAdjustment({
      item,
      newLimit: suggestedLimit ? String(suggestedLimit) : '',
      reason: 'Cambio del límite',
      note: '',
    });
  };

  const submit = (event) => {
    event.preventDefault();
    const payload = {
      name: form.name,
      limit: Number(form.limit),
      currency: summary.baseCurrency,
      period: selectedPeriod,
      type: form.type,
      adjustments: modal.mode === 'edit' ? undefined : [],
    };
    if (!payload.name || payload.limit <= 0) return;
    if (modal.mode === 'edit' && !payload.adjustments) delete payload.adjustments;
    setPendingSave({ mode: modal.mode, id: modal.id, payload });
    setModal(null);
  };

  const executeSave = () => {
    if (!pendingSave) return;
    const { mode, id, payload } = pendingSave;
    if (mode === 'create') {
      addBudget(payload);
      showFeedback(`El presupuesto de ${payload.name} fue creado para ${formatPeriod(payload.period)}.`);
    } else {
      updateBudget(id, payload);
      showFeedback(`El presupuesto de ${payload.name} fue actualizado correctamente.`);
    }
    setPendingSave(null);
  };

  const executeAdjustment = () => {
    if (!pendingAdjustment) return;
    const newLimit = Number(pendingAdjustment.newLimit);
    if (!Number.isFinite(newLimit) || newLimit <= 0 || newLimit === Number(pendingAdjustment.item.limit)) return;
    adjustBudget(pendingAdjustment.item.id, {
      newLimit,
      reason: pendingAdjustment.reason,
      note: pendingAdjustment.note,
    });
    showFeedback(`El presupuesto de ${pendingAdjustment.item.name} fue ajustado de ${formatMoney(pendingAdjustment.item.limit, summary.baseCurrency)} a ${formatMoney(newLimit, summary.baseCurrency)}.`);
    setPendingAdjustment(null);
  };

  const requestDelete = (item) => {
    if (selectedIsPast) return;
    setPendingDelete({ item });
  };

  const executeDelete = () => {
    if (!pendingDelete) return;
    const name = pendingDelete.item.name;
    removeBudget(pendingDelete.item.id);
    setPendingDelete(null);
    showFeedback(`El presupuesto de ${name} fue eliminado correctamente.`);
  };

  const items = (data.budgets || [])
    .filter((item) => item.period === selectedPeriod)
    .map((item) => {
      const serverBudget = selectedServerPeriod?.budgetRows?.find((row) => row.id === item.id);
      const spent = periodSummary.spentByCategory[item.name] || 0;
      const planned = selectedServerPeriod
        ? selectedServerPeriod.plannedByCategory[item.name] || 0
        : periodSummary.periodPlanned
          .filter((movement) => movement.type === 'expense' && movement.category === item.name)
          .reduce((sum, movement) => sum + Number(movement.amount || 0), 0);
      return {
        ...item,
        spent: serverBudget?.spent ?? spent,
        planned: serverBudget?.planned ?? planned,
        value: serverBudget?.progress ?? (item.limit ? Math.min(100, Math.round((spent / item.limit) * 100)) : 0),
        availableAfterPlanned: serverBudget?.availableAfterPlanned ?? (item.limit - spent - planned),
      };
    });

  const previousServerPeriod = validRemoteAnalysis?.periodSummaries?.[previousPeriod];
  const previousSummary = previousServerPeriod ? { spentByCategory: previousServerPeriod.spentByCategory } : calculateSummary(data, previousPeriod);
  const comparisonItems = items.map((item) => {
    const previousBudget = (data.budgets || []).find((budget) => budget.period === previousPeriod && budget.name === item.name);
    const previousServerBudget = previousServerPeriod?.budgetRows?.find((row) => row.name === item.name);
    const previousSpent = previousServerBudget?.spent ?? previousSummary.spentByCategory[item.name] ?? 0;
    const previousLimit = previousServerBudget?.limit ?? (previousBudget ? Number(previousBudget.limit) : null);
    const previousSurplus = previousServerBudget?.surplus ?? (previousLimit !== null ? previousLimit - previousSpent : null);
    return { ...item, previousBudget, previousSpent, previousLimit, previousSurplus };
  });
  const fixedSuggestions = comparisonItems.filter((item) => item.type === 'FIJO' && item.previousSurplus !== null && item.previousSurplus > 0 && !(item.adjustments || []).length);

  const periodOptions = availablePeriods.map((period) => ({
    value: period,
    label: `${formatPeriod(period)}${period === currentPeriod ? ' · Actual' : ''}`,
  }));

  const comparisonPeriodOptions = availablePeriods.map((period) => ({
    value: period,
    label: formatPeriod(period),
  }));

  const comparisonBaseSummary = validRemoteAnalysis?.periodSummaries?.[comparisonBasePeriod] || calculateSummary(data, comparisonBasePeriod);
  const comparisonCurrentSummary = validRemoteAnalysis?.periodSummaries?.[comparisonCurrentPeriod] || calculateSummary(data, comparisonCurrentPeriod);
  const comparisonBudgetNames = Array.from(new Set([
    ...(data.budgets || []).filter((budget) => budget.period === comparisonBasePeriod).map((budget) => budget.name),
    ...(data.budgets || []).filter((budget) => budget.period === comparisonCurrentPeriod).map((budget) => budget.name),
  ]));
  const modalComparisonItems = comparisonBudgetNames.map((name) => {
    const baseBudget = (data.budgets || []).find((budget) => budget.period === comparisonBasePeriod && budget.name === name);
    const currentBudget = (data.budgets || []).find((budget) => budget.period === comparisonCurrentPeriod && budget.name === name);
    const baseServerBudget = validRemoteAnalysis?.periodSummaries?.[comparisonBasePeriod]?.budgetRows?.find((row) => row.name === name);
    const currentServerBudget = validRemoteAnalysis?.periodSummaries?.[comparisonCurrentPeriod]?.budgetRows?.find((row) => row.name === name);
    const baseSpent = baseServerBudget?.spent ?? comparisonBaseSummary.spentByCategory[name] ?? 0;
    const currentSpent = currentServerBudget?.spent ?? comparisonCurrentSummary.spentByCategory[name] ?? 0;
    const baseLimit = baseServerBudget?.limit ?? (baseBudget ? Number(baseBudget.limit) : null);
    const currentLimit = currentServerBudget?.limit ?? (currentBudget ? Number(currentBudget.limit) : null);
    const baseDifference = baseServerBudget?.surplus ?? (baseLimit === null ? null : baseLimit - baseSpent);
    const currentDifference = currentServerBudget?.surplus ?? (currentLimit === null ? null : currentLimit - currentSpent);
    return { name, baseBudget, currentBudget, baseSpent, currentSpent, baseLimit, currentLimit, baseDifference, currentDifference };
  });

  const openComparison = () => {
    setComparisonModal({ basePeriod: previousPeriod, currentPeriod: selectedPeriod });
  };

  return (
    <div className="simple-page budgets-page">
      <PageHeader action={
        <div className="budgets-page-actions">
          <div className="budgets-primary-actions">
            <button className="btn btn-primary" onClick={openCreate}><Plus size={16} />Nuevo presupuesto</button>
            <button className="btn btn-outline budget-compare-trigger" onClick={openComparison}><ArrowLeftRight size={16} />Comparar meses</button>
          </div>
          <ViewSwitcher value={view} onChange={setView} ariaLabel="Vista de presupuestos" options={[{ value: 'cards', label: 'Cards' }, { value: 'list', label: 'Lista' }]} />
        </div>
      } />

      <section className="budget-period-bar card" aria-label="Periodo de presupuestos">
        <div className="budget-period-copy">
          <span>Periodo consultado</span>
          <strong>{formatPeriod(selectedPeriod)}</strong>
          {selectedIsPast && <small><LockKeyhole size={13} /> Solo lectura · historial conservado</small>}
          {selectedIsCurrent && <small>Periodo actual · los cambios de límite se registran como ajustes</small>}
          {selectedIsFuture && <small>Periodo futuro · puedes planificar y modificar este presupuesto</small>}
        </div>
        <CustomSelect ariaLabel="Periodo de presupuestos" value={selectedPeriod} onChange={setSelectedPeriod} options={periodOptions} className="budget-period-select" />
      </section>

      {!!fixedSuggestions.length && ( 
        <section className="budget-suggestion card" aria-label="Sugerencias del periodo anterior">
          <div className="budget-suggestion-icon" aria-hidden="true"><PiggyBank size={19} strokeWidth={2} /></div>
          <div className="budget-suggestion-content">
            <strong>Hay sobrantes del periodo anterior</strong>
            <span>Tu presupuesto fijo se mantiene en {formatPeriod(selectedPeriod)}. Si quieres, puedes considerar el sobrante de {formatPeriod(previousPeriod)} al ajustar el nuevo límite.</span>
            <div className="budget-suggestion-list">
              {fixedSuggestions.map((item) => (
                <div className="budget-suggestion-row" key={`suggestion-${item.id}`} style={{ '--category-accent': getCategoryColor(item.name).border, '--category-soft': getCategoryColor(item.name).background, '--category-text': getCategoryColor(item.name).color }}>
                  <div className="budget-suggestion-category">
                    <BudgetIcon name={item.name} />
                    <span>{item.name}</span>
                  </div>
                  <div className="budget-suggestion-surplus">
                    <small>Sobrante</small>
                    <strong>Sobraron {formatMoney(item.previousSurplus, summary.baseCurrency)}</strong>
                  </div>
                  <button type="button" className="action-hover-button action-edit" onClick={() => selectedIsCurrent ? openAdjustment(item, Number(item.limit) + Number(item.previousSurplus || 0)) : openEdit(item)}>Revisar</button>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}



      {!items.length ? (
        <div className="budget-empty card">
          <LockKeyhole size={22} />
          <strong>No hay presupuestos para {formatPeriod(selectedPeriod)}</strong>
          <span>{selectedIsPast ? 'Este periodo no tiene presupuestos registrados. Los periodos anteriores se conservan cuando existen datos.' : 'Puedes crear un presupuesto para este periodo.'}</span>
          {!selectedIsPast && <button className="btn btn-primary" onClick={openCreate}><Plus size={16} />Crear presupuesto</button>}
        </div>
      ) : view === 'list' ? (
        <div className="budget-list card">
          {items.map((item) => (
            <article className="budget-list-item" style={{ '--category-color': getCategoryColor(item.name).color, '--category-border': getCategoryColor(item.name).border }} key={item.id}>
              <BudgetIcon name={item.name} />
              <div className="budget-list-content">
                <div className="budget-list-title-row">
                  <div className="budget-name-group"><h2>{item.name}</h2><span className={`budget-type-badge budget-type-${item.type === 'TEMPORAL' ? 'temporary' : 'fixed'}`}>{item.type === 'TEMPORAL' ? 'Temporal' : 'Fijo'}</span></div>
                  <div className="inline-actions">
                    {selectedIsCurrent && <button className="action-hover-button action-adjust" onClick={() => openAdjustment(item)} aria-label={`Ajustar presupuesto de ${item.name}`}><SlidersHorizontal size={15} /><span>Ajustar</span></button>}
                    {selectedIsFuture && <button className="action-hover-button action-edit" onClick={() => openEdit(item)} aria-label={`Editar presupuesto de ${item.name}`}><Pencil size={15} /><span>Editar</span></button>}
                    {!selectedIsPast && <button className="action-hover-button action-danger action-delete" onClick={() => requestDelete(item)} aria-label={`Eliminar presupuesto de ${item.name}`}><Trash2 size={15} /><span>Eliminar</span></button>}
                    {selectedIsPast && <span className="budget-locked-action"><LockKeyhole size={14} />Bloqueado</span>}
                  </div>
                </div>
                <div className="budget-list-values"><span>{formatMoney(item.spent)} de {formatMoney(item.limit)}</span><span>Disponible después de lo planificado: {formatMoney(item.availableAfterPlanned)}</span></div>
                <div className="budget-list-progress"><ProgressBar value={item.value} /><strong className={item.value > 50 ? 'is-over-fill' : ''}>{item.value}%</strong></div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="budget-grid">
          {items.map((item) => (
            <section className="budget-card card" style={{ '--category-color': getCategoryColor(item.name).color, '--category-border': getCategoryColor(item.name).border }} key={item.id}>
              <div className="budget-card-top">
                <BudgetIcon name={item.name} />
                <div className="budget-card-title">
                  <div className="budget-name-group"><h2>{item.name}</h2><span className={`budget-type-badge budget-type-${item.type === 'TEMPORAL' ? 'temporary' : 'fixed'}`}>{item.type === 'TEMPORAL' ? 'Temporal' : 'Fijo'}</span></div>
                  <div className="budget-line"><span>{formatMoney(item.spent)} de {formatMoney(item.limit)}</span></div>
                </div>
                <div className="inline-actions">
                  {selectedIsCurrent && <button className="action-hover-button action-adjust" onClick={() => openAdjustment(item)} aria-label={`Ajustar presupuesto de ${item.name}`}><SlidersHorizontal size={15} /><span>Ajustar</span></button>}
                  {selectedIsFuture && <button className="action-hover-button action-edit" onClick={() => openEdit(item)} aria-label={`Editar presupuesto de ${item.name}`}><Pencil size={15} /><span>Editar</span></button>}
                  {!selectedIsPast && <button className="action-hover-button action-danger action-delete" onClick={() => requestDelete(item)} aria-label={`Eliminar presupuesto de ${item.name}`}><Trash2 size={15} /><span>Eliminar</span></button>}
                  {selectedIsPast && <span className="budget-locked-action"><LockKeyhole size={14} />Bloqueado</span>}
                </div>
              </div>
              <div className="budget-progress"><ProgressBar value={item.value} /><strong className={item.value > 50 ? 'is-over-fill' : ''}>{item.value}%</strong></div>
              <div className="budget-derived"><span>Planificado: {formatMoney(item.planned)}</span><strong>Disponible después de lo planificado: {formatMoney(item.availableAfterPlanned)}</strong></div>
            </section>
          ))}
        </div>
      )}

      {comparisonModal && <Modal size="large" className="budget-comparison-dialog" title="Comparar meses" description="Compara presupuesto y gasto por categoría entre dos periodos." onClose={() => setComparisonModal(null)}>
        <div className="budget-comparison-modal">
          <div className="budget-comparison-controls">
            <div className="form-field">
              <label>Periodo anterior</label>
              <CustomSelect ariaLabel="Periodo anterior" value={comparisonBasePeriod} onChange={(value) => setComparisonModal((current) => ({ ...current, basePeriod: value }))} options={comparisonPeriodOptions} className="modal-select" />
            </div>
            <div className="budget-comparison-arrow-large" aria-hidden="true">→</div>
            <div className="form-field">
              <label>Periodo actual</label>
              <CustomSelect ariaLabel="Periodo actual" value={comparisonCurrentPeriod} onChange={(value) => setComparisonModal((current) => ({ ...current, currentPeriod: value }))} options={comparisonPeriodOptions} className="modal-select" />
            </div>
          </div>

          {!modalComparisonItems.length ? (
            <div className="budget-comparison-empty">No hay presupuestos registrados en ninguno de los periodos seleccionados.</div>
          ) : (
            <div className="budget-comparison-grid">
              {modalComparisonItems.map((item) => (
                <div className="budget-comparison-item" key={`modal-comparison-${item.name}`}>
                  <div className="budget-comparison-title"><BudgetIcon name={item.name} /><strong>{item.name}</strong></div>
                  <div className="budget-comparison-values">
                    <span><small>Presupuesto anterior</small><strong>{item.baseLimit === null ? '—' : formatMoney(item.baseLimit, summary.baseCurrency)}</strong></span>
                    <span className="budget-comparison-arrow">→</span>
                    <span><small>Presupuesto actual</small><strong>{item.currentLimit === null ? '—' : formatMoney(item.currentLimit, summary.baseCurrency)}</strong></span>
                  </div>
                  <div className="budget-comparison-spent">
                    <span>Gastado: {formatMoney(item.baseSpent, summary.baseCurrency)} → {formatMoney(item.currentSpent, summary.baseCurrency)}</span>
                    <span>
                      {item.baseDifference === null ? 'Sin presupuesto anterior' : item.baseDifference >= 0 ? `Sobraron ${formatMoney(item.baseDifference, summary.baseCurrency)}` : `Exceso de ${formatMoney(Math.abs(item.baseDifference), summary.baseCurrency)}`}
                      {' · '}
                      {item.currentDifference === null ? 'Sin presupuesto actual' : item.currentDifference >= 0 ? `Sobraron ${formatMoney(item.currentDifference, summary.baseCurrency)}` : `Exceso de ${formatMoney(Math.abs(item.currentDifference), summary.baseCurrency)}`}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>}

      {pendingSave && <Modal size="small" title={pendingSave.mode === 'create' ? 'Confirmar presupuesto' : 'Confirmar cambios'} description={pendingSave.mode === 'create' ? 'Revisa los datos antes de crear este presupuesto.' : 'Revisa los cambios antes de actualizar este presupuesto.'} onClose={() => setPendingSave(null)}>
        <div className="budget-confirmation">
          <div className="budget-confirmation-summary"><strong>{pendingSave.payload.name}</strong><span>{formatMoney(pendingSave.payload.limit, summary.baseCurrency)}</span></div>
          <p>{pendingSave.mode === 'create' ? `Se guardará como presupuesto ${pendingSave.payload.type === 'TEMPORAL' ? 'temporal' : 'fijo'} para ${formatPeriod(pendingSave.payload.period)}.` : `Se actualizará el presupuesto ${pendingSave.payload.type === 'TEMPORAL' ? 'temporal' : 'fijo'} para ${formatPeriod(pendingSave.payload.period)}.`}</p>
          <div className="modal-actions budget-confirmation-actions"><button type="button" className="btn btn-outline" onClick={() => setPendingSave(null)}>Volver</button><button type="button" className="btn btn-primary" onClick={executeSave}>{pendingSave.mode === 'create' ? 'Crear presupuesto' : 'Guardar cambios'}</button></div>
        </div>
      </Modal>}

      {pendingAdjustment && <Modal size="small" title={`Ajustar presupuesto · ${pendingAdjustment.item.name}`} description="El ajuste conserva el límite anterior y registra el nuevo valor para mantener trazabilidad." onClose={() => setPendingAdjustment(null)}>
        <form onSubmit={(event) => { event.preventDefault(); executeAdjustment(); }}>
          <div className="budget-adjustment-grid">
            <div className="adjustment-card"><div className="adjustment-card-label"><span>Límite vigente</span><span className="adjustment-label-badge adjustment-label-badge--calculated">VIGENTE</span></div><strong>{formatMoney(pendingAdjustment.item.limit, summary.baseCurrency)}</strong><small>Este es el límite vigente del presupuesto.</small></div>
            <div className="adjustment-card adjustment-card--observed"><div className="adjustment-card-label"><span>Nuevo límite</span><span className="adjustment-label-badge adjustment-label-badge--real">PROPUESTA</span></div><MoneyInput min="0" step="0.01" value={pendingAdjustment.newLimit} onChange={(value) => setPendingAdjustment({ ...pendingAdjustment, newLimit: value })} placeholder="Ingresa el nuevo límite" required /><small>Define el nuevo monto. Si vienes de una sugerencia, el valor considera el sobrante del periodo anterior.</small></div>
          </div>
          <div className="form-grid budget-adjustment-details">
            <div className="form-field"><label>Motivo</label><CustomSelect ariaLabel="Motivo del ajuste de presupuesto" value={pendingAdjustment.reason} onChange={(value) => setPendingAdjustment({ ...pendingAdjustment, reason: value })} options={[{ value: 'Cambio del límite', label: 'Cambio del límite' }, { value: 'Corrección', label: 'Corrección' }, { value: 'Replanificación', label: 'Replanificación' }]} className="modal-select" /></div>
            <div className="form-field form-field-full"><label htmlFor="budget-adjustment-note">Nota</label><input id="budget-adjustment-note" value={pendingAdjustment.note} onChange={(event) => setPendingAdjustment({ ...pendingAdjustment, note: event.target.value })} placeholder="Opcional: por qué cambiaste el límite" /></div>
          </div>
          <div className="budget-adjustment-impact"><span>Variación</span><strong>{formatMoney(Number(pendingAdjustment.newLimit || 0) - Number(pendingAdjustment.item.limit), summary.baseCurrency)}</strong></div>
          <div className="modal-actions"><button type="button" className="btn btn-outline" onClick={() => setPendingAdjustment(null)}>Cancelar</button><button type="submit" className="btn btn-primary" disabled={Number(pendingAdjustment.newLimit || 0) <= 0 || Number(pendingAdjustment.newLimit || 0) === Number(pendingAdjustment.item.limit)}>Confirmar ajuste</button></div>
        </form>
      </Modal>}

      {pendingDelete && <Modal size="small" title="Eliminar presupuesto" description="Esta acción eliminará el presupuesto seleccionado." onClose={() => setPendingDelete(null)}>
        <div className="budget-confirmation"><div className="budget-confirmation-summary budget-confirmation-summary--danger"><strong>{pendingDelete.item.name}</strong><span>{formatMoney(pendingDelete.item.limit, summary.baseCurrency)}</span></div><p>¿Confirmas que deseas eliminar este presupuesto? Esta acción no se puede deshacer desde esta pantalla.</p><div className="modal-actions budget-confirmation-actions"><button type="button" className="btn btn-outline" onClick={() => setPendingDelete(null)}>Cancelar</button><button type="button" className="btn btn-danger" onClick={executeDelete}>Eliminar presupuesto</button></div></div>
      </Modal>}

      <Toast message={feedback?.message} type={feedback?.tone === 'warning' ? 'warning' : feedback?.tone === 'error' ? 'error' : 'success'} onClose={() => setFeedback(null)} duration={3200} />

      {modal && <Modal className="budget-form-modal" title={modal.mode === 'create' ? 'Nuevo presupuesto' : 'Editar presupuesto'} description="Gastado se calcula únicamente con movimientos confirmados. Lo planificado se muestra aparte y no cambia tu balance." onClose={() => setModal(null)}>
        <form onSubmit={submit}>
          <div className="form-grid">
            <div className="form-field"><label>Categoría</label><CustomSelect ariaLabel="Categoría del presupuesto" value={form.name} onChange={(value) => setForm({ ...form, name: value })} options={categoryOptions} className="modal-select" /></div>
            <div className="form-field"><label htmlFor="budget-limit">Límite</label><MoneyInput id="budget-limit" min="0" step="0.01" value={form.limit} onChange={(value) => setForm({ ...form, limit: value })} required /></div>
            <div className="form-field"><label>Tipo</label><CustomSelect ariaLabel="Tipo de presupuesto" value={form.type} onChange={(value) => setForm({ ...form, type: value })} options={typeOptions} className="modal-select" /></div>
            <div className="form-field"><label>Periodo</label><div className="budget-form-period">{formatPeriod(selectedPeriod)}</div></div>
          </div>
          <p className="budget-type-help">Fijo: sirve como referencia para presupuestos recurrentes. Temporal: aplica solo a este periodo y no se considera una referencia para el siguiente.</p>
          <div className="modal-actions"><button type="button" className="btn btn-outline" onClick={() => setModal(null)}>Cancelar</button><button className="btn btn-primary">Guardar presupuesto</button></div>
        </form>
      </Modal>}
    </div>
  );
}
