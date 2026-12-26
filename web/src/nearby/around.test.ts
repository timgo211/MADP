import type { PlaceSummary } from '@atlas/shared';
import { expect, it } from 'vitest';
import { distance } from '../itineraries/routing.ts';
import type { Coordinates } from '../itineraries/types.ts';
import { sortPlaces } from '../list/sort.ts';
import { matches, type Filters } from '../store/filters.ts';
import { circle } from './circle.ts';

const sarlat: Coordinates = [1.216, 44.89];
const place = (id: string, lng: number, lat: number) => ({ id, lng, lat, categories: ['chateau'] }) as unknown as PlaceSummary;
const places = [place('rocamadour', 1.618, 44.799), place('beynac', 1.145, 44.84), place('paris', 2.35, 48.85)];
const filters: Filters = { categories: [], scheme: 'current', region: null, dept: null, localName: false, companion: null, period: null, around: { center: sarlat, km: 50 } };

it('ne garde que les lieux du rayon, avec les autres filtres', () => {
  expect(places.filter((item) => matches(item, filters)).map(({ id }) => id)).toEqual(['rocamadour', 'beynac']);
  expect(places.filter((item) => matches(item, { ...filters, categories: ['unesco'] }))).toEqual([]);
});
it('trie du plus proche au plus loin', () => {
  expect(sortPlaces(places, 'distance', {}, sarlat).map(({ id }) => id)).toEqual(['beynac', 'rocamadour', 'paris']);
});
it.each([[44.89, 1.2], [-21.1, 55.5]])('trace un cercle fermé au bon rayon, latitude %s', (lat, lng) => {
  const ring = circle([lng, lat], 25);
  expect(ring[0]).toEqual(ring.at(-1));
  for (const point of ring) expect(Math.abs(distance([lng, lat], point) - 25_000)).toBeLessThan(150);
});
