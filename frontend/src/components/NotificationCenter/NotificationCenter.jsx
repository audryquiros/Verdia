import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, BellRing, Check, CheckCheck, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useFinanceData } from '../../context/FinanceDataContext.jsx';
import { getSession } from '../../services/auth.js';
import './NotificationCenter.css';

const READ_KEY = 'verdia_notifications_read';
const BROWSER_SENT_KEY = 'verdia_notification_browser_sent';
const localDate = () => {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
};
const daysFromToday = (date) => Math.ceil((new Date(`${date}T12:00:00`) - new Date(`${localDate()}T12:00:00`)) / 86400000);
const dateText = (date) => new Date(`${date}T12:00:00`).toLocaleDateString('es-CR', { day: 'numeric', month: 'short' });

function readPreferences() {
  try {
    const profile = JSON.parse(localStorage.getItem('verdia_profile_notifications') || '{}');
    const settings = JSON.parse(localStorage.getItem('verdia_settings_preferences') || '{}');
    return { commitments: true, services: true, goals: true, ...(settings.notifications || {}), ...profile };
  } catch {
    return { commitments: true, services: true, goals: true };
  }
}

function readIds(key) {
  try { return new Set(JSON.parse(localStorage.getItem(key) || '[]')); } catch { return new Set(); }
}

function nextServiceDue(service) {
  if (!service.dueDate) return null;
  let due = service.dueDate;
  if (due >= localDate()) return due;
  if (service.frequency === 'weekly') {
    const date = new Date(`${due}T12:00:00`);
    while (date.toISOString().slice(0, 10) < localDate()) date.setDate(date.getDate() + 7);
    return date.toISOString().slice(0, 10);
  }
  const monthStep = service.frequency === 'bimonthly' ? 2 : service.frequency === 'yearly' ? 12 : 1;
  while (due < localDate()) {
    const date = new Date(`${due}T12:00:00`);
    const day = date.getDate();
    date.setMonth(date.getMonth() + monthStep);
    if (date.getDate() < day) date.setDate(0);
    due = date.toISOString().slice(0, 10);
  }
  return due;
}

export default function NotificationCenter({ className = '', triggerClassName = '' }) {
  const { data } = useFinanceData();
  const navigate = useNavigate();
  const userId = getSession()?.user?.id ?? 'anonymous';
  const readKey = `${READ_KEY}.${userId}`;
  const browserSentKey = `${BROWSER_SENT_KEY}.${userId}`;
  const wrapperRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [today, setToday] = useState(localDate);
  const [preferences, setPreferences] = useState(readPreferences);
  const [read, setRead] = useState(() => readIds(readKey));
  const [permission, setPermission] = useState(() => ('Notification' in window ? Notification.permission : 'unsupported'));

  useEffect(() => {
    const timer = window.setInterval(() => setToday(localDate()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const syncPreferences = () => setPreferences(readPreferences());
    const closeOutside = (event) => { if (wrapperRef.current && !wrapperRef.current.contains(event.target)) setOpen(false); };
    const onEscape = (event) => { if (event.key === 'Escape') setOpen(false); };
    window.addEventListener('storage', syncPreferences);
    window.addEventListener('verdia:preferences-updated', syncPreferences);
    document.addEventListener('mousedown', closeOutside);
    document.addEventListener('keydown', onEscape);
    return () => {
      window.removeEventListener('storage', syncPreferences);
      window.removeEventListener('verdia:preferences-updated', syncPreferences);
      document.removeEventListener('mousedown', closeOutside);
      document.removeEventListener('keydown', onEscape);
    };
  }, []);

  const notifications = useMemo(() => {
    const items = [];
    (data.services || []).forEach((service) => {
      if (!preferences.services || service.active === false || service.archived) return;
      const due = nextServiceDue(service);
      if (!due) return;
      const currentPeriod = due.slice(0, 7);
      const paid = (service.payments || []).some((payment) => payment.periodKey === currentPeriod && payment.status !== 'rejected');
      if (paid) return;
      const days = daysFromToday(due);
      const lead = Number(service.reminderDays ?? 3);
      if (days < 0 || days > Math.max(lead, 7)) return;
      items.push({ id: `service-${service.id}-${due}`, type: 'services', title: days === 0 ? 'Servicio vence hoy' : `Servicio vence en ${days} día${days === 1 ? '' : 's'}`, detail: `${service.name || service.provider || 'Servicio'} · ${dateText(due)}`, date: due });
    });
    (data.debts || []).forEach((debt) => {
      if (!preferences.commitments || !debt.dueDate || Number(debt.remaining ?? debt.total ?? 0) <= 0) return;
      const days = daysFromToday(debt.dueDate);
      if (days < -7 || days > 7) return;
      const title = days < 0 ? `Compromiso vencido hace ${Math.abs(days)} día${days === -1 ? '' : 's'}` : days === 0 ? 'Compromiso vence hoy' : `Compromiso vence en ${days} día${days === 1 ? '' : 's'}`;
      items.push({ id: `debt-${debt.id}-${debt.dueDate}`, type: 'commitments', title, detail: `${debt.title || debt.counterparty || 'Compromiso'} · ${dateText(debt.dueDate)}`, date: debt.dueDate });
    });
    (data.goals || []).forEach((goal) => {
      if (!preferences.goals) return;
      const target = Number(goal.target || goal.targetAmount || 0);
      if (!target) return;
      const saved = Number(goal.saved || goal.currentAmount || 0);
      const progress = Math.min(100, Math.floor((saved / target) * 100));
      const milestone = progress >= 100 ? 100 : progress >= 75 ? 75 : progress >= 50 ? 50 : null;
      if (milestone) items.push({ id: `goal-${goal.id}-${milestone}`, type: 'goals', title: milestone === 100 ? 'Meta completada' : `Meta alcanzó ${milestone}%`, detail: goal.title || goal.name || 'Meta de ahorro', date: goal.updatedAt || goal.createdAt || localDate() });
    });
    return items.sort((a, b) => String(a.date).localeCompare(String(b.date)));
  }, [data.services, data.debts, data.goals, preferences, today]);

  const unread = notifications.filter((item) => !read.has(item.id)).length;
  const markAllRead = () => {
    const next = new Set([...read, ...notifications.map((item) => item.id)]);
    setRead(next);
    localStorage.setItem(readKey, JSON.stringify([...next]));
  };

  async function enableBrowserNotifications() {
    if (!('Notification' in window)) return;
    const next = await Notification.requestPermission();
    setPermission(next);
    if (next === 'granted') {
      new Notification('Avisos de Verdia activados', { body: 'Recibirás avisos mientras Verdia esté abierta.' });
      localStorage.setItem(browserSentKey, JSON.stringify(notifications.map((item) => item.id)));
    }
  }

  useEffect(() => {
    if (permission !== 'granted') return;
    const sent = readIds(browserSentKey);
    let changed = false;
    notifications.forEach((item) => {
      if (sent.has(item.id)) return;
      new Notification(item.title, { body: item.detail, tag: item.id });
      sent.add(item.id);
      changed = true;
    });
    if (changed) localStorage.setItem(browserSentKey, JSON.stringify([...sent]));
  }, [notifications, permission, browserSentKey]);

  return (
    <div className={`notification-center ${className}`} ref={wrapperRef}>
      <button type="button" className={`notification-center-trigger ${triggerClassName}`} aria-label={unread ? `Notificaciones, ${unread} sin leer` : 'Notificaciones'} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <Bell size={18} />{unread > 0 && <span className="notification-center-badge">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && <section className="notification-center-panel" aria-label="Centro de notificaciones">
        <header><div><strong>Notificaciones</strong><span>{notifications.length ? `${notifications.length} aviso${notifications.length === 1 ? '' : 's'}` : 'Sin avisos pendientes'}</span></div><button type="button" onClick={() => setOpen(false)} aria-label="Cerrar notificaciones"><X size={17}/></button></header>
        {notifications.length ? <>
          <ul>{notifications.map((item) => <li className={read.has(item.id) ? '' : 'unread'} key={item.id}><button type="button" className="notification-center-item" onClick={() => { const next = new Set([...read, item.id]); setRead(next); localStorage.setItem(readKey, JSON.stringify([...next])); setOpen(false); navigate(item.type === 'services' ? '/servicios' : item.type === 'goals' ? '/metas' : '/deudas'); }}><span className={`notification-center-icon ${item.type}`}><BellRing size={17}/></span><span className="notification-center-copy"><strong>{item.title}</strong><span>{item.detail}</span></span>{!read.has(item.id) && <span className="notification-center-unread" aria-label="Sin leer"/>}</button></li>)}</ul>
          {unread > 0 && <button className="notification-center-clear" type="button" onClick={markAllRead}><CheckCheck size={15}/> Marcar todo como leído</button>}
        </> : <div className="notification-center-empty"><Bell size={22}/><p>Cuando un servicio, compromiso o meta necesite atención, aparecerá aquí.</p></div>}
        <footer>{permission === 'default' ? <button type="button" onClick={enableBrowserNotifications}>Activar avisos del navegador</button> : permission === 'granted' ? 'Avisos del navegador activados' : permission === 'denied' ? 'Avisos del navegador bloqueados en este dispositivo' : 'Avisos disponibles dentro de Verdia'}<small>Los avisos del navegador requieren que Verdia esté abierta.</small></footer>
      </section>}
    </div>
  );
}
