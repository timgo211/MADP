import type { PlaceSummary } from '@atlas/shared';
import type { Sitelinks } from './normalized.ts';

/** `items` : élément Wikidata de chaque lieu. Un lieu sans page Wikimedia n'a pas de notoriété, plutôt que zéro. */
export function withNotoriety(places: readonly PlaceSummary[], items: ReadonlyMap<string, string>, rows: readonly Sitelinks[]): PlaceSummary[] {
  const counts = new Map(rows.map(({ wikidata_id, sitelinks }) => [wikidata_id, sitelinks]));
  return places.map(({ links: _previous, ...place }) => {
    const links = counts.get(items.get(place.id) ?? '');
    return links ? { ...place, links } : place;
  });
}
