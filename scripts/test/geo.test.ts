import { COLLECTIVITIES, CURRENT_REGIONS, DEPARTMENT_CODES, regionsOf } from '@atlas/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { DepartmentResolver } from '../lib/geo.ts';

describe('codes administratifs', () => {
  it('compte 101 départements et 7 collectivités', () => {
    expect(DEPARTMENT_CODES).toHaveLength(108);
    expect(Object.keys(COLLECTIVITIES)).toHaveLength(7);
    expect(new Set(DEPARTMENT_CODES).size).toBe(108);
  });
  it('rattache chaque département à une région existante', () => {
    for (const code of DEPARTMENT_CODES) {
      const { region_current } = regionsOf(code);
      if (region_current.startsWith('R-')) expect(CURRENT_REGIONS).toHaveProperty(region_current.slice(2));
    }
    expect(regionsOf('67')).toEqual({ region_current: 'R-44', region_legacy: 'L-42' });
  });
});

describe('département depuis les coordonnées', () => {
  let resolver: DepartmentResolver;
  beforeAll(async () => {
    resolver = await DepartmentResolver.load();
  });
  it.each([
    ['Mont-Saint-Michel', 48.636, -1.5114, '50'],
    ['Tour Eiffel', 48.8584, 2.2945, '75'],
    ['Ajaccio', 41.9192, 8.7386, '2A'],
    ['Valréas, enclave du Vaucluse', 44.3847, 4.991, '84'],
    ['Phare de Cordouan, en mer', 45.5863, -1.1733, '33'],
    ['Saint-Denis de La Réunion', -20.8789, 55.4481, '974'],
    ['Mamoudzou', -12.7806, 45.2278, '976'],
    ['Cayenne', 4.9372, -52.326, '973'],
    ['Saint-Pierre', 46.7811, -56.1764, '975'],
    ['Tintamarre, îlot de Saint-Martin', 18.1194, -62.9806, '978'],
    ['Gustavia', 17.8962, -62.8498, '977'],
    ['Marigot', 18.0675, -63.0828, '978'],
    ['Kerguelen', -49.3803, 69.3528, '984'],
    ['Mata Utu', -13.2825, -176.1736, '986'],
    ['Taputapuātea', -16.8408, -151.3725, '987'],
    ['Nouméa', -22.2758, 166.458, '988'],
  ])('%s', (_, lat, lng, dept) => expect(resolver.resolve(lat, lng)).toBe(dept));
  it.each([
    ['Londres', 51.5, -0.12],
    ['plein Atlantique', 46, -8],
    ['Philipsburg, côté néerlandais', 18.0237, -63.0458],
    ['Cole Bay, côté néerlandais', 18.0333, -63.0833],
  ])('%s est hors de France', (_, lat, lng) => expect(resolver.resolve(lat, lng)).toBeNull());
});
