/** Tri et description des éléments Wikidata d'une collectivité d'outre-mer (requête 9). */
import { COLLECTIVITIES, type Bbox, type CategoryCode } from '@atlas/shared';
import type { Row } from './sparql.ts';
import { capitalize, inCommune } from './text.ts';
import { FRENCH_TERRITORIES, NATIONAL_PROTECTIONS } from './wikidata-queries.ts';

export type OverseasTypes = Record<'nature' | 'islets' | 'heritage' | 'documented' | 'memory' | 'museum', ReadonlySet<string>>;

interface Territory {
  name: string;
  bboxes: readonly Bbox[];
  /** Les groupes d'îles y sont des îlots à visiter ; dans le Pacifique, ce sont des archipels entiers. */
  islets?: true;
  /** Peu de bâti ancien à Mayotte : une plage ou un îlot avec article et photo suffit. */
  modest?: true;
}

/** Territoires passés au peigne fin. Les Terres australes, sans habitants, gardent les lieux des autres requêtes. */
export const SURVEYED: Readonly<Record<string, Territory>> = {
  ...Object.fromEntries(Object.entries(COLLECTIVITIES).filter(([code]) => code !== '984')),
  '973': { name: 'Guyane', bboxes: [[-54.7, 2.0, -51.5, 5.9]], islets: true },
  '976': { name: 'Mayotte', bboxes: [[44.9, -13.1, 45.4, -12.5]], islets: true, modest: true },
};

/** Zone humide Ramsar, patrimoine mondial : ni un bâtiment ni un site à visiter en soi. */
const OTHER_PROTECTIONS = new Set(['Q19683138', 'Q9259', 'Q43113623']);
/** En dessous, une île ou une montagne n'est qu'un point sur la carte. */
const NATURE_SITELINKS = 3;
/** Ensembles dont chaque lieu a déjà sa fiche, et doublons de Wikidata. */
const SKIPPED = new Set([
  'Q15974702', // bagne de la Guyane française : tous les camps
  'Q3110238', // Grande-Terre, l'île principale de Mayotte
  'Q24694812', // Abatis Cottica, des rapides sans article
  'Q125739048', // écomusée d'Approuague-Kaw, déjà dans Muséofile
  'Q38504406', // église Sainte-Anne de Nouméa = Sainte-Anne de Magenta
  'Q95882374', // chapelle Sainte-Thérèse de Tomo = Sainte-Thérèse-de-l'Enfant-Jésus de Tomo
]);

export function classifyOverseas(row: Row, types: OverseasTypes, { islets, modest }: Partial<Territory> = {}): CategoryCode[] {
  const list = (value: string | undefined): string[] => (value ?? '').split(' ').filter(Boolean);
  const countries = list(row.lieux);
  // Le rectangle de Saint-Martin contient le côté néerlandais, celui de la Guyane des rives du Suriname et du Brésil.
  if (countries.length > 0 && !countries.some((id) => FRENCH_TERRITORIES.has(id))) return [];
  if (SKIPPED.has(row.item?.replace(/^.*\//, '') ?? '')) return [];

  const kinds = list(row.types);
  const is = (set: ReadonlySet<string>): boolean => kinds.some((id) => set.has(id));
  const protections = list(row.protections).filter((id) => !OTHER_PROTECTIONS.has(id));
  const natural = is(types.nature) || (Boolean(islets) && is(types.islets));
  const documented = Boolean(row.article ?? row.image);
  if (is(types.museum)) return ['musee'];
  const memory: CategoryCode[] = is(types.memory) ? ['lieu_memoire'] : [];
  if (protections.some((id) => id in NATIONAL_PROTECTIONS)) return ['monument_historique', ...memory];
  if (documented && protections.length > 0 && natural) return ['site_naturel'];
  // Églises, forts et phares comptent même sans photo ni article : ils sont trop rares en ligne outre-mer.
  if (is(types.heritage) || (documented && (protections.length > 0 || is(types.documented)))) return ['patrimoine_outre_mer', ...memory];
  if (row.article && row.image && (modest || Number(row.liens) >= NATURE_SITELINKS) && natural) return ['site_naturel'];
  return [];
}

/** « église située en Polynésie française, en France » → « Église située en Polynésie française, commune de Reao. Construction : 1875. » */
export function overseasSummary(row: Row, territory: string): string | null {
  const what = (row.description ?? row.nature)?.replace(/, en France$/, '').trim();
  if (!what) return null;
  const where = row.commune ? !what.includes(row.commune) && inCommune(row.commune) : !what.includes(territory) && territory;
  const town = where ? `, ${where}` : '';
  const year = /^\d{4}/.exec(row.annee ?? '')?.[0];
  return [`${capitalize(what)}${town}.`, year && !what.includes(year) && `Construction : ${year}.`, row.architecte && `Architecte : ${row.architecte}.`].filter(Boolean).join(' ');
}
