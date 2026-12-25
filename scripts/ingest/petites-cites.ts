/** Petites Cités de Caractère, liste d'août 2023 publiée sur data.gouv.fr (Licence Ouverte). */
import { parse } from 'csv-parse/sync';
import { cached, fetchText } from '../lib/http.ts';
import { ImportLog } from '../lib/log.ts';
import { parseNumber } from '../lib/text.ts';
import { writeVillages } from '../lib/villages.ts';

const CSV_URL =
  'https://static.data.gouv.fr/resources/petites-cites-de-caractere-de-france-aout-2023/20230906-082506/petites-cites-de-caracteres-2023.csv';

interface Row {
  id: string;
  nom: string;
  commune: string;
  code_departement: string;
  source_url_wikipedia: string;
  lat_4326: string;
  long_4326: string;
}

const csv = await cached('villages/petites-cites.csv', () => fetchText(CSV_URL));
const rows = parse<Row>(csv, { columns: true, bom: true, skip_empty_lines: true });
const present = (value: string): string | null => (value && value !== 'NULL' ? value.trim() : null);

await writeVillages(
  'petites_cites',
  rows.map((row) => ({
    id: row.id,
    name: present(row.nom) ?? row.commune,
    lat: parseNumber(row.lat_4326),
    lng: parseNumber(row.long_4326),
    commune: present(row.commune),
    dept: present(row.code_departement),
    wikipedia: present(row.source_url_wikipedia) ?? '',
  })),
  new ImportLog('petites_cites'),
);
