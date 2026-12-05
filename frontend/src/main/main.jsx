import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from '../app/App.jsx';
import '../styles/global.css';
import '../styles/actionButtons.css';
import { initializeSettingsPreferences } from '../utils/settingsPreferences.js';

// Restore the user's appearance and accessibility preferences before first paint.
initializeSettingsPreferences();

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);
