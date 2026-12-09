import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { LockKeyhole, Mail, UserRound } from 'lucide-react';
import AuthLayout from '../../components/AuthLayout/AuthLayout.jsx';
import Logo from '../../components/Logo/Logo.jsx';
import { acceptAdminInvitation, getAdminInvitation } from '../../services/auth.js';
import { adminHomePath } from '../../utils/adminPermissions.js';
import { isStrongPassword, PASSWORD_POLICY_MESSAGE } from '../../utils/passwordPolicy.js';
import './AdminInvitationAccept.css';

export default function AdminInvitationAccept() {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const [invitation, setInvitation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    let active = true;
    getAdminInvitation(token).then(result => { if (active) setInvitation(result.invitation); })
      .catch(reason => { if (active) setError(reason.message || 'La invitación no es válida o venció.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token]);

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (!isStrongPassword(password)) { setError(PASSWORD_POLICY_MESSAGE); return; }
    if (password !== confirmPassword) { setError('Las contraseñas no coinciden.'); return; }
    setSaving(true);
    try {
      const result = await acceptAdminInvitation(token, { nombre, apellido, password });
      navigate(adminHomePath(result.user.rol), { replace: true });
    } catch (reason) { setError(reason.message || 'No se pudo aceptar la invitación.'); }
    finally { setSaving(false); }
  }

  return <AuthLayout>
    <div className="admin-invite-auth-logo"><Logo/></div>
    <section className="admin-invite-auth-card">
      <div className="admin-invite-auth-heading"><span className="admin-invite-auth-icon"><LockKeyhole size={21}/></span><h1>Aceptar invitación</h1><p>{loading ? 'Verificando enlace…' : invitation ? `Acceso al equipo como ${invitation.roleLabel}.` : 'Invitación no disponible.'}</p></div>
      {invitation && <div className="admin-invite-email-info"><Mail size={16}/><span>{invitation.email}</span></div>}
      {invitation && <form onSubmit={submit} className="admin-invite-auth-form">
        <label><span>Nombre</span><div><UserRound size={17}/><input value={nombre} onChange={event => setNombre(event.target.value)} required maxLength={120} autoComplete="given-name"/></div></label>
        <label><span>Apellido</span><div><UserRound size={17}/><input value={apellido} onChange={event => setApellido(event.target.value)} maxLength={120} autoComplete="family-name"/></div></label>
        <label><span>Contraseña</span><div><LockKeyhole size={17}/><input type="password" value={password} onChange={event => setPassword(event.target.value)} required autoComplete="new-password"/></div><small>{PASSWORD_POLICY_MESSAGE}</small></label>
        <label><span>Confirmar contraseña</span><div><LockKeyhole size={17}/><input type="password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} required autoComplete="new-password"/></div></label>
        {error && <p className="admin-invite-auth-error" role="alert">{error}</p>}
        <button type="submit" disabled={saving || loading}>{saving ? 'Activando cuenta…' : 'Aceptar y entrar'}</button>
      </form>}
      {!invitation && error && <p className="admin-invite-auth-error" role="alert">{error}</p>}
      <p className="admin-invite-auth-foot">El acceso se limita a las herramientas asignadas a este rol.</p>
    </section>
  </AuthLayout>;
}
