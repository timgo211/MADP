import { plain } from './search.ts';

/** Un lieu et tout son texte, préparé une fois : la recherche ne fait ensuite que le parcourir. */
export interface DescribedPlace {
  id: string;
  description: string;
  /** Nom, commune, département et description, simplifiés. Une espace devant chaque mot. */
  text: string;
}

export interface DescriptionMatch {
  id: string;
  excerpt: string;
}

/** En dessous, presque tous les textes répondraient. */
export const MIN_QUERY = 3;

export const describedPlace = (id: string, description: string, ...names: (string | null | undefined)[]): DescribedPlace => ({
  id,
  description,
  text: ` ${plain([...names, description].filter(Boolean).join(' '))}`,
});

const EXCERPT = 110;

/** Passage de la description autour du premier mot trouvé. */
export function excerptOf(description: string, words: readonly string[]): string {
  let start = 0;
  for (const { 0: word, index } of description.matchAll(/[\p{L}\p{N}]+/gu)) {
    const simple = plain(word);
    if (words.some((searched) => simple.startsWith(searched))) {
      start = index;
      break;
    }
  }
  const from = start < 40 ? 0 : description.indexOf(' ', start - 40) + 1;
  const to = from + EXCERPT >= description.length ? description.length : Math.max(description.lastIndexOf(' ', from + EXCERPT), from + 1);
  return `${from > 0 ? '… ' : ''}${description.slice(from, to)}${to < description.length ? ' …' : ''}`;
}

/** Lieux dont le texte contient tous les mots cherchés, ou des mots qui commencent ainsi. L'expression exacte passe devant. */
export function searchDescriptions(places: readonly DescribedPlace[], query: string, limit: number): DescriptionMatch[] {
  const phrase = plain(query);
  if (phrase.length < MIN_QUERY) return [];
  // Le mot le plus long écarte le plus de lieux : on commence par lui.
  const words = phrase.split(' ');
  const needles = words.toSorted((a, b) => b.length - a.length).map((word) => ` ${word}`);
  const found = places.filter(({ text }) => needles.every((needle) => text.includes(needle)));
  const exact = words.length > 1 ? found.filter(({ text }) => text.includes(` ${phrase}`)) : [];
  return [...new Set([...exact, ...found])].slice(0, limit).map(({ id, description }) => ({ id, excerpt: excerptOf(description, words) }));
}
