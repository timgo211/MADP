import type { Place, PlaceImage } from '@atlas/shared';

/** Vignette Wikimedia. 500 et 960 font partie des largeurs que Wikimedia garde en cache. */
export const thumbnail = ({ url }: PlaceImage, width: 500 | 960): string =>
  url.replace(/^(https:\/\/upload\.wikimedia\.org\/wikipedia\/[^/]+)\/(.*\/)([^/]+)$/, (_match, base: string, folder: string, file: string) => {
    const suffix = /\.(svg|tiff?)$/i.test(file) ? (/svg$/i.test(file) ? '.png' : '.jpg') : '';
    return `${base}/thumb/${folder}${file}/${width}px-${file}${suffix}`;
  });

const SOURCES: Record<string, { label: string; url: (id: string) => string }> = {
  unesco: { label: 'UNESCO', url: (id) => `https://whc.unesco.org/fr/list/${id}` },
  merimee: { label: 'Base Mérimée', url: (id) => `https://pop.culture.gouv.fr/notice/merimee/${id}` },
  museofile: { label: 'Muséofile', url: (id) => `https://pop.culture.gouv.fr/notice/museo/${id}` },
  plus_beaux_villages: { label: 'Les Plus Beaux Villages de France', url: () => 'https://www.les-plus-beaux-villages-de-france.org' },
  petites_cites: { label: 'Petites Cités de Caractère', url: () => 'https://www.petitescitesdecaractere.com' },
  wikidata: { label: 'Wikidata', url: (id) => `https://www.wikidata.org/wiki/${id}` },
};

/** Un lien par source ; un lieu peut réunir plusieurs notices Mérimée. */
export const sourceLinks = (place: Place): { label: string; url: string }[] =>
  [...new Map(place.sources.map((entry) => [entry.source, entry])).values()].flatMap(({ source, source_id }) => {
    const known = SOURCES[source];
    return known ? [{ label: known.label, url: known.url(source_id) }] : [];
  });
