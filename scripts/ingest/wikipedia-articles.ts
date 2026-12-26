/**
 * Complète les fiches trop courtes avec la suite de leur article en français, puis met à jour le catalogue exporté, sans base ni fusion.
 * L'API des extraits ne donne qu'un article entier par appel : on lit donc le texte source, 50 articles à la fois.
 */
import { longerExtract } from '../lib/articles.ts';
import { corrector, loadCorrections } from '../lib/corrections.ts';
import { readDetails, writeDetails } from '../lib/details.ts';
import { cached, fetchText } from '../lib/http.ts';
import { SHORT_DESCRIPTION, withExtract } from '../lib/merge.ts';
import { readNormalized, wikipediaExtract, writeNormalized, type WikipediaExtract } from '../lib/normalized.ts';
import { chunk, shortHash } from '../lib/sparql.ts';
import { articleTitle } from '../lib/text.ts';

const API = 'https://fr.wikipedia.org/w/api.php';
/** Maximum accepté par l'API pour le contenu des pages. */
const BATCH = 50;

interface SourceResponse {
  continue?: unknown;
  query?: {
    normalized?: { from: string; to: string }[];
    redirects?: { from: string; to: string }[];
    pages: { title: string; revisions?: { slots: { main: { content: string } } }[] }[];
  };
}

const fetchBatch = (titles: string): Promise<string> =>
  cached(`wikipedia-articles/lot-${shortHash(titles)}.json`, () =>
    fetchText(API, {
      init: {
        method: 'POST',
        body: new URLSearchParams({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', redirects: '1', format: 'json', formatversion: '2', titles }),
      },
      attempts: 60,
      check: (body) => {
        const answer = JSON.parse(body) as SourceResponse;
        if (!answer.query || answer.continue) throw new Error(`Réponse Wikipédia incomplète : ${body.slice(0, 200)}`);
      },
    }),
  );

const correct = corrector(await loadCorrections());
const details = await readDetails();
const intros = new Map((await readNormalized('wikipedia', wikipediaExtract)).map(({ wikidata_id, text }) => [wikidata_id, text]));
// Les fiches déjà complétées ne sont plus courtes : sans elles, relancer le script les oublierait.
const done = new Set((await readNormalized('wikipedia-articles', wikipediaExtract)).map(({ wikidata_id }) => wikidata_id));
const short = [...details].flatMap(([id, { wikidata_id, url_wikipedia, description }]) =>
  wikidata_id && url_wikipedia && ((description?.length ?? 0) < SHORT_DESCRIPTION || done.has(wikidata_id)) ? [{ id, wikidata_id, title: articleTitle(url_wikipedia) }] : [],
);

const sources = new Map<string, string>();
const batches = chunk([...new Set(short.map(({ title }) => title))].sort(), BATCH);
for (const batch of batches) {
  const { query } = JSON.parse(await fetchBatch(batch.join('|'))) as SourceResponse;
  for (const page of query?.pages ?? []) sources.set(page.title, page.revisions?.[0]?.slots.main.content ?? '');
  for (const { from, to } of [...(query?.redirects ?? []), ...(query?.normalized ?? [])]) sources.set(from, sources.get(to) ?? '');
}

const extracts = new Map<string, WikipediaExtract>();
const counts = { updated: 0, notLonger: 0, noParagraph: 0, failed: 0 };
for (const { id, wikidata_id, title } of short) {
  const intro = intros.get(wikidata_id);
  const source = sources.get(title);
  const place = details.get(id);
  if (!intro || !source || !place) {
    counts.failed++;
    continue;
  }
  const text = longerExtract(intro, source);
  if (!text) {
    counts.noParagraph++;
    continue;
  }
  extracts.set(wikidata_id, { wikidata_id, text });
  const described = withExtract(place, text);
  if (described.description === text) counts.updated++;
  else counts.notLonger++;
  details.set(id, { ...place, ...described, description: correct(id, 'description', described.description) });
}
await writeNormalized('wikipedia-articles', wikipediaExtract, [...extracts.values()].sort((a, b) => (a.wikidata_id < b.wikidata_id ? -1 : 1)));
await writeDetails(details);
console.log(
  `[wikipedia-articles] traitées ${short.length} | mises à jour ${counts.updated} | ` +
    `ignorées ${counts.noParagraph + counts.notLonger} (rien d'utile à ajouter ${counts.noParagraph}, pas plus long ${counts.notLonger}) | en échec ${counts.failed}`,
);
