import { useRef, useState } from 'react';
import { ArrowRight, ChevronDown, Play, X } from 'lucide-react';
import introVideo from '../../assets/landing/video/verdia-introduccion.mp4?url';
import './HelpSection.css';

const QUESTIONS = [
  {
    question: '¿Qué es Verdia?',
    answer:
      'Verdia es una aplicación para organizar tus finanzas personales mes a mes. Agregas tus cuentas y movimientos; Verdia calcula tus saldos y te muestra ingresos, gastos y resúmenes. También puedes llevar presupuestos, tarjetas, deudas, metas de ahorro y pagos de servicios. Incluye a Vera, una asistente financiera virtual que te ayuda a entender esa información.',
  },
  {
    question: '¿Quién es Vera y cómo puede ayudarme?',
    answer:
      'Vera es la asistente financiera virtual de Verdia. Puedes preguntarle por tus gastos, movimientos, presupuestos o metas. Si conectas tu correo, que es opcional, puede revisar los mensajes que autorizas y preparar propuestas de movimientos. Tú revisas y confirmas cada propuesta antes de agregarla.',
  },
  {
    question: '¿Tengo que conectar mi correo para usar Verdia?',
    answer:
      'No. Puedes empezar agregando tus cuentas y movimientos manualmente. Conectar Gmail u Outlook es opcional; si lo haces, autorizas qué cuenta usar y puedes desconectarla después.',
  },
  {
    question: '¿Verdia o Vera toman decisiones por mí?',
    answer:
      'No. Verdia organiza y muestra la información que registras. Vera puede ayudarte a analizarla y preparar propuestas, pero tú decides qué confirmar y qué hacer con tu dinero.',
  },
  {
    question: '¿Cómo empiezo?',
    answer:
      'Crea tu espacio financiero, agrega una cuenta con su saldo inicial y registra tus movimientos. Con eso Verdia puede mostrarte un resumen del mes. Luego, si quieres, crea presupuestos o metas y pregúntale a Vera lo que quieras revisar.',
  },
];

export default function HelpSection() {
  const [openIndex, setOpenIndex] = useState(0);
  const [showGuide, setShowGuide] = useState(false);
  const videoDialog = useRef(null);
  const videoPlayer = useRef(null);
  const guideButton = useRef(null);

  function openGuide() {
    videoDialog.current.showModal();
    setShowGuide(true);
    const video = videoPlayer.current;
    video.muted = false;
    // Native controls remain available if the browser blocks playback.
    video.play().catch(() => {});
  }

  function stopGuide() {
    const video = videoPlayer.current;
    video.pause();
    video.currentTime = 0;
    setShowGuide(false);
    guideButton.current?.focus();
  }

  function toggle(index) {
    setOpenIndex((current) => (current === index ? -1 : index));
  }

  return (
    <section id="ayuda" className="help-section" aria-labelledby="help-title">
      <div className="help-inner">
        <div className="help-intro">
          <span className="help-kicker">AYUDA</span>
          <h2 id="help-title">¿Tienes alguna duda sobre Verdia?</h2>
          <p>
            Encuentra respuestas rápidas sobre cómo funciona Verdia y qué puedes esperar
            de tu experiencia.
          </p>

          <button
            ref={guideButton}
            type="button"
            className="help-contact"
            onClick={openGuide}
            aria-expanded={showGuide}
            aria-controls="verdia-guide"
          >
            <span className="help-contact-icon" aria-hidden="true">
              <Play size={20} strokeWidth={1.8} />
            </span>
            <span className="help-contact-copy">
              <strong>¿Es tu primera vez en Verdia?</strong>
              <span>Mira el video y conoce cómo empezar.</span>
            </span>
            <span className={`help-contact-arrow ${showGuide ? 'is-open' : ''}`} aria-hidden="true">
              <ArrowRight size={18} strokeWidth={1.9} />
            </span>
          </button>

          <dialog ref={videoDialog} id="verdia-guide" className="help-video-dialog" aria-labelledby="verdia-video-title" onClose={stopGuide} onClick={(event) => { if (event.target === event.currentTarget) videoDialog.current.close(); }}>
            <div className="help-video-header">
              <strong id="verdia-video-title">Conoce Verdia</strong>
              <button type="button" onClick={() => videoDialog.current.close()} aria-label="Cerrar video"><X size={20} /></button>
            </div>
            <video ref={videoPlayer} controls playsInline preload="none" src={introVideo}>Tu navegador no puede reproducir este video.</video>
          </dialog>
        </div>

        <div className="help-faq" aria-label="Preguntas frecuentes">
          {QUESTIONS.map((item, index) => {
            const isOpen = index === openIndex;

            return (
              <article className={`help-item ${isOpen ? 'is-open' : ''}`} key={item.question}>
                <button
                  type="button"
                  className="help-question"
                  aria-expanded={isOpen}
                  onClick={() => toggle(index)}
                >
                  <span>{item.question}</span>
                  <span className="help-chevron" aria-hidden="true">
                    <ChevronDown size={18} strokeWidth={1.9} />
                  </span>
                </button>

                <div className="help-answer" hidden={!isOpen}>
                  <p>{item.answer}</p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
