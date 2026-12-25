/** Les Plus Beaux Villages de France, liste publiée sur data.gouv.fr (licence ODbL). */
import { parse } from 'csv-parse/sync';
import { cached, fetchText } from '../lib/http.ts';
import { ImportLog } from '../lib/log.ts';
import { normalizeName, parseNumber } from '../lib/text.ts';
import { writeVillages } from '../lib/villages.ts';

const CSV_URL =
  'https://static.data.gouv.fr/resources/les-plus-beaux-villages-de-france-183-communes-labellisees-geolocalisees/20261009-092412/plus-beaux-villages-de-france.csv';

const csv = await cached('villages/plus-beaux-villages.csv', () => fetchText(CSV_URL));
const rows = parse<{ nom: string; latitude: string; longitude: string; wikipedia: string }>(csv, { columns: true, delimiter: ';', bom: true, skip_empty_lines: true });

await writeVillages(
  'plus_beaux_villages',
  rows.map(({ nom, latitude, longitude, wikipedia }) => ({
    id: normalizeName(nom).replace(/ /g, '-'),
    name: nom.trim(),
    lat: parseNumber(latitude),
    lng: parseNumber(longitude),
    commune: nom.trim(),
    dept: null,
    wikipedia,
  })),
  new ImportLog('plus_beaux_villages'),
);
