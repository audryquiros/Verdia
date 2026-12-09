import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, LifeBuoy, Search, Users, X } from 'lucide-react';
import SectionCard from '../../components/SectionCard/SectionCard.jsx';
import CustomSelect from '../../components/CustomSelect/CustomSelect.jsx';
import { adminApi } from '../../services/admin.js';
import { getSession } from '../../services/auth.js';
import { hasAdminPermission } from '../../utils/adminPermissions.js';
import './AdminUsers.css';

const STATUS_OPTIONS = [
  { value: '', label: 'Todos los estados' },
  { value: 'ACTIVO', label: 'Activo' },
  { value: 'BLOQUEADO', label: 'Bloqueado' },
  { value: 'CIERRE_PENDIENTE', label: 'Cierre pendiente' },
  { value: 'ELIMINADO', label: 'Eliminado' },
];

export default function AdminUsers() {
  const canManageUserAccounts = hasAdminPermission(getSession()?.user?.rol, 'users.manage');
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [accessAction, setAccessAction] = useState('');
  const [accessReason, setAccessReason] = useState('');
  const [accessError, setAccessError] = useState('');
  const [accessSaving, setAccessSaving] = useState(false);

  async function load(searchTerm = search, statusFilter = status) {
    setError('');
    try {
      const result = await adminApi.users(searchTerm, statusFilter);
      setUsers(result.users || []);
      setTotal(Number(result.total) || 0);
    }
    catch (e) { setError(e.message); }
  }

  async function openProfile(user) {
    setSelected({ user, support: null });
    setProfileError('');
    setAccessAction('');
    setAccessReason('');
    setAccessError('');
    setProfileLoading(true);
    try { setSelected(await adminApi.userCrmProfile(user.id)); }
    catch (e) { setProfileError(e.message); }
    finally { setProfileLoading(false); }
  }

  async function saveAccessAction(event) {
    event.preventDefault();
    if (!selected?.user || accessReason.trim().length < 5) {
      setAccessError('Escribe un motivo de al menos 5 caracteres.');
      return;
    }
    setAccessSaving(true);
    setAccessError('');
    try {
      const result = await adminApi.updateUserAccess(selected.user.id, accessAction, accessReason.trim());
      setSelected(current => current ? {
        ...current,
        user: { ...current.user, ...result.user },
        access: accessAction === 'BLOQUEADO'
          ? { blockReason: accessReason.trim(), blockedAt: result.user.updatedAt }
          : null,
      } : current);
      setAccessAction('');
      setAccessReason('');
      await load(search, status);
    } catch (e) { setAccessError(e.message || 'No se pudo cambiar el acceso.'); }
    finally { setAccessSaving(false); }
  }

  useEffect(() => { load(); }, []);

  return <div className="admin-page admin-users-page">
    {error && <div className="admin-alert">{error}</div>}
    <SectionCard className="admin-users-directory" title={<><span className="admin-users-title-icon"><Users size={18}/></span>Directorio de personas</>} action={<span className="admin-users-count"><strong>{total}</strong><span>{total === 1 ? 'cuenta' : 'cuentas'} en Verdia</span></span>}>
      <div className="admin-users-toolbar">
        <label className="admin-users-search"><Search size={17}/><input value={search} onChange={e => setSearch(e.target.value)} onKeyDown={e => e.key === 'Enter' && load()} placeholder="Buscar por nombre o correo" aria-label="Buscar por nombre o correo"/><button type="button" className="btn btn-primary btn-sm" onClick={load}>Buscar</button></label>
        <div className="admin-users-status-filter"><span>Estado</span><CustomSelect className="admin-users-status-select" value={status} options={STATUS_OPTIONS} onChange={nextStatus => { setStatus(nextStatus); load(search, nextStatus); }} ariaLabel="Filtrar usuarios por estado"/></div>
      </div>
      <div className="admin-users-table-head"><span>Persona</span><span>Tipo de acceso</span><span>Estado</span></div>
      <div className="user-table">{users.map(user => <button type="button" className="user-row" key={user.id} onClick={() => openProfile(user)} aria-label={`Abrir ficha de ${[user.nombre, user.apellido].filter(Boolean).join(' ') || user.email}`}>
        <span className="user-avatar">{(user.nombre?.[0] || user.email?.[0] || 'U').toUpperCase()}</span>
        <span className="user-name"><strong>{[user.nombre, user.apellido].filter(Boolean).join(' ') || 'Sin nombre'}</strong><small>{user.email}</small></span>
        <span className={`role ${(user.rol || 'usuario').toLowerCase()}`}>{user.rol}</span>
        <span className={`user-state ${String(user.estado || '').toLowerCase()}`}>{statusLabel(user.estado)}</span>
        <span className="user-row-arrow" aria-hidden="true"><ArrowRight size={16}/></span>
      </button>)}</div>
      {!users.length && !error && <p className="users-empty">No encontramos personas con esos datos.</p>}
    </SectionCard>

    {selected && createPortal(<div className="crm-overlay" onMouseDown={e => e.target === e.currentTarget && setSelected(null)}>
      <section className="crm-profile" role="dialog" aria-modal="true" aria-labelledby="crm-profile-title">
        <header className="crm-profile-head"><div><span className="user-avatar crm-avatar">{(selected.user?.nombre?.[0] || selected.user?.email?.[0] || 'U').toUpperCase()}</span><div><span className="admin-kicker">Ficha de usuario</span><h2 id="crm-profile-title">{[selected.user?.nombre, selected.user?.apellido].filter(Boolean).join(' ') || 'Sin nombre'}</h2><p>{selected.user?.email}</p></div></div><button type="button" className="crm-close" onClick={() => setSelected(null)} aria-label="Cerrar ficha"><X size={20}/></button></header>
        <div className="crm-profile-body">
          <div className="crm-account-grid"><Info label="Tipo de acceso" value={selected.user?.rol || 'USUARIO'}/><Info label="Estado" value={selected.user?.estado || '—'}/><Info label="Cuenta creada" value={formatDate(selected.user?.createdAt)}/></div>
          {!profileLoading && canManageUserAccounts && ['ACTIVO', 'BLOQUEADO'].includes(selected.user?.estado) && <div className="crm-access-panel">
            <div><strong>Acceso a Verdia</strong><small>{selected.user.permanent_ban_at ? 'Bloqueo permanente; el acceso no puede reactivarse.' : selected.user.estado === 'BLOQUEADO' ? 'La cuenta no puede iniciar sesión.' : 'La persona puede iniciar sesión normalmente.'}</small></div>
            {!selected.user.permanent_ban_at && <button type="button" className={`crm-access-button ${selected.user.estado === 'BLOQUEADO' ? 'reactivate' : 'block'}`} onClick={() => { setAccessAction(selected.user.estado === 'BLOQUEADO' ? 'ACTIVO' : 'BLOQUEADO'); setAccessReason(''); setAccessError(''); }}>
              {selected.user.estado === 'BLOQUEADO' ? 'Reactivar acceso' : 'Bloquear acceso'}
            </button>}
            {selected.user.estado === 'BLOQUEADO' && <div className="crm-access-reason"><strong>Motivo del bloqueo</strong><p>{selected.access?.blockReason || 'No hay un motivo registrado para este bloqueo.'}</p>{selected.access?.blockedAt && <small>Bloqueado el {formatDateTime(selected.access.blockedAt)}</small>}{selected.user.permanent_ban_delete_at && <small>El reporte queda disponible hasta {formatDateTime(selected.user.permanent_ban_delete_at)}; luego se eliminarán los datos.</small>}</div>}
          </div>}
          {!profileLoading && ['CIERRE_PENDIENTE', 'ELIMINADO'].includes(selected.user?.estado) && <p className="crm-access-closure-note">Esta cuenta está en un proceso de cierre iniciado por la persona. La eliminación se gestiona desde ese flujo, no como una acción manual del CRM.</p>}
          {accessAction && <form className="crm-access-confirm" onSubmit={saveAccessAction}>
            <div><strong>{accessAction === 'BLOQUEADO' ? 'Bloquear acceso' : 'Reactivar acceso'}</strong><p>{accessAction === 'BLOQUEADO' ? 'Se revocarán de inmediato las sesiones activas. La persona no podrá iniciar sesión hasta reactivar la cuenta.' : 'La persona podrá iniciar sesión de nuevo con sus credenciales.'}</p></div>
            <label htmlFor="crm-access-reason">Motivo para auditoría</label>
            <textarea id="crm-access-reason" value={accessReason} onChange={event => setAccessReason(event.target.value)} minLength={5} maxLength={500} required placeholder="Describe brevemente el motivo…"/>
            {accessError && <p className="crm-access-error" role="alert">{accessError}</p>}
            <div className="crm-access-confirm-actions"><button type="button" className="crm-access-cancel" onClick={() => { setAccessAction(''); setAccessReason(''); setAccessError(''); }} disabled={accessSaving}>Cancelar</button><button type="submit" className={accessAction === 'BLOQUEADO' ? 'crm-access-submit danger' : 'crm-access-submit'} disabled={accessSaving}>{accessSaving ? 'Guardando…' : 'Confirmar'}</button></div>
          </form>}
          {profileLoading ? <p className="crm-feedback">Cargando historial de soporte…</p> : profileError ? <div className="admin-alert">{profileError}</div> : <>
            <section className="crm-activation" aria-label="Etapa de activación">
              <div className="crm-activation-heading"><div><h3>Activación</h3><p>Primeros pasos de uso, sin datos financieros.</p></div><span className="crm-stage-badge">{activationLabel(selected.activation?.currentStage)}</span></div>
              <div className="crm-activation-steps">
                <ActivationStep label="Cuenta creada" complete={selected.activation?.accountCreated}/>
                <ActivationStep label="Primer movimiento" complete={selected.activation?.firstMovement}/>
                <ActivationStep label="Primer presupuesto" complete={selected.activation?.firstBudget}/>
              </div>
            </section>
            <section className="crm-usage" aria-label="Conteos de uso">
              <div className="crm-section-heading"><h3>Uso del producto</h3><p>Conteos agregados; no se muestran saldos ni montos.</p></div>
              <div className="crm-usage-grid"><Info label="Cuentas" value={selected.usage?.accounts ?? 0}/><Info label="Movimientos confirmados" value={selected.usage?.confirmedMovements ?? 0}/><Info label="Presupuestos" value={selected.usage?.budgets ?? 0}/><Info label="Metas" value={selected.usage?.goals ?? 0}/></div>
            </section>
            <div className="crm-support-heading"><div><h3><LifeBuoy size={17}/> Seguimiento de soporte</h3><p>Actividad de soporte vinculada a esta persona.</p></div><span className="crm-case-count">{selected.support?.openCases || 0} abiertos</span></div>
            <div className="crm-account-grid crm-support-stats"><Info label="Casos registrados" value={selected.support?.totalCases ?? 0}/><Info label="Última actividad" value={formatDate(selected.support?.latestActivityAt)}/></div>
            <div className="crm-case-list">{(selected.support?.cases || []).map(item => <article className="crm-case" key={item.id}><div><strong>#{item.id} · {item.asunto}</strong><small>{item.origen} · Prioridad {item.prioridad}</small></div><span className={`crm-case-status ${item.estado.toLowerCase()}`}>{statusLabel(item.estado)}</span></article>)}{!selected.support?.cases?.length && <p className="crm-feedback">Aún no hay solicitudes de soporte.</p>}</div>
          </>}
          <p className="crm-privacy-note">Esta ficha contiene datos de cuenta y seguimiento de soporte. No muestra saldos, cuentas bancarias ni movimientos.</p>
        </div>
      </section>
    </div>, document.body)}
  </div>;
}

function Info({ label, value }) { return <div className="crm-info"><small>{label}</small><strong>{value ?? '—'}</strong></div>; }
function ActivationStep({ label, complete }) { return <div className={`crm-activation-step ${complete ? 'complete' : ''}`}><span aria-hidden="true">{complete ? '✓' : '·'}</span><strong>{label}</strong><small>{complete ? 'Completado' : 'Pendiente'}</small></div>; }
function activationLabel(stage) { return ({ REGISTRO: 'Registro', CUENTA: 'Cuenta creada', MOVIMIENTO: 'Primer movimiento', PRESUPUESTO: 'Primer presupuesto' })[stage] || 'Registro'; }
function formatDate(value) { return value ? new Intl.DateTimeFormat('es-CR', { dateStyle: 'medium' }).format(new Date(value)) : 'Sin actividad'; }
function formatDateTime(value) { return value ? new Intl.DateTimeFormat('es-CR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : ''; }
function statusLabel(value = '') { return value.toLowerCase().replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, letter => letter.toUpperCase()); }
