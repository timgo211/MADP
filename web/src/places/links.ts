import type { Place, PlaceImage } from '@atlas/shared';

/** Vignette Wikimedia. 250, 500 et 960 font partie des largeurs que Wikimedia garde en cache. */
export const thumbnail = ({ url }: Pick<PlaceImage, 'url'>, width: 250 | 500 | 960): string =>
  url.replace(/^(https:\/\/upload\.wikimedia\.org\/wikipedia\/[^/]+)\/(.*\/)([^/]+)$/, (_match, base: string, folder: string, file: string) => {
    const suffix = /\.svg$/i.test(file) ? '.png' : /\.(tiff?|pdf)$/i.test(file) ? '.jpg' : '';
    const page = /\.pdf$/i.test(file) ? 'page1-' : '';
    return `${base}/thumb/${folder}${file}/${page}${width}px-${file}${suffix}`;
  });

const SOURCES: Record<string, { label: string; url: (id: string) => string }> = {
  unesco: { label: 'UNESCO', url: (id) => `https://whc.unesco.org/fr/list/${id}` },
  merimee: { label: 'Base Mérimée', url: (id) => `https://pop.culture.gouv.fr/notice/merimee/${id}` },
  jardins_remarquables: { label: 'Liste des jardins remarquables', url: () => 'https://www.data.gouv.fr/datasets/liste-des-jardins-remarquables' },
  maisons_des_illustres: { label: 'Liste des Maisons des Illustres', url: () => 'https://www.data.gouv.fr/datasets/liste-des-maisons-des-illustres' },
  architecture_contemporaine: { label: 'Base Mérimée', url: (id) => `https://pop.culture.gouv.fr/notice/merimee/${id}` },
  museofile: { label: 'Muséofile', url: (id) => `https://pop.culture.gouv.fr/notice/museo/${id}` },
  plus_beaux_villages: { label: 'Les Plus Beaux Villages de France', url: () => 'https://www.les-plus-beaux-villages-de-france.org' },
  plus_beaux_detours: { label: 'Les Plus Beaux Détours de France', url: () => 'https://www.plusbeauxdetours.com' },
  petites_cites: { label: 'Petites Cités de Caractère', url: () => 'https://www.petitescitesdecaractere.com' },
  wikidata: { label: 'Wikidata', url: (id) => `https://www.wikidata.org/wiki/${id}` },
};

/** Un lien par source ; un lieu peut réunir plusieurs notices Mérimée. */
export const sourceLinks = (place: Place): { label: string; url: string }[] =>
  [...new Map(place.sources.map((entry) => [entry.source, entry])).values()].flatMap(({ source, source_id }) => {
    const known = SOURCES[source];
    return known ? [{ label: known.label, url: known.url(source_id) }] : [];
  });
