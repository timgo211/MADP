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
  /** Déplacement demandé à la carte. `key` change à chaque demande, même vers le même endroit. */
  target: (Camera & { key: number }) | null;
  /** Points à faire tenir à l'écran. */
  frame: { points: [lng: number, lat: number][]; key: number } | null;
  setTab: (tab: Tab) => void;
  select: (id: string | null) => void;
  setFiltersOpen: (open: boolean) => void;
  setSearchOpen: (open: boolean) => void;
  flyTo: (camera: Camera) => void;
  showAll: (points: [lng: number, lat: number][]) => void;
}

export const useUi = create<UiState>((set) => ({
  tab: 'map',
  selectedId: null,
  filtersOpen: false,
  searchOpen: false,
  target: null,
  frame: null,
  setTab: (tab) => set({ tab }),
  select: (selectedId) => set({ selectedId }),
  setFiltersOpen: (filtersOpen) => set({ filtersOpen }),
  setSearchOpen: (searchOpen) => set({ searchOpen }),
  flyTo: (camera) => set(({ target }) => ({ target: { ...camera, key: (target?.key ?? 0) + 1 } })),
  showAll: (points) => set(({ frame }) => ({ frame: { points, key: (frame?.key ?? 0) + 1 } })),
}));
