import { useEffect, useState } from 'react';
import { BookOpen, Ban, CheckCircle2, CloudDownload, FileText, Search, Send, ThumbsDown, ThumbsUp, Upload, X } from 'lucide-react';
import SectionCard from '../../components/SectionCard/SectionCard.jsx';
import ViewSwitcher from '../../components/ViewSwitcher/ViewSwitcher.jsx';
import { adminApi } from '../../services/admin.js';
import AdminRagSummary from '../../components/AdminRagSummary/AdminRagSummary.jsx';
import VeraResponse from '../../components/VeraResponse/VeraResponse.jsx';
import './AdminRag.css';

export default function AdminRag() {
  const [documents, setDocuments] = useState([]);
  const [overview, setOverview] = useState(null);
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [queryLoading, setQueryLoading] = useState(false);
  const [driveSyncing, setDriveSyncing] = useState(false);
  const [driveReport, setDriveReport] = useState(null);
  const [driveError, setDriveError] = useState('');
  const [chat, setChat] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState('');
  const [documentsView, setDocumentsView] = useState('list');
  const [expandedFragments, setExpandedFragments] = useState({});

  async function load() {
    const [documentsResult, overviewResult] = await Promise.allSettled([adminApi.documents(), adminApi.ragOverview()]);
    if (documentsResult.status === 'fulfilled') setDocuments(documentsResult.value.documents || []);
    else setMessage(documentsResult.reason.message);
    if (overviewResult.status === 'fulfilled') setOverview(overviewResult.value);
  }
  useEffect(() => { load(); }, []);

  async function upload() {
    if (!file) return;
    setLoading(true); setMessage('');
    try {
      const base64 = await readBase64(file);
      await adminApi.uploadDocument({ fileName: file.name, mimeType: file.type, base64, title: title || file.name, description });
      setMessage('Documento procesado y listo para revisión.');
      setFile(null); setTitle(''); setDescription('');
      await load();
    } catch (e) { setMessage(e.message); }
    finally { setLoading(false); }
  }

  async function changeState(doc) {
    try {
      if (doc.estado === 'PUBLICADO') await adminApi.unpublishDocument(doc.id);
      else await adminApi.publishDocument(doc.id);
      await load();
    } catch (e) { setMessage(e.message); }
  }

  async function testRag() {
    if (!query.trim()) return;
    setQueryLoading(true); setMessage('');
    try {
      const data = await adminApi.ragQuery(query.trim(), 6);
      setResults(data.sources || []);
      setExpandedFragments({});
    } catch (e) { setMessage(e.message); }
    finally { setQueryLoading(false); }
  }

  async function syncDrive() {
    setDriveSyncing(true); setDriveError(''); setDriveReport(null);
    try {
      const report = await adminApi.syncRagDrive();
      setDriveReport(report);
      await load();
    } catch (e) { setDriveError(e.message); }
    finally { setDriveSyncing(false); }
  }

  async function sendToVera(event) {
    event.preventDefault();
    const text = chatInput.trim();
    if (!text || chatLoading) return;
    const history = chat.slice(-8).map(({ role, content }) => ({ role, content }));
    setChat([...chat, { role: 'user', content: text }]);
    setChatInput(''); setChatLoading(true); setChatError('');
    try {
      const result = await adminApi.previewVeraKnowledge(text, history);
      setChat((current) => [...current, {
        role: 'assistant', content: result.answer, question: text, sources: result.sources || [],
        provider: result.provider, model: result.model,
      }]);
    } catch (e) {
      setChatError(e.message);
    } finally { setChatLoading(false); }
  }

  const driveConfigured = Boolean(overview?.drive?.configured);

  return <div className="admin-page admin-rag-page">
    <AdminRagSummary veraFocus />

    <SectionCard className="rag-drive-card" title={<span className="rag-title-with-icon"><span className="rag-card-icon"><CloudDownload size={18}/></span><span>Google Drive</span></span>} subtitle="Sincroniza la carpeta compartida de conocimiento de Verdia. Los documentos globales se indexan para que Vera los consulte.">
      <div className="rag-drive-row">
        <div className="rag-drive-status"><span className={`rag-drive-dot ${driveConfigured ? 'ready' : ''}`}/><div><strong>{overview ? driveConfigured ? 'Listo para sincronizar' : 'Falta configurar la conexión' : 'Revisando conexión…'}</strong><small>{driveConfigured ? 'Se usa la carpeta y la cuenta de servicio configuradas en el backend.' : 'Configura GOOGLE_DRIVE_FOLDER_ID y GOOGLE_APPLICATION_CREDENTIALS en el backend.'}</small></div></div>
        <button type="button" className="btn btn-primary" disabled={!driveConfigured || driveSyncing} onClick={syncDrive}><CloudDownload size={16}/>{driveSyncing ? 'Sincronizando…' : 'Sincronizar Drive'}</button>
      </div>
      {driveReport && <div className={`rag-sync-report ${driveReport.errors.length ? 'has-errors' : ''}`} role="status"><strong>Sincronización terminada</strong><span>{driveReport.discovered} archivos · {driveReport.processed} actualizados · {driveReport.skipped} sin cambios · {driveReport.errors.length} errores</span>{driveReport.errors.map((item) => <small key={`${item.name}-${item.message}`}>{item.name}: {item.message}</small>)}</div>}
      {driveError && <p className="rag-message error" role="alert">{driveError}</p>}
    </SectionCard>

    <div className="rag-workspace-grid">
    <SectionCard className="rag-upload-card" title="Agregar conocimiento" subtitle="Carga documentos desde el CRM. Se guardan como borrador y Vera no los consulta hasta publicarlos.">
      <div className="rag-upload">
        <label className="rag-file"><Upload size={18}/><span>{file ? file.name : 'Seleccionar archivo'}</span><small>PDF · DOCX · TXT · MD · JSON · máximo 10 MB</small><input type="file" accept=".pdf,.docx,.txt,.md,.json" onChange={(e) => setFile(e.target.files?.[0] || null)}/></label>
        <div className="rag-form"><input value={title} onChange={e => setTitle(e.target.value)} placeholder="Título del documento"/><input value={description} onChange={e => setDescription(e.target.value)} placeholder="Descripción opcional"/><button type="button" className="btn btn-primary" disabled={!file || loading} onClick={upload}>{loading ? 'Procesando…' : 'Procesar documento'}</button></div>
      </div>
      {message && <p className="rag-message" role="status">{message}</p>}
    </SectionCard>

    <SectionCard className="rag-vera-chat-card" title={<span className="rag-title-with-icon"><span className="rag-card-avatar"><img src="/vera-robot-saludando.png" alt=""/></span><span>Habla con Vera</span></span>} subtitle="Prueba cómo responde sobre Verdia con el conocimiento global publicado. Esta prueba no accede a datos financieros de usuarios.">
      <div className="rag-vera-chat" aria-live="polite">
        {!chat.length && <div className="rag-chat-empty"><span className="rag-chat-empty-avatar"><img src="/vera-robot-saludando.png" alt="Vera"/></span><strong>¡Hola! Soy Vera</strong><span>Pregúntame sobre Verdia, sus funciones o las fuentes de conocimiento disponibles.</span></div>}
        {chat.map((item, index) => item.role === 'user'
          ? <div className="rag-chat-message user" key={`user-${index}`}><strong>Equipo Verdia</strong><p>{item.content}</p></div>
          : <div className="rag-chat-turn vera" key={`vera-${index}`}><span className="rag-chat-avatar"><img src="/vera-robot-saludando.png" alt=""/></span><div className="rag-chat-message vera"><strong>Vera</strong><VeraResponse text={item.content}/>{item.sources.length > 0 && <div className="rag-chat-sources"><small>Fuentes consultadas</small>{item.sources.map((source) => <span key={source.id}>{source.title}</span>)}</div>}<div className="rag-chat-model">{item.provider === 'groq' ? `Respuesta generada${item.model ? ` · ${item.model}` : ''}` : 'Respuesta basada en fragmentos recuperados · generación no disponible'}</div><VeraFeedback item={item}/></div></div>)}
        {chatLoading && <div className="rag-chat-turn vera"><span className="rag-chat-avatar"><img src="/vera-robot-pensando.png" alt=""/></span><div className="rag-chat-message vera pending"><strong>Vera</strong><span>Revisando el conocimiento de Verdia…</span></div></div>}
      </div>
      {chatError && <p className="rag-message error" role="alert">{chatError}</p>}
      <form className="rag-chat-form" onSubmit={sendToVera}><input value={chatInput} onChange={(event) => setChatInput(event.target.value)} maxLength={4000} placeholder="Escribe una pregunta sobre Verdia…" aria-label="Pregunta de prueba para Vera"/><button className="btn btn-primary" type="submit" disabled={!chatInput.trim() || chatLoading}><Send size={15}/>{chatLoading ? 'Pensando…' : 'Enviar'}</button></form>
      <p className="rag-chat-privacy">Este espacio de prueba solo consulta documentos globales publicados; no usa cuentas, movimientos ni conversaciones de clientes. Las observaciones se guardan para revisión y no modifican automáticamente a Vera.</p>
    </SectionCard>
    </div>

    <div className="rag-sources-grid">
    <SectionCard className="rag-retrieval-card" title="Probar recuperación" subtitle="Inspecciona los fragmentos encontrados y detecta contenido incompleto o irrelevante.">
      <div className="rag-query-input"><Search size={17}/><input value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') testRag(); }} placeholder="Escribe una pregunta para buscar fuentes…"/><button type="button" className="rag-clear-search" aria-label="Limpiar búsqueda" title="Limpiar búsqueda" disabled={!query && !results.length} onClick={() => { setQuery(''); setResults([]); setExpandedFragments({}); }}><X size={16}/></button><button type="button" className="btn btn-primary btn-sm" disabled={!query.trim() || queryLoading} onClick={testRag}>{queryLoading ? 'Buscando…' : 'Buscar fuentes'}</button></div>
      {results.length > 0 && <div className="rag-results">{results.map((item, index) => { const fragmentKey = item.id || index; const expanded = Boolean(expandedFragments[fragmentKey]); return <article className={`rag-result${expanded ? ' expanded' : ''}`} key={fragmentKey}><div className="rag-result-head"><div><span className="rag-result-index">{String(index + 1).padStart(2, '0')}</span><strong>{item.title}</strong></div><span className="rag-result-fragment">Fragmento {item.fragmentIndex ?? index}</span></div><p>{item.content}</p><button type="button" className="rag-result-toggle" aria-expanded={expanded} onClick={() => setExpandedFragments((current) => ({ ...current, [fragmentKey]: !current[fragmentKey] }))}>{expanded ? 'Ver menos' : 'Leer fragmento completo'}</button></article>; })}</div>}
      {query && !queryLoading && !results.length && <div className="rag-no-results">No se recuperaron fragmentos publicados para esta consulta.</div>}
    </SectionCard>

    <SectionCard className={`rag-documents-card rag-documents-${documentsView}`} title="Documentos y fuentes" subtitle="Revisa los documentos cargados en el CRM y los sincronizados desde Drive." action={<ViewSwitcher value={documentsView} onChange={setDocumentsView} ariaLabel="Vista de documentos" options={[{ value: 'list', label: 'Lista' }, { value: 'cards', label: 'Tarjetas' }]} />}>
      <div className={`rag-table ${documentsView === 'cards' ? 'cards' : ''}`}>{documents.map(doc => <div className="rag-row" key={doc.id}><div className="rag-doc-icon"><FileText size={18}/></div><div className="rag-doc-main"><strong>{doc.nombre}</strong><span>{doc.descripcion || (doc.origen === 'GOOGLE_DRIVE' ? 'Sincronizado desde Google Drive' : 'Sin descripción')}</span><small>v{doc.latestVersion || 1} · {doc.fragmentCount || 0} fragmentos · {doc.latestSizeBytes ? `${Math.round(doc.latestSizeBytes / 1024)} KB` : 'tamaño no disponible'}</small></div><span className={`rag-source ${doc.origen === 'GOOGLE_DRIVE' ? 'drive' : 'crm'}`}>{doc.origen === 'GOOGLE_DRIVE' ? 'Drive' : 'CRM'}</span><span className={`rag-status ${doc.estado.toLowerCase()}`}>{doc.estado}</span><div className="rag-actions">{doc.origen === 'GOOGLE_DRIVE' ? doc.ruta_url && <a className="btn btn-outline btn-sm" href={doc.ruta_url} target="_blank" rel="noreferrer">Abrir en Drive</a> : doc.estado === 'PUBLICADO' ? <button type="button" className="btn btn-outline btn-sm" onClick={() => changeState(doc)}><Ban size={14}/> Despublicar</button> : <button type="button" className="btn btn-soft btn-sm" onClick={() => changeState(doc)}><CheckCircle2 size={14}/> Publicar</button>}</div></div>)}{!documents.length && <div className="rag-empty"><BookOpen size={25}/><span>Aún no hay documentos en el conocimiento global.</span></div>}</div>
    </SectionCard>
    </div>
  </div>;
}

function VeraFeedback({ item }) {
  const [rating, setRating] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    if (!rating) return;
    setSaving(true); setError('');
    try {
      await adminApi.submitVeraKnowledgeFeedback({ question: item.question, answer: item.content, rating, note, sources: item.sources.map((source) => source.title) });
      setSaved(true);
    } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  }

  if (saved) return <span className="rag-feedback-saved">Observación guardada para revisión.</span>;
  return <div className="rag-feedback"><span>¿Cómo estuvo esta respuesta?</span><button type="button" className={rating === 'helpful' ? 'selected' : ''} onClick={() => setRating('helpful')} aria-label="Respuesta útil"><ThumbsUp size={14}/>Útil</button><button type="button" className={rating === 'improve' ? 'selected' : ''} onClick={() => setRating('improve')} aria-label="Necesita mejorar"><ThumbsDown size={14}/>Mejorar</button>{rating === 'improve' && <textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={1000} placeholder="¿Qué debería mejorar Vera en esta respuesta?"/>}{rating && <button type="button" className="rag-feedback-submit" disabled={saving} onClick={submit}>{saving ? 'Guardando…' : 'Enviar observación'}</button>}{error && <small className="rag-feedback-error" role="alert">{error}</small>}</div>;
}

function readBase64(file) { return new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result).split(',')[1]); r.onerror = reject; r.readAsDataURL(file); }); }
