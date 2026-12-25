import { createHash } from 'node:crypto';
import { cached, fetchText, HttpError } from './http.ts';

const ENDPOINT = 'https://query.wikidata.org/sparql';

export type Row = Record<string, string | undefined>;

interface SparqlResponse {
  results: { bindings: Record<string, { value: string }>[] };
}

/** Lance une requête Wikidata. La réponse est gardée dans data/raw/wikidata. */
export async function sparql(query: string, label: string, attempts = 6): Promise<Row[]> {
  const text = await cached(`wikidata/${label}-${shortHash(query)}.json`, () =>
    fetchText(ENDPOINT, {
      init: {
        method: 'POST',
        headers: { Accept: 'application/sparql-results+json' },
        body: new URLSearchParams({ query }),
      },
      attempts,
      timeoutMs: 70_000,
      // Passé 60 secondes, Wikidata coupe la réponse au milieu du JSON.
      check: (body) => void JSON.parse(body),
    }),
  );
  const { results } = JSON.parse(text) as SparqlResponse;
  return results.bindings.map((binding) =>
    Object.fromEntries(Object.entries(binding).map(([key, cell]) => [key, cell.value])),
  );
}

/** Lance une requête par lots d'identifiants, en coupant en deux les lots trop lourds pour Wikidata. */
export async function sparqlBatches(
  ids: readonly string[],
  size: number,
  query: (batch: readonly string[]) => string,
  label: string,
): Promise<Row[]> {
  const run = async (batch: readonly string[]): Promise<Row[]> => {
    if (batch.length === 1) return sparql(query(batch), label);
    try {
      return await sparql(query(batch), label, 1);
    } catch (error) {
      // Trop d'appels : le lot n'est pas en cause, on attend et on le relance tel quel.
      if (error instanceof HttpError && error.status === 429) return sparql(query(batch), label);
      const middle = Math.ceil(batch.length / 2);
      return [...(await run(batch.slice(0, middle))), ...(await run(batch.slice(middle)))];
    }
  };
  const rows: Row[] = [];
  for (const batch of chunk(ids, size)) rows.push(...(await run(batch)));
  return rows;
}

export const shortHash = (text: string): string =>
  createHash('sha256').update(text).digest('hex').slice(0, 12);

/** 'http://www.wikidata.org/entity/Q142' → 'Q142' */
export const entityId = (uri: string | undefined): string => (uri ?? '').replace(/^.*\//, '');

export function chunk<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
  return chunks;
}
