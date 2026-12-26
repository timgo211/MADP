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

export interface SearchEntry {
  place: PlaceSummary;
  key: string;
  local: string;
  alias: string;
  /** Commune et département. */
  area: string;
}

export const searchEntry = (place: PlaceSummary, department: string): SearchEntry => ({
  place,
  key: plain(place.name),
  local: plain(place.name_local ?? ''),
  alias: plain(place.alias ?? ''),
  area: plain(`${place.commune ?? ''} ${department}`),
});

/** À nom comparable, un bien UNESCO passe devant une chapelle. */
const prominence = ({ category }: PlaceSummary): number => CATEGORY_CODES.indexOf(category);

/** Lieux dont le nom français, régional ou l'autre nom contient tous les mots cherchés ; ceux dont le nom commence ainsi d'abord, ceux trouvés grâce à leur commune ou leur département ensuite. */
export function searchPlaces(index: readonly SearchEntry[], query: string, limit: number): PlaceSummary[] {
  const text = plain(query);
  if (text === '') return [];
  const words = text.split(' ');
  const rank = ({ key, local, alias, area }: SearchEntry): number => {
    if ([key, local, alias].some((name) => words.every((word) => name.includes(word)))) return key.startsWith(text) ? 0 : ` ${key}`.includes(` ${text}`) ? 1 : 2;
    const all = ` ${key} ${local} ${alias} ${area}`;
    return words.every((word) => all.includes(` ${word}`)) ? 3 : Infinity;
  };
  return index
    .map((entry) => ({ entry, rank: rank(entry) }))
    .filter((found) => found.rank < Infinity)
    .sort((a, b) => a.rank - b.rank || prominence(a.entry.place) - prominence(b.entry.place) || a.entry.key.length - b.entry.key.length)
    .slice(0, limit)
    .map(({ entry }) => entry.place);
}
