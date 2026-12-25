import type { Place } from '@atlas/shared';
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Flag } from './flags.ts';

interface AtlasDb extends DBSchema {
  flags: { key: string; value: Flag };
  places: { key: string; value: Place };
}

let connection: Promise<IDBPDatabase<AtlasDb>> | null = null;

/** Base locale : statuts et notes de l'utilisateur, fiches déjà ouvertes. */
export function localDb(): Promise<IDBPDatabase<AtlasDb>> {
  connection ??= openDB<AtlasDb>('atlas', 1, {
    upgrade(db) {
      db.createObjectStore('flags', { keyPath: 'place_id' });
      db.createObjectStore('places', { keyPath: 'id' });
    },
  });
  return connection;
}
