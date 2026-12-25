/** Jardins remarquables : liste du ministère de la Culture (Licence Ouverte), reliée à Wikidata par la référence du label. */
import { parse } from 'csv-parse/sync';
import { cached, fetchText } from '../lib/http.ts';
import { readList, townOf, trustedItem, withTown } from '../lib/labels.ts';
import { ImportLog } from '../lib/log.ts';
import { bySourceId, normalizedPlace, writeNormalized, type NormalizedPlace } from '../lib/normalized.ts';
import { entityId, sparql } from '../lib/sparql.ts';
import { capitalize, normalizeName, parseNumber, safeUrl, truncate } from '../lib/text.ts';
import { gardensQuery } from '../lib/wikidata-queries.ts';

const SOURCE = 'jardins_remarquables';
const CSV_URL = 'https://ministere-culture.s3.sbg.io.cloud.ovh.net/BASE_DES_LIEUX/base_des_lieux_labels_jardins_remarquables.csv';

interface GardenRow {
  id: string;
  nom_du_jardin: string;
  commune: string;
  code_departement: string;
  adresse_complete: string;
  adresse_entree_public: string;
  latitude: string;
  longitude: string;
  site_internet_et_autres_liens: string;
  annee_obtention: string;
  description: string;
  ref_merimee_jardin_remarquable: string;
}

/** Fiches dont le nom réunit plusieurs lieux ou s'écarte du nom d'usage : sans cela, elles doublent un lieu déjà connu. */
const NAMES: Readonly<Record<string, string>> = {
  'Musée du Louvre et jardin des Tuileries': 'Jardin des Tuileries',
  'Jardin des Plantes et grandes serres': 'Jardin des Plantes',
  'Domaine du Palais-Royal': 'Palais-Royal',
  'Musée franco-américain et jardins du Nouveau Monde': 'Musée franco-américain du château de Blérancourt',
};

const csv = await cached('labels/jardins-remarquables.csv', () => fetchText(CSV_URL));
const rows = parse<GardenRow>(csv, { columns: true, delimiter: ';', bom: true, relax_quotes: true, skip_empty_lines: true });
const items = new Map(
  (await sparql(gardensQuery, 'jardins-remarquables'))
    .sort((a, b) => Number(a.liens) - Number(b.liens) || (a.item ?? '').localeCompare(b.item ?? '')) // le plus traduit l'emporte
    .map((row) => [row.reference, { id: entityId(row.item), name: row.nom ?? null, lat: parseNumber(row.lat), lng: parseNumber(row.lng) }]),
);
const namesakes = Map.groupBy(rows, (row) => normalizeName(row.nom_du_jardin));

const log = new ImportLog(SOURCE);
const places = new Map<string, NormalizedPlace>();
for (const row of rows) {
  log.read++;
  const id = row.id.trim();
  const official = row.nom_du_jardin.replace(/\s+/g, ' ').trim();
  if (!id || !official) {
    log.reject('sans_identifiant_ou_nom');
    continue;
  }
  if (places.has(id)) {
    log.deduplicated++;
    continue;
  }
  const name = capitalize(NAMES[official] ?? official);
  const town = townOf(row.adresse_complete || row.adresse_entree_public, row.commune);
  const lat = parseNumber(row.latitude);
  const lng = parseNumber(row.longitude);
  const located = lat !== null && lng !== null;
  const summary = [name, town && `à ${town}`, `label Jardin remarquable${row.annee_obtention ? ` obtenu en ${row.annee_obtention}` : ''}`];
  places.set(id, {
    source: SOURCE,
    source_id: id,
    name: withTown(name, town, (namesakes.get(normalizeName(official))?.length ?? 0) > 1),
    description: truncate(readList(row.description).join(' '), 800) || `${summary.filter(Boolean).join(', ')}.`,
    categories: ['jardin_remarquable'],
    lat: located ? lat : null,
    lng: located ? lng : null,
    commune: town,
    dept: row.code_departement.trim() || null,
    wikidata_id: located ? trustedItem({ name, lat, lng }, items.get(row.ref_merimee_jardin_remarquable.trim())) : null,
    url_official: safeUrl(readList(row.site_internet_et_autres_liens)[0]),
    unesco_year: null,
  });
}
log.inserted = places.size;
await writeNormalized(SOURCE, normalizedPlace, [...places.values()].sort(bySourceId));
console.log(String(log));
console.log(`[${SOURCE}] ${[...places.values()].filter((place) => place.wikidata_id).length} jardins reliés à Wikidata`);
