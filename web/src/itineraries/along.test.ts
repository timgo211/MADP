import type { PlaceSummary } from '@atlas/shared';
import { expect, it } from 'vitest';
import { bestPosition, placesAlong } from './along.ts';
import type { Coordinates } from './types.ts';

// Une route d'ouest en est, à 45° nord : un degré de longitude y fait 78,6 km, un centième de latitude 1,1 km.
const stops: Coordinates[] = [[0, 45], [2, 45]];
const line: Coordinates[] = Array.from({ length: 201 }, (_, index) => [index / 100, 45]);
const place = (id: string, lng: number, lat: number) => ({ id, lng, lat }) as PlaceSummary;
const places = [place('milieu', 1, 45.1), place('arrivee', 1.95, 45.01), place('loin', 1, 45.2), place('derriere', -0.1, 45), place('etape', 0, 45), place('trop-derriere', -0.3, 45)];
const find = (km: number) => placesAlong(places, line, stops, new Set(['etape']), km);

it('garde les lieux à moins de 15 km du tracé, triés par distance à une étape', () => {
  expect(find(15).map(({ place: { id } }) => id)).toEqual(['arrivee', 'derriere', 'milieu']);
});
it('mesure l\'écart à la route et nomme l\'étape la plus proche', () => {
  const [arrivee] = find(15);
  expect(arrivee?.stop).toBe(1);
  expect(arrivee?.away).toBeCloseTo(1112, -1);
});
it('suit la largeur choisie', () => {
  expect(find(5).map(({ place: { id } }) => id)).toEqual(['arrivee']);
  expect(find(30)).toHaveLength(5);
});
it('trouve la même chose sur une ligne droite de deux points', () => {
  expect(placesAlong(places, stops, stops, new Set(['etape']), 15).map(({ place: { id } }) => id)).toEqual(['arrivee', 'derriere', 'milieu']);
});
it('glisse la nouvelle étape là où le détour est le plus court', () => {
  expect(bestPosition([[0, 45], [2, 45], [2, 47]], [1, 45.1])).toBe(1);
  expect(bestPosition([[0, 45], [2, 45], [2, 47]], [2.1, 46])).toBe(2);
});
