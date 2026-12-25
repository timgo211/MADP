import { mainCategory, regionsOf, type CategoryCode, type Place } from '@atlas/shared';
import { pickLocalName } from './languages.ts';
import type { MerimeeSelection, NormalizedPlace, WikidataDetails } from './normalized.ts';
import { normalizeName } from './text.ts';

/** Deux lieux de même nom à moins de 500 m sont le même lieu. */
const SAME_PLACE_KM = 0.5;
/** La première source fournit le nom et les coordonnées du lieu fusionné. */
const SOURCE_PRIORITY = [
  'unesco',
  'merimee',
  'plus_beaux_villages',
  'petites_cites',
  'art_et_histoire',
  'wikidata',
  'museofile',
  'sites_classes',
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

function distanceKm(a: LocatedPlace, b: LocatedPlace): number {
  const rad = Math.PI / 180;
  const x = (b.lng - a.lng) * rad * Math.cos(((a.lat + b.lat) / 2) * rad);
  return Math.hypot(x, (b.lat - a.lat) * rad) * 6371;
}

const hasMerimee = (members: readonly LocatedPlace[]): boolean => members.some(({ source }) => source === 'merimee');

/** « Église » ou « Hôtel de Ville » ne dit pas où : on ajoute la commune. */
function precise({ name, commune }: LocatedPlace): string {
  const generic = !/\p{Lu}/u.test(name.slice(1).replace(/\b(Ville|Justice|Sous-Préfet)\b/g, ''));
  return generic && commune ? `${name} (${commune})` : name;
}

/** Regroupe les notices d'un même lieu : par identifiant Wikidata, puis par nom et proximité. */
export function groupDuplicates(places: readonly LocatedPlace[]): LocatedPlace[][] {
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
          other.members.some((a) => group.members.some((b) => distanceKm(a, b) <= SAME_PLACE_KM)),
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
  return result;
}

/** En dessous, une description ne dit guère plus que le nom : l'introduction de Wikipédia la remplace. */
const SHORT_DESCRIPTION = 150;

/** « commune du Mans », « commune d'Albi ». */
function inCommune(commune: string): string {
  if (/^Les? /.test(commune)) return `commune ${commune.startsWith('Les') ? 'des' : 'du'} ${commune.replace(/^Les? /, '')}`;
  return `commune ${/^[AEIOUÉÈÊÎÔ]/i.test(commune) ? "d'" : 'de '}${commune}`;
}

/** Château sans historique ni article : « Château de Vaux, commune de Fouchères, inscrit MH en 1978. » */
function castleSummary(name: string, { commune, protection }: LocatedPlace): string {
  const label = name.replace(/ \([^)]*\)$/, '');
  return `${[label, commune && inCommune(commune), protection ?? 'protégé au titre des monuments historiques'].filter(Boolean).join(', ')}.`;
}

function describe(name: string, members: readonly LocatedPlace[], detail: WikidataDetails | undefined, extract: string | undefined): Pick<Place, 'description' | 'description_source'> {
  const own = members.find((place) => place.description);
  const castle = members.find((place) => place.source === 'merimee' && place.categories.includes('chateau'));
  const [description, source] = own
    ? [own.description, own.source]
    : castle
      ? [castleSummary(name, castle), castle.source]
      : [detail?.description ?? null, 'wikidata'];
  if (extract && extract.length > (description?.length ?? 0) && (description?.length ?? 0) < SHORT_DESCRIPTION) {
    return { description: extract, description_source: 'wikipedia' };
  }
  return { description, description_source: description ? source : null };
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
  // Un château protégé a sa catégorie : il ne compte pas aussi parmi les monuments historiques.
  if (categories.has('chateau')) categories.delete('monument_historique');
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
