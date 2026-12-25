/** Lecture des champs de la base Mérimée. */
import type { NormalizedPlace } from './normalized.ts';
import { parseNumber } from './text.ts';

const CASTLES = new Set(['château', 'château fort', 'château-fort', 'manoir', 'gentilhommière']);

/** La dénomination peut en réunir plusieurs : « château;ferme ». */
export const isCastle = (denomination: string): boolean => denomination.split(/[;,]/).some((part) => CASTLES.has(part.trim().toLowerCase()));

/** « 48.1,4.2 ». Une position au degré près (« 49,3 ») est une valeur de remplissage, pas un lieu. */
export function readCoordinates(text: string): { lat: number; lng: number } | null {
  const [lat, lng] = text.split(',').map(parseNumber);
  if (lat == null || lng == null) return null;
  const whole = (value: number): boolean => Math.abs(value - Math.round(value)) < 1e-6;
  return whole(lat) && whole(lng) ? null : { lat, lng };
}

/** « 1926/09/20 : inscrit MH ; 1990/12/06 : classé MH » → « inscrit MH en 1926, classé MH en 1990 ». */
export function protectionOf(dates: string): string | null {
  const first = new Map<string, string>();
  const entries = [...dates.matchAll(/(\d{4})[^:;]*:\s*(classé|inscrit)/gi)].map(([, year = '', kind = '']) => ({ year, kind: kind.toLowerCase() }));
  for (const { year, kind } of entries.sort((a, b) => a.year.localeCompare(b.year))) if (!first.has(kind)) first.set(kind, year);
  return [...first].map(([kind, year]) => `${kind} MH en ${year}`).join(', ') || null;
}

interface CastleRow {
  Date_et_typologie_de_la_protection: string;
  Precision_de_la_protection: string;
  Typologie_du_dossier: string;
  etat_de_conservation: string;
}

export function exclusionOf(row: CastleRow): NormalizedPlace['excluded'] | null {
  if (/renvoi/i.test(row.Typologie_du_dossier)) return 'notice_de_renvoi';
  if (row.etat_de_conservation.split(';').some((state) => state.trim() === 'détruit')) return 'detruit';
  if (!row.Date_et_typologie_de_la_protection.trim() && !/arrêté|décret|liste|inscription|classement/i.test(row.Precision_de_la_protection)) return 'non_protege';
  return null;
}
