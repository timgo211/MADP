import { registerSW } from 'virtual:pwa-register';
import { create } from 'zustand';
import { keepSeen } from './offline.ts';

const HOUR = 3_600_000;

interface UpdatesState {
  /** Vrai quand une nouvelle version est téléchargée et attend son tour. */
  waiting: boolean;
  /** L'active, puis recharge la page. */
  apply: () => void;
  postpone: () => void;
}

export const useUpdates = create<UpdatesState>((set) => ({
  waiting: false,
  apply: () => undefined,
  postpone: () => set({ waiting: false }),
}));

export function installOffline(): void {
  const update = registerSW({
    immediate: true,
    onOfflineReady: () => void keepSeen(),
    onNeedRefresh: () => useUpdates.setState({ waiting: true }),
    onRegisteredSW: (_url, registration) => {
      // Une application installée reste ouverte des jours : on revérifie quand elle revient à l'écran.
      let checked = Date.now();
      document.addEventListener('visibilitychange', () => {
        if (!registration || document.visibilityState !== 'visible' || Date.now() - checked < HOUR) return;
        checked = Date.now();
        registration.update().catch(() => undefined); // hors ligne : ce sera pour la prochaine fois
      });
    },
  });
  useUpdates.setState({ apply: () => void update(true) });
}
