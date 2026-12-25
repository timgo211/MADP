/** Liste officielle du patrimoine mondial, limitée aux biens français. */
import { XMLParser } from 'fast-xml-parser';
import { cached, fetchText } from '../lib/http.ts';
import { ImportLog } from '../lib/log.ts';
import { bySourceId, normalizedPlace, writeNormalized, type NormalizedPlace } from '../lib/normalized.ts';
import { entityId, sparql } from '../lib/sparql.ts';
import { decodeEntities, htmlToText, normalizeName, parseNumber } from '../lib/text.ts';

const LIST_URL = 'https://whc.unesco.org/fr/list/xml/';

interface Poi {
  latitude: string;
  longitude: string;
  iso2: string;
}
interface UnescoRow {
  id_number: string;
  site: string;
  short_description: string;
  iso_code: string;
  date_inscribed: string;
  http_url: string;
  geolocations: { poi?: Poi[] } | '';
}
interface WikidataSite {
  id: string;
  name: string;
  lat: number | null;
  lng: number | null;
  sitelinks: number;
  illustrated: boolean;
}

/** Éléments Wikidata portant un numéro UNESCO : ils donnent les photos et les coordonnées manquantes. */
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
    // « 600bis » ou « 228rev » : même bien, étendu ou révisé. « 1321-003 » n'en est qu'un élément.
    unesco: (row.unesco ?? '').replace(/(bis|ter|quater|rev)+$/i, ''),
    id: entityId(row.item),
    name: row.nom ?? '',
    lat: parseNumber(row.lat),
    lng: parseNumber(row.lng),
    sitelinks: Number(row.liens),
    illustrated: row.illustre === 'true',
  }));
  return Map.groupBy(sites, (site) => site.unesco);
}

/** Plusieurs éléments peuvent partager un numéro : on préfère celui qui a une photo, puis le même nom, puis le plus traduit. */
function bestMatch(name: string, candidates: WikidataSite[]): WikidataSite | undefined {
  const words = new Set(normalizeName(name).split(' '));
  const score = (site: WikidataSite): number => {
    const other = normalizeName(site.name).split(' ');
    return other.filter((word) => words.has(word)).length / Math.max(words.size, other.length);
  };
  return candidates.toSorted((a, b) => Number(b.illustrated) - Number(a.illustrated) || score(b) - score(a) || b.sitelinks - a.sitelinks)[0];
}

const log = new ImportLog('unesco');
const xml = await cached('unesco/list-fr.xml', () => fetchText(LIST_URL));
const parser = new XMLParser({ parseTagValue: false, processEntities: false, isArray: (name) => name === 'poi' || name === 'row' });
const { query } = parser.parse(xml) as { query: { row: UnescoRow[] } };
const french = query.row.filter((row) => row.iso_code.split(',').includes('fr'));
const wikidata = await wikidataSites();

const places: NormalizedPlace[] = [];
for (const row of french) {
  log.read++;
  const name = htmlToText(decodeEntities(row.site));
  const match = bestMatch(name, wikidata.get(row.id_number) ?? []);
  // Un bien transnational ou en série est placé sur son premier élément français.
  const poi = row.geolocations ? row.geolocations.poi?.find(({ iso2 }) => iso2 === 'fr') : undefined;
  const lat = parseNumber(poi?.latitude) ?? match?.lat ?? null;
  const lng = parseNumber(poi?.longitude) ?? match?.lng ?? null;
  // Sans coordonnées, le bien est tout de même écrit : la fusion le consignera dans rejects.json.
  if (lat === null || lng === null) console.warn(`[unesco] sans coordonnées : ${row.id_number} ${name}`);
  places.push({
    source: 'unesco',
    source_id: row.id_number,
    name,
    description: htmlToText(decodeEntities(row.short_description)) || null,
    categories: ['unesco'],
    lat,
    lng,
    commune: null,
    dept: null,
    wikidata_id: match?.id ?? null,
    url_official: row.http_url,
    unesco_year: Number(row.date_inscribed),
  });
}
log.inserted = places.length;
await writeNormalized('unesco', normalizedPlace, places.sort(bySourceId));
console.log(String(log));
