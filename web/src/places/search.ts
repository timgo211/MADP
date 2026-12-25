import { CATEGORY_CODES, type PlaceSummary } from '@atlas/shared';

/** Sans accents, casse ni ponctuation : « Haut-Kœnigsbourg » se trouve avec « haut koenig ». */
export const plain = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** À nom comparable, un bien UNESCO passe devant une chapelle. */
const prominence = ({ category }: PlaceSummary): number => CATEGORY_CODES.indexOf(category);

/** Lieux dont le nom français ou régional contient tous les mots cherchés ; ceux dont le nom commence ainsi d'abord. */
export function searchPlaces(index: readonly { place: PlaceSummary; key: string; local: string }[], query: string, limit: number): PlaceSummary[] {
  const text = plain(query);
  if (text === '') return [];
  const words = text.split(' ');
  const rank = (key: string): number => (key.startsWith(text) ? 0 : ` ${key}`.includes(` ${text}`) ? 1 : 2);
  return index
    .filter(({ key, local }) => words.every((word) => key.includes(word)) || words.every((word) => local.includes(word)))
    .toSorted((a, b) => rank(a.key) - rank(b.key) || prominence(a.place) - prominence(b.place) || a.key.length - b.key.length)
    .slice(0, limit)
    .map(({ place }) => place);
}
