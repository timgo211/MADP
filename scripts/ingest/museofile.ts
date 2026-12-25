/** Musées de France : base Muséofile du ministère de la Culture (Licence Ouverte). */
import { parse } from 'csv-parse/sync';
import { cached, fetchText } from '../lib/http.ts';
import { ImportLog } from '../lib/log.ts';
import { bySourceId, normalizedPlace, writeNormalized, type NormalizedPlace } from '../lib/normalized.ts';
import { entityId, sparql } from '../lib/sparql.ts';
import { capitalize, normalizeName, parseNumber, safeUrl, truncate } from '../lib/text.ts';
import { museofileQuery } from '../lib/wikidata-queries.ts';

const CSV_URL = 'https://ministere-culture.s3.sbg.io.cloud.ovh.net/POP/museofile.csv';

interface MuseumRow {
  Identifiant: string;
  Nom_officiel: string;
  Ville: string;
  Departement: string;
  URL: string;
  Histoire: string;
  Coordonnees: string;
}

/** « Musée historique » ne dit pas où l'on est : on ajoute la ville si le nom ne la contient pas. */
function fullName(name: string, town: string): string {
  const known = town === '' || normalizeName(name).includes(normalizeName(town));
  return capitalize(known ? name : `${name}, ${town}`);
}

const csv = await cached('museofile/museofile.csv', () => fetchText(CSV_URL));
const rows = parse<MuseumRow>(csv, { columns: true, delimiter: '|', bom: true, relax_quotes: true, skip_empty_lines: true });
const items = new Map(
  (await sparql(museofileQuery, 'museofile'))
    .sort((a, b) => Number(a.liens) - Number(b.liens)) // le plus traduit l'emporte
    .map((row) => [row.museofile, entityId(row.item)]),
);

const log = new ImportLog('museofile');
const places = new Map<string, NormalizedPlace>();
for (const row of rows) {
  log.read++;
  const id = row.Identifiant.trim();
  const name = row.Nom_officiel.trim();
  if (!id || !name) {
    log.reject('sans_identifiant_ou_nom');
    continue;
  }
  if (places.has(id)) {
    log.deduplicated++;
    continue;
  }
  const [lat, lng] = row.Coordonnees.split(',').map(parseNumber);
  const located = lat != null && lng != null;
  places.set(id, {
    source: 'museofile',
    source_id: id,
    name: fullName(name, row.Ville.trim()),
    description: truncate(row.Histoire.replace(/\s+/g, ' ').trim(), 800) || null,
    categories: ['musee'],
    lat: located ? lat : null,
    lng: located ? lng : null,
    commune: row.Ville.trim() || null,
    dept: row.Departement.trim() || null,
    wikidata_id: items.get(id) ?? null,
    url_official: safeUrl(row.URL),
    unesco_year: null,
  });
}
log.inserted = places.size;
await writeNormalized('museofile', normalizedPlace, [...places.values()].sort(bySourceId));
console.log(String(log));
console.log(`[museofile] ${[...places.values()].filter((place) => place.wikidata_id).length} musées reliés à Wikidata`);
