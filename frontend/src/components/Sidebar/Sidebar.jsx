import { NavLink } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import { Home, ArrowLeftRight, Wallet, WalletCards, CreditCard, HandCoins, Target, ReceiptText, BarChart3, Bot, BookOpen, X, RefreshCw, Shield } from 'lucide-react';
import sidebarLogo from '../../assets/brand/logos/verdia-sidebar-logo.png';
import { api } from '../../services/api.js';
import { getSession, setWorkspaceMode } from '../../services/auth.js';
import { useNavigate } from 'react-router-dom';
import { adminHomePath, isAdminRole } from '../../utils/adminPermissions.js';
import './Sidebar.css';

const items = [
  ['/inicio', 'Inicio', Home],
  ['/movimientos', 'Movimientos', ArrowLeftRight],
  ['/cuentas', 'Cuentas', Wallet],
  ['/presupuestos', 'Presupuestos', WalletCards],
  ['/tarjetas', 'Tarjetas', CreditCard],
  ['/deudas', 'Deudas', HandCoins],
  ['/metas', 'Metas de ahorro', Target],
  ['/servicios', 'Pagos de servicios', ReceiptText],
  ['/reportes', 'Reportes', BarChart3],
  ['/vera', 'Vera', Bot],
  ['/inicio?guia=1', 'Recorrido con Vera', BookOpen],
];

export default function Sidebar({ open, onClose }) {
  const navigate = useNavigate();
  const user = getSession()?.user;
  const canReturnToCrm = isAdminRole(user?.rol);
  const navRef = useRef(null);
  const [exchangeRate, setExchangeRate] = useState(null);
  const [rateLoading, setRateLoading] = useState(true);
  const [rateFailed, setRateFailed] = useState(false);
  const [rateRetry, setRateRetry] = useState(0);
  const [pendingProposalCount, setPendingProposalCount] = useState(0);

  useEffect(() => {
    let active = true;
    setRateLoading(true);
    setRateFailed(false);
    api.get('/exchange-rate')
      .then((rate) => { if (active) setExchangeRate(rate); })
      .catch(() => { if (active) setRateFailed(true); })
      .finally(() => { if (active) setRateLoading(false); });
    return () => { active = false; };
  }, [rateRetry]);

  useEffect(() => {
    let active = true;
    const refreshPendingCount = async () => {
      const token = getSession()?.token;
      if (!token) return;
      try {
        const result = await api.get('/vera/proposals/pending/count', { token });
        if (active) setPendingProposalCount(Number(result.count) || 0);
      } catch { /* El sidebar permanece usable si no carga el contador. */ }
    };
    refreshPendingCount();
    const timer = window.setInterval(refreshPendingCount, 30_000);
    window.addEventListener('verdia:vera-proposals-updated', refreshPendingCount);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('verdia:vera-proposals-updated', refreshPendingCount);
    };
  }, []);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return undefined;

    const frame = document.createElement('span');
    frame.className = 'sidebar-active-frame sidebar-active-frame--initial';
    frame.setAttribute('aria-hidden', 'true');
    nav.prepend(frame);

    const moveFrame = () => {
      const active = nav.querySelector('.side-link[aria-current="page"]');
      frame.style.opacity = active ? '1' : '0';
      if (!active) return;
      frame.style.width = `${active.offsetWidth}px`;
      frame.style.height = `${active.offsetHeight}px`;
      frame.style.transform = `translate(${active.offsetLeft}px, ${active.offsetTop}px)`;
    };

    const observer = new MutationObserver(moveFrame);
    observer.observe(nav, { subtree: true, attributes: true, attributeFilter: ['aria-current'] });
    const resizeObserver = new ResizeObserver(moveFrame);
    resizeObserver.observe(nav);
    moveFrame();
    requestAnimationFrame(() => requestAnimationFrame(() => frame.classList.remove('sidebar-active-frame--initial')));

    return () => {
      observer.disconnect();
      resizeObserver.disconnect();
      frame.remove();
    };
  }, []);

  return (
    <aside className={`sidebar ${open ? 'open' : ''}`}>
      <div className="sidebar-vine" aria-hidden="true" />
      <div className="sidebar-fireflies" aria-hidden="true">
        <span /><span /><span /><span /><span /><span />
        <span /><span /><span /><span /><span /><span />
      </div>
      <div className="sidebar-head">
        <img className="sidebar-logo" src={sidebarLogo} alt="Verdia" />
        <button className="mobile-close" onClick={onClose} aria-label="Cerrar menú"><X size={19} /></button>
      </div>
      <nav ref={navRef} className="sidebar-nav" aria-label="Navegación principal">
        {items.map(([to, label, Icon]) => (
          <NavLink key={to} to={to} onClick={onClose} className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`}>
            <Icon size={18} strokeWidth={1.9} /><span className="side-link-label">{label}</span>
            {to === '/vera' && pendingProposalCount > 0 && <span className="sidebar-proposal-count" aria-label={`${pendingProposalCount} propuestas pendientes`}>{pendingProposalCount > 99 ? '99+' : pendingProposalCount}</span>}
          </NavLink>
        ))}
      </nav>
      {canReturnToCrm && <button className="sidebar-workspace-switch" type="button" onClick={() => { setWorkspaceMode('admin'); onClose?.(); navigate(adminHomePath(user.rol), { replace: true }); }} aria-label="Volver al espacio administrativo del CRM">
        <Shield size={18} />
        <span><strong>Volver al CRM</strong><small>Espacio administrativo</small></span>
      </button>}
      <section className="sidebar-rate-card" aria-label="Tipo de cambio del dólar">
        <div className="sidebar-rate-title">
          <strong>Dólar · USD/CRC</strong>
          {exchangeRate && <small>{exchangeRate.stale ? 'Último dato disponible' : `Dato del ${formatRateDate(exchangeRate.buy.date)}`}</small>}
        </div>
        {exchangeRate ? (
          <div className="sidebar-rate-values">
            <div><span>Compra</span><strong>₡{formatRateValue(exchangeRate.buy.value)}</strong></div>
            <div><span>Venta</span><strong>₡{formatRateValue(exchangeRate.sell.value)}</strong></div>
          </div>
        ) : rateLoading ? (
          <p className="sidebar-rate-status">Consultando tasa oficial…</p>
        ) : (
          <div className="sidebar-rate-error">
            <span>{rateFailed ? 'Tipo de cambio no disponible' : 'No hay dato disponible'}</span>
            {rateFailed && <button type="button" onClick={() => setRateRetry((retry) => retry + 1)} aria-label="Reintentar consulta de tipo de cambio"><RefreshCw size={14} /></button>}
          </div>
        )}
        <small className="sidebar-rate-source">Ministerio de Hacienda</small>
      </section>
    </aside>
  );
}

function formatRateValue(value) {
  return new Intl.NumberFormat('es-CR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}

function formatRateDate(value) {
  const [year, month, day] = value.split('-').map(Number);
  return new Intl.DateTimeFormat('es-CR', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(year, month - 1, day));
}
