import { useSyncExternalStore } from 'react';
import { registerSW } from 'virtual:pwa-register';

/** Le catalogue est gardé dès l'installation. Restent les fonds de carte et photos affichés avant elle : on les redemande une fois. */
async function keepSeen(): Promise<void> {
  await navigator.serviceWorker.ready;
  const seen = performance.getEntriesByType('resource').map(({ name }) => name).filter((url) => /\/\d+\/\d+\/\d+\.png$|upload\.wikimedia\.org/.test(url));
  await Promise.allSettled(seen.map((url) => fetch(url)));
}

export function installOffline(): void {
  registerSW({
    immediate: true,
    onOfflineReady: () => void keepSeen(),
  });
}

export function useIsOnline(): boolean {
  return useSyncExternalStore(
    (notify) => {
      window.addEventListener('online', notify);
      window.addEventListener('offline', notify);
      return () => {
        window.removeEventListener('online', notify);
        window.removeEventListener('offline', notify);
      };
    },
    () => navigator.onLine,
  );
}
