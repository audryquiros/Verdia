import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { ArrowRight, WalletCards, CircleDollarSign, CreditCard, ReceiptText, Mail, Moon, Sun } from 'lucide-react';
import './Landing.css';
import FeatureExplorer from '../../components/FeatureExplorer/FeatureExplorer';
import SecuritySection from '../../components/SecuritySection/SecuritySection';
import HelpSection from '../../components/HelpSection/HelpSection';
import TermsModal from '../../components/TermsModal/TermsModal.jsx';
import { readSettingsPreferences, saveSettingsPreferences } from '../../utils/settingsPreferences.js';

import logo from '../../assets/landing/verdia-logo.svg';
import darkLogo from '../../assets/brand/logos/verdia-sidebar-logo.png';
import vine from '../../assets/landing/botanical/enredadera-horizontal.png';

export default function Landing() {
  const [termsOpen, setTermsOpen] = useState(false);
  const [theme, setTheme] = useState(() => readSettingsPreferences().theme);

  useEffect(() => {
    const syncTheme = () => setTheme(readSettingsPreferences().theme);
    window.addEventListener('verdia:preferences-updated', syncTheme);
    return () => window.removeEventListener('verdia:preferences-updated', syncTheme);
  }, []);

  function toggleTheme() {
    const preferences = readSettingsPreferences();
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    saveSettingsPreferences({ ...preferences, theme: nextTheme });
    setTheme(nextTheme);
  }

  return (
    <div className="landing-page">
      <header className="landing-nav">
        <Link to="/" className="landing-brand" aria-label="Verdia, inicio">
          <img src={theme === 'dark' ? darkLogo : logo} alt="Verdia" />
        </Link>

        <nav className="landing-links" aria-label="Navegación principal">
          <a href="#inicio">Inicio</a>
          <a href="#funcionalidades-interactivas">Funcionalidades</a>
          <a href="#seguridad">Seguridad</a>
          <a href="#ayuda">Ayuda</a>
        </nav>

        <div className="nav-actions">
          <Link className="btn btn-outline btn-sm" to="/login">Iniciar sesión</Link>
          <Link className="btn btn-primary btn-sm" to="/registro">Registrarse</Link>
        </div>
      </header>

      <div className="landing-vine-layer" aria-hidden="true">
        <img
          className="landing-horizontal-vine"
          src={vine}
          alt=""
        />
      </div>

      <main id="inicio" className="landing-main">
        <section className="hero">
          <div className="hero-copy">
            <div className="hero-title-wrap">
              <h1>Tus finanzas, más simples<br />e inteligentes</h1>
            </div>
            <p>
              Organiza, controla y automatiza tu dinero en un solo lugar, con la ayuda de Vera,
              tu asistente financiera.
            </p>
            <div className="hero-actions">
              <Link className="btn btn-primary hero-primary" to="/registro">
                Comenzar gratis <ArrowRight size={17} strokeWidth={2.2} />
              </Link>
              <a className="btn btn-outline hero-secondary" href="#funcionalidades-interactivas">
                Conocer más
              </a>
            </div>
          </div>

          <div className="hero-visual" role="img" aria-label="Vista previa del dashboard de Verdia en computadora y teléfono">
            <div className="hero-device-art" />
          </div>
        </section>

        <section className="features" aria-label="Resumen de funcionalidades de Verdia">
          <Feature icon={WalletCards} title="Control de gastos" />
          <Feature icon={CircleDollarSign} title="Metas de ahorro" />
          <Feature icon={CreditCard} title="Tarjetas" />
          <Feature icon={ReceiptText} title="Pagos de servicios" />
          <Feature icon={Mail} title="Automatización con tu correo" />
        </section>

      </main>

      <FeatureExplorer />
      <SecuritySection />
      <HelpSection />
      <footer className="landing-footer">
        <span>Verdia · Tus finanzas, más simples</span>
        <Link to="/privacidad">Aviso de privacidad</Link>
        <button type="button" onClick={() => setTermsOpen(true)}>Términos y condiciones</button>
      </footer>
      <button
        className="landing-theme-toggle"
        type="button"
        onClick={toggleTheme}
        aria-label={`Activar modo ${theme === 'dark' ? 'claro' : 'oscuro'}`}
        aria-pressed={theme === 'dark'}
      >
        {theme === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
        <span>Modo {theme === 'dark' ? 'claro' : 'oscuro'}</span>
      </button>
      {termsOpen && <TermsModal onClose={() => setTermsOpen(false)} />}
    </div>
  );
}

function Feature({ icon: Icon, title }) {
  return (
    <div className="feature">
      <div className="feature-icon"><Icon size={25} strokeWidth={1.8} /></div>
      <span>{title}</span>
    </div>
  );
}
