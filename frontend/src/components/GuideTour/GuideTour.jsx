import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import './GuideTour.css';

const steps = [
  { path: '/inicio', selector: '.welcome', title: 'Tu resumen, de un vistazo', text: 'Este es el inicio de Verdia. Aquí ves el periodo que estás consultando y un resumen rápido de tus finanzas.' },
  { path: '/inicio', selector: '.stats-grid', title: 'Saldos, ingresos y gastos', text: 'Estas tarjetas reúnen tus saldos y los ingresos y gastos confirmados. Los montos se actualizan con tus registros.' },
  { path: '/inicio', selector: '.summary-card', title: 'Resumen y planificación', text: 'Revisa cómo se distribuyen tus gastos y, al lado, cuánto tienes planificado entre presupuestos y servicios.' },
  { path: '/inicio', selector: '.movements-card', title: 'Movimientos y metas', text: 'Aquí ves tus movimientos recientes y el avance de tus metas. Usa “Ver todos” para ampliar cualquiera de las dos secciones.' },
  { path: '/inicio', selector: '.vera-card', title: 'Conoce a Vera', text: 'Vera es tu asistente financiera. Puedes preguntarle sobre tus finanzas y revisar sus propuestas antes de confirmar cualquier cambio.' },
  { path: '/cuentas', selector: '.accounts-new-button, .account-grid', title: 'Cuentas y saldos', text: 'Agrega tus cuentas con su moneda y saldo inicial. Aquí podrás revisar sus saldos, cambiar la vista o consultar las archivadas.' },
  { path: '/movimientos', selector: '.movements-toolbar', title: 'Registra y consulta movimientos', text: 'Crea ingresos, gastos o transferencias; filtra por periodo y busca en tu historial. Los movimientos confirmados actualizan tus balances.' },
  { path: '/presupuestos', selector: '.budgets-primary-actions, .budget-period-bar, .budget-grid, .budget-empty', title: 'Organiza tus presupuestos', text: 'Define límites por categoría, elige el periodo y compara lo planificado con lo que llevas gastado.' },
  { path: '/tarjetas', selector: '.cards-toolbar, .wallet-summary', title: 'Organiza tus tarjetas', text: 'Registra tus tarjetas y consulta sus datos, deuda y disponible. Puedes cambiar entre las vistas para encontrar lo que necesitas.' },
  { path: '/deudas', selector: '.debts-page-actions, .debt-list-card, .debt-cards-grid', title: 'Deudas y cuentas por cobrar', text: 'Registra lo que debes o te deben y sigue el saldo pendiente y el avance de pagos o cobros.' },
  { path: '/metas', selector: '.goals-new-button, .goal-card, .goal-item', title: 'Ahorra para tus metas', text: 'Define qué quieres alcanzar, cuánto necesitas y para cuándo. Luego revisa cuánto llevas y cuánto te falta.' },
  { path: '/servicios', selector: '.services-heading-row, .services-workspace', title: 'Organiza tus pagos', text: 'Registra servicios y vencimientos para tenerlos presentes. Puedes revisar próximos pagos e historial; confirma cada pago cuando ocurra.' },
  { path: '/reportes', selector: '.reports-toolbar', title: 'Explora tus reportes', text: 'Elige el periodo y revisa tendencias de ingresos, gastos y categorías a partir de tus movimientos confirmados.' },
  { path: '/vera', selector: '.vera-section-tabs', title: 'Conversa y revisa propuestas', text: 'Vera puede ayudarte a analizar la información que compartes y preparar propuestas. Tú decides cuáles revisar y confirmar.' },
  { path: '/vera', selector: '.vera-input', title: 'Pregunta o comparte información', text: 'Escribe una consulta o adjunta un documento para que Vera lo analice. Revisa cualquier propuesta antes de registrarla.' },
];

export default function GuideTour({ open, onFinish }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState(null);
  const step = steps[index];
  const targetSelector = step?.selector;
  const goalCardsExist = location.pathname === '/metas' && Boolean(document.querySelector('.goal-card, .goal-item'));
  const stepTitle = step?.title === 'Sigue tu avance' && !goalCardsExist ? 'Aquí aparecerá tu avance' : step?.title;
  const stepText = step?.title === 'Sigue tu avance' && !goalCardsExist
    ? 'Cuando crees tu primera meta, su progreso aparecerá aquí. Selecciona “Nueva meta” para empezar.'
    : step?.text;

  const findTarget = useCallback(() => {
    if (!targetSelector) return null;
    return targetSelector.split(',').map((selector) => selector.trim())
      .map((selector) => ({ selector, element: document.querySelector(selector) }))
      .find(({ element }) => {
        if (!element || !element.getClientRects().length) return false;
        const bounds = element.getBoundingClientRect();
        return bounds.width > 1 && bounds.height > 1;
      })?.element || null;
  }, [targetSelector]);

  const measure = useCallback(() => {
    const target = findTarget();
    if (!target) { setRect(null); return false; }
    const bounds = target.getBoundingClientRect();
    const next = { x: Math.max(8, bounds.left - 8), y: Math.max(8, bounds.top - 8), w: Math.min(window.innerWidth - 16, bounds.width + 16), h: Math.min(window.innerHeight - 16, bounds.height + 16) };
    setRect((current) => current && Object.keys(next).every((key) => Math.abs(current[key] - next[key]) < 1) ? current : next);
    return true;
  }, [findTarget]);

  useEffect(() => {
    if (!open || !step) return;
    if (location.pathname !== step.path) { navigate(step.path); return; }
    const target = findTarget();
    if (!target) { setRect(null); return; }
    const bounds = target.getBoundingClientRect();
    if (bounds.top < 8 || bounds.bottom > window.innerHeight - 8) {
      target.scrollIntoView({ behavior: 'instant', block: 'center', inline: 'nearest' });
    }
    const frame = requestAnimationFrame(measure);
    window.addEventListener('resize', measure);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', measure); };
  }, [findTarget, index, location.pathname, measure, navigate, open, step]);

  useEffect(() => { if (open) setIndex(0); }, [open]);
  if (!open || !step) return null;

  const move = (next) => {
    if (next < 0) return;
    if (next >= steps.length) { onFinish(); return; }
    setIndex(next);
  };
  const bubbleStyle = rect ? { left: `${Math.min(Math.max(16, rect.x), window.innerWidth - Math.min(390, window.innerWidth - 32) - 16)}px`, top: `${rect.y + rect.h + 16 + 210 < window.innerHeight ? rect.y + rect.h + 16 : Math.max(16, rect.y - 226)}px` } : { left: '50%', top: '50%', transform: 'translate(-50%, -50%)' };

  return createPortal(<div className="guide-tour" role="dialog" aria-modal="true" aria-labelledby="guide-tour-title">
    <div className="guide-dimmer guide-dimmer-top" style={{ height: rect ? rect.y : '100%' }}/>
    {rect && <>
      <div className="guide-dimmer guide-dimmer-left" style={{ top: rect.y, width: rect.x, height: rect.h }}/>
      <div className="guide-dimmer guide-dimmer-right" style={{ top: rect.y, left: rect.x + rect.w, height: rect.h }}/>
      <div className="guide-dimmer guide-dimmer-bottom" style={{ top: rect.y + rect.h }}/>
      <div className="guide-spotlight" style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}/>
    </>}
    <section className="guide-bubble" style={bubbleStyle}>
      <button type="button" className="guide-close" onClick={onFinish} aria-label="Cerrar guía"><X size={17}/></button>
      <div className="guide-bubble-heading"><img src="/vera-robot-saludando.png" alt=""/><div><span>Vera te guía</span><h2 id="guide-tour-title">{stepTitle}</h2></div></div>
      <p>{stepText}</p>
      {!rect && <small className="guide-loading">Preparando esta parte…</small>}
      <div className="guide-progress"><span style={{ width: `${((index + 1) / steps.length) * 100}%` }}/></div>
      <footer><span>{index + 1} de {steps.length}</span><div><button type="button" className="guide-skip" onClick={onFinish}>Salir</button><button type="button" className="guide-back" onClick={() => move(index - 1)} disabled={!index}><ArrowLeft size={15}/> Atrás</button><button type="button" className="guide-next" onClick={() => move(index + 1)}>{index === steps.length - 1 ? 'Terminar' : 'Siguiente'}{index < steps.length - 1 && <ArrowRight size={15}/>}</button></div></footer>
    </section>
  </div>, document.body);
}
