import 'fake-indexeddb/auto';
import { strToU8, zipSync } from 'fflate';
import { beforeEach, expect, it, vi } from 'vitest';
import type { Itinerary } from '../itineraries/types.ts';
import type { Photo } from '../store/photos.ts';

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
const { toJson, toZip } = await import('./backup.ts');
const { currentBackup, restoreBackup } = await import('./transfer.ts');

const itinerary: Itinerary = {
  id: 'i1', name: 'Bretagne', planned_on: '2027-05-14', stops: ['Q1', 'Q2'], distance_m: 1000, duration_s: 60,
  geometry: [[-3, 47.5], [-1.5, 48.6]], routing: 'osrm', created_at: '2026-12-25T10:00:00.000Z', updated_at: '2026-12-25T10:00:00.000Z',
};

/** Deux images entièrement différentes, octets nuls et hauts compris. */
const image = (seed: number, size = 70_000) => new Blob([Uint8Array.from({ length: size }, (_, index) => (index * seed) % 256)], { type: 'image/jpeg' });
const photo = (id: string, place_id: string, seed: number): Photo => ({ id, place_id, blob: image(seed), width: 1280, height: 960, added_at: '2026-12-26T10:00:00.000Z' });

/** Deux Blob se valent toujours pour vitest : on compare leurs octets. */
const photosOf = (photos: Photo[]) => Promise.all(photos.map(async ({ blob, ...fields }) => ({ ...fields, type: blob.type, bytes: Buffer.from(await blob.arrayBuffer()).toString('hex') })));
const fileOf = (content: BlobPart) => new Blob([content]);

/** Ce qui est vraiment enregistré, pas seulement ce qui est affiché. */
const onDisk = async () => {
  const db = await localDb();
  return { flags: await db.getAll('flags'), itineraries: await db.getAll('itineraries'), photos: await photosOf(await db.getAll('photos')), settings: JSON.parse(localStorage.getItem('atlas-reglages') ?? 'null') as unknown };
};

/** Un appareil neuf. */
const wipe = async () => {
  const db = await localDb();
  await Promise.all([db.clear('flags'), db.clear('itineraries'), db.clear('photos')]);
  localStorage.clear();
  useFlags.setState({ flags: {} });
  useItineraries.setState({ itineraries: {} });
  useSettings.setState({ settings: DEFAULT_SETTINGS });
};

beforeEach(wipe);

it.each([['JSON', toJson], ['ZIP', toZip]])("rend exactement l'état exporté en %s : statuts, avis, visites, photos, itinéraires et réglages", async (_, write) => {
  await (await localDb()).put('photos', photo('p1', 'Q1', 7));
  await (await localDb()).put('photos', photo('p2', 'Q1', 13));
  await useFlags.getState().update('Q1', { status: 'visited', rating: 5, note: 'Superbe « vue » \n à midi 🌄', visited_on: '2026-07-14', companions: ['Léa', "L'équipe"], photos: ['p1', 'p2'] });
  await useFlags.getState().update('Q2', { status: 'to_visit', is_favorite: true });
  await useItineraries.getState().restore([itinerary]);
  useSettings.getState().change({ theme: 'dark', gps: 'waze', radius: 50, corridor: 30, sort: 'rating', relief: true });
  const before = await onDisk();
  const saved = await currentBackup(new Date(0));
  const file = fileOf(await write(saved));

  await wipe();
  expect((await onDisk()).photos).toEqual([]);
  expect(await restoreBackup(file)).toEqual({ flags: 2, itineraries: 1, photos: 2, settings: true });

  expect(await onDisk()).toEqual(before);
  expect(before.settings).toMatchObject({ relief: true });
  expect(before.photos).toHaveLength(2);
  expect(before.photos[0]?.bytes).not.toBe(before.photos[1]?.bytes);
  expect(await toJson(await currentBackup(new Date(0)))).toBe(await toJson(saved));
  // Importer deux fois ne change plus rien.
  expect(await restoreBackup(file)).toEqual({ flags: 0, itineraries: 0, photos: 0, settings: false });
});
it.each([1, 2])('relit une sauvegarde de la version %i, sans perdre ce que l\'appareil sait de plus', async (version) => {
  await (await localDb()).put('photos', photo('p1', 'Q1', 7));
  await useFlags.getState().update('Q1', { status: 'visited', companions: ['Léa'], photos: ['p1'] });
  useSettings.getState().change({ theme: 'dark' });
  const old = {
    format: 'atlas-des-pepites', version, exported_at: '2099-01-01T00:00:00.000Z', itineraries: [itinerary],
    user_flags: ['Q1', 'Q2'].map((place_id) => ({ place_id, status: 'visited', is_favorite: false, rating: 4, note: 'Avant', updated_at: '2099-01-01T00:00:00.000Z' })),
  };
  expect(await restoreBackup(fileOf(JSON.stringify(old)))).toEqual({ flags: 2, itineraries: 1, photos: 0, settings: false });
  const { flags, itineraries, photos } = await onDisk();
  expect(flags).toEqual([{ ...old.user_flags[0], companions: ['Léa'], photos: ['p1'] }, old.user_flags[1]]);
  expect(itineraries).toEqual([itinerary]);
  expect(photos).toHaveLength(1);
  expect(useSettings.getState().settings.theme).toBe('dark');
});
it("n'écrit rien si le ZIP est abîmé ou étranger", async () => {
  await expect(restoreBackup(fileOf('PK du texte'))).rejects.toThrow('abîmé');
  await expect(restoreBackup(fileOf(zipSync({ 'autre.txt': strToU8('bonjour') }) as Uint8Array<ArrayBuffer>))).rejects.toThrow("n'est pas une sauvegarde");
  expect((await onDisk()).flags).toEqual([]);
});
