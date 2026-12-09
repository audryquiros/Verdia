import { useEffect, useRef, useState } from 'react';
import { Accessibility, Check, Contrast, Eye, Moon, Palette, Sun } from 'lucide-react';
import { getAccountPreferences, updateAccountPreferences } from '../../services/auth.js';
import { readSettingsPreferences, saveSettingsPreferences } from '../../utils/settingsPreferences.js';
import '../Settings/Settings.css';

const tabs = [
  { id: 'appearance', label: 'Apariencia', description: 'Personaliza la apariencia y lectura del CRM.', icon: Palette },
  { id: 'accessibility', label: 'Accesibilidad', description: 'Ajusta el contraste y la percepción de color.', icon: Accessibility },
];

export default function AdminSettings() {
  const [activeTab, setActiveTab] = useState('appearance');
  const [preferences, setPreferences] = useState(readSettingsPreferences);
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);
  const [saveStatus, setSaveStatus] = useState('Cargando preferencias…');
  const saveTimer = useRef(null);

  useEffect(() => {
    let active = true;
    getAccountPreferences().then(async ({ preferences: stored, initialized }) => {
      if (!active) return;
      const next = initialized ? stored : readSettingsPreferences();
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

  return <div className="settings-page">
    <main className="settings-content">
      <section className={`settings-panel settings-panel-${activeTab}`}>
        <header className="settings-panel-heading">
          <span className="settings-heading-icon"><ActiveIcon size={21}/></span>
          <div><h2>{active.label}</h2><p>{active.description}</p></div>
        </header>

        {activeTab === 'appearance' && <div className="settings-section-content">
          <div className="settings-section-title">
            <h3>Tema del CRM</h3>
            <p>Selecciona el aspecto general de las herramientas administrativas.</p>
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

          <div className="settings-section-title settings-subsection-title">
            <h3>Tamaño del texto</h3>
            <p>Ajusta el tamaño de lectura de toda la interfaz administrativa.</p>
          </div>
          <div className="settings-choice-grid settings-text-grid">
            {[
              { id: 'small', label: 'Pequeño', sample: 'Aa' },
              { id: 'medium', label: 'Mediano', sample: 'Aa' },
              { id: 'large', label: 'Grande', sample: 'Aa' },
            ].map((option) => <button key={option.id} type="button" className={`settings-text-choice ${preferences.textSize === option.id ? 'selected' : ''}`} onClick={() => update('textSize', option.id)} aria-pressed={preferences.textSize === option.id}>
              <span className={`settings-text-sample settings-text-${option.id}`}>{option.sample}</span><strong>{option.label}</strong>
              {preferences.textSize === option.id && <Check size={17}/>}
            </button>)}
          </div>
        </div>}

        {activeTab === 'accessibility' && <div className="settings-section-content">
          <div className="settings-accessibility-row">
            <span className="settings-preference-icon"><Contrast size={20}/></span>
            <span className="settings-accessibility-copy"><strong>Mayor contraste</strong><small>Aumenta el contraste entre textos, superficies y bordes del CRM.</small></span>
            <label className="settings-switch" aria-label="Mayor contraste"><input type="checkbox" checked={Boolean(preferences.highContrast)} onChange={(event) => update('highContrast', event.target.checked)}/><span/></label>
          </div>
          <div className="settings-section-title settings-subsection-title">
            <h3>Adaptación para daltonismo</h3>
            <p>Ayuda a distinguir estados, categorías e indicadores visuales del CRM.</p>
          </div>
          <div className="settings-choice-grid settings-color-grid">
            {[
              { id: 'normal', label: 'Estándar', colors: ['#D96845','#D49A24','#7658C7'], description: 'Colores habituales de la interfaz.' },
              { id: 'protanopia', label: 'Protanopia', colors: ['#006BA6','#B64F00','#007A5E'], description: 'Aumenta la diferencia entre tonos rojos y verdes.' },
              { id: 'deuteranopia', label: 'Deuteranopia', colors: ['#2456A4','#A95C00','#087F79'], description: 'Refuerza el contraste entre colores de estado.' },
              { id: 'tritanopia', label: 'Tritanopia', colors: ['#00765A','#B0445A','#73519A'], description: 'Reduce la dependencia de azul y amarillo.' },
            ].map((option) => <button key={option.id} type="button" className={`settings-color-choice ${preferences.colorVision === option.id ? 'selected' : ''}`} onClick={() => update('colorVision', option.id)} aria-pressed={preferences.colorVision === option.id}>
              <span className="settings-color-swatches">{option.colors.map((color) => <i key={color} style={{ backgroundColor: color }}/>)}</span>
              <span><strong>{option.label}</strong><small>{option.description}</small></span>
              {preferences.colorVision === option.id && <Check size={17}/>}
            </button>)}
          </div>
          <p className="settings-feature-note"><Eye size={15}/> Los cambios se guardan automáticamente en tu cuenta y se aplican en este dispositivo.</p>
        </div>}

        <span className="settings-saved-note" role="status">{preferencesLoaded ? saveStatus : 'Cargando tus preferencias…'}</span>
      </section>
    </main>

    <nav className="settings-rail" aria-label="Secciones de configuración">
      {tabs.map(({ id, label, icon: Icon }) => <button key={id} type="button" className={`settings-rail-tab ${activeTab === id ? 'active' : ''}`} onClick={() => setActiveTab(id)} aria-label={label} aria-current={activeTab === id ? 'page' : undefined}>
        <span className="settings-rail-icon"><Icon size={20}/></span><span className="settings-rail-label">{label}</span>
      </button>)}
    </nav>
  </div>;
}
