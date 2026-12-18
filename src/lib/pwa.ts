import { registerSW } from 'virtual:pwa-register';
import { useStore } from '../store/useStore';

const OFFLINE_NOTICE_KEY = 'bharat-explorer:offlineReadyShown';

/** Registers the service worker. Updates apply automatically on the next load. */
export function setupPwa() {
  if (!('serviceWorker' in navigator)) return;
  registerSW({
    immediate: true,
    onOfflineReady() {
      if (localStorage.getItem(OFFLINE_NOTICE_KEY)) return;
      localStorage.setItem(OFFLINE_NOTICE_KEY, '1');
      useStore.getState().notify('info', 'Ready to use offline. Your map works without a connection now.');
    },
  });
}
