import { useState } from 'react';
import { ArrowRight, ChevronDown, MessageCircleQuestion } from 'lucide-react';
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
            type="button"
            className="help-contact"
            onClick={() => setShowGuide((current) => !current)}
            aria-expanded={showGuide}
            aria-controls="verdia-guide"
          >
            <span className="help-contact-icon" aria-hidden="true">
              <MessageCircleQuestion size={20} strokeWidth={1.8} />
            </span>
            <span className="help-contact-copy">
              <strong>¿Es tu primera vez en Verdia?</strong>
              <span>Conoce la app, a Vera y cómo empezar.</span>
            </span>
            <span className={`help-contact-arrow ${showGuide ? 'is-open' : ''}`} aria-hidden="true">
              <ArrowRight size={18} strokeWidth={1.9} />
            </span>
          </button>

          {showGuide && (
            <div id="verdia-guide" className="help-guide">
              <div className="help-guide-head">
                <span>EMPIEZA CON VERDIA</span>
                <button type="button" onClick={() => setShowGuide(false)}>Cerrar</button>
              </div>
              <div className="help-guide-steps">
                <div>
                  <b>01</b>
                  <strong>Prepara tu espacio</strong>
                  <p>Agrega una cuenta y su saldo inicial para empezar tu resumen financiero.</p>
                </div>
                <div>
                  <b>02</b>
                  <strong>Registra y revisa</strong>
                  <p>Anota tus movimientos y consulta tus gastos, presupuestos y metas del mes.</p>
                </div>
                <div>
                  <b>03</b>
                  <strong>Conoce a Vera</strong>
                  <p>Pregúntale por tus finanzas. Si propone un movimiento, tú lo revisas y decides si lo confirmas.</p>
                </div>
              </div>
            </div>
          )}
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
