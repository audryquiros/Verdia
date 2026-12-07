import { useEffect, useState } from 'react';
import { LifeBuoy, Search, UserRound, X } from 'lucide-react';
import SectionCard from '../../components/SectionCard/SectionCard.jsx';
import AdminRagSummary from '../../components/AdminRagSummary/AdminRagSummary.jsx';
import { adminApi } from '../../services/admin.js';
import './AdminUsers.css';

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState('');

  async function load() {
    setError('');
    try { setUsers((await adminApi.users(search)).users || []); }
    catch (e) { setError(e.message); }
  }

  async function openProfile(user) {
    setSelected({ user, support: null });
    setProfileError('');
    setProfileLoading(true);
    try { setSelected(await adminApi.userCrmProfile(user.id)); }
    catch (e) { setProfileError(e.message); }
    finally { setProfileLoading(false); }
  }

  useEffect(() => { load(); }, []);

  return <div className="admin-page">
    <div className="page-head"><div><span className="admin-kicker">Personas y uso</span><h1>Usuarios</h1><p>Ficha operativa de cada persona y seguimiento de sus solicitudes de soporte.</p></div></div>
    <AdminRagSummary compact />
    {error && <div className="admin-alert">{error}</div>}
    <SectionCard title="Directorio" subtitle={`${users.length} personas`}>
      <div className="admin-search"><Search size={15}/><input value={search} onChange={e => setSearch(e.target.value)} onKeyDown={e => e.key === 'Enter' && load()} placeholder="Buscar por nombre o correo"/><button className="btn btn-outline btn-sm" onClick={load}>Buscar</button></div>
      <div className="user-table">{users.map(user => <button type="button" className="user-row" key={user.id} onClick={() => openProfile(user)} aria-label={`Abrir ficha de ${[user.nombre, user.apellido].filter(Boolean).join(' ') || user.email}`}>
        <span className="user-avatar">{(user.nombre?.[0] || user.email?.[0] || 'U').toUpperCase()}</span>
        <span className="user-name"><strong>{[user.nombre, user.apellido].filter(Boolean).join(' ') || 'Sin nombre'}</strong><small>{user.email}</small></span>
        <span className={`role ${(user.rol || 'usuario').toLowerCase()}`}>{user.rol}</span><span className="user-state">{user.estado}</span>
      </button>)}</div>
      {!users.length && !error && <p className="users-empty">No encontramos personas con esos datos.</p>}
    </SectionCard>

    {selected && <div className="crm-overlay" onMouseDown={e => e.target === e.currentTarget && setSelected(null)}>
      <section className="crm-profile" role="dialog" aria-modal="true" aria-labelledby="crm-profile-title">
        <header className="crm-profile-head"><div><span className="user-avatar crm-avatar">{(selected.user?.nombre?.[0] || selected.user?.email?.[0] || 'U').toUpperCase()}</span><div><span className="admin-kicker">Ficha de usuario</span><h2 id="crm-profile-title">{[selected.user?.nombre, selected.user?.apellido].filter(Boolean).join(' ') || 'Sin nombre'}</h2><p>{selected.user?.email}</p></div></div><button type="button" className="crm-close" onClick={() => setSelected(null)} aria-label="Cerrar ficha"><X size={20}/></button></header>
        <div className="crm-profile-body">
          <div className="crm-account-grid"><Info label="Tipo de acceso" value={selected.user?.rol || 'USUARIO'}/><Info label="Estado" value={selected.user?.estado || '—'}/><Info label="Cuenta creada" value={formatDate(selected.user?.createdAt)}/></div>
          {profileLoading ? <p className="crm-feedback">Cargando historial de soporte…</p> : profileError ? <div className="admin-alert">{profileError}</div> : <>
            <div className="crm-support-heading"><div><h3><LifeBuoy size={17}/> Seguimiento de soporte</h3><p>Actividad de soporte vinculada a esta persona.</p></div><span className="crm-case-count">{selected.support?.openCases || 0} abiertos</span></div>
            <div className="crm-account-grid crm-support-stats"><Info label="Casos registrados" value={selected.support?.totalCases ?? 0}/><Info label="Última actividad" value={formatDate(selected.support?.latestActivityAt)}/></div>
            <div className="crm-case-list">{(selected.support?.cases || []).map(item => <article className="crm-case" key={item.id}><div><strong>#{item.id} · {item.asunto}</strong><small>{item.origen} · Prioridad {item.prioridad}</small></div><span className={`crm-case-status ${item.estado.toLowerCase()}`}>{statusLabel(item.estado)}</span></article>)}{!selected.support?.cases?.length && <p className="crm-feedback">Aún no hay solicitudes de soporte.</p>}</div>
          </>}
          <p className="crm-privacy-note">Esta ficha contiene datos de cuenta y soporte. No muestra saldos, cuentas bancarias ni movimientos.</p>
        </div>
      </section>
    </div>}
  </div>;
}

function Info({ label, value }) { return <div className="crm-info"><small>{label}</small><strong>{value || '—'}</strong></div>; }
function formatDate(value) { return value ? new Intl.DateTimeFormat('es-CR', { dateStyle: 'medium' }).format(new Date(value)) : 'Sin actividad'; }
function statusLabel(value = '') { return value.toLowerCase().replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, letter => letter.toUpperCase()); }
