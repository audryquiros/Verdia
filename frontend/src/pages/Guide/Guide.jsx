import { useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowLeftRight, BarChart3, Bot, CreditCard, HandCoins, LayoutDashboard, PiggyBank, ReceiptText, Wallet } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { getSession } from '../../services/auth.js';
import PageHeader from '../../components/PageHeader/PageHeader.jsx';
import './Guide.css';

const STEPS = [
  {
    title: 'Conoce Verdia con Vera',
    text: 'Verdia te ayuda a organizar tus finanzas mes a mes. Te mostraré dónde registrar tu información y cómo entenderla. Tú decides qué guardar y qué confirmar.',
    icon: Bot,
  },
  {
    title: 'Empieza por tus cuentas',
    text: 'Agrega tus cuentas bancarias o de efectivo e indica su moneda y saldo inicial. Así Verdia puede calcular cuánto dinero tienes a partir de tus saldos y movimientos confirmados.',
    icon: Wallet,
    links: [{ to: '/cuentas', label: 'Ir a Cuentas' }],
  },
  {
    title: 'Registra tus movimientos',
    text: 'Anota ingresos, gastos y transferencias con su fecha y cuenta. Los movimientos confirmados actualizan tus saldos; puedes revisar y corregir los datos antes de guardarlos.',
    icon: ArrowLeftRight,
    links: [{ to: '/movimientos', label: 'Ir a Movimientos' }],
  },
  {
    title: 'Revisa tu resumen mensual',
    text: 'En Inicio puedes cambiar el periodo y ver tus saldos, ingresos, gastos, movimientos recientes y planificación. El resumen se basa en los movimientos confirmados.',
    icon: LayoutDashboard,
    links: [{ to: '/inicio', label: 'Ir a Inicio' }],
  },
  {
    title: 'Planifica lo que viene',
    text: 'Usa presupuestos para definir límites de gasto y metas para separar dinero para objetivos. Puedes empezar con cualquiera y ajustar tus planes cuando cambien tus prioridades.',
    icon: PiggyBank,
    links: [
      { to: '/presupuestos', label: 'Ver Presupuestos' },
      { to: '/metas', label: 'Ver Metas de ahorro' },
    ],
  },
  {
    title: 'Vera te acompaña',
    text: 'Pregúntame por tus gastos, movimientos, presupuestos o metas. Si conectas Gmail u Outlook, que es opcional, puedo preparar propuestas a partir de avisos autorizados. Revisa cada propuesta: nada se registra hasta que tú lo confirmes.',
    icon: Bot,
    links: [{ to: '/vera', label: 'Hablar con Vera' }],
  },
  {
    title: 'También tienes más herramientas',
    text: 'Verdia incluye tarjetas, deudas, pagos de servicios e informes mensuales. Puedes explorarlos cuando quieras desde el menú principal.',
    icon: BarChart3,
    links: [
      { to: '/tarjetas', label: 'Tarjetas', icon: CreditCard },
      { to: '/deudas', label: 'Deudas', icon: HandCoins },
      { to: '/servicios', label: 'Pagos de servicios', icon: ReceiptText },
      { to: '/reportes', label: 'Reportes', icon: BarChart3 },
    ],
  },
];

function seenKey() {
  const userId = getSession()?.user?.id;
  return userId == null ? null : `verdia.guide.v1.user.${userId}.seen`;
}

export default function Guide() {
  const navigate = useNavigate();
  const [stepIndex, setStepIndex] = useState(0);
  const step = STEPS[stepIndex];
  const StepIcon = step.icon;

  function markSeen() {
    const key = seenKey();
    if (key) {
      try { localStorage.setItem(key, '1'); } catch { /* La guía sigue funcionando si el navegador bloquea el almacenamiento local. */ }
    }
  }

  function finish() {
    markSeen();
    navigate('/inicio', { replace: true });
  }

  function openSection() {
    markSeen();
  }

  return (
    <div className="guide-page">
      <PageHeader action={<button className="btn btn-outline guide-skip" type="button" onClick={finish}>Saltar guía</button>} />
      <main className="guide-content" aria-labelledby="guide-step-title">
        <section className="guide-card card">
          <div className="guide-progress-row">
            <span>GUÍA CON VERA</span>
            <span>Paso {stepIndex + 1} de {STEPS.length}</span>
          </div>
          <div className="guide-progress" role="progressbar" aria-label="Progreso de la guía" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={stepIndex + 1}>
            <span style={{ width: `${((stepIndex + 1) / STEPS.length) * 100}%` }} />
          </div>

          <div className="guide-lesson">
            <div className="guide-vera" aria-hidden="true">
              <img src="/vera-robot-saludando.png" alt="" />
            </div>
            <div className="guide-copy">
              <span className="guide-step-icon"><StepIcon size={19} /></span>
              <h2 id="guide-step-title">{step.title}</h2>
              <p>{step.text}</p>
              {step.links?.length > 0 && (
                <div className="guide-links">
                  {step.links.map(({ to, label, icon: Icon }) => (
                    <Link key={to} className="btn btn-outline" to={to} onClick={openSection}>
                      {Icon && <Icon size={16} />}{label}<ArrowRight size={15} />
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="guide-controls">
            <button className="btn btn-outline" type="button" onClick={() => setStepIndex((index) => Math.max(0, index - 1))} disabled={stepIndex === 0}>
              <ArrowLeft size={16} /> Anterior
            </button>
            {stepIndex < STEPS.length - 1 ? (
              <button className="btn btn-primary" type="button" onClick={() => setStepIndex((index) => Math.min(STEPS.length - 1, index + 1))}>
                {stepIndex === 0 ? 'Empezar recorrido' : 'Siguiente'} <ArrowRight size={16} />
              </button>
            ) : (
              <button className="btn btn-primary" type="button" onClick={finish}>Terminar guía</button>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
