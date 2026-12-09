import { useEffect, useMemo, useState } from 'react';
import { Activity, ClipboardList, Search, ShieldCheck } from 'lucide-react';
import SectionCard from '../../components/SectionCard/SectionCard.jsx';
import { api } from '../../services/api.js';
import { getSession } from '../../services/auth.js';
import './AdminAudit.css';

const ACTION_LABELS = {
  TERMS_TECHNICAL_STRIKE_1: 'Advertencia por intento de acceso administrativo',
  TERMS_TECHNICAL_STRIKE_2: 'Suspensión técnica por 24 horas',
  TERMS_TECHNICAL_STRIKE_3: 'Bloqueo permanente por reincidencia técnica',
  ADMIN_ACCOUNT_ACCESS_LINKED: 'Acceso administrativo vinculado a cuenta personal',
  ADMIN_USER_ACCESS_BLOCKED: 'Acceso bloqueado',
  ADMIN_USER_ACCESS_REACTIVATED: 'Acceso reactivado',
  ADMIN_TEAM_INVITATION_CREATED: 'Invitación al equipo creada',
  ADMIN_TEAM_INVITATION_REVOKED: 'Invitación al equipo revocada',
  ADMIN_TEAM_INVITATION_ACCEPTED: 'Invitación al equipo aceptada',
  ADMIN_SUPPORT_CASE_ASSIGNED: 'Caso de soporte asignado',
  ADMIN_SUPPORT_CASE_UNASSIGNED: 'Caso de soporte sin responsable',
  ADMIN_SUPPORT_CASE_UPDATED: 'Caso de soporte actualizado',
};

const isAccessAction = (action) => action?.startsWith('ADMIN_USER_ACCESS_') || action === 'ADMIN_ACCOUNT_ACCESS_LINKED' || action?.startsWith('TERMS_TECHNICAL_STRIKE_');

export default function AdminAudit() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('TODOS');

  useEffect(() => {
    let active = true;
    api.get('/admin/audit', { token: getSession()?.token })
      .then(result => { if (active) setItems(result.items || []); })
      .catch(reason => { if (active) setError(reason.message || 'No se pudo cargar la auditoría.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const filteredItems = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('es');
    return items.filter(item => {
      const isAccess = isAccessAction(item.accion);
      if (filter === 'ACCESO' && !isAccess) return false;
      if (!term) return true;
      const searchable = [actionLabel(item), item.actor?.nombre, item.actor?.email, item.persona?.nombre, item.persona?.email, item.detalle?.motivo, item.detalle?.email, item.detalle?.rol].join(' ').toLocaleLowerCase('es');
      return searchable.includes(term);
    });
  }, [items, search, filter]);

  const now = Date.now();
  const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
  const lastSevenDays = items.filter(item => {
    const timestamp = new Date(item.createdAt).getTime();
    return timestamp >= weekAgo && timestamp <= now;
  }).length;
  const accessChanges = items.filter(item => isAccessAction(item.accion)).length;

  return <div className="admin-page admin-audit-page">
    {error && <div className="admin-alert" role="alert">{error}</div>}

    <div className="audit-kpis">
      <AuditKpi icon={<ClipboardList size={19}/>} label="Eventos recientes" value={items.length} detail="Hasta 200 registros disponibles" tone="green"/>
      <AuditKpi icon={<Activity size={19}/>} label="Últimos 7 días" value={lastSevenDays} detail="Actividad administrativa reciente" tone="lilac"/>
      <AuditKpi icon={<ShieldCheck size={19}/>} label="Cambios de acceso" value={accessChanges} detail="Bloqueos y reactivaciones" tone="mint"/>
    </div>

    <SectionCard className="audit-card" title="Actividad administrativa" subtitle="Los motivos se muestran para cambios de acceso. No se exponen datos financieros ni detalles privados de otras acciones." action={<span className="audit-total">{filteredItems.length} eventos</span>}>
      <div className="audit-toolbar">
        <label className="audit-search"><Search size={17}/><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar persona, responsable o motivo" aria-label="Buscar en auditoría"/></label>
        <div className="audit-filters" role="group" aria-label="Filtrar eventos">
          <button type="button" className={filter === 'TODOS' ? 'active' : ''} onClick={() => setFilter('TODOS')}>Todos</button>
          <button type="button" className={filter === 'ACCESO' ? 'active' : ''} onClick={() => setFilter('ACCESO')}>Cambios de acceso</button>
        </div>
      </div>

      {loading ? <p className="audit-empty">Cargando actividad…</p> : filteredItems.length ? <div className="audit-events">
        {filteredItems.map(item => <AuditEvent key={item.id} item={item}/>)}
      </div> : <div className="audit-empty-state"><span><ClipboardList size={21}/></span><strong>{items.length ? 'No hay eventos que coincidan' : 'Aún no hay actividad registrada'}</strong><p>{items.length ? 'Prueba con otro término o filtro.' : 'Los cambios administrativos aparecerán aquí con su responsable y motivo.'}</p></div>}
    </SectionCard>
  </div>;
}

function AuditKpi({ icon, label, value, detail, tone }) {
  return <article className={`audit-kpi ${tone}`}><span className="audit-kpi-icon">{icon}</span><div><small>{label}</small><strong>{value}</strong><span>{detail}</span></div></article>;
}

function AuditEvent({ item }) {
  const accessChange = isAccessAction(item.accion);
  const statusText = item.detalle?.estado_anterior && item.detalle?.estado_nuevo
    ? `${statusLabel(item.detalle.estado_anterior)} → ${statusLabel(item.detalle.estado_nuevo)}`
    : null;
  return <article className="audit-event">
    <span className={`audit-event-icon ${accessChange ? 'access' : ''}`}>{accessChange ? <ShieldCheck size={18}/> : <Activity size={18}/>}</span>
    <div className="audit-event-main">
      <div className="audit-event-title"><strong>{actionLabel(item)}</strong><span className={`audit-result ${item.resultado === 'OK' ? 'success' : ''}`}>{item.resultado || 'Registrado'}</span></div>
      <div className="audit-event-participants">
        <span><small>Responsable</small><strong>{item.actor?.nombre || item.actor?.email || 'Sistema'}</strong></span>
        {item.persona && <span><small>Persona afectada</small><strong>{item.persona.nombre || item.persona.email}</strong></span>}
        {item.detalle?.email && <span><small>Correo invitado</small><strong>{item.detalle.email}</strong></span>}
        {item.detalle?.rol && <span><small>Rol</small><strong>{item.detalle.rol}</strong></span>}
        {statusText && <span><small>Estado</small><strong>{statusText}</strong></span>}
        {item.detalle?.estado && <span><small>Estado de soporte</small><strong>{statusLabel(item.detalle.estado)}</strong></span>}
        {item.detalle?.prioridad && <span><small>Prioridad</small><strong>{statusLabel(item.detalle.prioridad)}</strong></span>}
        {item.detalle?.asignado !== null && item.detalle?.asignado !== undefined && <span><small>Asignación</small><strong>{item.detalle.asignado ? 'Asignado' : 'Sin asignar'}</strong></span>}
      </div>
      {item.detalle?.motivo && <p className="audit-reason"><small>Motivo</small>{item.detalle.motivo}</p>}
    </div>
    <time className="audit-event-date" dateTime={item.createdAt}>{formatDate(item.createdAt)}</time>
  </article>;
}

function actionLabel(item) { return ACTION_LABELS[item.accion] || 'Acción administrativa'; }
function statusLabel(value = '') { return value.toLocaleLowerCase('es').replaceAll('_', ' ').replace(/\b\w/g, letter => letter.toLocaleUpperCase('es')); }
function formatDate(value) { return value ? new Intl.DateTimeFormat('es-CR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : 'Fecha no disponible'; }
