import { useEffect, useMemo, useState } from 'react';
import { Check, Clock3, LifeBuoy, Search, Send, UserRound, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import SectionCard from '../../components/SectionCard/SectionCard.jsx';
import CustomSelect from '../../components/CustomSelect/CustomSelect.jsx';
import { getSession } from '../../services/auth.js';
import { adminApi } from '../../services/admin.js';
import './AdminSupport.css';

const STATUS_OPTIONS = [
  { value: '', label: 'Todos los estados' }, { value: 'NUEVO', label: 'Nuevo' },
  { value: 'EN_PROGRESO', label: 'En gestión' }, { value: 'ESPERANDO_USUARIO', label: 'Esperando al usuario' },
  { value: 'RESUELTO', label: 'Resuelto' }, { value: 'CERRADO', label: 'Cerrado' },
];
const PRIORITY_OPTIONS = ['BAJA', 'NORMAL', 'ALTA', 'URGENTE'].map((value) => ({ value, label: value[0] + value.slice(1).toLowerCase() }));
const PRIORITY_FILTER_OPTIONS = [{ value: '', label: 'Prioridad' }, ...PRIORITY_OPTIONS];
const CATEGORY_OPTIONS = [{value:'CUENTA',label:'Cuenta'}, {value:'ACCESO',label:'Acceso'}, {value:'FUNCIONALIDAD',label:'Funcionalidad'}, {value:'VERA',label:'Vera'}, {value:'SEGURIDAD',label:'Seguridad'}, {value:'OTRO',label:'Otro'}];
const CATEGORY_FILTER_OPTIONS = [{ value: '', label: 'Categoría' }, ...CATEGORY_OPTIONS];
const QUICK_REPLIES = [
  { label: 'Acusar recibo', text: 'Gracias por escribirnos. Ya recibimos tu solicitud y la estamos revisando. Te avisaremos por este medio cuando tengamos una actualización.' },
  { label: 'Pedir más información', text: 'Para ayudarte mejor, ¿podrías contarnos qué paso estabas realizando y qué mensaje te mostró la aplicación? No compartas contraseñas ni datos financieros sensibles.' },
  { label: 'Confirmar solución', text: 'Aplicamos una solución. ¿Podrías confirmar si ya puedes continuar con normalidad?' },
];
const statusLabel = (value) => STATUS_OPTIONS.find((item) => item.value === value)?.label || value;
const personName = (person) => [person?.nombre, person?.apellido].filter(Boolean).join(' ') || person?.email || 'Usuario';
const formatSupportTime = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const sameYesterday = date.toDateString() === yesterday.toDateString();
  const day = sameDay ? 'Hoy' : sameYesterday ? 'Ayer' : new Intl.DateTimeFormat('es-CR', { day: 'numeric', month: 'short' }).format(date);
  const time = new Intl.DateTimeFormat('es-CR', { hour: '2-digit', minute: '2-digit' }).format(date);
  return `${day} · ${time}`;
};

export default function AdminSupport() {
  const [cases, setCases] = useState([]);
  const [selected, setSelected] = useState(null);
  const [text, setText] = useState('');
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [assignmentFilter, setAssignmentFilter] = useState('ALL');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searchParams] = useSearchParams();
  const requestedCase = searchParams.get('case');
  const currentAdminId = getSession()?.user?.id;

  async function loadCases() {
    try {
      setCases((await adminApi.supportCases()).cases || []);
      setMessage('');
    } catch (error) { setMessage(error.message); }
    finally { setLoading(false); }
  }

  useEffect(() => { loadCases(); }, []);

  async function openCase(id) {
    try {
      const item = (await adminApi.supportCase(id)).case;
      setSelected(item);
      setMessage('');
    } catch (error) { setMessage(error.message); }
  }

  useEffect(() => { if (requestedCase) openCase(requestedCase); }, [requestedCase]);

  const visibleCases = useMemo(() => cases.filter((item) => {
    const matchesStatus = !statusFilter || item.estado === statusFilter;
    const matchesCategory = !categoryFilter || (item.categoria || 'OTRO') === categoryFilter;
    const matchesPriority = !priorityFilter || item.prioridad === priorityFilter;
    const matchesAssignment = assignmentFilter !== 'MINE' || String(item.asignado_a_usuario_id || '') === String(currentAdminId || '');
    const query = search.trim().toLocaleLowerCase();
    const matchesSearch = !query || [item.asunto, item.usuario?.nombre, item.usuario?.apellido, item.usuario?.email, String(item.id)].filter(Boolean).join(' ').toLocaleLowerCase().includes(query);
    return matchesStatus && matchesCategory && matchesPriority && matchesAssignment && matchesSearch;
  }), [cases, search, statusFilter, categoryFilter, priorityFilter, assignmentFilter, currentAdminId]);

  async function updateCase(patch) {
    if (!selected || busy) return;
    setBusy(true);
    try {
      await adminApi.supportUpdate(selected.id, patch);
      await Promise.all([openCase(selected.id), loadCases()]);
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  async function reply() {
    if (!text.trim() || !selected || busy) return;
    setBusy(true);
    try {
      await adminApi.supportReply(selected.id, text.trim());
      setText('');
      await Promise.all([openCase(selected.id), loadCases()]);
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  const isClosed = selected && ['RESUELTO', 'CERRADO'].includes(selected.estado);
  const assignedToMe = selected && String(selected.asignado_a_usuario_id || '') === String(currentAdminId || '');

  return <div className="admin-page admin-support-page">
    {message && <div className="admin-alert" role="alert">{message}</div>}
    <div className="support-layout">
      <SectionCard className="support-inbox-card" title="Bandeja de soporte" subtitle={`${visibleCases.length} de ${cases.length} solicitudes`}>
        <div className="support-filters">
          <label className="support-search"><Search size={17}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar persona o solicitud" aria-label="Buscar casos de soporte"/></label>
          <CustomSelect className="support-status-filter" value={statusFilter} options={STATUS_OPTIONS} onChange={setStatusFilter} ariaLabel="Filtrar solicitudes por estado"/>
          <CustomSelect className="support-category-filter" value={categoryFilter} options={CATEGORY_FILTER_OPTIONS} onChange={setCategoryFilter} ariaLabel="Filtrar solicitudes por categoría"/>
          <CustomSelect className="support-priority-filter" value={priorityFilter} options={PRIORITY_FILTER_OPTIONS} onChange={setPriorityFilter} ariaLabel="Filtrar solicitudes por prioridad"/>
        </div>
        <div className="support-assignment-filters" role="group" aria-label="Filtrar por responsable">
          <button type="button" className={assignmentFilter === 'ALL' ? 'active' : ''} aria-pressed={assignmentFilter === 'ALL'} onClick={() => setAssignmentFilter('ALL')}>Todos <span>{cases.length}</span></button>
          <button type="button" className={assignmentFilter === 'MINE' ? 'active' : ''} aria-pressed={assignmentFilter === 'MINE'} onClick={() => setAssignmentFilter('MINE')}>Asignados a mí <span>{cases.filter((item) => String(item.asignado_a_usuario_id || '') === String(currentAdminId || '')).length}</span></button>
        </div>
        <div className="case-list">
          {loading && <p className="support-empty">Cargando solicitudes…</p>}
          {!loading && visibleCases.map((item) => <button type="button" key={item.id} className={`case-item ${selected?.id === item.id ? 'selected' : ''}`} onClick={() => openCase(item.id)}>
            <span className="case-icon"><LifeBuoy size={17}/></span>
            <span className="case-item-content"><strong>#{item.id} · {item.asunto}</strong><small>{personName(item.usuario)} · {statusLabel(item.estado)}</small>
              {item.MensajeSoportes?.[0] && <span className="case-last-message"><span>{item.MensajeSoportes[0].autor_tipo === 'USUARIO' ? `${personName(item.usuario)}:` : item.MensajeSoportes[0].autor_tipo === 'ADMIN' ? 'Verdia:' : 'Sistema:'} {item.MensajeSoportes[0].contenido}</span><time dateTime={item.MensajeSoportes[0].createdAt}>{formatSupportTime(item.MensajeSoportes[0].createdAt)}</time></span>}
              <span className="case-item-meta"><span className="support-priority">{CATEGORY_OPTIONS.find((option) => option.value === item.categoria)?.label || 'Otro'}</span><span className={`support-priority priority-${item.prioridad?.toLowerCase()}`}>{item.prioridad || 'NORMAL'}</span>{item.MensajeSoportes?.[0]?.autor_tipo === 'USUARIO' && !['RESUELTO', 'CERRADO'].includes(item.estado) && <span className="case-customer-replied">Respondió la persona</span>}</span>
            </span>
            {item.asignadoA && <span className="support-assignee" title={`Asignado a ${personName(item.asignadoA)}`}><UserRound size={13}/>{personName(item.asignadoA).split(' ')[0]}</span>}
          </button>)}
          {!loading && !visibleCases.length && <p className="support-empty">{cases.length ? 'No hay solicitudes que coincidan con estos filtros.' : 'Todavía no hay solicitudes de soporte.'}</p>}
        </div>
      </SectionCard>

      <SectionCard className="support-detail-card" title={selected ? `Solicitud #${selected.id}` : 'Selecciona una solicitud'} subtitle={selected ? `${personName(selected.usuario)} · ${selected.usuario?.email || ''}` : 'El detalle y la conversación aparecerán aquí.'}>
        {selected ? <>
          <div className="support-case-tools">
            <div className="support-tool-field"><span>Estado</span><CustomSelect value={selected.estado} options={STATUS_OPTIONS.filter((item) => item.value)} onChange={(value) => updateCase({ status: value })} ariaLabel="Cambiar estado de la solicitud"/></div>
            <div className="support-tool-field"><span>Categoría</span><CustomSelect value={selected.categoria || 'OTRO'} options={CATEGORY_OPTIONS} onChange={(value) => updateCase({ category: value })} ariaLabel="Clasificar solicitud por categoría"/></div>
            <div className="support-tool-field"><span>Prioridad</span><CustomSelect value={selected.prioridad || 'NORMAL'} options={PRIORITY_OPTIONS} onChange={(value) => updateCase({ priority: value })} ariaLabel="Cambiar prioridad de la solicitud"/></div>
            <button type="button" className="btn btn-outline btn-sm support-assign" disabled={busy} onClick={() => updateCase({ assignToMe: !assignedToMe })}>
              {assignedToMe ? <><X size={15}/> Quitar asignación</> : <><UserRound size={15}/> Asignarme</>}
            </button>
          </div>
          <div className="support-assigned-note"><UserRound size={14}/>{selected.asignadoA ? `Responsable: ${personName(selected.asignadoA)}` : 'Sin persona responsable'}</div>
          <div className="case-conversation" aria-label="Conversación del caso">
            {(selected.MensajeSoportes || []).map((item) => <div className={`support-msg ${item.autor_tipo?.toLowerCase()}`} key={item.id}><strong>{item.autor_tipo === 'ADMIN' ? 'Equipo Verdia' : item.autor_tipo === 'USUARIO' ? personName(selected.usuario) : 'Sistema'}</strong><p>{item.contenido}</p></div>)}
          </div>
          {isClosed ? <div className="support-closed-note"><Check size={16}/>Solicitud cerrada. Cámbiala a un estado abierto para responder.</div> : <div className="support-compose">
            <div className="support-quick-replies">{QUICK_REPLIES.map((item) => <button type="button" key={item.label} onClick={() => setText(item.text)}>{item.label}</button>)}</div>
            <textarea value={text} onChange={(event) => setText(event.target.value)} placeholder="Escribe una respuesta para la persona…" aria-label="Respuesta de soporte"/>
            <div className="support-actions"><span>Evita solicitar contraseñas o información financiera.</span><button type="button" className="btn btn-primary btn-sm" disabled={busy || !text.trim()} onClick={reply}><Send size={14}/>{busy ? 'Enviando…' : 'Enviar respuesta'}</button></div>
          </div>}
        </> : <div className="support-select-empty"><LifeBuoy size={26}/><strong>La bandeja está lista</strong><span>Selecciona un caso para revisar su historial, asignarlo y dar seguimiento.</span></div>}
      </SectionCard>
    </div>
  </div>;
}
