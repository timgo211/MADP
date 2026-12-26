/** Lieux posés dans la mauvaise commune par leur source : position vérifiée, validée par Tim. */
import { readFile } from 'node:fs/promises';
import { regionsOf, type Department, type PlaceSummary, type Region } from '@atlas/shared';
import { z } from 'zod';
import type { DepartmentResolver } from './geo.ts';
import { POSITIONS_FILE } from './paths.ts';

const point = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  dept: z.string().min(2),
  /** Distance au centroïde de la commune attendue. */
  km_to_centroid: z.number().nonnegative(),
});
const position = z.object({
  place_id: z.string().min(1),
  name: z.string().min(1),
  /** Commune écrite dans la source. */
  expected_commune: z.string().min(1),
  /** Position fausse de la source : si la source change, la correction ne s'applique plus. */
  before: point,
  after: point,
  reason: z.string().min(1),
});
export type Position = z.infer<typeof position>;

export async function loadPositions(): Promise<Position[]> {
  return z.array(position).parse(JSON.parse(await readFile(POSITIONS_FILE, 'utf8')));
}

/** Cent mètres environ. */
const SAME = 0.001;

/** Déplace un lieu et lui donne le département et les régions de sa nouvelle position. */
export function relocator(positions: readonly Position[], resolver: Pick<DepartmentResolver, 'resolve'>) {
  const byPlace = new Map(positions.map((entry) => [entry.place_id, entry]));
  return (place: PlaceSummary): PlaceSummary => {
    const found = byPlace.get(place.id);
    if (!found || Math.abs(place.lat - found.before.lat) > SAME || Math.abs(place.lng - found.before.lng) > SAME) return place;
    const { lat, lng } = found.after;
    const dept = resolver.resolve(lat, lng);
    if (dept !== found.after.dept) throw new Error(`${place.id} : département ${dept ?? 'inconnu'} au lieu de ${found.after.dept}`);
    return { ...place, lat, lng, dept, ...regionsOf(dept) };
  };
}

/** Nombre de lieux de chaque département et de chaque région, après déplacement. */
export function recount(places: readonly PlaceSummary[], departments: readonly Department[], regions: readonly Region[]): { departments: Department[]; regions: Region[] } {
  const count = (key: 'dept' | 'region_current' | 'region_legacy', code: string): number => places.filter((place) => place[key] === code).length;
  return {
    departments: departments.map((department) => ({ ...department, count: count('dept', department.code) })),
    regions: regions.map((region) => ({ ...region, count: count(region.kind === 'legacy' ? 'region_legacy' : 'region_current', region.code) })),
  };
}
