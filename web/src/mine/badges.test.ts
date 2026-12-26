import { CURRENT_REGIONS, regionsOf, type CategoryCode, type PlaceSummary } from '@atlas/shared';
import { expect, it } from 'vitest';
import { emptyFlag, type Flag } from '../store/flags.ts';
import { badgesOf } from './badges.ts';

const place = (id: string, dept: string, ...categories: CategoryCode[]) => ({ id, dept, categories, ...regionsOf(dept) }) as PlaceSummary;
const visit = (places: readonly PlaceSummary[], status: Flag['status'] = 'visited') => Object.fromEntries(places.map(({ id }) => [id, { ...emptyFlag(id), status }]));
const progress = (places: readonly PlaceSummary[], flags = visit(places)) => Object.fromEntries(badgesOf(places, flags).map(({ id, current, target }) => [id, `${current}/${target}`]));

it('propose dix badges, tous à zéro sans visite', () => {
  const badges = badgesOf([place('a', '24', 'chateau')], {});
  expect(badges).toHaveLength(10);
  expect(badges.every(({ current }) => current === 0)).toBe(true);
});
it('ne compte pas les lieux à visiter', () => {
  const places = [place('a', '24', 'chateau')];
  expect(progress(places, visit(places, 'to_visit')).premier).toBe('0/1');
});
it("compte les châteaux et s'arrête à l'objectif", () => {
  const castles = Array.from({ length: 112 }, (_, index) => place(`c${index}`, '24', 'chateau', 'monument_historique'));
  expect(progress(castles.slice(0, 12)).chateaux).toBe('12/100');
  expect(progress(castles)).toMatchObject({ chateaux: '100/100', voyageur: '112/250', curieux: '2/10', regions: '1/13' });
});
it("sépare la métropole de l'outre-mer", () => {
  expect(progress([place('a', '29', 'unesco'), place('b', '974', 'site_naturel'), place('c', '987', 'patrimoine_outre_mer')])).toMatchObject({ regions: '1/13', 'outre-mer': '2/5', unesco: '1/20' });
  expect(Object.keys(CURRENT_REGIONS).filter((code) => !code.startsWith('0'))).toHaveLength(13);
});
