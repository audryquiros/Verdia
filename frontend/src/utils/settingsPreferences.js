export const SETTINGS_STORAGE_KEY = 'verdia_settings_preferences';

export const DEFAULT_SETTINGS = Object.freeze({
  theme: 'light',
  fireflies: true,
  textSize: 'medium',
  highContrast: false,
  colorVision: 'normal',
  language: 'es',
  primaryCurrency: 'CRC',
});

export function readSettingsPreferences(storage = globalThis.localStorage) {
  try {
    const saved = JSON.parse(storage?.getItem(SETTINGS_STORAGE_KEY) || '{}');
    return { ...DEFAULT_SETTINGS, ...(saved && typeof saved === 'object' ? saved : {}) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function applySettingsPreferences(preferences, root = globalThis.document?.documentElement) {
  if (!root) return;
  const safe = { ...DEFAULT_SETTINGS, ...preferences };
  root.dataset.theme = safe.theme === 'dark' ? 'dark' : 'light';
  root.dataset.fireflies = String(Boolean(safe.fireflies));
  root.dataset.textSize = ['small', 'medium', 'large'].includes(safe.textSize) ? safe.textSize : 'medium';
  root.dataset.highContrast = String(Boolean(safe.highContrast));
  root.dataset.colorVision = ['normal', 'protanopia', 'deuteranopia', 'tritanopia'].includes(safe.colorVision)
    ? safe.colorVision
    : 'normal';
}

export function initializeSettingsPreferences() {
  const preferences = readSettingsPreferences();
  applySettingsPreferences(preferences);
  return preferences;
}

export function saveSettingsPreferences(preferences, storage = globalThis.localStorage) {
  try {
    storage?.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(preferences));
    applySettingsPreferences(preferences);
    globalThis.window?.dispatchEvent(new Event('verdia:preferences-updated'));
    return true;
  } catch {
    return false;
  }
}
