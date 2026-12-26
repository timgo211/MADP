import type { PlaceSummary } from '@atlas/shared';
import { expect, it } from 'vitest';
import { pickRandom, within } from './random.ts';

const place = (id: string, lng: number, lat: number) => ({ id, lng, lat }) as PlaceSummary;
const sarlat: [number, number] = [1.216, 44.89];
const places = [place('beynac', 1.145, 44.84), place('rocamadour', 1.618, 44.799), place('paris', 2.35, 48.85)];

it('ne garde que les lieux du rayon', () => {
  expect(within(places, sarlat, 10).map(({ id }) => id)).toEqual(['beynac']);
  expect(within(places, sarlat, 50).map(({ id }) => id)).toEqual(['beynac', 'rocamadour']);
});
it('donne la même chance à chaque lieu', () => {
  expect([0, 0.34, 0.99].map((value) => pickRandom(places, null, () => value)?.id)).toEqual(['beynac', 'rocamadour', 'paris']);
});
it('évite de retomber sur le lieu ouvert, sauf s\'il est seul', () => {
  expect(pickRandom(places, 'beynac', () => 0)?.id).toBe('rocamadour');
  expect(pickRandom(places.slice(0, 1), 'beynac', () => 0)?.id).toBe('beynac');
  expect(pickRandom([], null)).toBeNull();
});
