import { create } from 'zustand';
import { fetchThumbs } from '../lib/catalogue.ts';
import { thumbnail } from '../places/links.ts';

interface ThumbsState {
  paths: Readonly<Record<string, string>>;
  load: () => Promise<void>;
}

/** Miniatures de la liste, lues à sa première ouverture. Sans elles, la liste reste utilisable. */
export const useThumbs = create<ThumbsState>((set, get) => ({
  paths: {},
  load: async () => {
    if (Object.keys(get().paths).length > 0) return;
    try {
      set({ paths: await fetchThumbs() });
    } catch (error) {
      console.error(error);
    }
  },
}));

export const thumbUrl = (path: string): string => thumbnail({ url: `https://upload.wikimedia.org/wikipedia/commons/${path}` }, 250);
