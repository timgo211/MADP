import { mainCategory } from './categories.ts';
import { regionsOf } from './geo-codes.ts';
import type { PlaceSummary } from './types.ts';

/** Un lieu tel qu'il voyage dans places.json : sans ce qui se déduit du reste, pour que la carte s'ouvre plus vite. */
export type PackedPlace = Omit<PlaceSummary, 'category' | 'region_current' | 'region_legacy' | 'name_local' | 'alias'> & { name_local?: string; alias?: string };

/** Cinq décimales font un mètre. */
const round = (degrees: number): number => Number(degrees.toFixed(5));

export const packPlace = ({ id, name, categories, lat, lng, dept, name_local, alias, commune, links }: PlaceSummary): PackedPlace => ({
  id,
  name,
  categories,
  lat: round(lat),
  lng: round(lng),
  dept,
  ...(name_local && { name_local }),
  ...(alias && { alias }),
  ...(commune && { commune }),
  ...(links && { links }),
});

export const unpackPlace = (packed: PackedPlace): PlaceSummary => ({
  ...packed,
  category: mainCategory(packed.categories),
  ...regionsOf(packed.dept),
  name_local: packed.name_local ?? null,
  alias: packed.alias ?? null,
});
