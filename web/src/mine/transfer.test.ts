import 'fake-indexeddb/auto';
import { beforeEach, expect, it, vi } from 'vitest';
import type { Itinerary } from '../itineraries/types.ts';

vi.hoisted(() => {
  const values = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    clear: () => values.clear(),
  });
});

const { useFlags } = await import('../store/flags.ts');
const { useItineraries } = await import('../itineraries/store.ts');
const { useSettings, DEFAULT_SETTINGS } = await import('../settings/store.ts');
const { localDb } = await import('../store/db.ts');
const { currentBackup, restoreBackup } = await import('./transfer.ts');

const itinerary: Itinerary = {
  id: 'i1', name: 'Bretagne', planned_on: '2027-05-14', stops: ['Q1', 'Q2'], distance_m: 1000, duration_s: 60,
  geometry: [[-3, 47.5], [-1.5, 48.6]], routing: 'osrm', created_at: '2026-12-25T10:00:00.000Z', updated_at: '2026-12-25T10:00:00.000Z',
};

/** Ce qui est vraiment enregistré, pas seulement ce qui est affiché. */
const onDisk = async () => {
  const db = await localDb();
  return { flags: await db.getAll('flags'), itineraries: await db.getAll('itineraries'), settings: JSON.parse(localStorage.getItem('atlas-reglages') ?? 'null') as unknown };
};

/** Un appareil neuf. */
const wipe = async () => {
  const db = await localDb();
  await Promise.all([db.clear('flags'), db.clear('itineraries')]);
  localStorage.clear();
  useFlags.setState({ flags: {} });
  useItineraries.setState({ itineraries: {} });
  useSettings.setState({ settings: DEFAULT_SETTINGS });
};

beforeEach(wipe);

it("rend exactement l'état exporté : statuts, favoris, avis, étoiles, itinéraires et réglages", async () => {
  await useFlags.getState().update('Q1', { status: 'visited', rating: 5, note: 'Superbe « vue » \n à midi 🌄' });
  await useFlags.getState().update('Q2', { status: 'to_visit', is_favorite: true });
  await useItineraries.getState().restore([itinerary]);
  useSettings.getState().change({ theme: 'dark', gps: 'waze', radius: 50, corridor: 30, sort: 'rating' });
  const before = await onDisk();
  const file = JSON.stringify(currentBackup());

  await wipe();
  expect((await onDisk()).flags).toEqual([]);
  expect(await restoreBackup(file)).toEqual({ flags: 2, itineraries: 1, settings: true });

  expect(await onDisk()).toEqual(before);
  expect(before.flags).toHaveLength(2);
  expect(currentBackup(new Date(0))).toEqual({ ...JSON.parse(file), exported_at: new Date(0).toISOString() });
});
it('relit une sauvegarde de la première version, sans toucher aux réglages', async () => {
  useSettings.getState().change({ theme: 'dark' });
  const { settings: _settings, ...old } = currentBackup();
  await restoreBackup(JSON.stringify({ ...old, version: 1, itineraries: [itinerary] }));
  expect(useSettings.getState().settings.theme).toBe('dark');
  expect((await onDisk()).itineraries).toEqual([itinerary]);
});
