import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown, ArrowUp, CalendarDays, Download,
  Equal, Info, TrendingDown, TrendingUp, Wallet, X,
} from 'lucide-react';
import { useFinanceData } from '../../context/FinanceDataContext.jsx';
import SectionCard from '../../components/SectionCard/SectionCard.jsx';
import PageHeader from '../../components/PageHeader/PageHeader.jsx';
import CustomSelect from '../../components/CustomSelect/CustomSelect.jsx';
import { getCategoryColor } from '../../utils/categoryColors.js';
import { calculatePlanExecution } from '../../utils/planExecution.js';
import '../SimplePage.css';
import './Reports.css';

const CURRENCY_OPTIONS = [
  { value: 'CRC', label: 'CRC · Colones' },
  { value: 'USD', label: 'USD · Dólares' },
];
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const fmt = (value, currency) => new Intl.NumberFormat('es-CR', {
  style: 'currency', currency, minimumFractionDigits: currency === 'USD' ? 2 : 0,
  maximumFractionDigits: currency === 'USD' ? 2 : 0,
}).format(Number(value) || 0);
const monthKey = (date) => String(date || '').slice(0, 7);
const monthLabel = (key) => {
  const [year, month] = key.split('-').map(Number);
  const label = MONTHS[(month || 1) - 1];
  return `${label.charAt(0).toLocaleUpperCase('es-CR')}${label.slice(1)} de ${year}`;
};
const shiftMonth = (key, offset) => {
  const [year, month] = key.split('-').map(Number);
  const date = new Date(year, month - 1 + offset, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
};
const isExpense = (movement) => movement.type === 'expense';
const isIncome = (movement) => movement.type === 'income';

export default function Reports() {
  const { data } = useFinanceData();
  const [currency, setCurrency] = useState('CRC');
  const [selectedPeriod, setSelectedPeriod] = useState('');
  const [evolutionType, setEvolutionType] = useState('expense');
  const [evolutionCategory, setEvolutionCategory] = useState('all');

  const movements = data.movements || [];
  const availablePeriods = useMemo(() => {
    const keys = [...new Set(movements.map((item) => monthKey(item.date)).filter(Boolean))];
    const current = new Date().toISOString().slice(0, 7);
    if (!keys.includes(current)) keys.push(current);
    return keys.sort().reverse();
  }, [movements]);

  const period = selectedPeriod || availablePeriods[0] || new Date().toISOString().slice(0, 7);
  const periodMovements = movements.filter((item) =>
    monthKey(item.date) === period && item.currency === currency
  );
  const confirmed = periodMovements.filter((item) => item.status === 'confirmed');
  const confirmedExpenses = confirmed.filter(isExpense);
  const confirmedIncome = confirmed.filter(isIncome);
  const income = confirmedIncome.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const expenses = confirmedExpenses.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const difference = income - expenses;
  const unspentRate = income > 0 ? Math.max(0, (difference / income) * 100) : 0;

  const categoryTotals = Object.values(confirmedExpenses.reduce((result, item) => {
    const name = item.category || 'Otros';
    result[name] ||= { name, value: 0, color: getCategoryColor(name, 'CRC').color };
    result[name].value += Number(item.amount || 0);
    return result;
  }, {})).sort((a, b) => b.value - a.value);
  const categoryTotal = categoryTotals.reduce((sum, item) => sum + item.value, 0);
  const categories = categoryTotals.map((item) => ({
    ...item,
    percent: categoryTotal ? item.value / categoryTotal * 100 : 0,
  }));
  const donutBackground = categories.length
    ? `conic-gradient(${categories.map((item, index) => {
        const start = categories.slice(0, index).reduce((sum, part) => sum + part.percent, 0);
        return `${item.color} ${start}% ${start + item.percent}%`;
      }).join(', ')})`
    : '#e8eee7';

  const previousPeriod = shiftMonth(period, -1);
  const previousExpenses = movements
    .filter((item) => monthKey(item.date) === previousPeriod && item.currency === currency && item.status === 'confirmed' && isExpense(item))
    .reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const expenseChange = previousExpenses > 0 ? ((expenses - previousExpenses) / previousExpenses) * 100 : null;

  const planExecution = calculatePlanExecution(data, period, currency);
  const { planned: planTotal, confirmed: confirmedPlanTotal, executionRate, remaining: remainingPlan } = planExecution;

  const weekly = useMemo(() => {
    const [year, month] = period.split('-').map(Number);
    const daysInMonth = new Date(year, month, 0).getDate();
    const values = [0, 0, 0, 0, 0];
    movements.forEach((item) => {
      if (monthKey(item.date) !== period || item.currency !== currency || item.status !== 'confirmed') return;
      if (evolutionType === 'expense' ? !isExpense(item) : !isIncome(item)) return;
      if (evolutionType === 'expense' && evolutionCategory !== 'all' && (item.category || 'Otros') !== evolutionCategory) return;
      const day = Number(String(item.date).slice(8, 10));
      const index = Math.min(4, Math.floor((day - 1) / 7));
      values[index] += Number(item.amount || 0);
    });
    return {
      labels: ['1–7', '8–14', '15–21', '22–28', `29–${daysInMonth}`],
      values,
    };
  }, [movements, period, currency, evolutionType, evolutionCategory]);

  const periodOptions = availablePeriods.map((key) => ({ value: key, label: monthLabel(key) }));
  const largestCategory = categories[0];
  // La serie usa el color semántico de la categoría seleccionada.
  // "Todas" conserva el verde de gastos; ingresos usa el verde principal.
  const evolutionColor = evolutionType === 'income'
    ? '#285E45'
    : evolutionCategory === 'all'
      ? '#86BD7C'
      : getCategoryColor(evolutionCategory).color;

  return (
    <div className="simple-page reports-page">
      <PageHeader />

      <div className="reports-toolbar">
        <div className="report-currency-toggle" role="group" aria-label="Moneda del reporte">
          {CURRENCY_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={currency === option.value ? 'active' : ''}
              aria-pressed={currency === option.value}
              onClick={() => setCurrency(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
        <div className="reports-toolbar-actions">
          <div className="reports-period-wrap">
            <CalendarDays size={16} aria-hidden="true" />
            <span>Periodo</span>
            <CustomSelect
              className="reports-period"
              ariaLabel="Seleccionar mes del reporte"
              value={period}
              onChange={setSelectedPeriod}
              options={periodOptions}
            />
          </div>
          <button className="report-download" type="button" onClick={() => downloadReport({
            period, currency, income, expenses, difference, categories,
          })}>
            <Download size={16} />
            Descargar reporte
          </button>
        </div>
      </div>

      <div className="report-stats">
        <Stat icon={ArrowUp} label="Ingresos confirmados" value={fmt(income, currency)} tone="income" />
        <Stat icon={ArrowDown} label="Gastos confirmados" value={fmt(expenses, currency)} tone="expense" />
        <Stat icon={Equal} label="Balance del periodo" value={fmt(difference, currency)} detail="Ingresos − gastos" tone="difference" />
        <Stat icon={Wallet} label="Porcentaje no gastado" value={`${unspentRate.toLocaleString('es-CR', { maximumFractionDigits: 1 })}%`} detail="de tus ingresos" tone="savings" />
      </div>

      <div className="report-grid">
        <SectionCard className="reports-card category-card" title={<ReportTitle text="Gastos por categoría" info="Muestra cómo se distribuyen los gastos que ya confirmaste durante el periodo seleccionado. Los porcentajes indican qué parte del total corresponde a cada categoría." />} subtitle="Cómo se distribuyen tus gastos confirmados en el periodo.">
          {categories.length ? (
            <>
              <div className="category-content">
                <div className="report-donut-wrap">
                  <div className="report-donut" style={{ background: donutBackground }} aria-label="Distribución de gastos por categoría">
                    <div className="report-donut-inner">
                      <strong>{fmt(expenses, currency)}</strong>
                      <span>Gastos</span>
                    </div>
                  </div>
                </div>
                <div className="category-legend">
                  <div className="category-header"><span>Categoría</span><span>% del gasto</span><span>Monto</span></div>
                  {categories.map((item) => (
                    <div className="category-row" key={item.name} style={{ '--report-category-color': item.color }}>
                      <span className="category-dot" style={{ background: item.color }} />
                      <span className="category-name">{item.name}</span>
                      <span className="category-percent">{item.percent.toLocaleString('es-CR', { maximumFractionDigits: 1 })}%</span>
                      <span className="category-value">{fmt(item.value, currency)}</span>
                    </div>
                  ))}
                </div>
              </div>
              {largestCategory && <div className="category-highlight"><TrendingUp size={17} /> Mayor gasto: <strong>{largestCategory.name}</strong> ({largestCategory.percent.toLocaleString('es-CR', { maximumFractionDigits: 1 })}% del total).</div>}
            </>
          ) : <EmptyReport>No hay gastos confirmados en {monthLabel(period)} para {currency}.</EmptyReport>}
        </SectionCard>

        <SectionCard className="reports-card evolution-card" title={<ReportTitle text={`Evolución de ${evolutionType === 'expense' ? 'gastos' : 'ingresos'}`} info="Agrupa tus movimientos confirmados por semanas para que puedas observar cómo se comportaron tus ingresos o gastos durante el mes. Puedes filtrar los gastos por categoría." />} subtitle={`Movimientos confirmados durante ${monthLabel(period)}.`}>
          <div className="evolution-filters">
            <label>
              <span>Tipo</span>
              <CustomSelect
                className="evolution-select"
                ariaLabel="Tipo de movimiento"
                value={evolutionType}
                onChange={(value) => {
                  setEvolutionType(value);
                  if (value === 'income') setEvolutionCategory('all');
                }}
                options={[
                  { value: 'expense', label: 'Gastos' },
                  { value: 'income', label: 'Ingresos' },
                ]}
              />
            </label>
            {evolutionType === 'expense' && (
              <label>
                <span>Categoría</span>
                <CustomSelect
                  className="evolution-select"
                  ariaLabel="Categoría de gastos"
                  value={evolutionCategory}
                  onChange={setEvolutionCategory}
                  options={[
                    { value: 'all', label: 'Todas' },
                    ...categories.map((item) => ({ value: item.name, label: item.name })),
                  ]}
                />
              </label>
            )}
          </div>
          {weekly.values.some(Boolean) ? (
            <SingleLineChart weekly={weekly} currency={currency} tone={evolutionType} color={evolutionColor} />
          ) : <EmptyReport>No hay {evolutionType === 'expense' ? 'gastos' : 'ingresos'} confirmados para estos filtros.</EmptyReport>}
        </SectionCard>
      </div>

      <div className="report-insights">
        <SectionCard className="insight-card comparison-card" title={<ReportTitle text="Comparación del mes" info="Compara los gastos confirmados del periodo seleccionado con los del mes anterior, usando la misma moneda. Así puedes identificar si tus gastos aumentaron o disminuyeron." />} subtitle={`Compara tus gastos con ${monthLabel(previousPeriod)}.`}>
          {expenseChange === null ? (
            <div className="insight-empty">
              <span className="insight-empty-icon"><Wallet size={20} /></span>
              <div>
                <strong>Sin datos para comparar</strong>
                <p>No hay gastos confirmados del mes anterior en {currency}.</p>
              </div>
            </div>
          ) : (
            <div className="comparison-content">
              <span className={`comparison-icon ${expenseChange <= 0 ? 'positive' : 'negative'}`}>
                {expenseChange <= 0 ? <TrendingDown size={20} /> : <TrendingUp size={20} />}
              </span>
              <div className="comparison-message">
                <strong>Gastos {Math.abs(expenseChange).toLocaleString('es-CR', { maximumFractionDigits: 1 })}% {expenseChange <= 0 ? 'por debajo' : 'por encima'}</strong>
                <p>{fmt(previousExpenses, currency)} el mes anterior frente a {fmt(expenses, currency)} este mes.</p>
              </div>
            </div>
          )}
        </SectionCard>

        <SectionCard className="insight-card plan-confirmed-card" title={<ReportTitle text="Planificado vs. confirmado" info="Compara lo que tenías previsto gastar —mediante tus presupuestos y servicios programados— con los pagos y gastos confirmados que corresponden a esa planificación. No representa todos tus gastos. El disponible es lo que queda de lo planificado después de restar lo confirmado." />} subtitle="Compara lo que planeaste gastar con lo que ya has confirmado.">
          {planTotal > 0 ? (
            <>
              <div className="plan-confirmed-summary">
                <div className="plan-confirmed-percent">
                  <strong>{Math.round(executionRate)}%</strong>
                  <span>del plan ejecutado</span>
                </div>
                <div className="plan-confirmed-values">
                  <div><span>Planificado</span><strong>{fmt(planTotal, currency)}</strong></div>
                  <div><span>Confirmado</span><strong>{fmt(confirmedPlanTotal, currency)}</strong></div>
                  <div><span>Diferencia</span><strong>{fmt(remainingPlan, currency)}</strong></div>
                </div>
              </div>
              <div className="insight-track"><span style={{ width: `${Math.min(100, Math.max(0, executionRate))}%` }} /></div>
              <p className="insight-foot">{remainingPlan >= 0 ? `${fmt(remainingPlan, currency)} disponibles del monto planificado.` : `${fmt(Math.abs(remainingPlan), currency)} por encima del monto planificado.`}</p>
            </>
          ) : (
            <div className="insight-empty plan-empty">
              <span className="insight-empty-icon"><Wallet size={20} /></span>
              <div>
                <strong>Sin planificación en {currency}</strong>
                <p>No hay presupuestos ni movimientos planificados para este periodo. Cuando registres alguno, aquí podrás comparar lo planificado con lo confirmado.</p>
              </div>
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}

function ReportTitle({ text, info }) {
  return <span className="report-card-title">
    <span>{text}</span>
    <InfoTip text={info} />
  </span>;
}

function InfoTip({ text }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handlePointerDown = (event) => {
      if (!containerRef.current?.contains(event.target)) setOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return <span className="report-info-wrap" ref={containerRef}>
    <button
      className="report-info-button"
      type="button"
      aria-label={`Más información: ${text}`}
      aria-expanded={open}
      onClick={() => setOpen((value) => !value)}
    >
      <Info size={15} strokeWidth={2} />
    </button>
    {open && <span className="report-info-popover" role="dialog">
      <span className="report-info-popover-head">
        <strong>Sobre este indicador</strong>
        <button type="button" aria-label="Cerrar explicación" onClick={() => setOpen(false)}><X size={14} /></button>
      </span>
      <span className="report-info-copy">{text}</span>
    </span>}
  </span>;
}

function Stat({ icon: Icon, label, value, detail, tone }) {
  return (
    <div className={`report-stat card ${tone}`}>
      <span className="report-stat-icon"><Icon size={21} strokeWidth={2.2} /></span>
      <div><small>{label}</small><strong>{value}</strong>{detail && <small>{detail}</small>}</div>
    </div>
  );
}

function EmptyReport({ children }) {
  return <div className="report-empty"><Wallet size={24} /><p>{children}</p></div>;
}

function SingleLineChart({ weekly, currency, tone, color }) {
  const maxValue = Math.max(1, ...weekly.values);
  const unit = currency === 'CRC' ? 10000 : 10;
  const scale = Math.ceil(maxValue / 4 / unit) * unit;
  const yMax = Math.max(scale * 4, maxValue);
  const makePath = (values) => values.map((value, index) => {
    const x = 20 + index * 115;
    const y = 150 - (value / yMax) * 130;
    return `${index ? 'L' : 'M'}${x} ${y}`;
  }).join(' ');
  const formatAxis = (value) => currency === 'CRC'
    ? `₡${Math.round(value / 1000)}k`
    : `$${Math.round(value)}`;
  return (
    <div className={`dual-chart single-chart ${tone}`} style={{ '--chart-color': color }}>
      <div className="dual-chart-y">
        {[4, 3, 2, 1, 0].map((tick) => <span key={tick}>{formatAxis(yMax * tick / 4)}</span>)}
      </div>
      <div className="dual-chart-main">
        <div className="dual-chart-grid">{[0, 1, 2, 3, 4].map((tick) => <i key={tick} />)}</div>
        <svg viewBox="0 0 500 170" preserveAspectRatio="none" role="img" aria-label={`Evolución semanal de ${tone === 'expense' ? 'gastos' : 'ingresos'}`}>
          <path d={makePath(weekly.values)} className="single-line-path" />
          {weekly.values.map((value, index) => <circle key={index} cx={20 + index * 115} cy={150 - (value / yMax) * 130} r="4" className="single-line-point" />)}
        </svg>
        <div className="dual-chart-labels">{weekly.labels.map((label) => <span key={label}>{label}</span>)}</div>
      </div>
    </div>
  );
}

function downloadReport({ period, currency, income, expenses, difference, categories }) {
  const rows = [
    ['Reporte mensual Verdia', monthLabel(period)],
    ['Moneda', currency],
    ['Ingresos confirmados', income],
    ['Gastos confirmados', expenses],
    ['Balance del periodo (ingresos - gastos)', difference],
    [],
    ['Categoría', 'Porcentaje', `Monto (${currency})`],
    ...categories.map((item) => [item.name, `${item.percent.toFixed(1)}%`, item.value]),
  ];
  const csv = rows.map((row) => row.map((cell) => `"${String(cell ?? '').replaceAll('"', '""')}"`).join(';')).join('\n');
  const blob = new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `verdia-reporte-${currency}-${period}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
