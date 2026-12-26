import { mainCategory, regionsOf, type CategoryCode, type Place } from '@atlas/shared';
import { isAnonymous, kilometers, LABEL_SOURCES, siteMatch } from './labels.ts';
import { pickLocalName } from './languages.ts';
import type { MerimeeSelection, NormalizedPlace, WikidataDetails } from './normalized.ts';
import { inCommune, normalizeName } from './text.ts';

/** Deux lieux de même nom à moins de 500 m sont le même lieu. */
const SAME_PLACE_KM = 0.5;
/** La première source fournit le nom et les coordonnées du lieu fusionné. */
const SOURCE_PRIORITY = [
  'unesco',
  'merimee',
  'plus_beaux_villages',
  'petites_cites',
  'plus_beaux_detours',
  'art_et_histoire',
  'wikidata',
  'museofile',
  'sites_classes',
  'jardins_remarquables',
  'maisons_des_illustres',
  'architecture_contemporaine',
];

export interface Reject {
  source: string;
  source_id: string;
  name: string;
  lat: number | null;
  lng: number | null;
  reason: 'hors_departement' | 'sans_coordonnees' | NonNullable<NormalizedPlace['excluded']>;
}

export type MergedPlace = Omit<Place, 'id'>;
type LocatedPlace = NormalizedPlace & { lat: number; lng: number; dept: string };

const sourceRank = (source: string): number => {
  const rank = SOURCE_PRIORITY.indexOf(source);
  return rank === -1 ? SOURCE_PRIORITY.length : rank;
};

/** merimee.json ⋈ requête 6 : garde les notices sélectionnées et leur donne leur identifiant Wikidata. */
export function joinSelection(merimee: readonly NormalizedPlace[], selection: readonly MerimeeSelection[]): NormalizedPlace[] {
  const selected = new Map(selection.map((row) => [row.merimee_id, row.wikidata_id]));
  return merimee.flatMap((place) => {
    const wikidataId = selected.get(place.source_id);
    return wikidataId === undefined ? [] : [{ ...place, wikidata_id: wikidataId }];
  });
}

/** Coordonnées manquantes prises dans Wikidata, puis département déduit des coordonnées. */
export function locate(
  places: readonly NormalizedPlace[],
  details: ReadonlyMap<string, WikidataDetails>,
  resolve: (lat: number, lng: number) => string | null,
): { located: LocatedPlace[]; rejects: Reject[] } {
  const located: LocatedPlace[] = [];
  const rejects: Reject[] = [];
  for (const place of places) {
    if (place.excluded) {
      const { source, source_id, name, lat, lng, excluded: reason } = place;
      rejects.push({ source, source_id, name, lat, lng, reason });
      continue;
    }
    const detail = place.wikidata_id ? details.get(place.wikidata_id) : undefined;
    const known = place.lat !== null && place.lng !== null ? place : detail;
    const lat = known?.lat ?? null;
    const lng = known?.lng ?? null;
    const dept = lat !== null && lng !== null ? resolve(lat, lng) : null;
    if (lat !== null && lng !== null && dept) {
      located.push({ ...place, lat, lng, dept });
    } else {
      const { source, source_id, name } = place;
      rejects.push({ source, source_id, name, lat, lng, reason: lat === null || lng === null ? 'sans_coordonnees' : 'hors_departement' });
    }
  }
  return { located, rejects };
}

const hasMerimee = (members: readonly LocatedPlace[]): boolean => members.some(({ source }) => source === 'merimee');

/** « Église » ou « Hôtel de Ville » ne dit pas où : on ajoute la commune. */
function precise({ name, commune }: LocatedPlace): string {
  const generic = !/\p{Lu}/u.test(name.slice(1).replace(/\b(Ville|Justice|Sous-Préfet)\b/g, ''));
  return generic && commune ? `${name} (${commune})` : name;
}

/** Regroupe les notices d'un même lieu : par identifiant Wikidata, puis par nom et proximité. */
export function groupDuplicates(all: readonly LocatedPlace[], details: ReadonlyMap<string, WikidataDetails> = new Map()): LocatedPlace[][] {
  const places = all.filter(({ source }) => !LABEL_SOURCES.has(source));
  const groups: { wikidataId: string | null; members: LocatedPlace[] }[] = [];
  const byWikidata = new Map<string, (typeof groups)[number]>();
  for (const place of places) {
    const known = place.wikidata_id ? byWikidata.get(place.wikidata_id) : undefined;
    if (known) {
      known.members.push(place);
      continue;
    }
    const group = { wikidataId: place.wikidata_id, members: [place] };
    groups.push(group);
    if (place.wikidata_id) byWikidata.set(place.wikidata_id, group);
  }

  const byName = Map.groupBy(groups, ({ members: [first] }) => normalizeName(first?.name ?? ''));
  const result: LocatedPlace[][] = [];
  for (const [name, namesakes] of byName) {
    const kept: typeof groups = [];
    for (const group of namesakes) {
      const twin = kept.find(
        (other) =>
          name !== '' &&
          // Deux éléments Wikidata distincts sont deux lieux distincts, même voisins.
          !(other.wikidataId && group.wikidataId) &&
          // Deux notices Mérimée aussi : « Maison » et « Maison », dans la même rue.
          !(hasMerimee(other.members) && hasMerimee(group.members)) &&
          other.members.some((a) => group.members.some((b) => kilometers(a, b) <= SAME_PLACE_KM)),
      );
      if (twin) {
        twin.members.push(...group.members);
        twin.wikidataId ??= group.wikidataId;
      } else {
        kept.push(group);
      }
    }
    result.push(...kept.map((group) => group.members));
  }
  attachLabels(result, all.filter(({ source }) => LABEL_SOURCES.has(source)), details);
  return result;
}

/** Joint chaque label au lieu qui le porte : même identifiant Wikidata, sinon même nom, sinon même site. À défaut, c'est un nouveau lieu. */
function attachLabels(groups: LocatedPlace[][], labels: readonly LocatedPlace[], details: ReadonlyMap<string, WikidataDetails>): void {
  // Mérimée écrit parfois « Château » tout court : on compare aussi le nom de Wikidata et le nom suivi de la commune.
  const namesOf = (place: LocatedPlace): string[] =>
    [place.name, details.get(place.wikidata_id ?? '')?.name, place.commune && `${place.name} ${place.commune}`].filter((name) => name != null && name !== '') as string[];
  const rank = (label: LocatedPlace, place: LocatedPlace): number => {
    if (label.wikidata_id && place.wikidata_id === label.wikidata_id) return -1;
    // Deux fiches d'une même liste sont deux lieux, même voisins et de même nom.
    if (place.source === label.source || Math.abs(place.lat - label.lat) > 0.02) return Infinity;
    const km = kilometers(place, label);
    const names = namesOf(place);
    if (km <= SAME_PLACE_KM && !isAnonymous(label) && names.some((name) => normalizeName(name) === normalizeName(label.name))) return km;
    const sites = names.map((name) => siteMatch(label, { ...place, name }, km));
    return sites.includes('same') ? 1 + km : sites.includes('partial') ? 2 + km : Infinity;
  };
  for (const label of labels) {
    let host: LocatedPlace[] | undefined;
    let best = Infinity;
    for (const members of groups) {
      for (const place of members) {
        const value = rank(label, place);
        if (value < best) [best, host] = [value, members];
      }
    }
    // L'élément Wikidata du jardin ne décrit pas le château qui l'accueille.
    if (host) host.push({ ...label, wikidata_id: host.find((place) => place.wikidata_id)?.wikidata_id ?? null });
    else groups.push([label]);
  }
}

/** En dessous, une description ne dit guère plus que le nom : l'introduction de Wikipédia la remplace. */
export const SHORT_DESCRIPTION = 150;

type Described = Pick<Place, 'description' | 'description_source'>;

/** Prend le texte de Wikipédia s'il dit plus qu'une description trop courte. Les textes déjà pris à Wikipédia peuvent toujours s'allonger. */
export function withExtract({ description, description_source }: Described, extract: string | undefined): Described {
  const length = description?.length ?? 0;
  if (extract && extract.length > length && (length < SHORT_DESCRIPTION || description_source === 'wikipedia')) return { description: extract, description_source: 'wikipedia' };
  return { description, description_source };
}

/** Château sans historique ni article : « Château de Vaux, commune de Fouchères, inscrit MH en 1978. » */
function castleSummary(name: string, { commune, protection }: LocatedPlace): string {
  const label = name.replace(/ \([^)]*\)$/, '');
  return `${[label, commune && inCommune(commune), protection ?? 'protégé au titre des monuments historiques'].filter(Boolean).join(', ')}.`;
}

function describe(name: string, members: readonly LocatedPlace[], detail: WikidataDetails | undefined, extract: string | undefined): Described {
  const own = members.find((place) => place.description);
  const castle = members.find((place) => place.source === 'merimee' && place.categories.includes('chateau'));
  const [description, source] = own
    ? [own.description, own.source]
    : castle
      ? [castleSummary(name, castle), castle.source]
      : [detail?.description ?? null, 'wikidata'];
  return withExtract({ description, description_source: description ? source : null }, extract);
}

export function combine(
  members: readonly LocatedPlace[],
  details: ReadonlyMap<string, WikidataDetails>,
  extracts: ReadonlyMap<string, string> = new Map(),
): MergedPlace {
  const sorted = members.toSorted((a, b) => sourceRank(a.source) - sourceRank(b.source) || (a.source_id < b.source_id ? -1 : 1));
  const [main] = sorted;
  if (!main) throw new Error('Groupe vide');
  const wikidataId = sorted.find((place) => place.wikidata_id)?.wikidata_id ?? null;
  const detail = wikidataId ? details.get(wikidataId) : undefined;
  const local = pickLocalName(detail?.local_names ?? [], main.dept);

  const categories = new Set<CategoryCode>(sorted.flatMap((place) => place.categories));
  const list = [...categories].sort();
  // Les titres de Mérimée et de Muséofile sont souvent génériques (« Église », « Musée historique ») : le libellé Wikidata est plus parlant.
  const name = (['merimee', 'museofile'].includes(main.source) ? detail?.name : null) ?? (main.source === 'merimee' ? precise(main) : main.name);

  return {
    name,
    name_local: local?.name ?? null,
    name_local_lang: local?.lang ?? null,
    alias: main.alias ?? null,
    ...describe(name, sorted, detail, wikidataId ? extracts.get(wikidataId) : undefined),
    category: mainCategory(list),
    categories: list,
    lat: main.lat,
    lng: main.lng,
    dept: main.dept,
    ...regionsOf(main.dept),
    source: main.source,
    source_id: main.source_id,
    wikidata_id: wikidataId,
    images: detail?.images ?? [],
    url_official: sorted.find((place) => place.url_official)?.url_official ?? detail?.url_official ?? null,
    url_wikipedia: detail?.url_wikipedia ?? null,
    unesco_year: sorted.find((place) => place.unesco_year)?.unesco_year ?? null,
    sources: sorted.map(({ source, source_id }) => ({ source, source_id })),
  };
}
