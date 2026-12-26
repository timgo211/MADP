import type { Flags } from './stats.ts';

const collator = new Intl.Collator('fr', { sensitivity: 'accent' });
const MAX_LENGTH = 40;

export interface Tally {
  value: string;
  count: number;
}

const tally = (values: Iterable<string>): Tally[] => {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].map(([value, count]) => ({ value, count }));
};

const visited = (flags: Flags) => Object.values(flags).filter(({ status }) => status === 'visited');

/** Étiquettes déjà utilisées, visité ou non, la plus fréquente d'abord. */
export const companionTags = (flags: Flags): Tally[] =>
  tally(Object.values(flags).flatMap(({ companions = [] }) => companions)).sort((a, b) => b.count - a.count || collator.compare(a.value, b.value));

/** Lieux visités avec chaque personne. */
export const visitsByCompanion = (flags: Flags): Tally[] =>
  tally(visited(flags).flatMap(({ companions = [] }) => companions)).sort((a, b) => b.count - a.count || collator.compare(a.value, b.value));

/** Lieux visités par année (length 4) ou par mois (length 7), du plus récent au plus ancien. */
export const visitsByPeriod = (flags: Flags, length: 4 | 7): Tally[] =>
  tally(visited(flags).flatMap(({ visited_on }) => (visited_on ? [visited_on.slice(0, length)] : []))).sort((a, b) => b.value.localeCompare(a.value));

/** Étiquette propre, avec l'orthographe déjà utilisée : « léa » redonne « Léa ». Nulle si le texte est vide. */
export function toTag(text: string, known: readonly string[]): string | null {
  const tag = text.trim().replace(/\s+/g, ' ').slice(0, MAX_LENGTH).trim();
  if (!tag) return null;
  return known.find((other) => collator.compare(other, tag) === 0) ?? tag;
}

/** « 2026 » ou « juillet 2026 ». */
export const periodLabel = (period: string): string =>
  period.length === 4 ? period : new Date(`${period}-01T12:00:00Z`).toLocaleDateString('fr', { month: 'long', year: 'numeric', timeZone: 'UTC' });

export const dayLabel = (day: string): string => new Date(`${day}T12:00:00Z`).toLocaleDateString('fr', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Vrai jour du calendrier, écrit AAAA-MM-JJ. */
export function isDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
}

/** Aujourd'hui dans le fuseau de l'appareil, AAAA-MM-JJ. */
export function today(now = new Date()): string {
  const two = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}
