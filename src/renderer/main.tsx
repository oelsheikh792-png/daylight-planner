import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles/index.css';
import { installWebDemoAdapterIfNeeded } from './webAdapter';
import { App } from './App';

installWebDemoAdapterIfNeeded();

// Register lightweight offline PWA service worker when served over HTTPS/localhost (not file:// Electron)
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
