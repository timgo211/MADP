import type { PlaceSummary } from '@atlas/shared';
import { expect, it } from 'vitest';
import { plain, searchPlaces } from './search.ts';

const index = ['Château du Haut-Kœnigsbourg', 'Haut Fourneau', 'Mont-Saint-Michel', 'Pointe Saint-Mathieu', 'Port de la Lune'].map((name) => ({
  place: { name } as PlaceSummary,
  key: plain(name),
  local: name === 'Pointe Saint-Mathieu' ? plain('Beg Lokmazhe') : '',
  area: name === 'Haut Fourneau' ? plain('Buhl Haut-Rhin') : '',
  alias: name === 'Port de la Lune' ? plain('Bordeaux, port de la Lune') : '',
}));
const find = (query: string) => searchPlaces(index, query, 10).map(({ name }) => name);

it('ignore accents, ligatures et tirets', () => {
  expect(find('haut koenig')).toEqual(['Château du Haut-Kœnigsbourg']);
  expect(find('mont saint')).toEqual(['Mont-Saint-Michel']);
});
it('place les débuts de nom en premier', () => {
  expect(find('haut')).toEqual(['Haut Fourneau', 'Château du Haut-Kœnigsbourg']);
});
it('trouve un lieu par son nom régional', () => {
  expect(find('lokmazhe')).toEqual(['Pointe Saint-Mathieu']);
});
it('trouve un bien UNESCO par son autre nom', () => {
  expect(find('bordeaux')).toEqual(['Port de la Lune']);
});
it('trouve un lieu par sa commune ou son département, après les noms', () => {
  expect(find('buhl')).toEqual(['Haut Fourneau']);
  expect(find('fourneau rhin')).toEqual(['Haut Fourneau']);
});
it('ne renvoie rien sans texte', () => {
  expect(find('  ')).toEqual([]);
});
