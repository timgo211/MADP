import type { CategoryCode, PlaceSummary } from '@atlas/shared';
import { useMemo } from 'react';
import { create } from 'zustand';
import { distance } from '../itineraries/routing.ts';
import type { Coordinates } from '../itineraries/types.ts';
import { useAtlas } from './atlas.ts';
import { useFlags, type Flag } from './flags.ts';

export type RegionScheme = 'current' | 'legacy';

/** « Autour de moi » : une position et un rayon en kilomètres. */
export interface Around {
  center: Coordinates;
  km: number;
}

export interface Filters {
  /** Vide = toutes les catégories. */
  categories: readonly CategoryCode[];
  scheme: RegionScheme;
  region: string | null;
  dept: string | null;
  /** Seulement les lieux ayant un nom en langue régionale. */
  localName: boolean;
  around: Around | null;
  /** « Visité avec » une personne, et « visité en » une année (AAAA) ou un mois (AAAA-MM). */
  companion: string | null;
  period: string | null;
}

interface FiltersState extends Filters {
  toggleCategory: (category: CategoryCode) => void;
  setScheme: (scheme: RegionScheme) => void;
  setRegion: (region: string | null) => void;
  setDept: (dept: string | null) => void;
  toggleLocalName: () => void;
  setAround: (around: Around | null) => void;
  setCompanion: (companion: string | null) => void;
  setPeriod: (period: string | null) => void;
  reset: () => void;
}

export const regionField = (scheme: RegionScheme): 'region_current' | 'region_legacy' =>
  scheme === 'current' ? 'region_current' : 'region_legacy';

export function matches(place: PlaceSummary, { categories, scheme, region, dept, localName, around, companion, period }: Filters, flag?: Flag): boolean {
  if ((companion || period) && flag?.status !== 'visited') return false;
  if (companion && !flag?.companions?.includes(companion)) return false;
  if (period && !flag?.visited_on?.startsWith(period)) return false;
  if (localName && !place.name_local) return false;
  if (dept && place.dept !== dept) return false;
  if (region && place[regionField(scheme)] !== region) return false;
  if (around && distance(around.center, [place.lng, place.lat]) > around.km * 1000) return false;
  return categories.length === 0 || place.categories.some((category) => categories.includes(category));
}

export const activeCount = ({ categories, region, dept, localName, around, companion, period }: Filters): number =>
  categories.length + (region ? 1 : 0) + (dept ? 1 : 0) + (localName ? 1 : 0) + (around ? 1 : 0) + (companion ? 1 : 0) + (period ? 1 : 0);

export const useFilters = create<FiltersState>((set) => ({
  categories: [],
  scheme: 'current',
  region: null,
  dept: null,
  localName: false,
  around: null,
  companion: null,
  period: null,
  toggleCategory: (category) =>
    set(({ categories }) => ({
      categories: categories.includes(category) ? categories.filter((code) => code !== category) : [...categories, category],
    })),
  // Les codes diffèrent d'un découpage à l'autre : la région choisie n'a plus de sens.
  setScheme: (scheme) => set({ scheme, region: null, dept: null }),
  setRegion: (region) => set({ region, dept: null }),
  setDept: (dept) => set({ dept }),
  toggleLocalName: () => set(({ localName }) => ({ localName: !localName })),
  setAround: (around) => set({ around }),
  setCompanion: (companion) => set({ companion }),
  setPeriod: (period) => set({ period }),
  reset: () => set({ categories: [], region: null, dept: null, localName: false, around: null, companion: null, period: null }),
}));

/** Lieux que les filtres laissent passer, « Autour de moi » compris sauf avis contraire. */
export function useKeptPlaces(withAround = true): PlaceSummary[] {
  const places = useAtlas((state) => state.places);
  const { categories, scheme, region, dept, localName, around: chosen, companion, period } = useFilters();
  // Les notes ne comptent que pour les filtres de visite : sinon, une étoile de plus ne refait pas toute la carte.
  const flags = useFlags((state) => (companion || period ? state.flags : null));
  const around = withAround ? chosen : null;
  return useMemo(
    () => places.filter((place) => matches(place, { categories, scheme, region, dept, localName, around, companion, period }, flags?.[place.id])),
    [places, categories, scheme, region, dept, localName, around, companion, period, flags],
  );
}
