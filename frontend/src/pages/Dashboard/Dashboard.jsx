import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Wallet, ArrowDown, ArrowUp, Target, BarChart3, Eye, EyeOff, ArrowLeftRight, DollarSign, WalletCards } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { getSession } from '../../services/auth.js';
import { api } from '../../services/api.js';
import { readFinanceSyncPending } from '../../services/financeSyncQueue.js';
import { formatMoney, useFinanceData } from '../../context/FinanceDataContext.jsx';
import { calculateSummary, getPeriodKey } from '../../utils/financeCalculations.js';
import StatCard from '../../components/StatCard/StatCard.jsx';
import SectionCard from '../../components/SectionCard/SectionCard.jsx';
import MovementRow from '../../components/MovementRow/MovementRow.jsx';
import ProgressBar from '../../components/ProgressBar/ProgressBar.jsx';
import CustomSelect from '../../components/CustomSelect/CustomSelect.jsx';
import DonutChart from '../../components/DonutChart/DonutChart.jsx';
import VeraCard from '../../components/VeraCard/VeraCard.jsx';
import Modal from '../../components/Modal/Modal.jsx';
import './Dashboard.css';
import { getCategoryColor, getGoalColor } from '../../utils/categoryColors.js';
import { calculatePlanExecution, serviceOccurrencesInPeriod } from '../../utils/planExecution.js';
import { DashboardPeriodContext } from '../../context/DashboardPeriodContext.jsx';

const periods = Array.from({ length: 12 }, (_, offset) => {
  const date = new Date();
  date.setDate(1);
  date.setMonth(date.getMonth() - offset);
  const label = date.toLocaleDateString('es-CR', { month: 'long', year: 'numeric' });
  return `${label.charAt(0).toLocaleUpperCase('es-CR')}${label.slice(1)}`;
});

const MONTH_NUMBER = new Map([
  ['enero', '01'], ['febrero', '02'], ['marzo', '03'], ['abril', '04'],
  ['mayo', '05'], ['junio', '06'], ['julio', '07'], ['agosto', '08'],
  ['septiembre', '09'], ['octubre', '10'], ['noviembre', '11'], ['diciembre', '12'],
]);

function getPeriodKeyFromLabel(label) {
  const [month, year] = String(label).toLocaleLowerCase('es-CR').split(' de ');
  const monthNumber = MONTH_NUMBER.get(month);
  return monthNumber && /^\d{4}$/.test(year || '') ? `${year}-${monthNumber}` : null;
}

export default function Dashboard() {
  const setDashboardPeriodControl = useContext(DashboardPeriodContext);
  const user = getSession()?.user;
  const sessionToken = getSession()?.token || null;
  const displayName = user?.nombre || 'Usuario';
  const { data } = useFinanceData();
  const [balanceVisible, setBalanceVisible] = useState(true);
  const [showPlanBreakdown, setShowPlanBreakdown] = useState(false);
  const [summaryCurrency, setSummaryCurrency] = useState(data.settings?.baseCurrency || 'CRC');
  const [backendDashboard, setBackendDashboard] = useState(null);
  const [syncRefresh, setSyncRefresh] = useState(0);
  const monthLabel = useMemo(() => new Intl.DateTimeFormat('es-CR', { month: 'long', year: 'numeric' }).format(new Date()), []);
  const todayLabel = useMemo(() => new Intl.DateTimeFormat('es-CR', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()), []);
  const formattedMonth = monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1);
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedPeriod = searchParams.get('period') || formattedMonth;
  const periodKey = useMemo(() => {
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(selectedPeriod)) return selectedPeriod;
    return getPeriodKeyFromLabel(selectedPeriod) || getPeriodKey(new Date());
  }, [selectedPeriod]);
  const localChangesPending = Boolean(user?.id && readFinanceSyncPending(user.id));
  const dashboardRequestKey = `${periodKey}:${summaryCurrency}`;

  useEffect(() => {
    if (!sessionToken || !user?.id) {
      setBackendDashboard(null);
      return undefined;
    }
    const onFinanceSyncComplete = (event) => {
      if (String(event.detail?.userId) === String(user.id)) setSyncRefresh((value) => value + 1);
    };
    window.addEventListener('verdia:finance-sync-complete', onFinanceSyncComplete);
    window.addEventListener('verdia:finance-record-updated', onFinanceSyncComplete);
    return () => {
      window.removeEventListener('verdia:finance-sync-complete', onFinanceSyncComplete);
      window.removeEventListener('verdia:finance-record-updated', onFinanceSyncComplete);
    };
  }, [sessionToken, user?.id]);

  useEffect(() => {
    if (!sessionToken || !user?.id || localChangesPending) return undefined;
    let cancelled = false;
    const query = new URLSearchParams({ period: periodKey, currency: summaryCurrency });
    api.get(`/dashboard/summary?${query.toString()}`, { token: sessionToken })
      .then((result) => {
        if (!cancelled) setBackendDashboard({ key: dashboardRequestKey, result });
      })
      .catch((error) => {
        if (!cancelled) {
          setBackendDashboard((current) => current?.key === dashboardRequestKey ? null : current);
          console.error('No se pudo cargar el resumen financiero del backend:', error);
        }
      });
    return () => { cancelled = true; };
  }, [dashboardRequestKey, localChangesPending, periodKey, sessionToken, syncRefresh, summaryCurrency, user?.id]);

  const handlePeriodChange = useCallback((value) => {
    const next = new URLSearchParams(searchParams);
    next.set('period', value);
    setSearchParams(next);
  }, [searchParams, setSearchParams]);
  useEffect(() => {
    setDashboardPeriodControl({ value: selectedPeriod, options: periods, onChange: handlePeriodChange, date: todayLabel });
  }, [handlePeriodChange, selectedPeriod, setDashboardPeriodControl, todayLabel]);
  const backendResult = backendDashboard?.key === dashboardRequestKey ? backendDashboard.result : null;
  const summary = useMemo(() => backendResult?.summary || calculateSummary(data, periodKey), [backendResult, data, periodKey]);
  const currencySummary = useMemo(() => backendResult?.currencySummary || calculateSummary(data, periodKey, summaryCurrency), [backendResult, data, periodKey, summaryCurrency]);

  const currencyCategoryRows = useMemo(() => {
    if (backendResult?.categoryExpenses) {
      return backendResult.categoryExpenses.map((item) => ({
        ...item,
        color: getCategoryColor(item.name, summaryCurrency).color,
      }));
    }
    const entries = Object.entries(currencySummary.spentByCategory).sort((a, b) => b[1] - a[1]);
    const total = entries.reduce((sum, [, value]) => sum + value, 0) || 1;
    return entries.slice(0, 6).map(([name, value]) => ({ name, value, percent: Math.round((value / total) * 100), color: getCategoryColor(name, summaryCurrency).color }));
  }, [backendResult, currencySummary.spentByCategory, summaryCurrency]);

  const currencyDonutSegments = currencyCategoryRows.length
    ? currencyCategoryRows.reduce((parts, item) => {
      const start = parts.length ? parts[parts.length - 1].end : 0;
      const end = start + (item.value / currencySummary.expenses) * 100;
      parts.push({ ...item, start, end, segment: `${item.color} ${start}% ${end}%` });
      return parts;
    }, []).map((item) => item.segment)
    : ['#E4EDE1 0% 100%'];

  const planExecution = useMemo(
    () => backendResult?.planExecution || calculatePlanExecution(data, periodKey, summary.baseCurrency),
    [backendResult, data, periodKey, summary.baseCurrency]
  );
  const budgetTotal = planExecution.planned;
  const budgetSpent = planExecution.confirmed;
  const budgetPercent = planExecution.progressPercent;

  const planBreakdown = useMemo(() => {
    if (backendResult?.planBreakdown) return backendResult.planBreakdown;
    const currency = summary.baseCurrency;
    const budgets = (data.budgets || []).filter((item) => item.period === periodKey && (item.currency || 'CRC') === currency);
    const services = (data.services || []).filter((item) => item.active !== false && (item.currency || 'CRC') === currency && serviceOccurrencesInPeriod(item, periodKey) > 0);
    const normalize = (value) => String(value || '').trim().toLocaleLowerCase('es-CR');
    const categories = budgets.map((budget) => {
      const categoryName = budget.name || budget.category || 'Otros';
      const confirmed = (data.movements || []).filter((movement) =>
        String(movement.date || '').slice(0, 7) === periodKey && movement.currency === currency &&
        movement.status === 'confirmed' && movement.type === 'expense' &&
        !movement.serviceId && !movement.servicePaymentId && normalize(movement.category) === normalize(categoryName)
      ).reduce((total, movement) => total + Number(movement.amount || 0), 0);
      return { name: categoryName, planned: Number(budget.limit || 0), confirmed, remaining: Number(budget.limit || 0) - confirmed };
    });
    const serviceRows = services.map((service) => {
      const confirmed = (service.payments || []).filter((payment) => payment.status === 'confirmed' && (payment.currency || service.currency || 'CRC') === currency && payment.periodKey === periodKey)
        .reduce((total, payment) => total + Number(payment.amount || 0), 0);
      return { name: service.name || service.provider || 'Servicio', provider: service.provider, planned: Number(service.amount || 0) * serviceOccurrencesInPeriod(service, periodKey), confirmed, remaining: Number(service.amount || 0) * serviceOccurrencesInPeriod(service, periodKey) - confirmed };
    });
    return { categories, services: serviceRows };
  }, [backendResult, data.budgets, data.movements, data.services, periodKey, summary.baseCurrency]);

  const recent = [...(summary.periodConfirmed || [])].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
  const dashboardGoals = backendResult?.goals || data.goals || [];

  return (
    <div className="dashboard">
      <div className="welcome">
        <div><h1>¡Hola, {displayName}! 👋</h1><p>Aquí está el resumen de tus finanzas.</p></div>
        <div className="month-filter-wrap">
          <CustomSelect
            ariaLabel="Periodo del resumen"
            value={selectedPeriod}
            onChange={handlePeriodChange}
            options={periods}
            portalMenu
          />
          <time className="dashboard-current-date">{todayLabel}</time>
        </div>
      </div>

      <div className="stats-grid">
        <StatCard label="Saldo total en colones" value={balanceVisible ? formatMoney(summary.tengo, summary.baseCurrency) : '••••••'} icon={Wallet} tone="mint" action={<button className="stat-eye" type="button" onClick={() => setBalanceVisible((value) => !value)} aria-label={balanceVisible ? 'Ocultar balance' : 'Mostrar balance'}>{balanceVisible ? <Eye size={15} /> : <EyeOff size={15} />}</button>} />
        <StatCard
          label="Saldo en dólares"
          value={balanceVisible ? formatMoney(summary.balancesByCurrency?.USD || 0, 'USD') : '••••••'}
          icon={DollarSign}
          tone="cream"
          action={<Link className="dashboard-usd-link" to="/cuentas">Ver cuentas</Link>}
        />
        <StatCard label="Ingresos confirmados" value={formatMoney(summary.income, summary.baseCurrency)} icon={ArrowUp} tone="lilac" />
        <StatCard label="Gastos confirmados" value={formatMoney(summary.expenses, summary.baseCurrency)} change={summary.plannedExpenses ? `${formatMoney(summary.plannedExpenses, summary.baseCurrency)} planificados` : undefined} changeBubble={false} icon={ArrowDown} tone="green" />
      </div>

      <div className="dashboard-grid">
        <div className="main-col">
          <div className="top-panels">
            <SectionCard title={<><BarChart3 className="summary-title-icon" size={16} strokeWidth={2.4} />Resumen del mes</>} action={<div className="summary-actions"><span className="dashboard-period-label">Confirmados</span><button className="action-hover-button action-hover-text-icon action-summary-currency" type="button" onClick={() => setSummaryCurrency((value) => value === 'CRC' ? 'USD' : 'CRC')} aria-label={`Cambiar resumen a ${summaryCurrency === 'CRC' ? 'dólares' : 'colones'}`}><span className="action-hover-icon">{summaryCurrency === 'CRC' ? '₡' : '$'}</span><span className="action-hover-label">{summaryCurrency === 'CRC' ? 'Colones' : 'Dólares'}</span></button></div>} className="summary-card">
              <div className="summary">
                <DonutChart value={formatMoney(currencySummary.expenses, summaryCurrency)} segments={currencyDonutSegments} />
                <div className="legend">
                  {currencyCategoryRows.map((item) => <Legend key={item.name} color={item.color} name={item.name} value={formatMoney(item.value, summaryCurrency)} percent={`${item.percent}%`} />)}
                  {!currencyCategoryRows.length && <div className="empty-summary">Todavía no hay gastos confirmados en este periodo.</div>}
                </div>
              </div>
            </SectionCard>

            <SectionCard title={<><Target className="budget-title-icon" size={18} strokeWidth={2.2} />Planificación mensual</>} className="budget-card">
              <div className="budget-total"><strong>{formatMoney(budgetTotal, summary.baseCurrency)}</strong><span>{planExecution.hasPlan ? 'Presupuestos + servicios' : 'Sin planificación'}</span></div>
              <ProgressBar value={budgetPercent} />
              <div className="budget-note">
                {planExecution.hasPlan ? (
                  <><span>{formatMoney(budgetSpent, summary.baseCurrency)} confirmado</span><span>{planExecution.remaining >= 0 ? `${formatMoney(planExecution.remaining, summary.baseCurrency)} disponible` : `${formatMoney(Math.abs(planExecution.remaining), summary.baseCurrency)} por encima`}</span></>
                ) : <span>No hay presupuestos ni servicios planificados para este periodo.</span>}
              </div>
              <button className="budget-detail-btn" type="button" onClick={() => setShowPlanBreakdown(true)}>Ver desglose</button>
            </SectionCard>
          </div>

          <div className="bottom-panels">
            <SectionCard title={<><ArrowLeftRight className="movements-title-icon" size={20} strokeWidth={2.4} />Últimos movimientos</>} action={<Link className="small-link" to="/movimientos">Ver todos →</Link>} className="movements-card">
              {recent.map((item) => {
                const movementCategory = item.category || 'Movimiento';
                return <MovementRow
                  key={item.id}
                  compact
                  name={item.name}
                  category={movementCategory}
                  categoryVisual={getCategoryColor(movementCategory, item.currency)}
                  date={new Date(`${item.date}T12:00:00`).toLocaleDateString('es-CR',{day:'numeric',month:'short'}).replace('.','')}
                  amount={formatMoney(item.amount,item.currency)}
                  type={item.type === 'income' ? 'income' : 'expense'}
                  currency={item.currency}
                />;
              })}
              {!recent.length && <div className="empty-summary">No hay movimientos confirmados en este periodo.</div>}
            </SectionCard>

            <SectionCard title={<><Target className="goals-title-icon" size={20} strokeWidth={2.3} />Metas</>} action={<Link className="small-link" to="/metas">Ver todas →</Link>} className="goals-dashboard-card">
              <div className="goals-dashboard-list">
                {dashboardGoals.map((goal) => {
                  const progress = goal.progress ?? (goal.target ? Math.min(100, Math.round((goal.saved / goal.target) * 100)) : 0);
                  const goalVisual = getGoalColor(goal.category || 'Otros');
                  return (
                    <Link className="goal-dashboard-item" to="/metas" key={goal.id} style={{ '--goal-category-color': goalVisual.color, '--goal-category-bg': goalVisual.background, '--goal-category-border': goalVisual.border }}>
                      <div className="goal-dashboard-icon"><Target size={16} /></div>
                      <div className="goal-dashboard-main">
                        <div className="goal-dashboard-heading"><strong>{goal.title}</strong><span>{progress}%</span></div>
                        <div className="goal-dashboard-track"><div className="goal-dashboard-fill" style={{ width: `${progress}%` }} /></div>
                        <small>{formatMoney(goal.saved, goal.currency || summary.baseCurrency)} de {formatMoney(goal.target, goal.currency || summary.baseCurrency)}</small>
                      </div>
                    </Link>
                  );
                })}
                {!dashboardGoals.length && <div className="empty-summary">Todavía no tienes metas creadas.</div>}
              </div>
            </SectionCard>
          </div>
        </div>

        <div className="side-col">
          <section className="free-amount-card card" aria-label="Monto libre">
            <div className="free-amount-icon"><WalletCards size={19} strokeWidth={2.2} /></div>
            <div className="free-amount-divider" aria-hidden="true" />
            <div className="free-amount-content">
              <strong className="free-amount-title">Monto libre</strong>
              <div className="free-amount-values">
                <div>
                  <small>Colones</small>
                  <strong>{formatMoney(summary.libreByCurrency?.CRC || 0, 'CRC')}</strong>
                </div>
                <span className="free-amount-value-divider" aria-hidden="true" />
                <div>
                  <small>Dólares</small>
                  <strong>{formatMoney(summary.libreByCurrency?.USD || 0, 'USD')}</strong>
                </div>
              </div>
            </div>
          </section>
          <VeraCard />
        </div>
      </div>
      {showPlanBreakdown && (
        <Modal
          title="Desglose de la planificación"
          description={`Consulta cómo se distribuye lo planificado y cuánto has confirmado en ${selectedPeriod.toLocaleLowerCase('es-CR')}.`}
          onClose={() => setShowPlanBreakdown(false)}
          size="large"
          className="plan-breakdown-modal"
        >
          <div className="plan-breakdown-summary">
            <div><span>Planificado</span><strong>{formatMoney(planExecution.planned, summary.baseCurrency)}</strong></div>
            <div><span>Confirmado</span><strong>{formatMoney(planExecution.confirmed, summary.baseCurrency)}</strong></div>
            <div><span>Disponible</span><strong>{formatMoney(planExecution.remaining, summary.baseCurrency)}</strong></div>
          </div>
          {!planExecution.hasPlan ? (
            <div className="plan-breakdown-empty">No hay presupuestos ni servicios planificados para este periodo.</div>
          ) : (
            <div className="plan-breakdown-sections">
              <section className="plan-breakdown-section">
                <div className="plan-breakdown-heading"><h3>Presupuestos</h3><strong>{formatMoney(planExecution.plannedBudget, summary.baseCurrency)}</strong></div>
                {planBreakdown.categories.length ? planBreakdown.categories.map((item) => (
                  <div className="plan-breakdown-row" key={`budget-${item.name}`}>
                    <div><strong>{item.name}</strong><small>Presupuesto asignado</small></div>
                    <div><span>Planificado</span><strong>{formatMoney(item.planned, summary.baseCurrency)}</strong></div>
                    <div><span>Confirmado</span><strong>{formatMoney(item.confirmed, summary.baseCurrency)}</strong></div>
                    <div><span>Disponible</span><strong>{formatMoney(item.remaining, summary.baseCurrency)}</strong></div>
                  </div>
                )) : <p className="plan-breakdown-muted">No hay presupuestos para este periodo.</p>}
              </section>
              <section className="plan-breakdown-section">
                <div className="plan-breakdown-heading"><h3>Servicios</h3><strong>{formatMoney(planExecution.plannedServices, summary.baseCurrency)}</strong></div>
                {planBreakdown.services.length ? planBreakdown.services.map((item, index) => (
                  <div className="plan-breakdown-row" key={`service-${item.name}-${index}`}>
                    <div><strong>{item.name}</strong><small>{item.provider || 'Servicio registrado'}</small></div>
                    <div><span>Estimado</span><strong>{formatMoney(item.planned, summary.baseCurrency)}</strong></div>
                    <div><span>Confirmado</span><strong>{formatMoney(item.confirmed, summary.baseCurrency)}</strong></div>
                    <div><span>Pendiente</span><strong>{formatMoney(item.remaining, summary.baseCurrency)}</strong></div>
                  </div>
                )) : <p className="plan-breakdown-muted">No hay servicios con vencimiento en este periodo.</p>}
              </section>
            </div>
          )}
          <div className="modal-actions"><button type="button" className="btn btn-outline" onClick={() => setShowPlanBreakdown(false)}>Cerrar</button></div>
        </Modal>
      )}
    </div>
  );
}

function Legend({ color, name, value, percent }) { return <div className="legend-row"><i style={{ background: color }} /><span>{name}</span><b>{percent}</b><strong>{value}</strong></div>; }
