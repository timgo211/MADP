import type { Place, PlaceImage } from '@atlas/shared';

/** Largeurs de vignettes que Wikimedia garde en cache. */
export const thumbnail = ({ url }: PlaceImage, width: 500 | 960): string =>
  `https://commons.wikimedia.org/wiki/Special:FilePath/${url.slice(url.lastIndexOf('/') + 1)}?width=${width}`;

const SOURCES: Record<string, { label: string; url: (id: string) => string }> = {
  unesco: { label: 'UNESCO', url: (id) => `https://whc.unesco.org/fr/list/${id}` },
  merimee: { label: 'Base Mérimée', url: (id) => `https://pop.culture.gouv.fr/notice/merimee/${id}` },
  wikidata: { label: 'Wikidata', url: (id) => `https://www.wikidata.org/wiki/${id}` },
};

/** Un lien par source ; un lieu peut réunir plusieurs notices Mérimée. */
export const sourceLinks = (place: Place): { label: string; url: string }[] =>
  [...new Map(place.sources.map((entry) => [entry.source, entry])).values()].flatMap(({ source, source_id }) => {
    const known = SOURCES[source];
    return known ? [{ label: known.label, url: known.url(source_id) }] : [];
  });
