import { packPlace, unpackPlace, type PlaceSummary } from '@atlas/shared';
import { expect, it } from 'vitest';

const place: PlaceSummary = {
  id: 'Q1', name: 'Pointe Saint-Mathieu', category: 'site_naturel', categories: ['monument_historique', 'site_naturel'], lat: 48.33012, lng: -4.77123,
  dept: '29', region_current: 'R-53', region_legacy: 'L-53', name_local: 'Beg Lokmazhe', alias: null, commune: 'Plougonvelin',
};

it('un lieu allégé se relit à l\'identique', () => {
  expect(unpackPlace(JSON.parse(JSON.stringify(packPlace(place))))).toEqual(place);
});
it('garde un mètre de précision et rien de vide', () => {
  const packed = packPlace({ ...place, lat: 48.330123456789, name_local: null });
  expect(packed.lat).toBe(48.33012);
  expect(Object.keys(packed)).not.toContain('name_local');
});
