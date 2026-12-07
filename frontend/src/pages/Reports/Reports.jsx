import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown, ArrowUp, CalendarDays, ChevronDown, Download,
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
  const { data, getPeriodCalculations, periodCalculationsVersion } = useFinanceData();
  const [currency, setCurrency] = useState('CRC');
  const [selectedPeriod, setSelectedPeriod] = useState('');
  const [evolutionType, setEvolutionType] = useState('expense');
  const [evolutionCategory, setEvolutionCategory] = useState('all');
  const [downloadOpen, setDownloadOpen] = useState(false);
  const downloadMenuRef = useRef(null);

  useEffect(() => {
    if (!downloadOpen) return undefined;
    const closeMenu = (event) => {
      if (!downloadMenuRef.current?.contains(event.target)) setDownloadOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setDownloadOpen(false);
    };
    document.addEventListener('pointerdown', closeMenu);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeMenu);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [downloadOpen]);

  const movements = data.movements || [];
  const availablePeriods = useMemo(() => {
    const keys = [...new Set(movements.map((item) => monthKey(item.date)).filter(Boolean))];
    const current = new Date().toISOString().slice(0, 7);
    if (!keys.includes(current)) keys.push(current);
    return keys.sort().reverse();
  }, [movements]);

  const period = selectedPeriod || availablePeriods[0] || new Date().toISOString().slice(0, 7);
  const previousPeriod = shiftMonth(period, -1);
  const [remoteAnalysis, setRemoteAnalysis] = useState(null);

  useEffect(() => {
    let active = true;
    getPeriodCalculations([period, previousPeriod], { currency, evolutionType, evolutionCategory }).then((result) => {
      if (active) setRemoteAnalysis(result);
    });
    return () => { active = false; };
  }, [currency, data, evolutionCategory, evolutionType, getPeriodCalculations, period, periodCalculationsVersion, previousPeriod]);

  const serverReport = remoteAnalysis?.period === period
    && remoteAnalysis?.currency === currency
    && remoteAnalysis?.evolutionType === evolutionType
    && remoteAnalysis?.evolutionCategory === evolutionCategory
    ? remoteAnalysis : null;
  const periodMovements = movements.filter((item) =>
    monthKey(item.date) === period && item.currency === currency
  );
  const evolutionCategories = [...new Set(periodMovements
    .filter((item) => item.status === 'confirmed' && (evolutionType === 'expense' ? isExpense(item) : isIncome(item)))
    .map((item) => item.category || 'Otros'))].sort((a, b) => a.localeCompare(b, 'es'));
  const confirmed = periodMovements.filter((item) => item.status === 'confirmed');
  const confirmedExpenses = confirmed.filter(isExpense);
  const confirmedIncome = confirmed.filter(isIncome);
  const income = serverReport?.income ?? confirmedIncome.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const expenses = serverReport?.expenses ?? confirmedExpenses.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const difference = serverReport?.difference ?? income - expenses;
  const unspentRate = serverReport?.unspentRate ?? (income > 0 ? Math.max(0, (difference / income) * 100) : 0);

  const localCategoryTotals = Object.values(confirmedExpenses.reduce((result, item) => {
    const name = item.category || 'Otros';
    result[name] ||= { name, value: 0, color: getCategoryColor(name, 'CRC').color };
    result[name].value += Number(item.amount || 0);
    return result;
  }, {})).sort((a, b) => b.value - a.value);
  const categoryTotal = localCategoryTotals.reduce((sum, item) => sum + item.value, 0);
  const localCategories = localCategoryTotals.map((item) => ({
    ...item,
    percent: categoryTotal ? item.value / categoryTotal * 100 : 0,
  }));
  const categories = serverReport?.categories
    ? serverReport.categories.map((item) => ({ ...item, color: getCategoryColor(item.name, 'CRC').color }))
    : localCategories;
  const donutBackground = categories.length
    ? `conic-gradient(${categories.map((item, index) => {
        const start = categories.slice(0, index).reduce((sum, part) => sum + part.percent, 0);
        return `${item.color} ${start}% ${start + item.percent}%`;
      }).join(', ')})`
    : '#e8eee7';

  const localPreviousExpenses = movements
    .filter((item) => monthKey(item.date) === previousPeriod && item.currency === currency && item.status === 'confirmed' && isExpense(item))
    .reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const previousExpenses = serverReport?.previousExpenses ?? localPreviousExpenses;
  const expenseChange = serverReport?.expenseChange ?? (previousExpenses > 0 ? ((expenses - previousExpenses) / previousExpenses) * 100 : null);

  const planExecution = serverReport?.periodSummaries?.[period]?.planExecution || calculatePlanExecution(data, period, currency);
  const { planned: planTotal, confirmed: confirmedPlanTotal, executionRate, remaining: remainingPlan } = planExecution;

  const localWeekly = useMemo(() => {
    const [year, month] = period.split('-').map(Number);
    const daysInMonth = new Date(year, month, 0).getDate();
    const values = [0, 0, 0, 0, 0];
    movements.forEach((item) => {
      if (monthKey(item.date) !== period || item.currency !== currency || item.status !== 'confirmed') return;
      if (evolutionType === 'expense' ? !isExpense(item) : !isIncome(item)) return;
      if (evolutionCategory !== 'all' && (item.category || 'Otros') !== evolutionCategory) return;
      const day = Number(String(item.date).slice(8, 10));
      const index = Math.min(4, Math.floor((day - 1) / 7));
      values[index] += Number(item.amount || 0);
    });
    return {
      labels: ['1–7', '8–14', '15–21', '22–28', `29–${daysInMonth}`],
      values,
    };
  }, [movements, period, currency, evolutionType, evolutionCategory]);
  const weekly = serverReport?.weekly || localWeekly;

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
          <div className="report-download-wrap" ref={downloadMenuRef}>
            <button
              className="report-download"
              type="button"
              aria-haspopup="menu"
              aria-expanded={downloadOpen}
              onClick={() => setDownloadOpen((open) => !open)}
            >
              <Download size={16} />
              Descargar reporte
              <ChevronDown size={15} aria-hidden="true" />
            </button>
            {downloadOpen && (
              <div className="report-download-menu" role="menu" aria-label="Formato del reporte">
                {[
                  ['pdf', 'PDF · Para leer e imprimir'],
                  ['csv', 'CSV · Para hojas de cálculo'],
                  ['xml', 'XML · Datos estructurados'],
                ].map(([format, label]) => (
                  <button
                    key={format}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      downloadReport({
                        format, period, currency, income, expenses, difference,
                        unspentRate, categories, weekly, evolutionType, evolutionCategory,
                        previousPeriod, previousExpenses, expenseChange,
                      });
                      setDownloadOpen(false);
                    }}
                  >{label}</button>
                ))}
              </div>
            )}
          </div>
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

        <SectionCard className="reports-card evolution-card" title={<ReportTitle text="Evolución de ingresos y gastos" info="Agrupa los movimientos confirmados por semanas. Elige ingresos o gastos y, si quieres, filtra por una categoría." />} subtitle={`Movimientos confirmados durante ${monthLabel(period)}.`}>
          <div className="evolution-filters">
            <label>
              <span>Tipo</span>
              <CustomSelect
                className="evolution-select"
                ariaLabel="Tipo de movimiento"
                portalMenu
                value={evolutionType}
                onChange={(value) => {
                  setEvolutionType(value);
                  setEvolutionCategory('all');
                }}
                options={[
                  { value: 'expense', label: 'Gastos' },
                  { value: 'income', label: 'Ingresos' },
                ]}
              />
            </label>
            {evolutionCategories.length > 0 && (
              <label>
                <span>Categoría</span>
                <CustomSelect
                  className="evolution-select"
                  ariaLabel={`Categoría de ${evolutionType === 'expense' ? 'gastos' : 'ingresos'}`}
                  value={evolutionCategories.includes(evolutionCategory) ? evolutionCategory : 'all'}
                  onChange={setEvolutionCategory}
                  portalMenu
                  options={[
                    { value: 'all', label: 'Todas' },
                    ...evolutionCategories.map((name) => ({ value: name, label: name })),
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

function downloadReport(report) {
  if (report.format === 'pdf') {
    openPrintableReport(report);
    return;
  }
  if (report.format === 'xml') {
    downloadBlob(buildXmlReport(report), `verdia-reporte-${report.currency}-${report.period}.xml`, 'application/xml;charset=utf-8');
    return;
  }
  downloadBlob(buildCsvReport(report), `verdia-reporte-${report.currency}-${report.period}.csv`, 'text/csv;charset=utf-8');
}

function reportRows({ period, currency, income, expenses, difference, unspentRate, categories, weekly, evolutionType, evolutionCategory, previousPeriod, previousExpenses, expenseChange }) {
  return {
    period,
    month: monthLabel(period),
    currency,
    generatedAt: new Date().toISOString(),
    summary: { income, expenses, balance: difference, unspentPercent: unspentRate },
    categories: categories.map(({ name, value, percent }) => ({ name, amount: value, percent })),
    weekly: {
      movementType: evolutionType,
      category: evolutionCategory === 'all' ? null : evolutionCategory,
      weeks: weekly.labels.map((label, index) => ({ range: label, amount: Number(weekly.values[index] || 0) })),
    },
    comparison: {
      previousPeriod,
      previousExpenses,
      currentExpenses: expenses,
      changePercent: expenseChange,
    },
  };
}

function buildCsvReport(report) {
  const data = reportRows(report);
  const rows = [
    ['Reporte mensual Verdia', data.month],
    ['Periodo', data.period],
    ['Moneda', data.currency],
    ['Generado', data.generatedAt],
    ['Ingresos confirmados', data.summary.income],
    ['Gastos confirmados', data.summary.expenses],
    ['Balance del periodo', data.summary.balance],
    ['Porcentaje no gastado', data.summary.unspentPercent],
    [],
    ['Gastos por categoría', 'Porcentaje', `Monto (${data.currency})`],
    ...data.categories.map((item) => [item.name, item.percent, item.amount]),
    [],
    ['Evolución semanal', 'Tipo', data.weekly.movementType === 'income' ? 'Ingresos' : 'Gastos', 'Categoría', data.weekly.category || 'Todas'],
    ['Semana', `Monto (${data.currency})`],
    ...data.weekly.weeks.map((week) => [week.range, week.amount]),
    [],
    ['Comparación mensual', 'Periodo anterior', data.comparison.previousPeriod],
    ['Gastos del periodo anterior', data.comparison.previousExpenses],
    ['Gastos del periodo actual', data.comparison.currentExpenses],
    ['Variación porcentual', data.comparison.changePercent ?? 'Sin datos'],
  ];
  return `\ufeff${rows.map((row) => row.map(csvCell).join(';')).join('\r\n')}`;
}

function csvCell(value) {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text) && !/^-?\d+(?:\.\d+)?$/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

function buildXmlReport(report) {
  const data = reportRows(report);
  const xmlEscape = (value) => String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/[<>&"']/g, (character) => ({
    '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;',
    })[character]);
  const categoryXml = data.categories.map((item) => `    <category name="${xmlEscape(item.name)}" amount="${item.amount}" percent="${item.percent.toFixed(1)}" />`).join('\n');
  const weeklyXml = data.weekly.weeks.map((week) => `    <week range="${xmlEscape(week.range)}" amount="${week.amount}" />`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<verdiaMonthlyReport period="${data.period}" currency="${data.currency}" generatedAt="${data.generatedAt}">\n  <title>${xmlEscape(data.month)}</title>\n  <summary>\n    <income>${data.summary.income}</income>\n    <expenses>${data.summary.expenses}</expenses>\n    <balance>${data.summary.balance}</balance>\n    <unspentPercent>${data.summary.unspentPercent}</unspentPercent>\n  </summary>\n  <categories>\n${categoryXml}\n  </categories>\n  <weeklyEvolution type="${data.weekly.movementType}" category="${xmlEscape(data.weekly.category || 'all')}">\n${weeklyXml}\n  </weeklyEvolution>\n  <comparison previousPeriod="${data.comparison.previousPeriod}" changePercent="${data.comparison.changePercent ?? ''}">\n    <previousExpenses>${data.comparison.previousExpenses}</previousExpenses>\n    <currentExpenses>${data.comparison.currentExpenses}</currentExpenses>\n  </comparison>\n</verdiaMonthlyReport>`;
}

function downloadBlob(content, fileName, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function openPrintableReport(report) {
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    window.alert('Permite las ventanas emergentes para guardar el reporte como PDF.');
    return;
  }
  printWindow.document.open();
  printWindow.document.write(buildPrintableReport(report));
  printWindow.document.close();
  printWindow.focus();
}

function buildPrintableReport(report) {
  const data = reportRows(report);
  const esc = (value) => String(value ?? '').replace(/[<>&"']/g, (character) => ({
    '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;',
  })[character]);
  const amount = (value) => new Intl.NumberFormat('es-CR', {
    style: 'currency', currency: report.currency,
    minimumFractionDigits: report.currency === 'USD' ? 2 : 0,
    maximumFractionDigits: report.currency === 'USD' ? 2 : 0,
  }).format(Number(value) || 0);
  const palette = ['#D96845', '#D49A24', '#7658C7', '#D9788E', '#4F8FC4', '#B87945', '#5876C9', '#8068B8', '#7A7D85'];
  const maxCategory = Math.max(1, ...data.categories.map((item) => item.amount));
  const categoryRows = data.categories.length
    ? data.categories.map((item, index) => `<div class="category-row"><div class="category-copy"><span>${esc(item.name)}</span><strong>${esc(amount(item.amount))} <small>${item.percent.toLocaleString('es-CR', { maximumFractionDigits: 1 })}%</small></strong></div><div class="track"><i style="width:${Math.max(0, Math.min(100, item.amount / maxCategory * 100))}%;background:${palette[index % palette.length]}"></i></div></div>`).join('')
    : '<p class="muted">No hay gastos confirmados por categoría en este periodo.</p>';
  const maxWeek = Math.max(1, ...data.weekly.weeks.map((item) => item.amount));
  const weekBars = data.weekly.weeks.map((item) => `<div class="week"><span class="week-value">${esc(amount(item.amount))}</span><i style="height:${Math.max(2, item.amount / maxWeek * 100)}%"></i><small>${esc(item.range)}</small></div>`).join('');
  const comparison = data.comparison.changePercent === null
    ? 'No hay datos confirmados del mes anterior para comparar.'
    : `Los gastos están ${Math.abs(data.comparison.changePercent).toLocaleString('es-CR', { maximumFractionDigits: 1 })}% ${data.comparison.changePercent <= 0 ? 'por debajo' : 'por encima'} del mes anterior.`;
  const changeColor = data.comparison.changePercent === null ? '#718078' : data.comparison.changePercent <= 0 ? '#285E45' : '#B24B44';
  const generated = new Date(data.generatedAt).toLocaleDateString('es-CR', { day: 'numeric', month: 'long', year: 'numeric' });
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Reporte Verdia - ${esc(data.month)}</title><style>
    @page{size:A4;margin:14mm}*{box-sizing:border-box}body{margin:0;background:#fff;color:#26342B;font-family:Arial,Helvetica,sans-serif;font-size:10pt;-webkit-print-color-adjust:exact;print-color-adjust:exact}.report{max-width:180mm;margin:0 auto}.hero{position:relative;overflow:hidden;background:#0F3D2E;color:#fff;border-radius:18px;padding:25px 28px 23px}.eyebrow{color:#A9D29A;font-size:8pt;font-weight:700;letter-spacing:1.15px}.hero h1{font-size:25pt;line-height:1;margin:13px 0 8px}.hero p{color:#D8E4DA;margin:0;font-size:10pt}.tag{position:absolute;right:22px;top:23px;border-radius:20px;padding:8px 11px;background:#ffffff20;color:#fff;font-size:7pt;font-weight:700;letter-spacing:.4px}.leaf{position:absolute;width:30px;height:58px;border-radius:100% 0 100% 0;background:#A9D29A20;right:38px;top:38px;transform:rotate(-35deg)}.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:9px;margin:14px 0 15px}.stat{border:1px solid #DCE7DC;border-radius:13px;padding:13px 12px;background:#fff;min-height:66px}.stat span{display:block;color:#718078;font-size:7pt;font-weight:700;letter-spacing:.5px}.stat strong{display:block;margin-top:9px;font-size:12.5pt;white-space:nowrap}.content{display:grid;grid-template-columns:1.12fr .88fr;gap:12px}.panel{border:1px solid #DCE7DC;border-radius:14px;padding:16px;min-width:0;break-inside:avoid}.panel h2{margin:0;font-size:13pt}.sub{margin:5px 0 16px;color:#718078;font-size:8pt}.category-row{margin:0 0 12px;break-inside:avoid}.category-copy{display:flex;justify-content:space-between;gap:9px;font-size:8.5pt}.category-copy strong{font-size:8pt;white-space:nowrap}.category-copy small{color:#718078;font-weight:400}.track{height:5px;border-radius:4px;background:#E4EDE1;margin-top:6px;overflow:hidden}.track i{display:block;height:100%;border-radius:4px}.chart{height:145px;display:flex;align-items:end;justify-content:space-around;border-bottom:1px solid #DCE7DC;padding:0 1px 20px;gap:7px}.week{height:100%;width:17%;display:flex;flex-direction:column;justify-content:end;align-items:center;gap:6px;position:relative}.week i{width:72%;border-radius:5px 5px 2px 2px;background:#A9D29A;min-height:2px}.week small{position:absolute;bottom:-18px;white-space:nowrap;color:#26342B;font-size:6.5pt}.week-value{color:#718078;font-size:6pt;white-space:nowrap}.insight{margin-top:13px;border-radius:12px;background:#E4EDE1;padding:13px 16px;break-inside:avoid}.insight h2{margin:0 0 7px;color:#285E45;font-size:10pt}.insight p{margin:0;font-size:9pt}.comparison-data{margin-top:6px;color:#718078;font-size:8pt}.foot{border-top:1px solid #DCE7DC;margin-top:14px;padding-top:10px;color:#718078;font-size:7pt;display:flex;justify-content:space-between;gap:10px}.tagline{color:#285E45;font-weight:700;font-size:8pt;margin-top:9px}.muted{color:#718078;font-size:8pt}@media print{body{background:#fff}.report{max-width:none}}
    </style></head><body><main class="report"><header class="hero"><span class="leaf"></span><span class="eyebrow">VERDIA / TUS FINANZAS, MÁS CLARAS</span><span class="tag">REPORTE PERSONAL</span><h1>Reporte mensual</h1><p>${esc(data.month)} · ${report.currency === 'CRC' ? 'Colones costarricenses (CRC)' : 'Dólares estadounidenses (USD)'}</p></header><section class="stats"><article class="stat"><span>INGRESOS</span><strong>${esc(amount(data.summary.income))}</strong></article><article class="stat"><span>GASTOS</span><strong>${esc(amount(data.summary.expenses))}</strong></article><article class="stat"><span>BALANCE</span><strong>${esc(amount(data.summary.balance))}</strong></article><article class="stat"><span>NO GASTADO</span><strong>${data.summary.unspentPercent.toLocaleString('es-CR', { maximumFractionDigits: 1 })}%</strong></article></section><section class="content"><article class="panel"><h2>Gastos por categoría</h2><p class="sub">Distribución de gastos confirmados</p>${categoryRows}</article><article class="panel"><h2>Evolución semanal</h2><p class="sub">${data.weekly.movementType === 'income' ? 'Ingresos' : 'Gastos'} confirmados · ${esc(data.month)}</p><div class="chart">${weekBars}</div></article></section><section class="insight"><h2>Comparación con ${esc(monthLabel(data.comparison.previousPeriod))}</h2><p style="color:${changeColor}">${esc(comparison)}</p><div class="comparison-data">${esc(amount(data.comparison.previousExpenses))} el mes anterior · ${esc(amount(data.comparison.currentExpenses))} este mes</div></section><footer class="foot"><span>Generado el ${esc(generated)} · Basado en movimientos confirmados</span><span>Verdia</span></footer><p class="tagline">Organiza tu dinero. Entiende mejor tus decisiones.</p></main><script>window.addEventListener('load',()=>setTimeout(()=>window.print(),300),{once:true});</script></body></html>`;
}
