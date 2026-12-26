import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, expect, it, vi } from 'vitest';

const values = vi.hoisted(() => {
  const map = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (key: string) => map.get(key) ?? null, setItem: (key: string, value: string) => void map.set(key, value) });
  return map;
});
beforeEach(() => {
  values.clear();
  vi.resetModules();
});

it('éteint au départ, le relief garde son réglage après un rechargement', async () => {
  const { useSettings } = await import('./store.ts');
  expect(useSettings.getState().settings.relief).toBe(false);
  useSettings.getState().change({ relief: true });
  vi.resetModules();
  expect((await import('./store.ts')).useSettings.getState().settings.relief).toBe(true);
});

it.each([true, false])('le bouton Relief montre le réglage : %s', async (relief) => {
  values.set('atlas-reglages', JSON.stringify({ theme: 'dark', relief }));
  const { SettingsSection } = await import('./SettingsSection.tsx');
  expect(renderToStaticMarkup(<SettingsSection />)).toContain(`role="switch" aria-checked="${relief}"`);
});
