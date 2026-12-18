import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Clear any legacy PWA service workers & cached bundles from earlier sessions
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then(async (registrations) => {
      if (registrations.length === 0) return;
      await Promise.all(registrations.map((reg) => reg.unregister()));
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      }
      if (!sessionStorage.getItem('sw_purged_once')) {
        sessionStorage.setItem('sw_purged_once', '1');
        window.location.reload();
      }
    })
    .catch(() => {
      // Ignore cleanup errors in restricted iframes
    });
}

createRoot(document.getElementById('root')!).render(<App />);
