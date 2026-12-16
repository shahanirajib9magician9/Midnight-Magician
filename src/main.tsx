import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

async function recoverFromStaleBundle() {
  const storageKey = 'dyn_import_reload';
  const last = Number(sessionStorage.getItem(storageKey) || 0);
  if (Date.now() - last <= 5000) return;
  sessionStorage.setItem(storageKey, String(Date.now()));
  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((reg) => reg.unregister()));
    }
  } catch {
    // ignore cleanup errors
  }
  window.location.reload();
}

function isStaleChunkError(msg: string) {
  return (
    msg.includes('Failed to fetch dynamically imported module') ||
    msg.includes('Importing a module script failed') ||
    msg.includes('error loading dynamically imported module')
  );
}

// Handle stale Vite chunk errors across deployments/rebuilds
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  void recoverFromStaleBundle();
});

window.addEventListener('error', (event) => {
  const msg = event?.message || '';
  if (isStaleChunkError(msg)) {
    void recoverFromStaleBundle();
  }
});

window.addEventListener('unhandledrejection', (event) => {
  const reason = event?.reason;
  const msg =
    typeof reason === 'string'
      ? reason
      : reason && typeof reason.message === 'string'
      ? reason.message
      : '';
  if (isStaleChunkError(msg)) {
    event.preventDefault();
    void recoverFromStaleBundle();
  }
});

if (import.meta.env.DEV && 'serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((regs) => {
    regs.forEach((reg) => reg.unregister());
  });
}

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
