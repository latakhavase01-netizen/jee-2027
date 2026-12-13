import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';
import {
  applyAppIdentityToDocument,
  detectUrlAppIdentity,
  requestPersistentBrowserStorage,
} from './lib/appIdentity';

// Apply individual Riman / Annu / Shared PWA identity before first paint
applyAppIdentityToDocument(detectUrlAppIdentity());
void requestPersistentBrowserStorage();

// Register Service Worker with autoUpdate + expose update hook for 4:00 AM IST scheduler
let swRegRef: ServiceWorkerRegistration | undefined;
const triggerUpdateSW = registerSW({
  immediate: true,
  onRegisteredSW(_swUrl, r) {
    swRegRef = r;
  },
});

declare global {
  interface Window {
    __jeeCheckForAppUpdate?: () => Promise<boolean>;
  }
}

window.__jeeCheckForAppUpdate = async () => {
  try {
    if (swRegRef) {
      await swRegRef.update();
    } else if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) await reg.update();
    }
    await triggerUpdateSW(true);
    return true;
  } catch {
    return false;
  }
};

createRoot(document.getElementById('root')!).render(<App />);
