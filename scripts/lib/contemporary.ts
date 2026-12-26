/** Lecture des notices « Architecture contemporaine remarquable ». */
import type { Located } from './addresses.ts';
import { compareItem, kilometers, type LabelItem } from './labels.ts';

type Point = { lat: number; lng: number };

/** Une commune et ses hameaux tiennent dans ce rayon ; au-delà, la position est fausse. */
const TOWN_KM = 20;
/** Écart à partir duquel la position de Wikidata est préférée à celle de la notice. */
const DRIFT_KM = 1.5;
/** En dessous, l'adresse trouvée n'est pas celle demandée. */
const MIN_SCORE = 0.6;

interface Clues {
  name: string;
  /** Position de la notice : parfois inversée, ou celle d'une autre commune. */
  notice: Point | null;
  item: Omit<LabelItem, 'reference'> | undefined;
  town: Point | undefined;
  address: Located | undefined;
}

/** Position retenue : la notice, sauf si elle est hors de la commune ou contredite par Wikidata ; à défaut, l'adresse. */
export function positionOf({ name, notice, item, town, address }: Clues): Point | null {
  const local = (point: Point): boolean => !town || kilometers(point, town) <= TOWN_KM;
  const flipped = notice && { lat: notice.lng, lng: notice.lat };
  const own = [notice, town ? flipped : null].find((point) => point != null && local(point)) ?? null;
  if (item && item.lat !== null && item.lng !== null) {
    const place = { lat: item.lat, lng: item.lng };
    if (local(place) && (own ? kilometers(own, place) > DRIFT_KM : true) && compareItem({ name, ...place }, item).shared) return place;
  }
  if (own) return own;
  return address && address.score >= MIN_SCORE && local(address) ? { lat: address.lat, lng: address.lng } : null;
}

/** Texte d'une notice, sans le guillemet ouvrant ou la puce restés d'un copier-coller. */
export function noticeText(value: string): string {
  const text = value.replace(/\s+/g, ' ').trim().replace(/^(?:[-•]|o(?= [A-ZÀ-Ý]))\s*/, '');
  if (/^"[^"]*"?$/.test(text)) return text.replaceAll('"', '').trim();
  // Guillemet ouvert et jamais refermé.
  if (text.startsWith('"') && text.split('"').length % 2 === 0) return text.slice(1).trim();
  return /^«[^»]*»?$/.test(text) ? text.replace(/[«»]/g, '').trim() : text;
}

/** Certaines notices énumèrent tout le contenu d'un site ou ses usages successifs : on garde le début du titre. */
const LONG_TITLE = 70;
export function shortTitle(title: string): string {
  if (title.length <= LONG_TITLE) return title;
  const plain = title.replace(/\s*\([^)]*\)/g, '');
  const head = plain.length > LONG_TITLE ? (/^.{12,}?(?=\s*[:;]\s|,\s*(?:actuel|ancien|puis|ex |ou |aussi|comprenant|centre )|\s*,?\s+puis\s)/i.exec(plain)?.[0] ?? plain) : plain;
  return head.trim();
}

/** « Anciennement labellisé Architecture contemporaine remarquable ». */
export const isLabelLost = (status: string): boolean => /^ancien/i.test(status.trim());

/** « Lyon 3e Arrondissement;Métropole de Lyon » → « Lyon ». */
export const townOfNotice = (value: string): string | null =>
  value.split(';')[0]?.replace(/\s+\d+(er|e|ème)\s+arrondissement$/i, '').trim() || null;

/** « Pacon Henri (architecte);Lurçat André (architecte) » → « Pacon Henri et Lurçat André » ; au-delà de deux, le premier suffit. */
export function architectOf(value: string): string | null {
  const names = value
    .split(';')
    .filter((author) => /\((?:[^)]*\b)?(architecte|agence)/i.test(author) || !author.includes('('))
    .map((author) => author.replace(/\s*\(.*$/, '').trim())
    .filter(Boolean);
  if (names.length === 0) return null;
  return names.length > 2 ? `${names[0]} et d'autres` : names.join(' et ');
}

interface Notice {
  title: string;
  town: string | null;
  /** « 1947;1955 » */
  dates: string;
  architect: string | null;
  /** Année du label. */
  label: string;
}

/** « Gare, Chartres. Construction : 1933. Architecte : Pacon Henri. Label Architecture contemporaine remarquable en 2019. » */
export function contemporarySummary({ title, town, dates, architect, label }: Notice): string {
  const years = dates.match(/\d{4}/g) ?? [];
  const [first, last] = [years[0], years.at(-1)];
  const year = /\d{4}/.exec(label)?.[0];
  return [
    `${[title, town].filter(Boolean).join(', ')}.`,
    first && `Construction : ${first === last ? first : `${first} à ${last}`}.`,
    architect && `Architecte${/ et /.test(architect) ? 's' : ''} : ${architect}.`,
    `Label Architecture contemporaine remarquable${year ? ` en ${year}` : ''}.`,
  ]
    .filter(Boolean)
    .join(' ');
}
