import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookOpenCheck, Clock3, FileText, Headset, Layers3, LifeBuoy, MessageCircle, UserPlus, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import SectionCard from '../../components/SectionCard/SectionCard.jsx';
import CustomSelect from '../../components/CustomSelect/CustomSelect.jsx';
import { adminApi } from '../../services/admin.js';
import './AdminDashboard.css';

const DAY_LABEL = new Intl.DateTimeFormat('es-CR', { weekday: 'short' });
const DATE_LABEL = new Intl.DateTimeFormat('es-CR', { day: 'numeric', month: 'short' });
const PERIOD_OPTIONS = [
  { value: '7', label: 'Últimos 7 días' },
  { value: '30', label: 'Últimos 30 días' },
  { value: '90', label: 'Últimos 90 días' },
];
const CASE_STATUSES = [
  { key: 'NUEVO', label: 'Nuevos', detail: 'Por revisar' },
  { key: 'EN_PROGRESO', label: 'En gestión', detail: 'Atención en curso' },
  { key: 'ESPERANDO_USUARIO', label: 'Esperando al usuario', detail: 'Seguimiento pendiente' },
];

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [period, setPeriod] = useState('7');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    adminApi.dashboard(period)
      .then((result) => { if (active) setData(result); })
      .catch((e) => { if (active) setError(e.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [period]);

  const days = Number(period);
  const activity = useMemo(() => getCrmActivityBuckets(data?.userActivity || [], data?.caseActivity || [], days), [data?.userActivity, data?.caseActivity, days]);
  const maxActivity = Math.max(1, ...activity.map((item) => item.users + item.cases));
  const rag = data?.rag;
  const periodStats = data?.periodStats;
  const openCaseCounts = data?.openCaseCounts || {};
  const supportStatusRows = CASE_STATUSES.map((item) => ({ ...item, total: openCaseCounts[item.key] || 0 }));
  const maxOpenCases = Math.max(1, ...supportStatusRows.map((item) => item.total));

  return <div className="admin-page admin-dashboard-page" aria-busy={loading}>
    {error && <div className="admin-alert" role="alert">{error}</div>}

    <section className="admin-kpi-grid" aria-label="Resumen de clientes y soporte">
      <Kpi icon={Users} label="Personas registradas" value={data?.users ?? '—'} detail="Cuentas disponibles en Verdia" tone="mint" />
      <Kpi icon={UserPlus} label="Nuevas en el periodo" value={periodStats?.newUsers ?? '—'} detail={`Últimos ${days} días`} tone="lilac" />
      <Kpi icon={LifeBuoy} label="Casos abiertos" value={data?.openCases ?? '—'} detail={`${openCaseCounts.NUEVO ?? 0} nuevos · ${openCaseCounts.ESPERANDO_USUARIO ?? 0} esperan al usuario`} tone="cream" />
      <Kpi icon={Headset} label="Escalados por Vera" value={periodStats?.escalatedCases ?? '—'} detail={`Solicitudes de los últimos ${days} días`} tone="aqua" />
    </section>

    <section className="admin-dashboard-columns admin-crm-overview" aria-label="Actividad de clientes y soporte">
      <div className="admin-dashboard-column admin-crm-main-column">
      <SectionCard className="admin-crm-activity-card" title={<><span className="admin-crm-title-icon"><Users size={17}/></span>Altas y solicitudes</>} subtitle={`Usuarios nuevos y casos recibidos · últimos ${days} días`} action={<div className="admin-period-control"><span>Periodo</span><CustomSelect className="admin-period-select" value={period} options={PERIOD_OPTIONS} onChange={setPeriod} ariaLabel="Periodo de actividad del CRM" />{loading && <span className="admin-period-loading"><Clock3 size={12}/> Actualizando</span>}</div>}>
        <div className="admin-activity-chart" role="img" aria-label={`Actividad CRM: ${activity.map((item) => `${item.label}: ${item.users} usuarios nuevos y ${item.cases} casos recibidos`).join('; ')}`}>
          <div className="admin-chart-y-labels" aria-hidden="true"><span>{maxActivity}</span><span>{Math.ceil(maxActivity / 2)}</span><span>0</span></div>
          <div className="admin-chart-gridlines" aria-hidden="true"><i/><i/><i/></div>
          <div className="admin-chart-columns" style={{ gridTemplateColumns: `repeat(${activity.length}, minmax(0, 1fr))` }}>
            {activity.map((item) => <div className="admin-chart-column" key={item.date}>
              <span className="admin-chart-value">{item.users + item.cases}</span>
              <div className="admin-chart-track">
                <i className="admin-chart-bar users" style={{ height: `${item.users ? Math.max(5, (item.users / maxActivity) * 100) : 0}%` }} />
                <i className="admin-chart-bar cases" style={{ height: `${item.cases ? Math.max(5, (item.cases / maxActivity) * 100) : 0}%` }} />
              </div>
              <small>{item.label}</small>
            </div>)}
          </div>
        </div>
        <div className="admin-crm-chart-legend"><span><i className="users"/>Personas nuevas</span><span><i className="cases"/>Casos recibidos</span></div>
        {!activity.some((item) => item.users + item.cases > 0) && <p className="admin-chart-empty">No hubo altas ni solicitudes en este periodo.</p>}
      </SectionCard>

      <SectionCard className="admin-crm-people-card" title={<><span className="admin-crm-title-icon"><Users size={17}/></span>Personas recientes</>} subtitle="Últimas cuentas registradas">
        <div className="admin-recent-users">{(data?.recentUsers || []).map((user) => <div className="admin-recent-user" key={user.id}>
          <span className="admin-user-initial">{(user.nombre?.[0] || user.email?.[0] || 'U').toUpperCase()}</span>
          <div className="admin-recent-user-main"><strong>{[user.nombre, user.apellido].filter(Boolean).join(' ') || 'Sin nombre'}</strong><small>{user.email}</small></div>
          <div className="admin-recent-user-meta"><span className={`admin-user-state ${String(user.estado || '').toLowerCase()}`}>{statusLabel(user.estado)}</span><small>{formatDate(user.createdAt)}</small></div>
        </div>)}{!data?.recentUsers?.length && <p className="admin-no-cases">No hay cuentas registradas todavía.</p>}</div>
        <Link className="admin-see-all" to="/admin/usuarios">Ver directorio de personas <ArrowRight size={14}/></Link>
      </SectionCard>
      </div>

      <div className="admin-dashboard-column admin-crm-support-column">
      <SectionCard className="admin-crm-pipeline-card" title={<><span className="admin-crm-title-icon cream"><LifeBuoy size={17}/></span>Bandeja de soporte</>} subtitle={`${data?.openCases ?? '—'} solicitudes abiertas por estado`}>
        <div className="admin-case-pipeline">
          {supportStatusRows.map((item) => <div className="admin-pipeline-row" key={item.key}>
            <div className="admin-pipeline-label"><span><strong>{item.label}</strong><small>{item.detail}</small></span><b>{item.total}</b></div>
            <div className="admin-pipeline-track"><i className={item.key.toLowerCase()} style={{ width: `${(item.total / maxOpenCases) * 100}%` }}/></div>
          </div>)}
        </div>
        <Link className="admin-see-all" to="/admin/soporte">Abrir bandeja de soporte <ArrowRight size={14}/></Link>
      </SectionCard>
      <SectionCard className="admin-crm-cases-card" title={<><span className="admin-crm-title-icon aqua"><Headset size={17}/></span>Casos que requieren atención</>} subtitle="Prioridad y antigüedad de cada solicitud">
        <div className="admin-recent-cases">{(data?.recentCases || []).map((item) => <div className="admin-recent-case" key={item.id}>
          <span className="admin-recent-icon"><LifeBuoy size={16}/></span>
          <div className="admin-recent-main"><strong>#{item.id} · {item.asunto}</strong><small><Clock3 size={12}/>{[item.usuario?.nombre, item.usuario?.apellido].filter(Boolean).join(' ') || item.usuario?.email || 'Usuario'} · Abierto hace {formatAge(item.createdAt)}</small></div>
          <div className="admin-case-tags"><span className={`admin-case-priority ${String(item.prioridad || 'NORMAL').toLowerCase()}`}>{priorityLabel(item.prioridad)}</span><span className={`admin-case-status ${String(item.estado).toLowerCase()}`}>{statusLabel(item.estado)}</span></div>
          <Link className="admin-case-open" to={`/admin/soporte?case=${encodeURIComponent(item.id)}`} aria-label={`Atender el caso ${item.id}`}><ArrowRight size={16}/></Link>
        </div>)}{!data?.recentCases?.length && <p className="admin-no-cases">No hay casos abiertos que requieran atención.</p>}</div>
        <Link className="admin-see-all" to="/admin/soporte">Ver toda la bandeja de soporte <ArrowRight size={14}/></Link>
      </SectionCard>
      </div>
    </section>

    <SectionCard className="admin-vera-strip" title={<><span className="admin-crm-title-icon"><BookOpenCheck size={17}/></span>Vera y conocimiento</>} subtitle="Indicadores del asistente que apoya la atención de clientes">
      <div className="admin-vera-summary">
        <OpsMetric icon={MessageCircle} label={`Respuestas · ${days} días`} value={periodStats?.veraReplies ?? '—'} />
        <OpsMetric icon={BookOpenCheck} label="Respuestas con fuentes" value={periodStats?.repliesWithSources ?? '—'} />
        <OpsMetric icon={FileText} label="Publicados desde el CRM" value={data?.publishedKnowledge ?? '—'} />
        <OpsMetric icon={Layers3} label="Fragmentos de conocimiento" value={rag?.fragments ?? '—'} />
      </div>
      <Link className="admin-see-all" to="/admin/vera">Administrar conocimiento de Vera <ArrowRight size={14}/></Link>
    </SectionCard>
  </div>;
}

function Kpi({ icon: Icon, label, value, detail, tone }) {
  return <article className={`admin-kpi ${tone}`}><div className="admin-kpi-inner"><span className="admin-kpi-icon"><Icon size={19}/></span><div><small>{label}</small><strong>{value}</strong><span>{detail}</span></div></div></article>;
}

function OpsMetric({ icon: Icon, label, value }) {
  return <div className="admin-ops-metric"><span><Icon size={16}/></span><div><small>{label}</small><strong>{value}</strong></div></div>;
}

function getCrmActivityBuckets(userRows, caseRows, days) {
  const toCounts = (rows) => new Map(rows.map((item) => [String(item.date).slice(0, 10), Number(item.total) || 0]));
  const users = toCounts(userRows);
  const cases = toCounts(caseRows);
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const start = new Date(today);
  start.setDate(today.getDate() - days + 1);
  const bucketCount = days === 7 ? 7 : days === 30 ? 6 : 13;
  const bucketSize = Math.ceil(days / bucketCount);
  const buckets = [];

  for (let offset = 0; offset < days; offset += bucketSize) {
    const from = new Date(start);
    from.setDate(start.getDate() + offset);
    const to = new Date(from);
    to.setDate(from.getDate() + bucketSize - 1);
    if (to > today) to.setTime(today.getTime());
    let userTotal = 0;
    let caseTotal = 0;

    for (let dayOffset = 0; dayOffset < bucketSize; dayOffset += 1) {
      const day = new Date(from);
      day.setDate(from.getDate() + dayOffset);
      if (day > today) break;
      const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
      userTotal += users.get(key) || 0;
      caseTotal += cases.get(key) || 0;
    }

    const label = days === 7
      ? `${DAY_LABEL.format(from).replace('.', '')} ${DATE_LABEL.format(from).replace('.', '')}`
      : `${DATE_LABEL.format(from).replace('.', '')}–${DATE_LABEL.format(to).replace('.', '')}`;
    buckets.push({ date: from.toISOString(), label, users: userTotal, cases: caseTotal });
  }
  return buckets;
}

function formatDate(value) {
  if (!value) return 'Sin fecha';
  return new Intl.DateTimeFormat('es-CR', { day: 'numeric', month: 'short' }).format(new Date(value));
}

function formatAge(value) {
  if (!value) return 'un tiempo';
  const days = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 86_400_000));
  if (days === 0) return 'menos de un día';
  return `${days} ${days === 1 ? 'día' : 'días'}`;
}

function priorityLabel(value = 'NORMAL') {
  const labels = { BAJA: 'Baja', NORMAL: 'Normal', ALTA: 'Alta', URGENTE: 'Urgente' };
  return labels[value] || 'Normal';
}

function statusLabel(value = '') {
  return String(value || 'Sin estado').toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}
