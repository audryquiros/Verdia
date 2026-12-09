import { useEffect, useState } from 'react';
import { Check, Copy, Link2, LockKeyhole, ShieldCheck, Users, X } from 'lucide-react';
import SectionCard from '../../components/SectionCard/SectionCard.jsx';
import CustomSelect from '../../components/CustomSelect/CustomSelect.jsx';
import { adminApi } from '../../services/admin.js';
import './AdminTeam.css';

const PERMISSION_LABELS = {
  'dashboard.read': 'Dashboard con métricas operativas agregadas',
  'users.read': 'Directorio y perfiles básicos de personas',
  'users.manage': 'Bloqueo y reactivación de cuentas',
  'team.manage': 'Equipo e invitaciones',
  'analytics.read': 'Analítica del producto',
  'support.manage': 'Bandeja y respuesta de soporte',
  'security.read': 'Estado de seguridad',
  'audit.read': 'Auditoría administrativa',
  'knowledge.overview': 'Resumen de conocimiento de Vera',
  'knowledge.manage': 'Documentos y pruebas RAG',
  'account.read': 'Perfil administrativo propio',
};

export default function AdminTeam() {
  const [members, setMembers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('CRM_SUPPORT');
  const [newInviteLink, setNewInviteLink] = useState('');
  const [copyState, setCopyState] = useState('');

  async function loadTeam() {
    setError('');
    try {
      const result = await adminApi.team();
      setMembers(result.members || []);
      setRoles(result.roles || []);
      setInvitations(result.invitations || []);
      if (!result.roles?.some(item => item.nombre === role) && result.roles?.length) setRole(result.roles[0].nombre);
    } catch (reason) { setError(reason.message || 'No se pudo cargar el equipo.'); }
    finally { setLoading(false); }
  }

  useEffect(() => { loadTeam(); }, []);

  async function submitInvitation(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    setNewInviteLink('');
    setSaving(true);
    try {
      const result = await adminApi.createTeamInvitation(email, role);
      setEmail('');
      setNewInviteLink(`${window.location.origin}/admin/invitacion/${result.token}`);
      setNotice(`Invitación creada para ${result.invitation.email}. El enlace vence en 72 horas.`);
      await loadTeam();
    } catch (reason) { setError(reason.message || 'No se pudo crear la invitación.'); }
    finally { setSaving(false); }
  }

  async function copyInviteLink() {
    try { await navigator.clipboard.writeText(newInviteLink); setCopyState('Enlace copiado'); }
    catch { setCopyState('No se pudo copiar. Selecciona y copia el enlace.'); }
  }

  async function revokeInvitation(id) {
    setError('');
    try { await adminApi.revokeTeamInvitation(id); setInvitations(current => current.filter(item => String(item.id) !== String(id))); setNotice('Invitación revocada.'); }
    catch (reason) { setError(reason.message || 'No se pudo revocar la invitación.'); }
  }

  const activeMembers = members.filter(member => member.estado === 'ACTIVO').length;
  const assignedRoleNames = new Set(members.map(member => member.rol).filter(roleName => roleName && roleName !== 'ADMIN'));
  const assignedRoles = roles.filter(item => assignedRoleNames.has(item.nombre));
  const roleOptions = roles.map(item => ({ value: item.nombre, label: item.label }));

  return <div className="admin-page admin-team-page">
    {error && <div className="admin-alert" role="alert">{error}</div>}
    {notice && <div className="admin-team-notice-inline" role="status">{notice}</div>}

    <section className="admin-team-kpis" aria-label="Resumen del equipo">
      <TeamKpi icon={<Users size={19}/>} label="Equipo interno" value={members.length} detail="Cuentas con rol administrativo" tone="green"/>
      <TeamKpi icon={<ShieldCheck size={19}/>} label="Acceso activo" value={activeMembers} detail="Pueden entrar al CRM" tone="mint"/>
      <TeamKpi icon={<LockKeyhole size={19}/>} label="Roles internos" value={roles.length} detail="Permisos aplicados por backend" tone="lilac"/>
    </section>

    <SectionCard className="admin-team-card" title="Equipo administrador" subtitle="Cada persona ve las herramientas que corresponden a su rol.">
      {loading ? <p className="admin-team-empty">Cargando equipo…</p> : members.length ? <div className="admin-team-list">
        {members.map(member => <article className="admin-team-member" key={member.id}>
          <span className="admin-team-avatar">{(member.nombre?.[0] || member.email?.[0] || 'A').toUpperCase()}</span>
          <div className="admin-team-person"><strong>{[member.nombre, member.apellido].filter(Boolean).join(' ') || 'Sin nombre'}</strong><small>{member.email}</small></div>
          <span className="admin-team-role">{roleLabel(member.rol, roles)}</span>
          <span className={`admin-team-status ${String(member.estado || '').toLowerCase()}`}>{statusLabel(member.estado)}</span>
        </article>)}
      </div> : <div className="admin-team-empty">No hay cuentas administrativas registradas.</div>}
    </SectionCard>

    <SectionCard className="admin-team-card" title="Invitar a una persona" subtitle="La invitación crea una cuenta interna nueva y no convierte cuentas financieras existentes.">
      <form className="admin-invite-form" onSubmit={submitInvitation}>
        <label className="admin-invite-email"><span>Correo del equipo</span><input type="email" required maxLength={254} value={email} onChange={event => setEmail(event.target.value)} placeholder="nombre@verdia.com" autoComplete="email"/></label>
        <label className="admin-invite-role"><span>Rol</span><CustomSelect value={role} options={roleOptions} onChange={setRole} ariaLabel="Rol para la invitación"/></label>
        <button className="admin-invite-submit" type="submit" disabled={saving || loading || !roles.length}><Link2 size={16}/>{saving ? 'Creando…' : 'Crear invitación'}</button>
      </form>
      {newInviteLink && <div className="admin-invite-link"><div><strong>Enlace de un solo uso</strong><span>{newInviteLink}</span><small>{copyState || 'El enlace deja de funcionar al aceptarlo o después de 72 horas.'}</small></div><button type="button" onClick={copyInviteLink} aria-label="Copiar enlace de invitación"><Copy size={17}/></button></div>}
      {invitations.length > 0 && <div className="admin-invitation-list"><h3>Invitaciones pendientes</h3>{invitations.map(invite => <article className="admin-invitation-row" key={invite.id}><div><strong>{invite.email}</strong><small>{roleLabel(invite.rol, roles)} · Vence {formatDate(invite.expira_at)}</small></div><button type="button" onClick={() => revokeInvitation(invite.id)} aria-label={`Revocar invitación para ${invite.email}`}><X size={16}/><span>Revocar</span></button></article>)}</div>}
    </SectionCard>

    {assignedRoles.length > 0 && <SectionCard className="admin-team-card" title="Permisos por rol" subtitle="Permisos activos para los roles presentes en el equipo.">
      <div className="admin-role-grid">{assignedRoles.map(item => <RoleCard key={item.id} role={item}/>)}</div>
      <div className="admin-team-notice"><LockKeyhole size={18}/><p><strong>Privacidad financiera</strong><span>Ningún rol interno puede consultar saldos, cuentas o movimientos privados de clientes desde el CRM.</span></p></div>
    </SectionCard>}
  </div>;
}

function TeamKpi({ icon, label, value, detail, tone }) { return <article className={`admin-team-kpi ${tone}`}><span>{icon}</span><div><small>{label}</small><strong>{value}</strong><em>{detail}</em></div></article>; }
function RoleCard({ role }) {
  const permissions = role.permissions.filter(permission => PERMISSION_LABELS[permission]);
  return <article className="admin-role-card"><header><span><ShieldCheck size={19}/></span><div><h3>{role.label}</h3><small>{role.nombre}</small></div></header><p>{role.description}</p><ul>{permissions.map(permission => <li key={permission}><Check size={14}/>{PERMISSION_LABELS[permission]}</li>)}</ul></article>;
}
function roleLabel(code, roles) { return code === 'ADMIN' ? 'Administrador' : roles.find(item => item.nombre === code)?.label || code; }
function statusLabel(value = '') { return value.toLocaleLowerCase('es').replaceAll('_', ' ').replace(/\b\w/g, letter => letter.toLocaleUpperCase('es')); }
function formatDate(value) { return value ? new Intl.DateTimeFormat('es-CR', { dateStyle: 'medium' }).format(new Date(value)) : '—'; }
