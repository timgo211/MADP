import type { PlaceDetails } from '@atlas/shared';

const COMMONS = 'https://upload.wikimedia.org/wikipedia/commons/';

/** Première photo de chaque lieu, pour les miniatures de la liste : sans ce fichier, il faudrait lire toutes les fiches. */
export const thumbsOf = (details: Iterable<readonly [string, PlaceDetails]>): Record<string, string> =>
  Object.fromEntries(
    [...details].flatMap(([id, { images: [image] }]) => (image?.url.startsWith(COMMONS) ? [[id, image.url.slice(COMMONS.length)]] : [])),
  );

/** Une photo par ligne. */
export const thumbLines = (thumbs: Record<string, string>): string => `{\n${Object.entries(thumbs).map(([id, path]) => `${JSON.stringify(id)}:${JSON.stringify(path)}`).join(',\n')}\n}\n`;
