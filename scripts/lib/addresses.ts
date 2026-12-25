/** Géocodage par lots de la Base adresse nationale : service public, gratuit et sans clé (Licence Ouverte). */
import { createHash } from 'node:crypto';
import { parse } from 'csv-parse/sync';
import { cached, fetchText } from './http.ts';
import { parseNumber } from './text.ts';

const URL_BATCH = 'https://api-adresse.data.gouv.fr/search/csv/';

export interface AddressQuery {
  id: string;
  text: string;
  /** Code INSEE : la recherche ne sort pas de la commune. */
  insee: string;
}

export interface Located {
  lat: number;
  lng: number;
  /** Confiance, de 0 à 1. */
  score: number;
  city: string;
}

export async function locate(queries: readonly AddressQuery[], name: string): Promise<Map<string, Located>> {
  const quote = (value: string): string => `"${value.replaceAll('"', '""')}"`;
  const csv = ['id,text,insee', ...queries.map(({ id, text, insee }) => [id, text, insee].map(quote).join(','))].join('\n');
  const hash = createHash('sha1').update(csv).digest('hex').slice(0, 12);
  const answer = await cached(`adresses/${name}-${hash}.csv`, () => {
    const body = new FormData();
    body.append('data', new Blob([csv], { type: 'text/csv' }), 'lieux.csv');
    body.append('columns', 'text');
    body.append('citycode', 'insee');
    return fetchText(URL_BATCH, { init: { method: 'POST', body }, timeoutMs: 300_000 });
  });
  const found = new Map<string, Located>();
  for (const row of parse<Record<string, string>>(answer, { columns: true, bom: true })) {
    const [lat, lng] = [parseNumber(row.latitude), parseNumber(row.longitude)];
    if (row.id && lat !== null && lng !== null) found.set(row.id, { lat, lng, score: parseNumber(row.result_score) ?? 0, city: row.result_city ?? '' });
  }
  return found;
}
