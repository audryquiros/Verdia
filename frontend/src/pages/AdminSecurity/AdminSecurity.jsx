import { useCallback, useEffect, useState } from 'react';
import { Activity, AlertTriangle, Check, Database, FileCheck2, LockKeyhole, RefreshCw, ShieldCheck, UserCheck, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import SectionCard from '../../components/SectionCard/SectionCard.jsx';
import { adminApi } from '../../services/admin.js';
import './AdminSecurity.css';

export default function AdminSecurity() {
  const [overview, setOverview] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      setOverview(await adminApi.securityOverview());
    } catch (error) {
      setLoadError(error.message || 'No se pudo consultar el estado de seguridad.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadOverview(); }, [loadOverview]);

  const accountCount = overview?.privacy?.customerAccounts;
  const acceptedCount = overview?.privacy?.currentTermsAccepted;
  const pendingClosures = overview?.privacy?.pendingClosures;
  const failedJobs = overview?.failedJobs;
  const termsCoverage = Number.isFinite(accountCount) && accountCount > 0 && Number.isFinite(acceptedCount)
    ? Math.round((acceptedCount / accountCount) * 100)
    : null;
  const errorText = (key) => {
    const error = overview?.errors?.[key];
    if (!error) return '';
    return `Error de consulta${error.code ? ` (${error.code})` : ''}. Revisa la conexión o la estructura de la base de datos.`;
  };
  const countStatus = (key, value) => {
    if (loading && !overview) return 'Consultando';
    if (overview?.errors?.[key]) return 'Error de consulta';
    if (value === null || value === undefined) return 'Sin datos';
    return value === 0 ? 'Sin registros' : String(value);
  };

  return <div className="admin-page admin-security-page">
    {loadError && <div className="admin-alert security-load-error" role="alert">
      <span>{loadError}</span><button type="button" className="security-retry" onClick={loadOverview}>Reintentar</button>
    </div>}

    <SectionCard
      className="admin-security-section security-status-section"
      title="Estado del sistema"
      subtitle="Señales consultadas en tiempo real. Los errores muestran su código sin exponer datos personales."
      action={<button type="button" className="security-refresh" onClick={loadOverview} disabled={loading} aria-label="Actualizar estado">
        <RefreshCw size={16} className={loading ? 'is-spinning' : ''}/><span>{loading ? 'Actualizando' : 'Actualizar'}</span>
      </button>}
    >
      <div className="security-health-grid">
        <SecurityMetric icon={Database} title="Base de datos" value={overview ? (overview.databaseAvailable ? 'Conectada' : 'Sin conexión') : 'Consultando'} text={overview?.errors?.database ? errorText('database') : 'Conexión con el servicio de datos.'} tone={overview?.databaseAvailable === false ? 'warning' : ''}/>
        <SecurityMetric icon={Activity} title="Trabajos fallidos" value={countStatus('failedJobs', failedJobs)} text={overview?.errors?.failedJobs ? errorText('failedJobs') : overview?.errors?.latestFailedJob ? errorText('latestFailedJob') : overview?.latestFailedJob ? `Último: ${overview.latestFailedJob.type || 'Evento'} · ${formatDate(overview.latestFailedJob.occurredAt)}` : 'Eventos de procesamiento con error.'} tone={failedJobs > 0 || Boolean(overview?.errors?.failedJobs) || Boolean(overview?.errors?.latestFailedJob) ? 'warning' : ''}/>
        <SecurityMetric icon={Users} title="Cuentas administrativas" value={countStatus('activeAdminAccounts', overview?.activeAdminAccounts)} text={overview?.errors?.activeAdminAccounts ? errorText('activeAdminAccounts') : 'Cuentas internas activas.'}/>
        <SecurityMetric icon={ShieldCheck} title="Sesiones administrativas" value={countStatus('activeAdminSessions', overview?.activeAdminSessions)} text={overview?.errors?.activeAdminSessions ? errorText('activeAdminSessions') : 'Sesiones vigentes de cuentas internas.'}/>
      </div>
      {overview?.checkedAt && <p className="security-checked-at">Última consulta: {formatDate(overview.checkedAt)}</p>}
    </SectionCard>

    <div className="security-detail-grid">
      <SectionCard className="admin-security-section" title="Acceso del equipo" subtitle="Controles de las cuentas internas y el uso del CRM.">
        <div className="security-detail-cards">
          <SecurityDetail icon={ShieldCheck} title="Permisos por rol" text="El backend valida cada permiso en las rutas administrativas." status="Activo"/>
          <SecurityDetail icon={LockKeyhole} title="Datos financieros" text="No se muestran saldos, cuentas ni movimientos personales." status="Restringido"/>
          <SecurityDetail icon={AlertTriangle} title="Autenticación multifactor" text="No hay un control MFA implementado para verificar en este panel." status="Pendiente" tone="warning"/>
        </div>
        <div className="security-actions">
          <Link to="/admin/equipo" className="security-text-link">Revisar equipo y permisos <span aria-hidden="true">→</span></Link>
          <Link to="/admin/auditoria" className="security-text-link">Ver actividad en auditoría <span aria-hidden="true">→</span></Link>
        </div>
      </SectionCard>

      <SectionCard className="admin-security-section" title="Privacidad y datos" subtitle="Seguimiento de obligaciones y solicitudes de las personas.">
        <div className="security-detail-cards">
          <SecurityDetail icon={FileCheck2} title="Aceptación de términos" value={termsCoverage === null ? (overview?.errors?.currentTermsAccepted || overview?.errors?.customerAccounts ? 'Error de consulta' : 'Sin datos') : `${termsCoverage}%`} text={overview?.errors?.currentTermsAccepted ? errorText('currentTermsAccepted') : overview?.errors?.customerAccounts ? errorText('customerAccounts') : Number.isFinite(accountCount) && Number.isFinite(acceptedCount) ? `${acceptedCount} de ${accountCount} cuentas vigentes.` : 'Aceptación de la versión vigente.'} tone={overview?.errors?.currentTermsAccepted || overview?.errors?.customerAccounts ? 'warning' : ''}/>
          <SecurityDetail icon={UserCheck} title="Solicitudes de cierre" value={countStatus('pendingClosures', pendingClosures)} text={overview?.errors?.pendingClosures ? errorText('pendingClosures') : 'Solicitudes pendientes de las personas.'} tone={pendingClosures > 0 || Boolean(overview?.errors?.pendingClosures) ? 'warning' : ''}/>
          <SecurityDetail icon={LockKeyhole} title="Respaldo cifrado de cierre" value={overview ? (overview.privacy?.closureBackupEncryptionConfigured ? 'Configurado' : 'No configurado') : 'Consultando'} text="Cifrado de los datos retenidos durante una solicitud de cierre." tone={overview?.privacy?.closureBackupEncryptionConfigured === false ? 'warning' : ''}/>
        </div>
        <p className="security-privacy-note"><Check size={15}/> El CRM conserva el acceso financiero bloqueado. Las solicitudes de exportación y eliminación se gestionan desde la cuenta de cada persona.</p>
      </SectionCard>
    </div>
  </div>;
}

function SecurityMetric({ icon: Icon, title, value, text, tone = '' }) {
  return <article className={`card security-metric ${tone}`}>
    <span className="security-icon"><Icon size={19}/></span>
    <div className="security-metric-copy"><strong>{title}</strong><b>{value}</b><small>{text}</small></div>
  </article>;
}

function SecurityDetail({ icon: Icon, title, value, text, status, tone = '' }) {
  return <article className={`security-detail ${tone}`}>
    <span className="security-icon"><Icon size={17}/></span>
    <div><strong>{title}</strong>{value && <b>{value}</b>}<small>{text}</small>{status && <em>{status}</em>}</div>
  </article>;
}

function formatDate(value) {
  if (!value) return 'Sin registro';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Fecha no disponible' : new Intl.DateTimeFormat('es-CR', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}
