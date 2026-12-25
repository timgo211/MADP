import type { Place } from '@atlas/shared';
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Itinerary } from '../itineraries/types.ts';
import type { Flag } from './flags.ts';

interface AtlasDb extends DBSchema {
  flags: { key: string; value: Flag };
  places: { key: string; value: Place };
  itineraries: { key: string; value: Itinerary };
}

let connection: Promise<IDBPDatabase<AtlasDb>> | null = null;

/** Base locale : statuts, notes et itinéraires de l'utilisateur, fiches déjà ouvertes. */
export function localDb(): Promise<IDBPDatabase<AtlasDb>> {
  connection ??= openDB<AtlasDb>('atlas', 1, {
    upgrade(db) {
      db.createObjectStore('flags', { keyPath: 'place_id' });
      db.createObjectStore('places', { keyPath: 'id' });
      db.createObjectStore('itineraries', { keyPath: 'id' });
    },
  });
  return connection;
}
