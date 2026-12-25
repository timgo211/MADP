/** Labels du ministère de la Culture (« Base des lieux ») : lecture des fiches et rattachement au lieu qui porte déjà le label. */
import type { CategoryCode } from '@atlas/shared';
import type { NormalizedPlace } from './normalized.ts';
import { entityId, type Row } from './sparql.ts';
import { htmlToText, normalizeName, parseNumber } from './text.ts';

/** Sources dont une fiche complète souvent un lieu déjà connu : les jardins d'un château, par exemple. */
export const LABEL_SOURCES: ReadonlySet<string> = new Set(['jardins_remarquables', 'maisons_des_illustres']);

/** Mots qui disent la nature du lieu et non son nom : « Jardins du château de Vauville » et « Château de Vauville » sont le même site. */
const KIND_WORDS = new Set(
  ('jardin jardins parc parcs potager arboretum roseraie labyrinthe ' +
    'chateau manoir domaine villa maison logis hotel palais abbaye prieure chartreuse commanderie fort donjon habitation pavillon ' +
    'musee museum ecomusee atelier natale demeure national nationale departemental departementale royal royaux son ses').split(' '),
);
const BUILDING = /\b(chateau|manoir|domaine|villa|maison|logis|hotel|palais|abbaye|prieure|chartreuse|commanderie|fort|donjon|habitation|pavillon|musee|museum|ecomusee|atelier|saline)\b/;
/** Seuls ces lieux peuvent recevoir un label : un village n'est pas le jardin qu'il abrite. */
const HOSTS: readonly CategoryCode[] = ['unesco', 'musee', 'chateau', 'site_classe', 'monument_historique', 'lieu_memoire', 'jardin_remarquable'];

/** Un parc s'étend loin de son château ; la maison et le musée d'un même personnage sont souvent deux adresses voisines. */
const SAME_SITE_KM = 1;
const SAME_HOUSE_KM = 0.1;
const ADJACENT_KM = 0.3;

const words = (name: string): string[] => normalizeName(name).split(' ').filter((word) => word && !KIND_WORDS.has(word));

/** La fiche du label désigne-t-elle le site de ce lieu, malgré des noms différents ? « partial » : l'un des deux noms contient l'autre. */
export function siteMatch(
  label: Pick<NormalizedPlace, 'name' | 'commune' | 'categories'>,
  host: Pick<NormalizedPlace, 'name' | 'categories'>,
  distanceKm: number,
): 'same' | 'partial' | null {
  const reach = label.categories.includes('maison_illustre') ? SAME_HOUSE_KM : SAME_SITE_KM;
  if (distanceKm > reach || !host.categories.some((category) => HOSTS.includes(category))) return null;
  const [mine, theirs] = [words(label.name), words(host.name)];
  if (mine.length === 0 || theirs.length === 0) return null;
  const building = BUILDING.test(normalizeName(label.name));
  if (mine.join(' ') === theirs.join(' ')) {
    // « Jardin d'Éguilles » porte le nom de la commune, pas celui du château voisin.
    return building || distanceKm <= ADJACENT_KM / 2 || mine.join(' ') !== normalizeName(label.commune ?? '') ? 'same' : null;
  }
  const [short, long] = mine.length < theirs.length ? [mine, theirs] : [theirs, mine];
  return building && distanceKm <= ADJACENT_KM && short.every((word) => long.includes(word)) ? 'partial' : null;
}

/** Champ de la Base des lieux : liste JSON de textes, parfois en HTML, où des guillemets ne sont pas toujours échappés. */
export function readList(value: string): string[] {
  const text = value.trim();
  if (!text) return [];
  let list: unknown;
  try {
    list = JSON.parse(text);
  } catch {
    list = text.replace(/^\["?|"?\]$/g, '').split('","').map((item) => item.replace(/\\"/g, '"').replace(/\\[nrt]/g, ' '));
  }
  return (Array.isArray(list) ? list : [text]).map((item) => htmlToText(String(item))).filter(Boolean);
}

/** « ST ANDRE DE MAJENCOULES » → « Saint-Andre-de-Majencoules ». Les accents sont perdus dans la source. */
function townCase(town: string): string {
  if (/\p{Ll}/u.test(town)) return town;
  return town
    .toLowerCase()
    .split(/[\s-]+/)
    .map((word) => ({ st: 'saint', ste: 'sainte' })[word] ?? word)
    .map((word, index) => (index > 0 && /^(de|du|des|la|le|les|en|et|sur|sous|au|aux|d|l)$/.test(word) ? word : word.charAt(0).toUpperCase() + word.slice(1)))
    .join('-')
    .replace(/^(Le|La|Les)-/, '$1 ');
}

/** La commune est en capitales sans accents dans son champ : « 19230 Ségur-le-Château », dans l'adresse, la donne mieux. */
export function townOf(address: string, fallback: string): string | null {
  const town = /\b\d{5}\s+([^,\d]+?)\s*(?:,|$)/.exec(address)?.[1] ?? fallback.trim();
  return town ? townCase(town) : null;
}

/** « Jardin des Plantes » existe dans plusieurs villes : on ajoute la commune aux noms qui ne disent pas où l'on est. */
export function withTown(name: string, town: string | null, ambiguous: boolean): string {
  if (!town || normalizeName(name).includes(normalizeName(town))) return name;
  const generic = !/\p{Lu}/u.test(name.slice(1).replace(/\b(Jardins?|Parc|Plantes|Ville)\b/g, ''));
  return generic || ambiguous ? `${name}, ${town}` : name;
}

interface LabelItem {
  id: string;
  name: string | null;
  lat: number | null;
  lng: number | null;
  reference: string | undefined;
}

/** Éléments Wikidata d'un label, du moins au plus traduit : le dernier l'emporte. */
export const itemsOf = (rows: readonly Row[]): LabelItem[] =>
  rows
    .toSorted((a, b) => Number(a.liens) - Number(b.liens) || (a.item ?? '').localeCompare(b.item ?? ''))
    .map((row) => ({ id: entityId(row.item), name: row.nom ?? null, lat: parseNumber(row.lat), lng: parseNumber(row.lng), reference: row.reference }));

/** L'élément trouvé et sa distance à la fiche. */
export interface FoundItem {
  id: string;
  km: number;
}

type Named = { name: string; lat: number; lng: number };

function compare(label: Named, item: Pick<LabelItem, 'name' | 'lat' | 'lng'>): { km: number; shared: boolean } {
  if (item.lat === null || item.lng === null) return { km: Infinity, shared: false };
  const mine = words(label.name);
  return { km: kilometers(label, { lat: item.lat, lng: item.lng }), shared: words(item.name ?? '').some((word) => mine.includes(word)) };
}

/** Élément Wikidata portant la référence du label, s'il est bien au même endroit : quelques références y sont interverties. */
const ITEM_KM = 3;
export function trustedItem(label: Named, item: Omit<LabelItem, 'reference'> | undefined): FoundItem | null {
  if (!item) return null;
  const { km, shared } = compare(label, item);
  return km <= (shared ? ITEM_KM : ADJACENT_KM) ? { id: item.id, km } : null;
}

/** Sans référence commune : l'élément le plus proche dont le nom partage un mot, à défaut celui qui est au même endroit. */
const SAME_SPOT_KM = 0.05;
export function nearestItem(label: Named, items: readonly LabelItem[]): FoundItem | null {
  const near = items
    .map((item) => ({ id: item.id, ...compare(label, item) }))
    .filter(({ km, shared }) => km <= (shared ? SAME_SITE_KM : SAME_SPOT_KM))
    .toSorted((a, b) => Number(b.shared) - Number(a.shared) || a.km - b.km);
  return near[0] ?? null;
}

export function kilometers(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180;
  const x = (b.lng - a.lng) * rad * Math.cos(((a.lat + b.lat) / 2) * rad);
  return Math.hypot(x, (b.lat - a.lat) * rad) * 6371;
}
