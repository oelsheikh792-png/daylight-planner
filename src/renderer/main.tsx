import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles/index.css';
import { installWebDemoAdapterIfNeeded } from './webAdapter';
import { App } from './App';

installWebDemoAdapterIfNeeded();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
