import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, AlertTriangle, Bell, CheckCheck, ChevronRight, Database, LifeBuoy, ShieldAlert, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getSession } from '../../services/auth.js';
import { adminApi } from '../../services/admin.js';
import { hasAdminPermission } from '../../utils/adminPermissions.js';
import './AdminNotifications.css';

const READ_KEY = 'verdia_admin_notifications_read';
const readStored = (key) => { try { return new Set(JSON.parse(localStorage.getItem(key) || '[]')); } catch { return new Set(); } };
const dateLabel = (date) => date ? new Intl.DateTimeFormat('es-CR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(date)) : '';

export default function AdminNotifications() {
  const navigate = useNavigate();
  const ref = useRef(null);
  const user = getSession()?.user;
  const readKey = `${READ_KEY}.${user?.id || 'admin'}`;
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [read, setRead] = useState(() => readStored(readKey));
  const [error, setError] = useState('');
  const canSupport = hasAdminPermission(user?.rol, 'support.manage');
  const canSecurity = hasAdminPermission(user?.rol, 'security.read');
  const canAudit = hasAdminPermission(user?.rol, 'audit.read');

  const refresh = useCallback(async () => {
    setError('');
    const results = await Promise.allSettled([
      canSupport ? adminApi.supportCases() : Promise.resolve(null),
      canSecurity ? adminApi.securityOverview() : Promise.resolve(null),
      canAudit ? adminApi.auditEvents() : Promise.resolve(null),
    ]);
    const [supportResult, securityResult, auditResult] = results;
    const next = [];
    if (supportResult.status === 'fulfilled' && supportResult.value) {
      const cases = supportResult.value.cases || [];
      cases.filter((item) => {
        const lastMessage = item.MensajeSoportes?.[0];
        return item.estado === 'NUEVO' || ['ALTA', 'URGENTE'].includes(item.prioridad) || lastMessage?.autor_tipo === 'USUARIO';
      }).slice(0, 8).forEach((item) => {
          const person = [item.usuario?.nombre, item.usuario?.apellido].filter(Boolean).join(' ') || item.usuario?.email || 'Persona';
          const priority = item.prioridad && item.prioridad !== 'NORMAL' ? ` · ${String(item.prioridad).toLowerCase()}` : '';
          const latestFromUser = item.MensajeSoportes?.[0]?.autor_tipo === 'USUARIO';
          const title = item.estado === 'NUEVO' ? 'Nueva solicitud de soporte' : latestFromUser ? 'Nueva respuesta en soporte' : 'Caso requiere atención';
          next.push({ id: `case-${item.id}-${item.estado}-${item.prioridad}-${item.MensajeSoportes?.[0]?.id || ''}`, kind: 'support', title, detail: `#${item.id} · ${person}${priority}`, date: item.MensajeSoportes?.[0]?.createdAt || item.updatedAt || item.createdAt, path: `/admin/soporte?case=${encodeURIComponent(item.id)}`, Icon: LifeBuoy });
        });
    } else if (canSupport && supportResult.status === 'rejected') setError('No se pudieron cargar las solicitudes de soporte.');

    if (securityResult.status === 'fulfilled' && securityResult.value) {
      const security = securityResult.value;
      if (security.databaseAvailable === false) next.push({ id: 'security-db-unavailable', kind: 'security', title: 'Base de datos no disponible', detail: 'Revisa el estado operativo en Seguridad.', date: security.checkedAt, path: '/admin/seguridad', Icon: Database });
      if (Number(security.failedJobs) > 0) next.push({ id: `security-jobs-${security.latestFailedJob?.occurredAt || security.checkedAt}`, kind: 'security', title: 'Hay trabajos fallidos', detail: `${security.failedJobs} evento${Number(security.failedJobs) === 1 ? '' : 's'} con error registrado${Number(security.failedJobs) === 1 ? '' : 's'}.`, date: security.latestFailedJob?.occurredAt || security.checkedAt, path: '/admin/seguridad', Icon: AlertTriangle });
      if (security.errors && Object.keys(security.errors).length) next.push({ id: 'security-checks-incomplete', kind: 'security', title: 'Error al revisar seguridad', detail: 'Hay comprobaciones que no pudieron completarse. Consulta el detalle técnico.', date: security.checkedAt, path: '/admin/seguridad', Icon: ShieldAlert });
    } else if (canSecurity && securityResult.status === 'rejected') setError((value) => value || 'No se pudo cargar el estado de seguridad.');

    if (auditResult.status === 'fulfilled' && auditResult.value) {
      (auditResult.value.items || []).filter((item) => String(item.accion || '').startsWith('TERMS_TECHNICAL_STRIKE_'))
        .slice(0, 6).forEach((event) => {
          const sanction = event.detalle?.sancion;
          next.push({ id: `audit-${event.id}`, kind: 'audit', title: sanction ? 'Medida por abuso técnico aplicada' : 'Abuso técnico detectado', detail: [event.persona?.nombre || event.persona?.email || 'Cuenta', event.detalle?.motivo].filter(Boolean).join(' · '), date: event.createdAt, path: '/admin/auditoria', Icon: Activity });
        });
    }
    const unique = [...new Map(next.map((item) => [item.id, item])).values()];
    unique.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
    setItems(unique.slice(0, 12));
  }, [canAudit, canSecurity, canSupport]);

  useEffect(() => { refresh(); const timer = window.setInterval(refresh, 120000); return () => window.clearInterval(timer); }, [refresh]);
  useEffect(() => {
    const outside = (event) => { if (ref.current && !ref.current.contains(event.target)) setOpen(false); };
    const escape = (event) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', outside); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('mousedown', outside); document.removeEventListener('keydown', escape); };
  }, []);

  const unread = useMemo(() => items.filter((item) => !read.has(item.id)).length, [items, read]);
  const markRead = (id) => { const next = new Set([...read, id]); setRead(next); localStorage.setItem(readKey, JSON.stringify([...next])); };
  const markAll = () => { const next = new Set([...read, ...items.map((item) => item.id)]); setRead(next); localStorage.setItem(readKey, JSON.stringify([...next])); };

  return <div className="admin-notifications" ref={ref}>
    <button type="button" className="admin-icon-btn" aria-label={unread ? `Notificaciones, ${unread} sin leer` : 'Notificaciones'} aria-expanded={open} onClick={() => { setOpen((value) => !value); if (!open) refresh(); }}><Bell size={18}/>{unread > 0 && <span className="admin-notifications-badge">{unread > 9 ? '9+' : unread}</span>}</button>
    {open && <section className="admin-notifications-panel" aria-label="Notificaciones administrativas">
      <header><div><strong>Notificaciones</strong><span>{unread ? `${unread} sin leer` : 'Estado del CRM'}</span></div><div className="admin-notifications-actions">{unread > 0 && <button type="button" onClick={markAll} aria-label="Marcar todas como leídas"><CheckCheck size={16}/></button>}<button type="button" onClick={() => setOpen(false)} aria-label="Cerrar"><X size={17}/></button></div></header>
      {error && <p className="admin-notifications-error" role="status">{error}</p>}
      {items.length ? <ul>{items.map(({ id, title, detail, date, path, Icon, kind }) => <li key={id} className={read.has(id) ? '' : 'unread'}><button type="button" onClick={() => { markRead(id); setOpen(false); navigate(path); }}><span className={`admin-notifications-icon ${kind}`}><Icon size={17}/></span><span className="admin-notifications-copy"><strong>{title}</strong><span>{detail}</span><small>{dateLabel(date)}</small></span>{!read.has(id) && <i aria-label="Sin leer"/>}<ChevronRight size={15} className="admin-notifications-chevron"/></button></li>)}</ul> : <div className="admin-notifications-empty"><Bell size={22}/><strong>Todo al día</strong><p>Los casos nuevos, las alertas de seguridad y los eventos técnicos aparecerán aquí.</p></div>}
      <footer><button type="button" onClick={() => { setOpen(false); navigate(canSupport ? '/admin/soporte' : canSecurity ? '/admin/seguridad' : '/admin/auditoria'); }}>Abrir {canSupport ? 'soporte' : canSecurity ? 'seguridad' : 'auditoría'} <ChevronRight size={14}/></button><small>Actualización automática cada 2 minutos.</small></footer>
    </section>}
  </div>;
}
