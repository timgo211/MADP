/** Introduction de l'article en français de chaque lieu connu de Wikidata, pour les fiches sans vraie description. */
import { cached, fetchText } from '../lib/http.ts';
import { ImportLog } from '../lib/log.ts';
import { readNormalized, wikidataDetails, wikipediaExtract, writeNormalized, type WikipediaExtract } from '../lib/normalized.ts';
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

const log = new ImportLog('wikipedia');
const articles = (await readNormalized('wikidata-details', wikidataDetails)).flatMap(({ wikidata_id, url_wikipedia }) =>
  url_wikipedia ? [{ wikidata_id, title: titleOf(url_wikipedia) }] : [],
);
const extracts: WikipediaExtract[] = [];
const batches = chunk(articles, BATCH);
for (const [index, batch] of batches.entries()) {
  const { query } = JSON.parse(await fetchBatch(batch.map(({ title }) => title).join('|'))) as ExtractResponse;
  const pages = new Map(query.pages.map((page) => [page.title, page.extract]));
  const renamed = new Map([...(query.normalized ?? []), ...(query.redirects ?? [])].map(({ from, to }) => [from, to]));
  for (const { wikidata_id, title } of batch) {
    log.read++;
    const normal = renamed.get(title) ?? title;
    const text = (pages.get(renamed.get(normal) ?? normal) ?? '').replace(/\s+/g, ' ').replace(/\s*\(\s*[,;]?\s*\)/g, '').trim();
    if (text) extracts.push({ wikidata_id, text: truncate(text, MAX_LENGTH) });
    else log.reject('sans_introduction');
  }
  if ((index + 1) % 50 === 0) console.log(`[wikipedia] ${index + 1}/${batches.length} lots`);
}
log.inserted = extracts.length;
await writeNormalized('wikipedia', wikipediaExtract, extracts);
console.log(String(log));
