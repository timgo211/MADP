import type { Department, PlaceSummary, Region } from '@atlas/shared';
import { regionField, type RegionScheme } from '../store/filters.ts';

export interface Bubble {
  code: string;
  name: string;
  lat: number;
  lng: number;
  count: number;
  level: 'region' | 'department';
}

const countBy = (places: readonly PlaceSummary[], key: (place: PlaceSummary) => string): Map<string, number> => {
  const counts = new Map<string, number>();
  for (const place of places) counts.set(key(place), (counts.get(key(place)) ?? 0) + 1);
  return counts;
};

/** Une bulle par région (actuelle ou ancienne) contenant au moins un lieu filtré. */
export function regionBubbles(places: readonly PlaceSummary[], regions: readonly Region[], scheme: RegionScheme): Bubble[] {
  const counts = countBy(places, (place) => place[regionField(scheme)]);
  return regions
    .filter(({ kind }) => kind === scheme || kind === 'collectivity')
    .flatMap(({ code, name, lat, lng }) => {
      const count = counts.get(code);
      return count ? [{ code, name, lat, lng, count, level: 'region' as const }] : [];
    });
}

export function departmentBubbles(places: readonly PlaceSummary[], departments: readonly Department[]): Bubble[] {
  const counts = countBy(places, (place) => place.dept);
  return departments.flatMap(({ code, name, lat, lng }) => {
    const count = counts.get(code);
    return count ? [{ code, name, lat, lng, count, level: 'department' as const }] : [];
  });
}
