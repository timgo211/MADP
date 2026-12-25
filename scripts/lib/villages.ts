import type { ImportLog } from './log.ts';
import { bySourceId, normalizedPlace, writeNormalized, type NormalizedPlace } from './normalized.ts';
import { itemsOfArticles } from './wikipedia.ts';

export interface Village {
  id: string;
  name: string;
  lat: number | null;
  lng: number | null;
  commune: string | null;
  dept: string | null;
  wikipedia: string;
}

/** Écrit une liste de villages labellisés, chacun relié à Wikidata par son article Wikipédia. */
export async function writeVillages(source: string, villages: readonly Village[], log: ImportLog): Promise<void> {
  const items = await itemsOfArticles(villages.map((village) => village.wikipedia).filter(Boolean));
  const places = new Map<string, NormalizedPlace>();
  for (const { id, name, lat, lng, commune, dept, wikipedia } of villages) {
    log.read++;
    if (places.has(id)) {
      log.deduplicated++;
      continue;
    }
    places.set(id, {
      source,
      source_id: id,
      name,
      description: null,
      categories: ['village_remarquable'],
      lat,
      lng,
      commune,
      dept,
      wikidata_id: items.get(wikipedia) ?? null,
      url_official: null,
      unesco_year: null,
    });
  }
  log.inserted = places.size;
  await writeNormalized(source, normalizedPlace, [...places.values()].sort(bySourceId));
  console.log(String(log));
  const unlinked = [...places.values()].filter((place) => !place.wikidata_id).map((place) => place.name);
  if (unlinked.length > 0) console.warn(`[${source}] sans élément Wikidata : ${unlinked.join(', ')}`);
}
