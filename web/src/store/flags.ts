import { create } from 'zustand';
import { localDb } from './db.ts';

export type VisitStatus = 'visited' | 'to_visit';

/** Mêmes champs que la table user_flags du serveur, pour une synchronisation future. */
export interface Flag {
  place_id: string;
  status: VisitStatus | null;
  is_favorite: boolean;
  rating: number | null;
  note: string;
  updated_at: string;
}

type FlagPatch = Partial<Omit<Flag, 'place_id' | 'updated_at'>>;

interface FlagsState {
  flags: Readonly<Record<string, Flag>>;
  /** Vrai si le navigateur refuse d'enregistrer (navigation privée, stockage plein). */
  failed: boolean;
  load: () => Promise<void>;
  update: (placeId: string, patch: FlagPatch) => Promise<void>;
  /** Écrit des annotations venues d'une sauvegarde, avec leur date d'origine. */
  restore: (flags: readonly Flag[]) => Promise<void>;
}

export const emptyFlag = (place_id: string): Flag => ({ place_id, status: null, is_favorite: false, rating: null, note: '', updated_at: '' });

export const isEmpty = (flag: Flag): boolean => !flag.status && !flag.is_favorite && !flag.rating && flag.note.trim() === '';

export const useFlags = create<FlagsState>((set, get) => ({
  flags: {},
  failed: false,
  load: async () => {
    try {
      const stored = await (await localDb()).getAll('flags');
      // Une modification faite pendant la lecture reste prioritaire.
      set(({ flags }) => ({ flags: { ...Object.fromEntries(stored.map((flag) => [flag.place_id, flag])), ...flags } }));
    } catch (error) {
      console.error(error);
      set({ failed: true });
    }
  },
  restore: async (incoming) => {
    const transaction = (await localDb()).transaction('flags', 'readwrite');
    await Promise.all([...incoming.map((flag) => transaction.store.put(flag)), transaction.done]);
    set(({ flags }) => ({ flags: { ...flags, ...Object.fromEntries(incoming.map((flag) => [flag.place_id, flag])) } }));
  },
  update: async (placeId, patch) => {
    const flag: Flag = { ...(get().flags[placeId] ?? emptyFlag(placeId)), ...patch, updated_at: new Date().toISOString() };
    set(({ flags }) => ({ flags: { ...flags, [placeId]: flag } }));
    try {
      const db = await localDb();
      if (isEmpty(flag)) await db.delete('flags', placeId);
      else {
        await db.put('flags', flag);
        // Demande au navigateur de ne pas effacer les notes quand la place manque.
        void navigator.storage?.persist?.();
      }
      set({ failed: false });
    } catch (error) {
      console.error(error);
      set({ failed: true });
    }
  },
}));
