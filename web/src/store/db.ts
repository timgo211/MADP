import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { create } from 'zustand';
import type { Itinerary } from '../itineraries/types.ts';
import type { Flag } from './flags.ts';
import type { Photo } from './photos.ts';

interface AtlasDb extends DBSchema {
  flags: { key: string; value: Flag };
  itineraries: { key: string; value: Itinerary };
  photos: { key: string; value: Photo };
}

/** Vrai tant qu'un autre onglet, resté sur l'ancienne version, empêche d'ouvrir la base. */
export const useDbBlocked = create<{ blocked: boolean }>(() => ({ blocked: false }));

let connection: Promise<IDBPDatabase<AtlasDb>> | null = null;

/** Base locale : statuts, notes, photos et itinéraires de l'utilisateur. */
export function localDb(): Promise<IDBPDatabase<AtlasDb>> {
  connection ??= openDB<AtlasDb>('atlas', 2, {
    // Chaque étape ajoute sans toucher à l'existant : les notes d'avant restent telles quelles.
    upgrade(db, from) {
      if (from < 1) {
        db.createObjectStore('flags', { keyPath: 'place_id' });
        db.createObjectStore('itineraries', { keyPath: 'id' });
      }
      if (from < 2) db.createObjectStore('photos', { keyPath: 'id' });
    },
    blocked: () => useDbBlocked.setState({ blocked: true }),
    // Laisse la place à une version plus récente ouverte dans un autre onglet.
    blocking(_current, _next, event) {
      (event.target as IDBDatabase).close();
      connection = null;
    },
    terminated() {
      connection = null;
    },
  }).then((db) => {
    useDbBlocked.setState({ blocked: false });
    return db;
  });
  return connection;
}
