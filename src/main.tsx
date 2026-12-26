import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register service worker for offline lessons and smooth updates
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      window.dispatchEvent(
        new CustomEvent('buddy-pwa-update', {
          detail: {applyUpdate: () => updateSW(true)},
        })
      );
    },
    onOfflineReady() {
      // Cached offline lessons are ready silently
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);
