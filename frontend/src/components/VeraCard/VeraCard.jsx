import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Send } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getVeraConversation, listVeraConversations, sendVeraMessage } from '../../services/vera.js';
import VeraResponse from '../VeraResponse/VeraResponse.jsx';
import './VeraCard.css';

const images = {
  ready: '/vera-robot-saludando.png',
  thinking: '/Vera-robot-pensando.png',
  analyzing: '/Vera-robot-analizando.png',
};
const prompts = ['¿Cómo van mis gastos?', '¿Qué puedo revisar hoy?'];

export default function VeraCard() {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([]);
  const [conversationId, setConversationId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('ready');
  const [error, setError] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    let active = true;
    async function restoreConversation() {
      try {
        const { conversations } = await listVeraConversations();
        if (!active || !conversations?.length) return;
        const latest = await getVeraConversation(conversations[0].id);
        if (!active) return;
        setConversationId(latest.conversation.id);
        setMessages((latest.messages || []).slice(-4).map((item) => ({
          role: item.rol === 'USUARIO' ? 'user' : 'vera',
          text: item.contenido,
          proposal: item.proposal,
        })));
      } catch (loadError) {
        if (active) setError(loadError.message || 'No pude cargar la conversación.');
      }
    }
    restoreConversation();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, loading]);

  async function handleSubmit(event) {
    event.preventDefault();
    const text = input.trim();
    if (!text || loading) return;
    setInput('');
    setError('');
    setLoading(true);
    setStatus('thinking');
    const analyzingTimer = window.setTimeout(() => setStatus('analyzing'), 650);
    try {
      const result = await sendVeraMessage({ message: text, conversationId });
      setConversationId(result.conversationId);
      setMessages((current) => [
        ...current,
        { role: 'user', text },
        { role: 'vera', text: result.message?.content || 'Puedo ayudarte a revisar esa información.', proposal: result.proposal },
      ].slice(-8));
    } catch (sendError) {
      setMessages((current) => [...current, { role: 'user', text }].slice(-8));
      setError(sendError.message || 'No pude enviar el mensaje. Inténtalo de nuevo.');
    } finally {
      window.clearTimeout(analyzingTimer);
      setLoading(false);
      setStatus('ready');
    }
  }

  return (
    <section className="vera-card card" aria-label="Chat con Vera">
      <div className="vera-head">
        <div className="vera-bot">
          <img src={images[status]} alt="" />
        </div>
        <div className="vera-head-copy">
          <strong>Vera ✨</strong>
          <span>{loading ? (status === 'thinking' ? 'Está pensando…' : 'Está analizando…') : 'Tu asistente financiera'}</span>
        </div>
        <Link className="vera-full-chat-link" to="/vera" aria-label="Abrir chat completo con Vera"><ArrowUpRight size={16} /></Link>
      </div>

      <div className={`vera-dashboard-chat${messages.length ? ' has-messages' : ''}`} aria-live="polite">
        {!messages.length ? (
          <div className="vera-dashboard-welcome">
            <p>¿Qué te gustaría revisar? Pregúntame por tus gastos, presupuestos o metas.</p>
            <div className="vera-dashboard-prompts">
              {prompts.map((prompt) => <button key={prompt} type="button" onClick={() => setInput(prompt)}>{prompt}</button>)}
            </div>
          </div>
        ) : messages.map((message, index) => (
          <div key={`${message.role}-${index}`} className={`vera-dashboard-message ${message.role}`}>
            {message.role === 'vera' ? <VeraResponse text={message.text} /> : <p>{message.text}</p>}
            {message.proposal?.status === 'PENDIENTE' && <Link to="/vera">Revisar y confirmar en el chat completo →</Link>}
          </div>
        ))}
        {loading && <div className="vera-dashboard-thinking"><span>{status === 'thinking' ? 'Estoy pensando…' : 'Estoy analizando la información…'}</span><i /><i /><i /></div>}
        {error && <p className="vera-dashboard-error" role="alert">{error}</p>}
        <div ref={bottomRef} aria-hidden="true" />
      </div>

      <form className="vera-input" onSubmit={handleSubmit}>
        <input value={input} onChange={(event) => setInput(event.target.value)} placeholder="Pregúntale a Vera…" aria-label="Escribir un mensaje a Vera" />
        <button type="submit" disabled={loading || !input.trim()} aria-label="Enviar mensaje a Vera"><Send size={18} /></button>
      </form>
    </section>
  );
}
