import type { CategoryCode, PlaceSummary } from '@atlas/shared';
import { create } from 'zustand';

export type RegionScheme = 'current' | 'legacy';

export interface Filters {
  /** Vide = toutes les catégories. */
  categories: readonly CategoryCode[];
  scheme: RegionScheme;
  region: string | null;
  dept: string | null;
}

interface FiltersState extends Filters {
  toggleCategory: (category: CategoryCode) => void;
  setScheme: (scheme: RegionScheme) => void;
  setRegion: (region: string | null) => void;
  setDept: (dept: string | null) => void;
  reset: () => void;
}

export const regionField = (scheme: RegionScheme): 'region_current' | 'region_legacy' =>
  scheme === 'current' ? 'region_current' : 'region_legacy';

export function matches(place: PlaceSummary, { categories, scheme, region, dept }: Filters): boolean {
  if (dept && place.dept !== dept) return false;
  if (region && place[regionField(scheme)] !== region) return false;
  return categories.length === 0 || place.categories.some((category) => categories.includes(category));
}

export const activeCount = ({ categories, region, dept }: Filters): number =>
  categories.length + (region ? 1 : 0) + (dept ? 1 : 0);

export const useFilters = create<FiltersState>((set) => ({
  categories: [],
  scheme: 'current',
  region: null,
  dept: null,
  toggleCategory: (category) =>
    set(({ categories }) => ({
      categories: categories.includes(category) ? categories.filter((code) => code !== category) : [...categories, category],
    })),
  // Les codes diffèrent d'un découpage à l'autre : la région choisie n'a plus de sens.
  setScheme: (scheme) => set({ scheme, region: null, dept: null }),
  setRegion: (region) => set({ region, dept: null }),
  setDept: (dept) => set({ dept }),
  reset: () => set({ categories: [], region: null, dept: null }),
}));
