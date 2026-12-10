import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import './GuideTour.css';

const steps = [
  { path: '/inicio', selector: '.welcome', title: 'Tu resumen, de un vistazo', text: 'Este es el inicio de Verdia. Aquí ves el periodo que estás consultando y un resumen rápido de tus finanzas.' },
  { path: '/inicio', selector: '.stats-grid', title: 'Saldos, ingresos y gastos', text: 'Estas tarjetas reúnen tus saldos y los ingresos y gastos confirmados. Los montos se actualizan con tus registros.' },
  { path: '/inicio', selector: '.summary-card', title: 'Resumen del mes', text: 'Aquí puedes entender en qué categorías se distribuyen tus gastos confirmados durante el periodo.' },
  { path: '/inicio', selector: '.budget-card', title: 'Planificación mensual', text: 'Consulta cuánto tienes planificado entre presupuestos y servicios, y cuánto queda disponible.' },
  { path: '/inicio', selector: '.movements-card', title: 'Últimos movimientos', text: 'Este espacio muestra los movimientos recientes del periodo. Entra a “Ver todos” para revisar el historial completo.' },
  { path: '/inicio', selector: '.goals-dashboard-card', title: 'Tus metas', text: 'Aquí tienes un vistazo al avance de tus metas de ahorro. Puedes abrir la sección para ver más detalles.' },
  { path: '/inicio', selector: '.vera-card', title: 'Conoce a Vera', text: 'Vera es tu asistente financiera. Puedes preguntarle sobre tus finanzas y revisar sus propuestas antes de confirmar cualquier cambio.' },
  { path: '/cuentas', selector: '.account-summary', title: 'Cuentas y saldos', text: 'Registra tus cuentas de efectivo o bancarias para organizar dónde está tu dinero y consultar sus saldos.' },
  { path: '/cuentas', selector: '.accounts-new-button', title: 'Agrega una cuenta', text: 'Desde aquí registras una cuenta con su moneda y saldo inicial. Así Verdia puede calcular tu balance.' },
  { path: '/cuentas', selector: '.account-grid', title: 'Tus cuentas', text: 'Las cuentas activas aparecen aquí. También puedes cambiar entre tarjetas y lista, o consultar las archivadas.' },
  { path: '/movimientos', selector: '.movements-toolbar', title: 'Registra tu actividad', text: 'Filtra los movimientos por periodo o crea uno nuevo. Los confirmados actualizan tus balances.' },
  { path: '/movimientos', selector: '.movement-table', title: 'Historial de movimientos', text: 'Aquí puedes consultar, buscar y administrar los ingresos, gastos y transferencias que hayas registrado.' },
  { path: '/presupuestos', selector: '.budgets-primary-actions', title: 'Crea un presupuesto', text: 'Define un límite para una categoría y elige el periodo en que quieres organizar ese gasto.' },
  { path: '/presupuestos', selector: '.budget-period-bar', title: 'Organiza tus presupuestos', text: 'Elige el periodo y revisa los límites que definiste para tus categorías de gasto.' },
  { path: '/presupuestos', selector: '.budget-grid, .budget-list, .budget-empty', title: 'Da seguimiento a tus límites', text: 'Cada presupuesto compara lo que planeaste con lo que llevas gastado en el periodo.' },
  { path: '/tarjetas', selector: '.cards-toolbar, .wallet-summary', title: 'Tus tarjetas', text: 'Registra tus tarjetas para tener a mano su información y organizar sus fechas y pagos.' },
  { path: '/tarjetas', selector: '.cards-view, .wallet-view, .list-view-wrap, .cards-page', title: 'Consulta sus detalles', text: 'Aquí verás las tarjetas registradas y sus datos principales. Puedes cambiar su vista y administrar cada una.' },
  { path: '/deudas', selector: '.debts-page-actions', title: 'Deudas y cuentas por cobrar', text: 'Registra lo que debes o lo que te deben para seguir el saldo pendiente y su evolución.' },
  { path: '/deudas', selector: '.debt-list-card, .debt-cards-grid', title: 'Revisa el progreso', text: 'Las deudas muestran el monto pendiente y el avance de sus pagos o cobros.' },
  { path: '/metas', selector: '.goals-new-button', title: 'Crea una meta', text: 'Define qué quieres alcanzar, cuánto necesitas y para cuándo. Puedes asociar una cuenta para seguir el ahorro.' },
  { path: '/metas', selector: '.goal-card, .goal-item, .goals-new-button', title: 'Sigue tu avance', text: 'Aquí puedes revisar cuánto has ahorrado y cuánto te falta para cada meta.' },
  { path: '/servicios', selector: '.services-heading-row', title: 'Organiza tus pagos', text: 'Registra servicios y vencimientos para tenerlos presentes y planificar sus pagos.' },
  { path: '/servicios', selector: '.services-workspace', title: 'Pagos e historial', text: 'Consulta próximos pagos, servicios y pagos anteriores. Los comprobantes quedan pendientes hasta que los confirmes.' },
  { path: '/reportes', selector: '.reports-toolbar', title: 'Elige qué periodo revisar', text: 'Los reportes te ayudan a explorar tus finanzas por mes y consultar la información que necesitas.' },
  { path: '/reportes', selector: '.reports-card, .insight-card', title: 'Entiende tus tendencias', text: 'Compara categorías, ingresos, gastos y planificación usando los movimientos confirmados.' },
  { path: '/vera', selector: '.vera-section-tabs', title: 'Habla con Vera', text: 'Puedes conversar con Vera y también consultar propuestas que preparó a partir de la información que compartiste.' },
  { path: '/vera', selector: '.vera-input', title: 'Pregunta o comparte información', text: 'Escribe una consulta o adjunta un documento. Vera puede sugerir registros, pero tú decides si confirmarlos.' },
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
