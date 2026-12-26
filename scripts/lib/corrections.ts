/** Coquilles des sources, relues par Tim. Les fichiers sources ne changent pas : on corrige à la sortie, dans le catalogue. */
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { CORRECTIONS_FILE } from './paths.ts';

const correction = z.object({
  place_id: z.string().min(1),
  field: z.enum(['name', 'description']),
  /** Extrait exact de la source, avec assez de contexte pour n'y figurer qu'une fois. */
  before: z.string().min(1),
  after: z.string().min(1),
  reason: z.string().min(1),
});
export type Correction = z.infer<typeof correction>;

/** Octets de Windows-1252 lus comme du Latin-1 : invisibles à l'écran, ils cachent une apostrophe, un « œ » ou un tiret. */
const LOST: Record<string, string> = { '\x91': '’', '\x92': '’', '\x9c': 'œ', '\x85': '…', '\x96': '–', '\u00ad': '', '\x02': '', '\u200b': '' };

const lostCharacters = (text: string): string =>
  text
    .replaceAll('\x9cœ', 'œ')
    .replaceAll("'\x92", '’')
    .replaceAll(' \u00ad', ' –')
    .replace(/(?<=\p{L}s)\u00ad(?=p)/gu, '-') // « lycées-pilotes »
    .replace(/[\x91\x92\x9c\x85\x96\u00ad\x02\u200b]/g, (character) => LOST[character] ?? '');

/** « En , » : il manque une date, l'espace n'est pas la faute. Les « ... » gardent la leur. */
const straySpaces = (text: string): string =>
  text
    .replace(/(?<=[^\s,.…])(?<!(?<!\p{L})En) (?=[,)](?!\.))/gu, '')
    .replace(/(?<=[^\s,.…]) \.(?=\s|$)/g, '.')
    .replace(/\( (?=\S)/g, '(');

const brokenSpaces = (text: string): string => text.replace(/\s*&nbsp,\s*(?=[,.])/g, '').replace(/\s*&nbsp,\s*/g, ' ').trim();

const RULES: readonly ((text: string) => string)[] = [
  lostCharacters,
  straySpaces,
  brokenSpaces,
  (text) => text.replace(/(?<![\p{L}\d'’])([LlDdNnSs]|[Qq]u)(['’]) (?=[aeiouyhéèêàâîô])/giu, '$1$2'),
  (text) => text.replace(/(?<!\p{L})([XVI]+|\d+) (e|er) (?=siècle)/gu, '$1$2 '),
  (text) => text.replaceAll('ﬁ', 'fi').replaceAll('ﬂ', 'fl'),
];

/** Défauts répétés, les mêmes dans toutes les fiches. */
export const tidy = (text: string): string => RULES.reduce((current, rule) => rule(current), text);

export async function loadCorrections(): Promise<Correction[]> {
  return z.array(correction).parse(JSON.parse(await readFile(CORRECTIONS_FILE, 'utf8')));
}

/** Corrige un nom ou une description. Une correction dont l'extrait a disparu de la source est ignorée. */
export function corrector(corrections: readonly Correction[]) {
  const byPlace = Map.groupBy(corrections, ({ place_id, field }) => `${place_id} ${field}`);
  return <T extends string | null>(id: string, field: Correction['field'], text: T): T => {
    if (text === null) return text;
    // Un remplacement par fonction : « $& » dans un texte n'a pas de sens spécial.
    const read = (byPlace.get(`${id} ${field}`) ?? []).reduce<string>((current, { before, after }) => current.replace(before, () => after), text);
    return tidy(read) as T;
  };
}
