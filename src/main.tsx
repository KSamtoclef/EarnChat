import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AppConfigProvider } from './context/AppConfigContext';
import { AuthProvider } from './context/AuthContext';
import { loadNonCriticalTracking, trackEvent } from './services/analytics';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <AppConfigProvider><AuthProvider><App /></AuthProvider></AppConfigProvider>
    </BrowserRouter>
  </React.StrictMode>
);

loadNonCriticalTracking();
void trackEvent('app_loaded_v4');
