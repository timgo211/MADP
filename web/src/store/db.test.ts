import 'fake-indexeddb/auto';
import { openDB } from 'idb';
import { expect, it } from 'vitest';
import { localDb } from './db.ts';

it('ajoute les photos à une base existante sans toucher aux notes ni aux itinéraires', async () => {
  const note = { place_id: 'Q1', status: 'visited', is_favorite: true, rating: 4, note: 'Superbe', updated_at: '2026-12-25T10:00:00.000Z' };
  const old = await openDB('atlas', 1, {
    upgrade(db) {
      db.createObjectStore('flags', { keyPath: 'place_id' });
      db.createObjectStore('itineraries', { keyPath: 'id' });
    },
  });
  await old.put('flags', note);
  await old.put('itineraries', { id: 'i1', name: 'Bretagne' });
  old.close();

  const db = await localDb();
  expect(await db.getAll('flags')).toEqual([note]);
  expect(await db.getAll('itineraries')).toEqual([{ id: 'i1', name: 'Bretagne' }]);
  expect(await db.getAll('photos')).toEqual([]);
});
