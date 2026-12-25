import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import './index.css';
import { installOffline } from './lib/offline.ts';

const root = document.getElementById('root');
if (!root) throw new Error('#root introuvable');
installOffline();
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
