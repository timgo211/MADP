/**
 * Base Mérimée : tous les immeubles protégés au titre des monuments historiques.
 * Le tri se fait à la fusion, avec la liste merimee-selection.json produite par wikidata.ts.
 */
import { parse } from 'csv-parse/sync';
import { cached, fetchText } from '../lib/http.ts';
import { ImportLog } from '../lib/log.ts';
import { bySourceId, normalizedPlace, writeNormalized, type NormalizedPlace } from '../lib/normalized.ts';
import { exclusionOf, isCastle, protectionOf, readCoordinates } from '../lib/merimee.ts';
import { capitalize, truncate } from '../lib/text.ts';

/** Adresse stable de data.gouv.fr, qui redirige vers le fichier du ministère de la Culture. */
const CSV_URL = 'https://www.data.gouv.fr/api/1/datasets/r/3a52af4a-f9da-4dcc-8110-b07774dfb3bc';

interface MerimeeRow {
  Reference: string;
  Titre_editorial_de_la_notice: string;
  Denomination_de_l_edifice: string;
  Commune_forme_editoriale: string;
  Departement_format_numerique: string;
  Historique: string;
  coordonnees_au_format_WGS84: string;
  Date_et_typologie_de_la_protection: string;
  Precision_de_la_protection: string;
  Typologie_du_dossier: string;
  etat_de_conservation: string;
}

const csv = await cached('merimee/merimee.csv', () => fetchText(CSV_URL, { timeoutMs: 300_000 }));
const rows = parse<MerimeeRow>(csv, { columns: true, delimiter: '|', bom: true, relax_quotes: true, skip_empty_lines: true });

const log = new ImportLog('merimee');
const places = new Map<string, NormalizedPlace>();
let withoutCoordinates = 0;
let castles = 0;
for (const row of rows) {
  log.read++;
  const id = row.Reference.trim();
  const name = (row.Titre_editorial_de_la_notice || row.Denomination_de_l_edifice).trim();
  if (!id || !name) {
    log.reject('sans_reference_ou_titre');
    continue;
  }
  if (places.has(id)) {
    log.deduplicated++;
    continue;
  }
  const position = readCoordinates(row.coordonnees_au_format_WGS84);
  if (!position) withoutCoordinates++;
  const castle = isCastle(row.Denomination_de_l_edifice);
  if (castle) castles++;
  const protection = castle ? protectionOf(row.Date_et_typologie_de_la_protection) : null;
  const excluded = castle ? exclusionOf(row) : null;
  places.set(id, {
    source: 'merimee',
    source_id: id,
    name: capitalize(name),
    description: truncate(row.Historique.replace(/\s+/g, ' ').trim(), 800) || null,
    categories: castle ? ['chateau', 'monument_historique'] : ['monument_historique'],
    lat: position?.lat ?? null,
    lng: position?.lng ?? null,
    commune: row.Commune_forme_editoriale.trim() || null,
    dept: row.Departement_format_numerique.trim() || null,
    wikidata_id: null,
    url_official: null,
    ...(protection && { protection }),
    ...(excluded && { excluded }),
    unesco_year: null,
  });
}
log.inserted = places.size;
await writeNormalized('merimee', normalizedPlace, [...places.values()].sort(bySourceId));
console.log(String(log));
console.log(`[merimee] ${castles} châteaux et manoirs`);
console.log(`[merimee] ${withoutCoordinates} notices sans coordonnées, à compléter par Wikidata à la fusion`);
