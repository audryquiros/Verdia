import { useEffect, useMemo, useState } from 'react';
import { Activity, ArrowDownRight, CheckCircle2, Clock3, Headset, MessageCircle, Users, UserRoundCheck, UserPlus } from 'lucide-react';
import SectionCard from '../../components/SectionCard/SectionCard.jsx';
import CustomSelect from '../../components/CustomSelect/CustomSelect.jsx';
import { adminApi } from '../../services/admin.js';
import './AdminAnalytics.css';

const PERIOD_OPTIONS = [
  { value: '7', label: 'Últimos 7 días' },
  { value: '30', label: 'Últimos 30 días' },
  { value: '90', label: 'Últimos 90 días' },
];

const SUPPORT_STATUSES = [
  { key: 'NUEVO', label: 'Nuevos' },
  { key: 'EN_PROGRESO', label: 'En gestión' },
  { key: 'ESPERANDO_USUARIO', label: 'Esperando respuesta' },
];

export default function AdminAnalytics() {
  const [period, setPeriod] = useState('30');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    adminApi.analytics(period)
      .then(result => { if (active) setData(result); })
      .catch(reason => { if (active) setError(reason.message || 'No se pudo cargar la analítica.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [period]);

  const activity = useMemo(() => data?.activity || [], [data?.activity]);
  const maxActivity = Math.max(1, ...activity.flatMap(day => [day.activeUsers, day.newUsers]));
  const labelStep = Number(period) === 7 ? 1 : Number(period) === 30 ? 5 : 15;
  const activation = data?.activation || {};
  const activationTotal = activation.registered || 0;
  const openCases = data?.support?.byStatus || {};
  const maxOpenCases = Math.max(1, ...SUPPORT_STATUSES.map(item => openCases[item.key] || 0));
  const proposals = data?.vera?.proposals || {};

  return <div className="admin-page admin-analytics-page" aria-busy={loading}>
    {error && <div className="admin-alert" role="alert">{error}</div>}

    <section className="analytics-kpis" aria-label="Indicadores principales">
      <Kpi icon={<Users size={19}/>} label="Personas registradas" value={data?.users?.registered} detail="Cuentas de clientes no eliminadas" tone="mint"/>
      <Kpi icon={<UserPlus size={19}/>} label="Nuevas en el periodo" value={data?.users?.newInPeriod} detail={`Últimos ${period} días`} tone="lilac"/>
      <Kpi icon={<UserRoundCheck size={19}/>} label="Activas en 7 días" value={data?.users?.active7Days} detail="Con inicio de sesión reciente" tone="cream"/>
      <Kpi icon={<Activity size={19}/>} label="Volvieron" value={data?.users?.returnedAfterPriorActivity} detail="Activas en los 30 días previos y en los últimos 7" tone="aqua"/>
    </section>

    <div className="analytics-content-grid">
      <SectionCard className="analytics-card analytics-activity-card" title={<SectionTitle icon={<Activity size={18}/>} label="Altas y actividad"/>} subtitle="Personas nuevas y personas con inicio de sesión por día." action={<div className="analytics-period-control"><span>Periodo</span><CustomSelect className="analytics-period-select" value={period} options={PERIOD_OPTIONS} onChange={setPeriod} ariaLabel="Periodo de analítica"/></div>}>
        <div className="analytics-chart" role="img" aria-label={`Actividad de personas, últimos ${period} días`}>
          <div className="analytics-chart-y-labels" aria-hidden="true"><span>{maxActivity}</span><span>{Math.ceil(maxActivity / 2)}</span><span>0</span></div>
          <div className="analytics-chart-gridlines" aria-hidden="true"><i/><i/><i/></div>
          <div className="analytics-chart-columns" style={{ gridTemplateColumns: `repeat(${activity.length || 1}, minmax(0, 1fr))` }}>
            {activity.map((day, index) => <div className="analytics-chart-column" key={day.date} title={`${formatDate(day.date)} · ${day.newUsers} nuevas · ${day.activeUsers} activas`}>
              <div className="analytics-chart-track">
                <i className="analytics-chart-bar new" style={{ height: barHeight(day.newUsers, maxActivity) }}/>
                <i className="analytics-chart-bar active" style={{ height: barHeight(day.activeUsers, maxActivity) }}/>
              </div>
              <small>{index % labelStep === 0 || index === activity.length - 1 ? formatDate(day.date) : ''}</small>
            </div>)}
          </div>
        </div>
        <div className="analytics-chart-legend"><span><i className="new"/>Personas nuevas</span><span><i className="active"/>Personas activas</span></div>
        {!activity.some(day => day.newUsers || day.activeUsers) && <p className="analytics-chart-empty">No hay actividad registrada en este periodo.</p>}
        <p className="analytics-method-note">La actividad se estima con inicios de sesión; Verdia aún no registra eventos detallados de navegación.</p>
      </SectionCard>

      <SectionCard className="analytics-card" title={<SectionTitle icon={<CheckCircle2 size={18}/>} label="Activación del producto"/>} subtitle="Personas que ya utilizaron funciones principales. Solo se muestran conteos, nunca montos.">
        <div className="analytics-activation-list">
          <ActivationRow label="Cuenta registrada" count={activation.registered} total={activationTotal}/>
          <ActivationRow label="Crearon un espacio financiero" count={activation.workspace} total={activationTotal}/>
          <ActivationRow label="Registraron movimientos confirmados" count={activation.confirmedMovement} total={activationTotal}/>
          <ActivationRow label="Crearon un presupuesto" count={activation.budget} total={activationTotal}/>
        </div>
      </SectionCard>

      <SectionCard className="analytics-card" title={<SectionTitle icon={<MessageCircle size={18}/>} label="Uso de Vera"/>} subtitle={`Interacciones agregadas durante los últimos ${period} días; no se leen mensajes.`}>
        <div className="analytics-vera-kpis">
          <MiniMetric label="Respuestas" value={data?.vera?.messages} detail="Generadas por Vera"/>
          <MiniMetric label="Personas usuarias" value={data?.vera?.users} detail="Con al menos una respuesta"/>
          <MiniMetric label="Con fuentes" value={data?.vera?.messagesWithSources} detail={data?.vera?.messages ? `${data.vera.sourceCoveragePercent}% de las respuestas` : 'Sin respuestas todavía'} />
          <MiniMetric label="Propuestas aceptadas" value={proposals.CONFIRMADA} detail={data?.vera?.acceptancePercent == null ? 'Sin propuestas decididas' : `${data.vera.acceptancePercent}% de las decididas`} />
        </div>
        <div className="analytics-proposal-summary"><span>Pendientes <strong>{data?.vera?.pendingProposals ?? '—'}</strong></span><span>Rechazadas <strong>{proposals.RECHAZADA ?? '—'}</strong></span><span>Expiradas <strong>{proposals.EXPIRADA ?? '—'}</strong></span></div>
      </SectionCard>

      <SectionCard className="analytics-card" title={<SectionTitle icon={<Headset size={18}/>} label="Soporte"/>} subtitle={`Solicitudes de personas durante los últimos ${period} días.`}>
        <div className="analytics-support-kpis">
          <MiniMetric label="Casos nuevos" value={data?.support?.newCases} detail="Recibidos en el periodo"/>
          <MiniMetric label="Casos abiertos" value={data?.support?.openCases} detail="Requieren seguimiento"/>
        </div>
        <div className="analytics-support-statuses">{SUPPORT_STATUSES.map(item => {
          const count = openCases[item.key] || 0;
          return <div className="analytics-support-row" key={item.key}><div><span>{item.label}</span><strong>{count}</strong></div><i><b className={item.key.toLowerCase()} style={{ width: `${Math.max(count ? 4 : 0, count / maxOpenCases * 100)}%` }}/></i></div>;
        })}</div>
        <div className="analytics-response-times"><span><Clock3 size={15}/> Primera respuesta <strong>{formatHours(data?.support?.averageFirstReplyHours)}</strong></span><span><ArrowDownRight size={15}/> Resolución promedio <strong>{formatHours(data?.support?.averageResolutionHours)}</strong></span></div>
      </SectionCard>
    </div>
  </div>;
}

function Kpi({ icon, label, value, detail, tone }) {
  return <article className={`analytics-kpi ${tone}`}><span className="analytics-kpi-icon">{icon}</span><div><small>{label}</small><strong>{value ?? '—'}</strong><em>{detail}</em></div></article>;
}

function SectionTitle({ icon, label }) { return <span className="analytics-section-title"><i>{icon}</i>{label}</span>; }
function MiniMetric({ label, value, detail }) { return <div className="analytics-mini-metric"><small>{label}</small><strong>{value ?? '—'}</strong><span>{detail}</span></div>; }
function ActivationRow({ label, count = 0, total }) {
  const percentage = total ? Math.round(count / total * 100) : 0;
  return <div className="analytics-activation-row"><div><span>{label}</span><strong>{count}<small>{total ? `${percentage}%` : '—'}</small></strong></div><i><b style={{ width: `${percentage}%` }}/></i></div>;
}
function barHeight(value, max) { return value ? `${Math.max(4, value / max * 100)}%` : '0%'; }
function formatDate(value) { return new Intl.DateTimeFormat('es-CR', { day: 'numeric', month: 'short' }).format(new Date(`${value}T12:00:00`)); }
function formatHours(value) {
  if (value == null || !Number.isFinite(Number(value))) return 'Sin datos';
  const hours = Number(value);
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`;
  return `${Math.round(hours * 10) / 10} h`;
}
