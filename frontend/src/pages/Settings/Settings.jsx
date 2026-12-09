import { useEffect, useRef, useState } from 'react';
import {
  SlidersHorizontal, Palette, Accessibility, Check, Sun, Moon, Type,
  Contrast, Eye, Info, Globe2, Wallet, Sparkles,
} from 'lucide-react';
import PageHeader from '../../components/PageHeader/PageHeader.jsx';
import CustomSelect from '../../components/CustomSelect/CustomSelect.jsx';
import './Settings.css';
import { readSettingsPreferences, saveSettingsPreferences } from '../../utils/settingsPreferences.js';
import { getAccountPreferences, updateAccountPreferences } from '../../services/auth.js';

const tabs = [
  { id: 'general', label: 'General', description: 'Configura tus preferencias regionales.', icon: SlidersHorizontal },
  { id: 'appearance', label: 'Apariencia', description: 'Personaliza la apariencia y lectura de Verdia.', icon: Palette },
  { id: 'accessibility', label: 'Accesibilidad', description: 'Ajusta el contraste y la percepción de color.', icon: Accessibility },
];

export default function Settings() {
  const [activeTab, setActiveTab] = useState('general');
  const [preferences, setPreferences] = useState(readSettingsPreferences);
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);
  const [saveStatus, setSaveStatus] = useState('Cargando tus preferencias…');
  const saveTimer = useRef(null);

  useEffect(() => {
    let active = true;
    getAccountPreferences().then(async ({ preferences: stored, initialized }) => {
      if (!active) return;
      const next = initialized ? { ...readSettingsPreferences(), ...stored } : readSettingsPreferences();
      if (!initialized) await updateAccountPreferences(next);
      if (!active) return;
      saveSettingsPreferences(next);
      setPreferences(next);
      setPreferencesLoaded(true);
      setSaveStatus('Preferencias guardadas en tu cuenta.');
    }).catch((error) => {
      if (!active) return;
      setPreferencesLoaded(true);
      setSaveStatus(error.message || 'No se pudieron cargar tus preferencias.');
    });
    return () => { active = false; window.clearTimeout(saveTimer.current); };
  }, []);

  useEffect(() => {
    if (!preferencesLoaded) return undefined;
    saveSettingsPreferences(preferences);
    setSaveStatus('Guardando cambios…');
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      updateAccountPreferences(preferences)
        .then(() => setSaveStatus('Preferencias guardadas en tu cuenta.'))
        .catch((error) => setSaveStatus(error.message || 'No se pudieron guardar tus preferencias.'));
    }, 300);
    return () => window.clearTimeout(saveTimer.current);
  }, [preferences, preferencesLoaded]);

  const update = (key, value) => setPreferences((current) => ({ ...current, [key]: value }));
  const active = tabs.find((tab) => tab.id === activeTab) || tabs[0];
  const ActiveIcon = active.icon;

  return (
    <div className="settings-page">
      <PageHeader />
      <main className="settings-content">
        <section className={`settings-panel settings-panel-${activeTab}`}>
          <header className="settings-panel-heading">
            <span className="settings-heading-icon"><ActiveIcon size={21} /></span>
            <div><h2>{active.label}</h2><p>{active.description}</p></div>
          </header>

          {activeTab === 'general' && (
            <div className="settings-section-content">
              <div className="settings-section-title">
                <h3>Preferencias regionales</h3>
                <p>Define las referencias generales de tu experiencia.</p>
              </div>
              <div className="settings-preference-grid">
                <article className="settings-preference-card">
                  <span className="settings-preference-icon"><Globe2 size={20} /></span>
                  <div className="settings-preference-copy">
                    <strong>Idioma de la interfaz</strong>
                    <p>Idioma disponible actualmente.</p>
                  </div>
                  <span className="settings-current-value" aria-label="Idioma actual: Español">
                    Español <span>Actual</span>
                  </span>
                </article>
                <article className="settings-preference-card">
                  <span className="settings-preference-icon"><Wallet size={20} /></span>
                  <div className="settings-preference-copy">
                    <strong>Moneda principal</strong>
                    <p>Preferencia guardada para la cuenta. No convierte saldos ni modifica movimientos históricos.</p>
                  </div>
                  <div className="settings-currency-select">
                    <CustomSelect
                      value={preferences.primaryCurrency}
                      onChange={(value) => update('primaryCurrency', value)}
                      ariaLabel="Moneda principal"
                      options={[
                        { value: 'CRC', label: 'CRC · Colones' },
                        { value: 'USD', label: 'USD · Dólares' },
                      ]}
                    />
                  </div>
                </article>
              </div>
              <div className="settings-info-row">
                <span className="settings-info-icon"><Info size={19} /></span>
                <div><strong>Tus datos conservan su moneda original</strong><p>Tu moneda principal se guarda en tu cuenta, pero todavía no cambia la moneda mostrada en los demás módulos ni convierte cuentas, movimientos o valores históricos.</p></div>
              </div>
            </div>
          )}

          {activeTab === 'appearance' && (
            <div className="settings-section-content">
              <div className="settings-section-title">
                <h3>Tema de la aplicación</h3>
                <p>Selecciona el aspecto general de Verdia.</p>
              </div>
              <div className="settings-choice-grid settings-theme-grid">
                <button type="button" className={`settings-choice-card ${preferences.theme === 'light' ? 'selected' : ''}`} onClick={() => update('theme', 'light')} aria-pressed={preferences.theme === 'light'}>
                  <span className="settings-theme-preview settings-theme-preview-light"><i/><b/><em/></span>
                  <span className="settings-choice-copy"><strong><Sun size={16}/> Claro</strong><small>La apariencia clara de Verdia.</small></span>
                  {preferences.theme === 'light' && <Check className="settings-choice-check" size={18}/>}
                </button>
                <button type="button" className={`settings-choice-card ${preferences.theme === 'dark' ? 'selected' : ''}`} onClick={() => update('theme', 'dark')} aria-pressed={preferences.theme === 'dark'}>
                  <span className="settings-theme-preview settings-theme-preview-dark"><i/><b/><em/></span>
                  <span className="settings-choice-copy"><strong><Moon size={16}/> Oscuro</strong><small>Superficies oscuras para ambientes con poca luz.</small></span>
                  {preferences.theme === 'dark' && <Check className="settings-choice-check" size={18}/>}
                </button>
              </div>
              <div className="settings-accessibility-row settings-fireflies-row">
                <span className="settings-preference-icon"><Sparkles size={20}/></span>
                <span className="settings-accessibility-copy"><strong>Luciérnagas de fondo</strong><small>Activa o apaga la animación del fondo y del sidebar.</small></span>
                <label className="settings-switch"><input type="checkbox" checked={preferences.fireflies} onChange={(event) => update('fireflies', event.target.checked)} aria-label="Mostrar luciérnagas de fondo" /><span/></label>
              </div>
              <div className="settings-section-title settings-subsection-title">
                <h3>Tamaño del texto</h3>
                <p>Ajusta el tamaño de lectura de toda la aplicación.</p>
              </div>
              <div className="settings-choice-grid settings-text-grid">
                {[
                  { id: 'small', label: 'Pequeño', sample: 'Aa' },
                  { id: 'medium', label: 'Mediano', sample: 'Aa' },
                  { id: 'large', label: 'Grande', sample: 'Aa' },
                ].map((option) => (
                  <button key={option.id} type="button" className={`settings-text-choice ${preferences.textSize === option.id ? 'selected' : ''}`} onClick={() => update('textSize', option.id)} aria-pressed={preferences.textSize === option.id}>
                    <span className={`settings-text-sample settings-text-${option.id}`}>{option.sample}</span>
                    <strong>{option.label}</strong>
                    {preferences.textSize === option.id && <Check size={17}/>}
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'accessibility' && (
            <div className="settings-section-content">
              <div className="settings-accessibility-row">
                <span className="settings-preference-icon"><Contrast size={20}/></span>
                <span className="settings-accessibility-copy"><strong>Mayor contraste</strong><small>Aumenta el contraste entre textos, superficies y bordes.</small></span>
                <label className="settings-switch"><input type="checkbox" checked={preferences.highContrast} onChange={(event) => update('highContrast', event.target.checked)} /><span/></label>
              </div>
              <div className="settings-section-title settings-subsection-title">
                <h3>Adaptación para daltonismo</h3>
                <p>Adapta los colores de importes, estados, categorías y gráficos para distinguir mejor la información.</p>
              </div>
              <div className="settings-choice-grid settings-color-grid">
                {[
                  { id: 'normal', label: 'Normal', colors: ['#D96845','#D49A24','#7658C7'], description: 'Colores originales de Verdia.' },
                  { id: 'protanopia', label: 'Protanopia', colors: ['#006BA6','#B64F00','#007A5E'], description: 'Contraste azul y naranja para señales financieras.' },
                  { id: 'deuteranopia', label: 'Deuteranopia', colors: ['#2456A4','#A95C00','#087F79'], description: 'Contraste azul y ámbar para señales financieras.' },
                  { id: 'tritanopia', label: 'Tritanopia', colors: ['#00765A','#B0445A','#73519A'], description: 'Evita depender de azul y amarillo.' },
                ].map((option) => (
                  <button key={option.id} type="button" className={`settings-color-choice ${preferences.colorVision === option.id ? 'selected' : ''}`} onClick={() => update('colorVision', option.id)} aria-pressed={preferences.colorVision === option.id}>
                    <span className="settings-color-swatches">{option.colors.map((color) => <i key={color} style={{ backgroundColor: color }}/>)}</span>
                    <span><strong>{option.label}</strong><small>{option.description}</small></span>
                    {preferences.colorVision === option.id && <Check size={17}/>}
                  </button>
                ))}
              </div>
              <p className="settings-feature-note"><Eye size={15}/> Las preferencias se guardan automáticamente en tu cuenta y se aplican en este dispositivo.</p>
            </div>
          )}
          <span className="settings-saved-note" role="status">{preferencesLoaded ? saveStatus : 'Cargando tus preferencias…'}</span>
        </section>
      </main>

      <nav className="settings-rail" aria-label="Secciones de configuración">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" className={`settings-rail-tab ${activeTab === id ? 'active' : ''}`} onClick={() => setActiveTab(id)} aria-label={label} aria-current={activeTab === id ? 'page' : undefined}>
            <span className="settings-rail-icon"><Icon size={20}/></span>
            <span className="settings-rail-label">{label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
