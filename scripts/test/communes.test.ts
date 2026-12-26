import type { PlaceSummary } from '@atlas/shared';
import { expect, it } from 'vitest';
import { withCommunes } from '../lib/communes.ts';
import type { Areas } from '../lib/geo.ts';

const square = (code: string, name: string, west: number): Areas['features'][number] => ({
  type: 'Feature',
  properties: { code, name },
  geometry: { type: 'Polygon', coordinates: [[[west, 45], [west + 1, 45], [west + 1, 46], [west, 46], [west, 45]]] },
});
const communes: Areas = { type: 'FeatureCollection', features: [square('24001', 'Beynac', 1), square('46001', 'Souillac', 2)] };
const place = (dept: string, lng: number, extra = {}) => ({ id: 'Q1', dept, lat: 45.5, lng, ...extra }) as PlaceSummary;

it('déduit la commune des coordonnées', () => {
  expect(withCommunes([place('24', 1.5), place('46', 2.5)], communes).map(({ commune }) => commune)).toEqual(['Beynac', 'Souillac']);
});
it('reste dans le département du lieu, même en limite', () => {
  expect(withCommunes([place('24', 2.01)], communes)[0]?.commune).toBe('Beynac');
});
it("n'invente rien sans contour, et efface une commune périmée", () => {
  expect(withCommunes([place('987', 1.5, { commune: 'Ancienne' })], communes)[0]).not.toHaveProperty('commune');
});
