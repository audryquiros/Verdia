import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Plus, Search, ShoppingBag, ReceiptText, ArrowDownLeft, Car, Pencil, XCircle, Check, ArrowLeftRight, CreditCard, BarChart3 } from 'lucide-react';
import SectionCard from '../../components/SectionCard/SectionCard.jsx';
import PageHeader from '../../components/PageHeader/PageHeader.jsx';
import MovementRow from '../../components/MovementRow/MovementRow.jsx';
import CustomSelect from '../../components/CustomSelect/CustomSelect.jsx';
import Modal from '../../components/Modal/Modal.jsx';
import Toast from '../../components/Toast/Toast.jsx';
import CreditCardSelector from './CreditCardSelector.jsx';
import { formatMoney, useFinanceData } from '../../context/FinanceDataContext.jsx';
import '../SimplePage.css';
import './Movements.css';
import { getCategoryColor } from '../../utils/categoryColors.js';
import { calculateAccountBalance, calculateGoalSaved } from '../../utils/financeCalculations.js';
import MoneyInput from '../../components/MoneyInput/MoneyInput.jsx';

function formatPeriod(year, month) {
  return new Date(year, month, 1).toLocaleDateString('es-CR', { month: 'long', year: 'numeric' }).replace(/^./, (c) => c.toUpperCase());
}

function getCurrentPeriod() {
  const now = new Date();
  return formatPeriod(now.getFullYear(), now.getMonth());
}

function getPeriodOptions(movements) {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const currentYearMonthsWithData = new Set(
    movements
      .filter((item) => new Date(`${item.date}T12:00:00`).getFullYear() === currentYear)
      .map((item) => new Date(`${item.date}T12:00:00`).getMonth())
  );
  const options = [];
  for (let month = currentMonth; month >= 0; month -= 1) options.push(formatPeriod(currentYear, month));

  if (currentYearMonthsWithData.size >= 3) {
    const previousYear = currentYear - 1;
    for (let month = 11; month >= 0; month -= 1) options.push(formatPeriod(previousYear, month));
  }

  return options;
}

function parsePeriodLabel(label) {
  const [monthName, yearText] = String(label || '').split(' ');
  const month = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'].indexOf(String(monthName).toLowerCase());
  const year = Number(yearText);
  return month >= 0 && Number.isFinite(year) ? { year, month } : null;
}

function comparePeriodData(movements, periodLabel) {
  const parsed = parsePeriodLabel(periodLabel);
  if (!parsed) return null;
  const build = (year) => {
    const periodMovements = movements.filter((movement) => {
      const date = new Date(`${movement.date}T12:00:00`);
      return date.getFullYear() === year && date.getMonth() === parsed.month;
    });
    const confirmed = periodMovements.filter((movement) => movement.status === 'confirmed');
    const incomeByCurrency = {};
    const expenseByCurrency = {};
    confirmed.forEach((movement) => {
      const currency = movement.currency || 'CRC';
      if (movement.type === 'income') incomeByCurrency[currency] = (incomeByCurrency[currency] || 0) + Number(movement.amount || 0);
      if (['expense','card_expense'].includes(movement.type)) expenseByCurrency[currency] = (expenseByCurrency[currency] || 0) + Number(movement.amount || 0);
    });
    const currencies = [...new Set([...Object.keys(incomeByCurrency), ...Object.keys(expenseByCurrency)])];
    return {
      label: formatPeriod(year, parsed.month),
      count: confirmed.length,
      incomeByCurrency,
      expenseByCurrency,
      currencies,
    };
  };
  return { current: build(parsed.year), previous: build(parsed.year - 1) };
}

function formatVariation(current, previous) {
  if (previous === 0) return current === 0 ? '0%' : 'Nuevo';
  return `${((current - previous) / previous * 100).toFixed(1)}%`;
}
const categories = ['Alimentación','Transporte','Servicios','Entretenimiento','Salud','Hogar','Salario','Otros'];
const incomeCategories = ['Salario', 'Freelance', 'Bonificaciones', 'Comisiones', 'Inversiones', 'Alquileres', 'Ventas', 'Reembolsos', 'Otros ingresos'];
const typeOptions = [
  { value: 'expense', label: 'Gasto' },
  { value: 'income', label: 'Ingreso' },
  { value: 'transfer', label: 'Transferencia' },
  { value: 'goal_contribution', label: 'Aporte a meta' },
  { value: 'goal_withdrawal', label: 'Retiro de meta' },
  { value: 'debt_collection', label: 'Cobro de deuda' },
  { value: 'debt_payment', label: 'Pago de deuda' },
  { value: 'card_payment', label: 'Pago de tarjeta' },
  { value: 'adjustment', label: 'Ajuste de saldo' },
];
const categoryOptions = categories.map((item) => ({ value: item, label: item }));
const incomeCategoryOptions = incomeCategories.map((item) => ({ value: item, label: item }));
const currencyOptions = [{ value: 'CRC', label: 'CRC — Colones' }, { value: 'USD', label: 'USD — Dólares' }];
const statusOptions = [{ value: 'confirmed', label: 'Confirmado · afecta tu balance' }, { value: 'planned', label: 'Planificado · no cambia tu balance' }];
const iconMap = { Alimentación: ShoppingBag, Servicios: ReceiptText, Transporte: Car, Salario: ArrowDownLeft };
const getLocalDateISO = () => {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  return new Date(now.getTime() - offset * 60000).toISOString().slice(0, 10);
};
const paymentMethodOptions = [
  { value: 'account', label: 'Cuenta bancaria / efectivo' },
  { value: 'debit_card', label: 'Tarjeta de débito' },
  { value: 'credit_card', label: 'Tarjeta de crédito' },
  { value: 'sinpe', label: 'SINPE Móvil' },
  { value: 'bank_transfer', label: 'Transferencia bancaria' },
  { value: 'other', label: 'Otro' },
];
const emptyForm = { date: getLocalDateISO(), name: '', category: 'Alimentación', type: 'expense', amount: '', currency: 'CRC', status: 'confirmed', originAccountId: '', destinationAccountId: '', cardId: '', goalId: '', debtId: '', paymentMethod: 'account' };

function requiresOrigin(type, paymentMethod = 'account') {
  if (type === 'expense') return paymentMethod !== 'credit_card';
  return ['transfer','debt_payment','card_payment','adjustment'].includes(type);
}

function validateLocalGoalMovement(data, movement, excludeMovementId = null) {
  if (!['goal_contribution', 'goal_withdrawal'].includes(movement?.type) || movement.status !== 'confirmed') return null;
  const goal = (data.goals || []).find((item) => item.id === movement.goalId);
  if (!goal?.accountId) return 'La meta debe estar asociada a una cuenta.';
  const movements = (data.movements || []).filter((item) => item.id !== excludeMovementId);
  const amount = Number(movement.amount);
  if (movement.type === 'goal_contribution') {
    const account = (data.accounts || []).find((item) => item.id === goal.accountId && !item.archived);
    if (!account || movement.originAccountId !== goal.accountId) return 'La cuenta asociada a la meta no está disponible.';
    const available = calculateAccountBalance(account, movements, null, data.goals || []);
    return amount > available + 0.000001 ? `El aporte supera el saldo disponible de la cuenta (${formatMoney(available, account.currency)}).` : null;
  }
  const saved = calculateGoalSaved(goal, movements);
  if (movement.destinationAccountId !== goal.accountId) return 'El retiro debe regresar a la cuenta asociada a la meta.';
  return amount > saved + 0.000001 ? `El retiro supera el saldo guardado de la meta (${formatMoney(saved, goal.currency)}).` : null;
}
function requiresDestination(type) { return ['income','transfer','goal_withdrawal','debt_collection','adjustment'].includes(type); }
function requiresCard(type, paymentMethod = '') { return type === 'card_payment' || (type === 'expense' && paymentMethod === 'credit_card'); }
function requiresGoal(type) { return ['goal_contribution', 'goal_withdrawal'].includes(type); }
function requiresDebt(type) { return ['debt_collection', 'debt_payment'].includes(type); }


export default function Movements() {
  const { data, addMovement, updateMovement, confirmMovement, cancelMovement, validateMovement, applyFinanceCommand } = useFinanceData();
  const location = useLocation();
  const navigationRequest = location.state || {};
  const [cardFilterId, setCardFilterId] = useState(navigationRequest.cardId || '');
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [period, setPeriod] = useState(getCurrentPeriod);
  const periods = useMemo(() => getPeriodOptions(data.movements), [data.movements]);

  useEffect(() => {
    if (!periods.includes(period)) setPeriod(getCurrentPeriod());
  }, [periods, period]);
  useEffect(() => {
    if (navigationRequest.cardId) {
      setCardFilterId(navigationRequest.cardId);
      if (navigationRequest.cardPayment) {
        const card = (data.cards || []).find((item) => item.id === navigationRequest.cardId);
        if (card) {
          setForm({
            ...emptyForm,
            name: `Pago de tarjeta: ${card.alias || card.banco || 'Tarjeta'}`,
            type: 'card_payment',
            cardId: card.id,
            amount: navigationRequest.amount ? String(navigationRequest.amount) : '',
            currency: navigationRequest.currency || card.moneda || 'CRC',
            category: '',
            status: 'planned',
          });
          setModal({ mode: 'create' });
        }
      } else {
        setSearch('');
      }
      window.history.replaceState({}, document.title);
    }
  }, [navigationRequest.cardId, navigationRequest.cardPayment, navigationRequest.amount, navigationRequest.currency, data.cards]);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [feedback, setFeedback] = useState(null);
  const [pendingAction, setPendingAction] = useState(null);
  const [validatingMovement, setValidatingMovement] = useState(false);
  const [comparisonOpen, setComparisonOpen] = useState(false);
  const feedbackTimer = useRef(null);

  const accountBalances = useMemo(() => (data.accounts || [])
    .filter((account) => !account.archived)
    .map((account) => ({ ...account, balance: account.balance ?? calculateAccountBalance(account, data.movements || [], null, data.goals || []) })),
  [data.accounts, data.movements, data.goals]);

  // Las cuentas de origen representan dinero que se va a retirar: solo se
  // muestran si tienen saldo positivo y coinciden con la moneda del movimiento.
  const sourceAccountOptions = useMemo(() => accountBalances
    .filter((account) => account.currency === form.currency && account.balance > 0.000001)
    .map((account) => ({ value: account.id, label: `${account.name} · ${account.currency} · ${formatMoney(account.balance, account.currency)}` })),
  [accountBalances, form.currency]);

  // Las cuentas destino pueden tener saldo cero porque precisamente pueden
  // recibir dinero. Mantienen la misma moneda del movimiento.
  const destinationAccountOptions = useMemo(() => accountBalances
    .filter((account) => account.currency === form.currency)
    .map((account) => ({ value: account.id, label: `${account.name} · ${account.currency} · ${formatMoney(account.balance, account.currency)}` })),
  [accountBalances, form.currency]);
  const availableTypeOptions = useMemo(() => typeOptions.filter((option) => {
    if (option.value === 'card_payment') return (data.cards || []).some((card) => String(card.tipo || '').toLowerCase() === 'crédito');
    if (option.value === 'debt_payment') return (data.debts || []).some((debt) => debt.direction === 'owed' && Number(debt.remaining || 0) > 0);
    if (option.value === 'debt_collection') return (data.debts || []).some((debt) => debt.direction === 'receivable' && Number(debt.remaining || 0) > 0);
    return true;
  }), [data.debts]);
  const creditCards = useMemo(() => (data.cards || []).filter((card) => String(card.tipo || '').toLowerCase() === 'crédito'), [data.cards]);
  const debtPaymentOptions = (data.debts || []).filter((debt) => debt.direction === 'owed').map((debt) => ({ value: debt.id, label: `${debt.title} · Yo debo` }));
  const debtCollectionOptions = (data.debts || []).filter((debt) => debt.direction === 'receivable').map((debt) => ({ value: debt.id, label: `${debt.title} · Me deben` }));
  const debtOptionsByType = form.type === 'debt_payment' ? debtPaymentOptions : debtCollectionOptions;
  const goalOptions = (data.goals || []).map((goal) => ({ value: goal.id, label: `${goal.title} · ${goal.currency}` }));
  const debtOptions = (data.debts || []).map((debt) => ({ value: debt.id, label: `${debt.title} · ${debt.direction === 'owed' ? 'Yo debo' : 'Me deben'}` }));

  const visible = useMemo(() => data.movements.filter((item) => {
    const matchesType = filter === 'all' || (filter === 'income' ? item.type === 'income' : filter === 'expense' ? ['expense','card_expense'].includes(item.type) : item.type === filter);
    const q = search.trim().toLowerCase();
    const matchesSearch = !q || `${item.name} ${item.category}`.toLowerCase().includes(q);
    const matchesPeriod = !period || new Date(`${item.date}T12:00:00`).toLocaleDateString('es-CR', { month: 'long', year: 'numeric' }).replace(/^./, (c) => c.toUpperCase()) === period;
    const matchesCard = !cardFilterId || item.cardId === cardFilterId;
    return matchesType && matchesSearch && matchesPeriod && matchesCard;
  }), [data.movements, filter, search, period, cardFilterId]);
  const comparison = useMemo(() => comparePeriodData(data.movements || [], period), [data.movements, period]);

  useEffect(() => () => { if (feedbackTimer.current) clearTimeout(feedbackTimer.current); }, []);

  const showFeedback = (message, tone = 'success') => {
    setFeedback({ message, tone });
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    feedbackTimer.current = setTimeout(() => setFeedback(null), 3200);
  };

  const openCreate = () => { setForm({ ...emptyForm }); setModal({ mode: 'create' }); };
  const openEdit = (item) => { setForm({ ...emptyForm, ...item }); setModal({ mode: 'edit', id: item.id }); };
  const handleConfirm = (item) => {
    setPendingAction({ type: 'confirm', item });
  };

  const handleCancel = (item) => {
    setPendingAction({ type: item.status === 'confirmed' ? 'void' : 'cancel', item });
  };

  const executePendingAction = async () => {
    if (!pendingAction || validatingMovement) return;
    const { type, item } = pendingAction;
    setValidatingMovement(true);

    try {
      const remote = await applyFinanceCommand({ action: type === 'confirm' ? 'confirm' : 'cancel', id: item.id, date: getLocalDateISO() });
      if (remote.available) {
        if (!remote.success) {
          showFeedback(remote.message || 'No se pudo aplicar el cambio.', 'error');
          setPendingAction(null);
          return;
        }
        showFeedback(type === 'confirm' ? `"${item.name}" fue confirmado correctamente.` : `"${item.name}" fue ${type === 'void' ? 'anulado' : 'cancelado'}.`, type === 'void' ? 'warning' : 'success');
        setPendingAction(null);
        return;
      }

      if (type === 'confirm' && ['goal_contribution', 'goal_withdrawal'].includes(item.type)) {
        const candidate = { ...item, status: 'confirmed', date: item.date || getLocalDateISO() };
        const serverValidation = await validateMovement(candidate, item.id);
        const validationError = serverValidation.available
          ? (serverValidation.valid ? null : serverValidation.message)
          : validateLocalGoalMovement(data, candidate, item.id);
        if (validationError) {
          showFeedback(validationError, 'error');
          setPendingAction(null);
          return;
        }
      }

      if (type === 'confirm') {
        confirmMovement(item.id);
        showFeedback(`"${item.name}" fue confirmado correctamente.`);
      } else {
        cancelMovement(item.id);
        showFeedback(
          `"${item.name}" fue ${type === 'void' ? 'anulado' : 'cancelado'}.`,
          type === 'void' ? 'warning' : 'success'
        );
      }
      setPendingAction(null);
    } finally {
      setValidatingMovement(false);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    const payload = { ...form, amount: Number(form.amount), date: form.date || getLocalDateISO() };

    // Los movimientos asociados a una entidad heredan su categoría para
    // evitar que el usuario los clasifique accidentalmente en otra categoría.
    if (payload.goalId && ['goal_contribution', 'goal_withdrawal'].includes(payload.type)) {
      const goal = data.goals.find((item) => item.id === payload.goalId);
      if (goal?.category) payload.category = goal.category;
    }
    if (payload.debtId && ['debt_payment', 'debt_collection'].includes(payload.type)) {
      const debt = data.debts.find((item) => item.id === payload.debtId);
      if (debt?.category) payload.category = debt.category;
    }
    if (!payload.name.trim() || payload.amount <= 0) return;
    if (payload.type === 'transfer' && (!payload.originAccountId || !payload.destinationAccountId || payload.originAccountId === payload.destinationAccountId)) return;
    if (payload.type === 'expense' && payload.paymentMethod === 'credit_card' && !payload.cardId) return;
    if (payload.type === 'card_payment' && (!payload.cardId || !payload.originAccountId)) return;
    if (payload.type === 'expense' && payload.paymentMethod !== 'credit_card' && !payload.originAccountId) return;
    if (payload.type === 'debt_payment' && (!payload.originAccountId || !payload.debtId)) return;
    if (payload.type === 'debt_collection' && (!payload.destinationAccountId || !payload.debtId)) return;
    if (payload.type === 'goal_contribution' && !payload.goalId) return;
    if (payload.type === 'goal_withdrawal' && !payload.goalId) return;

    // El Sobre pertenece a una cuenta concreta. Aportar mueve dinero desde
    // esa cuenta al Sobre; retirar lo devuelve a esa misma cuenta.
    if (payload.type === 'goal_contribution' || payload.type === 'goal_withdrawal') {
      const goal = data.goals.find((item) => item.id === payload.goalId);
      if (!goal?.accountId) return;
      if (payload.type === 'goal_contribution') {
        payload.originAccountId = goal.accountId;
      }
      if (payload.type === 'goal_withdrawal') {
        payload.destinationAccountId = goal.accountId;
      }
    }

    if (payload.status === 'confirmed' && ['goal_contribution', 'goal_withdrawal'].includes(payload.type)) {
      setValidatingMovement(true);
      const serverValidation = await validateMovement(payload, modal.mode === 'edit' ? modal.id : null);
      setValidatingMovement(false);
      const validationError = serverValidation.available
        ? (serverValidation.valid ? null : serverValidation.message)
        : validateLocalGoalMovement(data, payload, modal.mode === 'edit' ? modal.id : null);
      if (validationError) {
        showFeedback(validationError, 'error');
        return;
      }
    }

    const selectedAccountIds = [payload.originAccountId, payload.destinationAccountId].filter(Boolean);
    const openingWarnings = selectedAccountIds
      .map((accountId) => data.accounts.find((account) => account.id === accountId))
      .filter((account) => account?.openingDate && payload.date < account.openingDate);
    if (openingWarnings.length && !window.confirm(`La fecha del movimiento (${payload.date}) es anterior a la fecha de apertura de ${openingWarnings.map((account) => account.name).join(', ')}. Esto puede distorsionar el saldo. ¿Deseas continuar?`)) return;

    setValidatingMovement(true);
    const remote = await applyFinanceCommand({ action: modal.mode === 'create' ? 'create' : 'update', id: modal.id, movement: payload });
    setValidatingMovement(false);
    if (remote.available) {
      if (!remote.success) {
        showFeedback(remote.message || 'No se pudo guardar el movimiento.', 'error');
        return;
      }
      showFeedback(modal.mode === 'create'
        ? (payload.status === 'confirmed' ? `"${payload.name}" fue registrado correctamente.` : `"${payload.name}" fue guardado como planificado.`)
        : `"${payload.name}" fue actualizado correctamente.`);
      setModal(null);
      return;
    }

    if (modal.mode === 'create') {
      addMovement(payload);
      showFeedback(payload.status === 'confirmed' ? `"${payload.name}" fue registrado correctamente.` : `"${payload.name}" fue guardado como planificado.`);
    } else {
      updateMovement(modal.id, payload);
      showFeedback(`"${payload.name}" fue actualizado correctamente.`);
    }
    setModal(null);
  };

  const updateType = (type) => setForm((current) => ({
    ...current,
    type,
    category: type === 'income' ? 'Salario' : ['transfer', 'goal_contribution', 'goal_withdrawal', 'debt_payment', 'debt_collection', 'card_payment', 'adjustment'].includes(type) ? '' : current.category,
    originAccountId: '',
    destinationAccountId: '',
    cardId: '',
    goalId: '',
    debtId: '',
    paymentMethod: type === 'expense' ? 'account' : current.paymentMethod,
  }));

  const updateGoal = (goalId) => {
    const goal = data.goals.find((item) => item.id === goalId);
    setForm((current) => ({ ...current, goalId, category: goal?.category || '' }));
  };

  const updateDebt = (debtId) => {
    const debt = data.debts.find((item) => item.id === debtId);
    setForm((current) => ({ ...current, debtId, category: debt?.category || '' }));
  };

  const updatePaymentMethod = (paymentMethod) => setForm((current) => ({ ...current, paymentMethod, originAccountId: '', cardId: '' }));

  return (
    <div className="simple-page movements-page">
      <PageHeader />
      <SectionCard title={null} className="movements-page-card">
        <div className="movements-toolbar">
          <div className="filters">
            {[['all','Todos'],['income','Ingresos'],['expense','Gastos']].map(([value,label]) => <button key={value} className={`filter ${filter === value ? 'active' : ''}`} onClick={() => setFilter(value)}>{label}</button>)}
          </div>
          <div className="movements-tools">
            <CustomSelect className="movement-period" ariaLabel="Filtrar movimientos por mes y año" value={period} onChange={setPeriod} options={periods} portalMenu />
            <button type="button" className="movement-compare-button" onClick={() => setComparisonOpen(true)} aria-label="Comparar con el año anterior" title="Comparar con el año anterior"><BarChart3 size={18} /><span>Comparar</span></button>
            {searchOpen ? <div className="search-expanded"><Search size={18} aria-hidden="true" /><input autoFocus value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar" aria-label="Buscar movimientos" /></div> : <button type="button" className="search-toggle" aria-label="Buscar movimientos" onClick={() => setSearchOpen(true)}><Search size={20} /></button>}
            <button className="btn btn-primary movements-new-button" onClick={openCreate}><Plus size={20} />Nuevo movimiento</button>
          </div>
        </div>
        <div className="movement-table" role="table" aria-label="Movimientos financieros">
          <div className="table-head" role="row"><span>Fecha</span><span>Descripción</span><span>Categoría</span><span>Estado</span><span className="right">Monto</span><span className="actions-heading">Acciones</span></div>
          <div className="movement-list">
            {visible.map((item) => {
              const Icon = iconMap[item.category] || (item.type === 'transfer' ? ArrowLeftRight : item.type === 'card_expense' ? CreditCard : ReceiptText);
              const statusLabel = item.status === 'planned' ? 'Planificado' : item.status === 'canceled' ? 'Cancelado' : item.status === 'voided' ? 'Anulado' : item.status === 'overdue' ? 'Vencido' : 'Confirmado';
              return <MovementRow
                key={item.id}
                name={item.name}
                category={item.category || 'Sin categoría'}
                date={new Date(`${item.date}T12:00:00`).toLocaleDateString('es-CR',{day:'2-digit',month:'short'}).replace('.','')}
                amount={formatMoney(item.amount,item.currency)}
                type={item.type === 'income' ? 'income' : 'expense'}
                status={item.status}
                icon={Icon}
                categoryVisual={getCategoryColor(item.category, item.currency || 'CRC')}
                actions={<>
                  {item.status === 'planned' && <button className="movement-action action-hover-button action-confirm" onClick={() => handleConfirm(item)} aria-label={`Confirmar ${item.name}`}><Check size={15} /><span>Confirmar</span></button>}
                  {['confirmed','planned'].includes(item.status) && <button className="movement-action action-hover-button action-edit" onClick={() => openEdit(item)} aria-label={`Editar ${item.name}`}><Pencil size={15} /><span>Editar</span></button>}
                  {['confirmed','planned'].includes(item.status) && <button className="movement-action action-hover-button action-danger" onClick={() => handleCancel(item)} aria-label={`${item.status === 'confirmed' ? 'Anular' : 'Cancelar'} ${item.name}`}><XCircle size={15} /><span>{item.status === 'confirmed' ? 'Anular' : 'Cancelar'}</span></button>}
                  {!['confirmed','planned'].includes(item.status) && <span className="movement-action-status">{statusLabel}</span>}
                </>}
              />;
            })}
            {!visible.length && <div className="empty-state"><strong>No encontramos movimientos</strong><span>Prueba otro filtro o registra un movimiento nuevo.</span></div>}
          </div>
        </div>
      </SectionCard>

      {comparisonOpen && comparison && (
        <Modal size="medium" title="Comparación anual" description={`Comparando ${comparison.current.label} con ${comparison.previous.label}. Solo se consideran movimientos confirmados.`} onClose={() => setComparisonOpen(false)}>
          <div className="movement-comparison">
            {comparison.current.currencies.length || comparison.previous.currencies.length ? [...new Set([...comparison.current.currencies, ...comparison.previous.currencies])].map((currency) => {
              const currentIncome = comparison.current.incomeByCurrency[currency] || 0;
              const previousIncome = comparison.previous.incomeByCurrency[currency] || 0;
              const currentExpense = comparison.current.expenseByCurrency[currency] || 0;
              const previousExpense = comparison.previous.expenseByCurrency[currency] || 0;
              const currentNet = currentIncome - currentExpense;
              const previousNet = previousIncome - previousExpense;
              return (
                <div className="movement-comparison-currency" key={currency}>
                  <div className="movement-comparison-header"><strong>{currency}</strong><span>{comparison.current.label} vs. {comparison.previous.label}</span></div>
                  <div className="movement-comparison-grid">
                    <div><span>Ingresos</span><strong>{formatMoney(currentIncome, currency)}</strong><small>{formatVariation(currentIncome, previousIncome)} vs. año anterior</small></div>
                    <div><span>Gastos</span><strong>{formatMoney(currentExpense, currency)}</strong><small>{formatVariation(currentExpense, previousExpense)} vs. año anterior</small></div>
                    <div><span>Neto</span><strong>{formatMoney(currentNet, currency)}</strong><small>{formatVariation(currentNet, previousNet)} vs. año anterior</small></div>
                    <div><span>Movimientos</span><strong>{comparison.current.count}</strong><small>{comparison.previous.count} el año anterior</small></div>
                  </div>
                </div>
              );
            }) : <div className="empty-state"><strong>No hay movimientos para comparar</strong><span>No encontramos movimientos confirmados en ninguno de los dos períodos.</span></div>}
          </div>
        </Modal>
      )}

      {pendingAction && (
        <Modal
          size="small"
          title={pendingAction.type === 'void' ? 'Anular movimiento' : pendingAction.type === 'cancel' ? 'Cancelar movimiento' : 'Confirmar movimiento'}
          description={
            pendingAction.type === 'void'
              ? 'Esta acción anulará el movimiento y dejará de afectar tu balance. El registro se conservará en tu historial.'
              : pendingAction.type === 'cancel'
                ? 'Esta acción cancelará el movimiento planificado. No afectará tu balance.'
                : 'Esta acción confirmará que el movimiento ocurrió y pasará a afectar tu balance.'
          }
          onClose={() => setPendingAction(null)}
        >
          <div className="movement-confirmation">
            <div className="movement-confirmation-summary">
              <strong>{pendingAction.item.name}</strong>
              <span>{formatMoney(pendingAction.item.amount, pendingAction.item.currency)}</span>
            </div>
            <p>
              {pendingAction.type === 'void'
                ? '¿Deseas continuar con la anulación?'
                : pendingAction.type === 'cancel'
                  ? '¿Deseas continuar con la cancelación?'
                  : '¿Deseas marcarlo como confirmado?'}
            </p>
            <div className="modal-actions movement-confirmation-actions">
              <button type="button" className="btn btn-outline" onClick={() => setPendingAction(null)} disabled={validatingMovement}>Volver</button>
              <button
                type="button"
                className={`btn ${pendingAction.type === 'void' ? 'btn-danger' : 'btn-primary'}`}
                onClick={executePendingAction}
                disabled={validatingMovement}
              >
                {validatingMovement ? 'Validando…' : pendingAction.type === 'void' ? 'Anular' : pendingAction.type === 'cancel' ? 'Cancelar movimiento' : 'Confirmar'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      <Toast message={feedback?.message} type={feedback?.tone === 'warning' ? 'warning' : feedback?.tone === 'error' ? 'error' : 'success'} onClose={() => setFeedback(null)} duration={3200} />

      {modal && <Modal title={modal.mode === 'create' ? 'Nuevo movimiento' : 'Editar movimiento'} description="Planificado significa esperado; confirmado significa que realmente ocurrió. Los movimientos confirmados no se eliminan: se pueden anular y conservan su historial." onClose={() => setModal(null)}>
        <form onSubmit={submit}>
          <div className="form-grid">
            <div className="form-field"><label htmlFor="movement-name">Descripción</label><input id="movement-name" value={form.name} onChange={(e) => setForm({...form,name:e.target.value})} placeholder="Ej. Supermercado" required /></div>
            <div className="form-field"><label htmlFor="movement-amount">Monto</label><MoneyInput id="movement-amount" min="0" step="0.01" value={form.amount} onChange={(value) => setForm({...form,amount:value})} placeholder="0" required /></div>
            <div className="form-field"><label>Tipo</label><CustomSelect ariaLabel="Tipo de movimiento" value={form.type} onChange={updateType} options={availableTypeOptions} className="modal-select" /></div>
            <div className="form-field">
              <label>Categoría</label>
              {['goal_contribution', 'goal_withdrawal'].includes(form.type) && form.goalId ? (
                <div className="movement-derived-field" aria-label="Categoría heredada de la meta">{data.goals.find((goal) => goal.id === form.goalId)?.category || 'Sin categoría'}</div>
              ) : ['debt_payment', 'debt_collection'].includes(form.type) && form.debtId ? (
                <div className="movement-derived-field" aria-label="Categoría heredada de la deuda">{data.debts.find((debt) => debt.id === form.debtId)?.category || 'Sin categoría'}</div>
              ) : ['transfer', 'adjustment', 'card_payment'].includes(form.type) ? (
                <div className="movement-derived-field movement-derived-field--muted">No aplica</div>
              ) : (
                <CustomSelect ariaLabel="Categoría del movimiento" value={form.category} onChange={(value) => setForm({...form,category:value})} options={form.type === 'income' ? incomeCategoryOptions : categoryOptions} className="modal-select" />
              )}
            </div>
            <div className="form-field"><label>Fecha</label><div className="movement-date-readonly" aria-label="Fecha del movimiento">{new Date(`${form.date}T12:00:00`).toLocaleDateString('es-CR', { day: '2-digit', month: '2-digit', year: 'numeric' })}</div></div>
            <div className="form-field"><label>Moneda</label>{form.type === 'card_payment' ? <div className="movement-derived-field">{form.currency === 'USD' ? 'USD — Dólares' : 'CRC — Colones'}</div> : <CustomSelect ariaLabel="Moneda del movimiento" value={form.currency} onChange={(value) => setForm((current) => ({ ...current, currency: value, originAccountId: '', destinationAccountId: '', cardId: '' }))} options={currencyOptions} className="modal-select" />}</div>
            {form.type === 'expense' && <div className="form-field"><label>Método de pago</label><CustomSelect ariaLabel="Método de pago" value={form.paymentMethod} onChange={updatePaymentMethod} options={paymentMethodOptions} className="modal-select" /></div>}
            {requiresOrigin(form.type, form.paymentMethod) && form.type !== 'goal_contribution' && <div className="form-field"><label>{form.type === 'debt_payment' || form.type === 'card_payment' ? 'Cuenta origen' : 'Cuenta'}</label><CustomSelect ariaLabel="Cuenta origen" value={form.originAccountId} onChange={(value) => setForm({...form,originAccountId:value})} options={sourceAccountOptions} className="modal-select" /></div>}
            {requiresDestination(form.type) && form.type !== 'goal_withdrawal' && <div className="form-field"><label>Cuenta destino</label><CustomSelect ariaLabel="Cuenta destino" value={form.destinationAccountId} onChange={(value) => setForm({...form,destinationAccountId:value})} options={destinationAccountOptions} className="modal-select" /></div>}
            {requiresCard(form.type, form.paymentMethod) && <div className="form-field form-field-full"><label>{form.type === 'card_payment' ? 'Tarjeta que vas a pagar' : 'Tarjeta de crédito utilizada'}</label><CreditCardSelector cards={creditCards} value={form.cardId} onChange={(value) => { const card = creditCards.find((item) => item.id === value); setForm((current) => ({ ...current, cardId: value, currency: card?.moneda || current.currency })); }} /></div>}
            {requiresGoal(form.type) && <><div className="form-field"><label>Meta</label><CustomSelect ariaLabel="Meta relacionada" value={form.goalId} onChange={updateGoal} options={goalOptions} className="modal-select" /></div><div className="form-field"><label>Cuenta asociada</label><div className="form-help">{data.goals.find((goal) => goal.id === form.goalId)?.accountId ? (data.accounts.find((account) => account.id === data.goals.find((goal) => goal.id === form.goalId)?.accountId)?.name || 'Cuenta') : 'Selecciona una meta con cuenta asociada'}</div></div></>}
            {requiresDebt(form.type) && <div className="form-field"><label>{form.type === 'debt_payment' ? 'Deuda que debes' : 'Deuda que te deben'}</label><CustomSelect ariaLabel="Deuda relacionada" value={form.debtId} onChange={updateDebt} options={debtOptionsByType} className="modal-select" /></div>}
            <div className="form-field form-field-full"><label>Estado</label>{modal.mode === 'create' ? <CustomSelect ariaLabel="Estado del movimiento" value={form.status} onChange={(value) => setForm({...form,status:value})} options={statusOptions} className="modal-select" /> : <div className="movement-status-readonly">{form.status === 'planned' ? 'Planificado' : form.status === 'confirmed' ? 'Confirmado' : form.status === 'canceled' ? 'Cancelado' : 'Anulado'}</div>}
              <p className="movement-status-help">{form.status === 'confirmed' ? 'Se registra como ocurrido y sí se refleja en tu balance.' : 'Se guarda como esperado y no modifica tu balance hasta que lo confirmes.'}</p>
            </div>
          </div>
          <div className="modal-actions"><button type="button" className="btn btn-outline" onClick={() => setModal(null)} disabled={validatingMovement}>Cancelar</button><button type="submit" className="btn btn-primary" disabled={validatingMovement}>{validatingMovement ? 'Validando…' : modal.mode === 'create' ? 'Guardar movimiento' : 'Guardar cambios'}</button></div>
        </form>
      </Modal>}
    </div>
  );
}
