import { useSyncExternalStore } from 'react';

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      const media = window.matchMedia(query);
      media.addEventListener('change', notify);
      return () => media.removeEventListener('change', notify);
    },
    () => window.matchMedia(query).matches,
  );
}

/** À partir de cette largeur, les panneaux passent sur les côtés. */
export const useIsDesktop = (): boolean => useMediaQuery('(min-width: 900px)');
