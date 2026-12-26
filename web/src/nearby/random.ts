import type { PlaceSummary } from '@atlas/shared';
import { distance } from '../itineraries/routing.ts';
import type { Coordinates } from '../itineraries/types.ts';

export const within = (places: readonly PlaceSummary[], center: Coordinates, km: number): PlaceSummary[] =>
  places.filter(({ lng, lat }) => distance(center, [lng, lat]) <= km * 1000);

/** Tirage uniforme. Le lieu déjà ouvert n'est repris que s'il est seul. */
export function pickRandom(places: readonly PlaceSummary[], current: string | null, random: () => number = Math.random): PlaceSummary | null {
  const others = places.filter(({ id }) => id !== current);
  const pool = others.length > 0 ? others : places;
  return pool[Math.floor(random() * pool.length)] ?? null;
}
