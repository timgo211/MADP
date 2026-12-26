import { expect, it } from 'vitest';
import { describedPlace, excerptOf, searchDescriptions } from './descriptions.ts';

const places = [
  describedPlace('Q1', "Ancienne commanderie fondée par l'ordre du Temple au XIIe siècle, remaniée par les hospitaliers.", 'Commanderie', 'Condat-sur-Vézère', 'Dordogne'),
  describedPlace('Q2', 'Le temple domine la vallée ; un ordre de moines y vécut.', 'Prieuré', 'Sarlat-la-Canéda', 'Dordogne'),
  describedPlace('Q3', 'Église à clocher-mur.', 'Église', 'Quimper', 'Finistère'),
];
const find = (query: string) => searchDescriptions(places, query, 10).map(({ id }) => id);

it('trouve un mot de la description, sans accents', () => {
  expect(find('Hospitalier')).toEqual(['Q1']);
  expect(find('clocher mur')).toEqual(['Q3']);
});
it("met l'expression exacte devant les mots dispersés", () => {
  expect(find('ordre du temple')).toEqual(['Q1']);
  expect(find('le temple')).toEqual(['Q2', 'Q1']);
  expect(find('temple ordre')).toEqual(['Q1', 'Q2']);
});
it('croise la description avec la commune et le département', () => {
  expect(find('temple sarlat')).toEqual(['Q2']);
  expect(find('eglise finistere')).toEqual(['Q3']);
});
it('ne cherche pas au milieu des mots, ni avec moins de trois lettres', () => {
  expect(find('pitalier')).toEqual([]);
  expect(find('le')).toEqual([]);
});
it('montre le passage trouvé', () => {
  const text = `${'Un long préambule sur la commune. '.repeat(6)}La grotte ornée fut découverte en 1940. ${'Suite du texte. '.repeat(12)}`;
  const excerpt = excerptOf(text, ['grotte']);
  expect(excerpt).toMatch(/^… .*grotte ornée.* …$/);
  expect(excerpt.length).toBeLessThan(125);
});
