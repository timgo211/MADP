/** Tri des éléments Wikidata d'une collectivité d'outre-mer (requête 9). */
import type { CategoryCode } from '@atlas/shared';
import type { Row } from './sparql.ts';
import { FRENCH_TERRITORIES, NATIONAL_PROTECTIONS } from './wikidata-queries.ts';

export type OverseasTypes = Record<'nature' | 'heritage' | 'museum', ReadonlySet<string>>;

/** Zone humide Ramsar, patrimoine mondial : ni un bâtiment ni un site à visiter en soi. */
const OTHER_PROTECTIONS = new Set(['Q19683138', 'Q9259', 'Q43113623']);
/** En dessous, une île ou une montagne n'est qu'un point sur la carte. */
const NATURE_SITELINKS = 3;

export function classifyOverseas(row: Row, types: OverseasTypes): CategoryCode | null {
  const list = (value: string | undefined): string[] => (value ?? '').split(' ').filter(Boolean);
  const countries = list(row.lieux);
  // Le rectangle de Saint-Martin contient le côté néerlandais, celui de la Nouvelle-Calédonie des îles du Vanuatu.
  if (countries.length > 0 && !countries.some((id) => FRENCH_TERRITORIES.has(id))) return null;

  const kinds = list(row.types);
  const protections = list(row.protections).filter((id) => !OTHER_PROTECTIONS.has(id));
  const documented = Boolean(row.article ?? row.image);
  if (kinds.some((id) => types.museum.has(id))) return 'musee';
  if (protections.some((id) => id in NATIONAL_PROTECTIONS)) return 'monument_historique';
  if (documented && (protections.length > 0 || kinds.some((id) => types.heritage.has(id)))) return 'patrimoine_outre_mer';
  if (row.article && row.image && Number(row.liens) >= NATURE_SITELINKS && kinds.some((id) => types.nature.has(id))) return 'site_naturel';
  return null;
}
