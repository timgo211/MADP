/**
 * Patrimoine mondial, limité aux biens français.
 * La liste officielle dit quels biens sont inscrits, avec leur année et leur description (CC BY-SA 3.0 IGO).
 * Noms et coordonnées viennent de Wikidata (CC0) : l'UNESCO demande une autorisation pour republier les siens.
 */
import { XMLParser } from 'fast-xml-parser';
import { DepartmentResolver } from '../lib/geo.ts';
import { cached, fetchText } from '../lib/http.ts';
import { ImportLog } from '../lib/log.ts';
import { bySourceId, normalizedPlace, writeNormalized, type NormalizedPlace } from '../lib/normalized.ts';
import { entityId, sparql } from '../lib/sparql.ts';
import { capitalize, decodeEntities, htmlToText, normalizeName, parseNumber } from '../lib/text.ts';

const LIST_URL = 'https://whc.unesco.org/fr/list/xml/';

interface UnescoRow {
  id_number: string;
  site: string;
  short_description: string;
  iso_code: string;
  date_inscribed: string;
  http_url: string;
}
interface WikidataSite {
  id: string;
  /** Numéro tel qu'écrit : « 1321-003 » est le troisième élément du bien 1321. */
  number: string;
  name: string;
  lat: number | null;
  lng: number | null;
  sitelinks: number;
  illustrated: boolean;
}

/** Éléments Wikidata portant un numéro UNESCO, rangés par bien. */
async function wikidataSites(): Promise<Map<string, WikidataSite[]>> {
  const rows = await sparql(
    `SELECT DISTINCT ?item ?unesco ?nom ?liens ?lat ?lng ?illustre WHERE {
      ?item wdt:P757 ?unesco ; wdt:P17 wd:Q142 ; wikibase:sitelinks ?liens .
      BIND(EXISTS { ?item wdt:P18 ?photo } AS ?illustre)
      OPTIONAL { ?item rdfs:label ?nom . FILTER(LANG(?nom) = "fr") }
      OPTIONAL { ?item wdt:P625 ?coord .
                 BIND(geof:latitude(?coord) AS ?lat) BIND(geof:longitude(?coord) AS ?lng) }
    }`,
    'unesco',
  );
  const sites = rows.map((row) => ({
    // « 600bis » ou « 228rev » : même bien, étendu ou révisé.
    number: (row.unesco ?? '').replace(/(bis|ter|quater|rev)+$/i, ''),
    id: entityId(row.item),
    name: row.nom ?? '',
    lat: parseNumber(row.lat),
    lng: parseNumber(row.lng),
    sitelinks: Number(row.liens),
    illustrated: row.illustre === 'true',
  }));
  return Map.groupBy(sites, (site) => site.number.replace(/-.*$/, ''));
}

/** Autres noms français des éléments, par identifiant. */
async function wikidataAliases(): Promise<Map<string, string[]>> {
  const rows = await sparql(
    `SELECT DISTINCT ?item ?alias WHERE {
      ?item wdt:P757 ?unesco ; wdt:P17 wd:Q142 ; skos:altLabel ?alias . FILTER(LANG(?alias) = "fr")
    }`,
    'unesco-alias',
  );
  const groups = Map.groupBy(rows, (row) => entityId(row.item));
  return new Map([...groups].map(([id, list]) => [id, list.map((row) => row.alias ?? '').sort()]));
}

type Position = Pick<WikidataSite, 'lat' | 'lng'>;

/** Élément français le plus connu d'un bien en série. */
async function mainPart(id: string): Promise<Position | undefined> {
  const rows = await sparql(
    `SELECT DISTINCT ?part ?liens ?lat ?lng WHERE {
      { ?part wdt:P361 wd:${id} } UNION { wd:${id} wdt:P527 ?part }
      ?part wdt:P17 wd:Q142 ; wikibase:sitelinks ?liens ; wdt:P625 ?coord .
      BIND(geof:latitude(?coord) AS ?lat) BIND(geof:longitude(?coord) AS ?lng)
    }`,
    'unesco-elements',
  );
  return rows
    .toSorted((a, b) => Number(b.liens) - Number(a.liens) || entityId(a.part).localeCompare(entityId(b.part)))
    .map((row) => ({ lat: parseNumber(row.lat), lng: parseNumber(row.lng) }))
    .find(inFrance);
}

/** Erreurs relevées dans Wikidata : Saint-Émilion y est à l'est du méridien de Greenwich au lieu de l'ouest. */
const EASTING_ERRORS = new Set(['932']);

/** Part de mots communs entre deux noms. */
function likeness(a: string, b: string): number {
  const words = new Set(normalizeName(a).split(' '));
  const other = normalizeName(b).split(' ');
  return other.filter((word) => words.has(word)).length / Math.max(words.size, other.length);
}

const log = new ImportLog('unesco');
const xml = await cached('unesco/list-fr.xml', () => fetchText(LIST_URL));
const parser = new XMLParser({ parseTagValue: false, processEntities: false, isArray: (name) => name === 'row' });
const { query } = parser.parse(xml) as { query: { row: UnescoRow[] } };
const french = query.row.filter((row) => row.iso_code.split(',').includes('fr'));
const wikidata = await wikidataSites();
const aliases = await wikidataAliases();
const resolver = await DepartmentResolver.load();
const inFrance = ({ lat, lng }: Position): boolean => lat !== null && lng !== null && resolver.resolve(lat, lng) !== null;

const places: NormalizedPlace[] = [];
for (const row of french) {
  log.read++;
  const officialName = htmlToText(decodeEntities(row.site));
  const items = wikidata.get(row.id_number) ?? [];
  // Plusieurs éléments peuvent partager un numéro : le nom le plus proche de l'officiel, puis le plus traduit.
  const whole = items
    .filter((site) => site.number === row.id_number)
    .toSorted((a, b) => likeness(officialName, b.name) - likeness(officialName, a.name) || b.sitelinks - a.sitelinks);
  const [site] = whole;
  if (!site?.name) {
    log.reject('absent_de_wikidata');
    console.warn(`[unesco] absent de Wikidata : ${row.id_number} ${officialName}`);
    continue;
  }
  const name = capitalize(site.name);
  // « Port de la Lune » se cherche plutôt à « Bordeaux, port de la Lune ».
  const [alias] = (aliases.get(site.id) ?? [])
    .filter((other) => likeness(officialName, other) > Math.max(likeness(officialName, name), 0.5))
    .toSorted((a, b) => likeness(officialName, b) - likeness(officialName, a) || b.length - a.length);
  const illustrated = whole.find((item) => item.illustrated) ?? site;
  // Le centre d'un bien transnational tombe parfois hors de France : on prend alors son premier élément français.
  const elements = items.filter((item) => item.number !== row.id_number).toSorted((a, b) => a.number.localeCompare(b.number, 'fr', { numeric: true }));
  const position: Position | undefined = [...whole, ...elements].find(inFrance) ?? (await mainPart(site.id));
  const lat = position?.lat ?? null;
  const lng = position?.lng && EASTING_ERRORS.has(row.id_number) ? -Math.abs(position.lng) : (position?.lng ?? null);
  // Sans coordonnées, le bien est tout de même écrit : la fusion le consignera dans rejects.json.
  if (lat === null || lng === null) console.warn(`[unesco] sans coordonnées : ${row.id_number} ${name}`);
  places.push({
    source: 'unesco',
    source_id: row.id_number,
    name,
    ...(alias && { alias: capitalize(alias) }),
    description: htmlToText(decodeEntities(row.short_description)) || null,
    categories: ['unesco'],
    lat,
    lng,
    commune: null,
    dept: null,
    wikidata_id: illustrated.id,
    url_official: row.http_url,
    unesco_year: Number(row.date_inscribed),
  });
}
log.inserted = places.length;
await writeNormalized('unesco', normalizedPlace, places.sort(bySourceId));
console.log(String(log));
