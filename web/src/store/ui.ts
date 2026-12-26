import { create } from 'zustand';

export interface Camera {
  lat: number;
  lng: number;
  zoom: number;
}
export type Tab = 'map' | 'itineraries' | 'mine';

interface UiState {
  tab: Tab;
  selectedId: string | null;
  filtersOpen: boolean;
  searchOpen: boolean;
  /** Liste des lieux à la place de la carte sur téléphone, des filtres sur ordinateur. */
  listOpen: boolean;
  /** Déplacement demandé à la carte. `key` change à chaque demande, même vers le même endroit. */
  target: (Camera & { key: number }) | null;
  /** Points à faire tenir à l'écran. */
  frame: { points: [lng: number, lat: number][]; key: number } | null;
  /** Centre de la carte, pour savoir quel territoire est affiché. */
  center: { lat: number; lng: number };
  setCenter: (center: { lat: number; lng: number }) => void;
  setTab: (tab: Tab) => void;
  select: (id: string | null) => void;
  setFiltersOpen: (open: boolean) => void;
  setListOpen: (open: boolean) => void;
  setSearchOpen: (open: boolean) => void;
  flyTo: (camera: Camera) => void;
  showAll: (points: [lng: number, lat: number][]) => void;
}

export const useUi = create<UiState>((set) => ({
  tab: 'map',
  selectedId: null,
  filtersOpen: false,
  searchOpen: false,
  listOpen: false,
  target: null,
  frame: null,
  center: { lat: 46.6, lng: 2.4 },
  setCenter: ({ lat, lng }) => set({ center: { lat, lng } }),
  setTab: (tab) => set({ tab }),
  select: (selectedId) => set({ selectedId }),
  setFiltersOpen: (filtersOpen) => set({ filtersOpen }),
  setListOpen: (listOpen) => set({ listOpen }),
  setSearchOpen: (searchOpen) => set({ searchOpen }),
  flyTo: (camera) => set(({ target }) => ({ target: { ...camera, key: (target?.key ?? 0) + 1 } })),
  showAll: (points) => set(({ frame }) => ({ frame: { points, key: (frame?.key ?? 0) + 1 } })),
}));
