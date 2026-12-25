/** Wikipédia en français, interrogée à travers le service de Wikidata. */
import type { CategoryCode } from '@atlas/shared';
import type { ImportLog } from './log.ts';
import type { NormalizedPlace } from './normalized.ts';
import { chunk, entityId, sparql, sparqlBatches } from './sparql.ts';
import { parseNumber } from './text.ts';
import { articleItemsQuery, categoriesByPrefixQuery, membersQuery, inFranceQuery, topicsQuery } from './wikidata-queries.ts';

export interface Article {
  wikidata_id: string;
  title: string;
}

/** « Pointe du Raz (Finistère) » → « Pointe du Raz » */
export const cleanTitle = (title: string): string => title.replace(/\s*\([^)]*\)$/, '');

export async function categoriesByPrefix(prefix: string): Promise<string[]> {
  return (await sparql(categoriesByPrefixQuery(prefix), 'liste-categories')).flatMap((row) => row.titre ?? []).sort();
}

/** Pages d'une liste de catégories. `withTopics` ajoute le sujet des sous-catégories (« Catégorie:Albertville » → Albertville). */
export async function articlesIn(categories: readonly string[], withTopics = false): Promise<Article[]> {
  const articles = new Map<string, Article>();
  const add = (item: string | undefined, title: string | undefined) => {
    if (item && title) articles.set(entityId(item), { wikidata_id: entityId(item), title: cleanTitle(title) });
  };
  for (const batch of chunk(categories, 10)) {
    for (const row of await sparql(membersQuery(batch, 'page'), 'pages')) add(row.item, row.titre);
    if (!withTopics) continue;
    const subcategories = (await sparql(membersQuery(batch, 'subcat'), 'sous-categories')).flatMap((row) => (row.item ? entityId(row.item) : []));
    if (subcategories.length === 0) continue;
    for (const row of await sparql(topicsQuery(subcategories.sort()), 'sujets')) add(row.item, row.titre);
  }
  return [...articles.values()].sort((a, b) => a.wikidata_id.localeCompare(b.wikidata_id));
}

/** Identifiant Wikidata de chaque article, d'après son adresse. */
export async function itemsOfArticles(urls: readonly string[]): Promise<Map<string, string>> {
  const keys = new Map(urls.map((url) => [canonicalUrl(url), url]));
  const items = new Map<string, string>();
  for (const batch of chunk([...keys.keys()].sort(), 100)) {
    for (const row of await sparql(articleItemsQuery(batch), 'articles')) {
      const url = keys.get(canonicalUrl(row.article ?? ''));
      if (url) items.set(url, entityId(row.item));
    }
  }
  return items;
}

/** Même encodage que Wikidata : accents encodés, apostrophes aussi, parenthèses laissées telles quelles. */
const canonicalUrl = (url: string): string => {
  const title = decodeURIComponent(url.replace(/^.*\/wiki\//, '').replace(/[#?].*$/, '')).replace(/ /g, '_');
  return `https://fr.wikipedia.org/wiki/${encodeURIComponent(title).replace(/'/g, '%27').replace(/%2C/g, ',').replace(/%3A/g, ':').replace(/%2F/g, '/')}`;
};

/** Garde les articles situés en France, avec leurs coordonnées Wikidata. */
export async function placesFromArticles(source: string, category: CategoryCode, articles: readonly Article[], log: ImportLog): Promise<NormalizedPlace[]> {
  const rows = await sparqlBatches(articles.map((article) => article.wikidata_id), 200, inFranceQuery, 'categorie-france');
  const positions = new Map(rows.map((row) => [entityId(row.item), row]));
  const places: NormalizedPlace[] = [];
  for (const { wikidata_id, title } of articles) {
    log.read++;
    const row = positions.get(wikidata_id);
    const lat = parseNumber(row?.lat);
    const lng = parseNumber(row?.lng);
    if (lat === null || lng === null) {
      // Pages de liste, personnes ou lieux sans position.
      log.reject('sans_coordonnees_en_france');
      continue;
    }
    places.push({
      source,
      source_id: wikidata_id,
      name: title,
      description: null,
      categories: [category],
      lat,
      lng,
      commune: null,
      dept: null,
      wikidata_id,
      url_official: null,
      unesco_year: null,
    });
  }
  log.inserted = places.length;
  return places;
}
