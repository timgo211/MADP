import { useEffect } from 'react';
import { useMediaQuery } from '../lib/useMediaQuery.ts';
import { useSettings } from './store.ts';

/** Vrai si l'application s'affiche en sombre, par choix ou selon le système. */
export function useIsDark(): boolean {
  const theme = useSettings((state) => state.settings.theme);
  const system = useMediaQuery('(prefers-color-scheme: dark)');
  return theme === 'system' ? system : theme === 'dark';
}

/** Pose le thème sur la page. web/index.html fait de même avant le chargement, pour éviter un éclair blanc. */
export function useApplyTheme(): void {
  const isDark = useIsDark();
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDark ? '#1B1815' : '#F5EFE6');
  }, [isDark]);
}
