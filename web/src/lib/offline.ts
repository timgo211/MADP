import { useSyncExternalStore } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { fetchDepartments, fetchPlaces, fetchRegions, geoUrl } from './api.ts';

/** À la première visite, la carte se charge avant l'installation du service worker : on repasse par lui pour tout garder. */
async function keepAtlas(): Promise<void> {
  await navigator.serviceWorker.ready;
  // Fond de carte et photos déjà affichés pendant cette première visite.
  const seen = performance.getEntriesByType('resource').map(({ name }) => name).filter((url) => /\/\d+\/\d+\/\d+\.png$|upload\.wikimedia\.org/.test(url));
  void Promise.allSettled(seen.map((url) => fetch(url)));
  await Promise.all([fetchPlaces(), fetchRegions(), fetchDepartments(), ...(['regions-current', 'regions-legacy', 'departments', 'outside'] as const).map((layer) => fetch(geoUrl(layer)))]);
}

export function installOffline(): void {
  registerSW({
    immediate: true,
    onOfflineReady: () => void keepAtlas().catch((error: unknown) => console.warn('Copie hors-ligne incomplète', error)),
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
