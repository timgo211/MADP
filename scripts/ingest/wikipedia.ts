/** Introduction de l'article en français de chaque lieu connu de Wikidata, pour les fiches sans vraie description. */
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { cached, fetchText } from '../lib/http.ts';
import { ImportLog } from '../lib/log.ts';
import { readNormalized, wikidataDetails, wikipediaExtract, writeNormalized, type WikipediaExtract } from '../lib/normalized.ts';
import { RAW_DIR } from '../lib/paths.ts';
import { chunk, shortHash } from '../lib/sparql.ts';
import { truncate } from '../lib/text.ts';

const API = 'https://fr.wikipedia.org/w/api.php';
/** Maximum accepté par l'API pour des introductions. */
const BATCH = 20;
const MAX_LENGTH = 600;

interface ExtractResponse {
  query: {
    normalized?: { from: string; to: string }[];
    redirects?: { from: string; to: string }[];
    pages: { title: string; extract?: string }[];
  };
}

const titleOf = (url: string): string => decodeURIComponent(url.replace(/^.*\/wiki\//, '')).replace(/_/g, ' ');

const fetchBatch = (titles: string): Promise<string> =>
  cached(`wikipedia/${shortHash(titles)}.json`, () =>
    fetchText(API, {
      init: {
        method: 'POST',
        body: new URLSearchParams({
          action: 'query', prop: 'extracts', exintro: '1', explaintext: '1', exlimit: 'max', redirects: '1', format: 'json', formatversion: '2', titles,
        }),
      },
      attempts: 40, // même limite de débit que Commons
      check: (body) => {
        if (!(JSON.parse(body) as Partial<ExtractResponse>).query) throw new Error(`Réponse Wikipédia inattendue : ${body.slice(0, 200)}`);
      },
    }),
  );

/** Titre demandé → introduction, vide si l'article n'en a pas. */
const known = new Map<string, string>();
function addResponse(text: string): void {
  const { query } = JSON.parse(text) as ExtractResponse;
  for (const page of query.pages) known.set(page.title, page.extract ?? '');
  // Les renommages s'enchaînent : titre corrigé, puis redirection.
  for (const { from, to } of [...(query.redirects ?? []), ...(query.normalized ?? [])]) known.set(from, known.get(to) ?? '');
}

/** Articles déjà lus, même si la liste des lieux a changé depuis. */
async function readCache(): Promise<void> {
  const directory = join(RAW_DIR, 'wikipedia');
  if (!existsSync(directory)) return;
  for (const file of (await readdir(directory)).filter((name) => name.endsWith('.json'))) addResponse(await readFile(join(directory, file), 'utf8'));
}

const log = new ImportLog('wikipedia');
const articles = (await readNormalized('wikidata-details', wikidataDetails)).flatMap(({ wikidata_id, url_wikipedia }) =>
  url_wikipedia ? [{ wikidata_id, title: titleOf(url_wikipedia) }] : [],
);
await readCache();
const batches = chunk([...new Set(articles.map(({ title }) => title))].filter((title) => !known.has(title)), BATCH);
for (const [index, batch] of batches.entries()) {
  addResponse(await fetchBatch(batch.join('|')));
  if ((index + 1) % 50 === 0) console.log(`[wikipedia] ${index + 1}/${batches.length} lots`);
}
const extracts: WikipediaExtract[] = [];
for (const { wikidata_id, title } of articles) {
  log.read++;
  const text = (known.get(title) ?? '').replace(/\s+/g, ' ').replace(/\s*\(\s*[,;]?\s*\)/g, '').trim();
  if (text) extracts.push({ wikidata_id, text: truncate(text, MAX_LENGTH) });
  else log.reject('sans_introduction');
}
log.inserted = extracts.length;
await writeNormalized('wikipedia', wikipediaExtract, extracts);
console.log(String(log));
