import './Logo.css';
import { useEffect, useState } from 'react';
import logo from '../../assets/brand/logos/logo.svg';
import darkLogo from '../../assets/landing/verdia-logo-color.svg';
import { readSettingsPreferences } from '../../utils/settingsPreferences.js';

export default function Logo({ light = false }) {
  const [theme, setTheme] = useState(() => readSettingsPreferences().theme);

  useEffect(() => {
    const syncTheme = () => setTheme(readSettingsPreferences().theme);
    window.addEventListener('verdia:preferences-updated', syncTheme);
    return () => window.removeEventListener('verdia:preferences-updated', syncTheme);
  }, []);

  const isDark = theme === 'dark';

  return (
    <img
      className={`brand-logo ${light && !isDark ? 'brand-logo-light' : ''}`}
      src={isDark ? darkLogo : logo}
      alt="Verdia"
    />
  );
}
