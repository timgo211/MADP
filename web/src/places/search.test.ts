import type { PlaceSummary } from '@atlas/shared';
import { expect, it } from 'vitest';
import { plain, searchPlaces } from './search.ts';

const index = ['Château du Haut-Kœnigsbourg', 'Haut Fourneau', 'Mont-Saint-Michel', 'Pointe Saint-Mathieu'].map((name) => ({
  place: { name } as PlaceSummary,
  key: plain(name),
}));
const find = (query: string) => searchPlaces(index, query, 10).map(({ name }) => name);

it('ignore accents, ligatures et tirets', () => {
  expect(find('haut koenig')).toEqual(['Château du Haut-Kœnigsbourg']);
  expect(find('mont saint')).toEqual(['Mont-Saint-Michel']);
});
it('place les débuts de nom en premier', () => {
  expect(find('haut')).toEqual(['Haut Fourneau', 'Château du Haut-Kœnigsbourg']);
});
it('ne renvoie rien sans texte', () => {
  expect(find('  ')).toEqual([]);
});
