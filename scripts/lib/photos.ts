/** Photos de Wikimedia Commons trouvées pour des lieux sans image, et regardées une à une avant d'être retenues. */
import { readFile } from 'node:fs/promises';
import type { PlaceImage } from '@atlas/shared';
import { z } from 'zod';
import { PHOTOS_FILE } from './paths.ts';

const photo = z.object({
  place_id: z.string().min(1),
  url: z.string().startsWith('https://upload.wikimedia.org/wikipedia/commons/'),
  author: z.string().min(1),
  license: z.string().min(1),
  license_url: z.url().nullable(),
  page: z.string().startsWith('https://commons.wikimedia.org/wiki/File:'),
});
export type Photo = z.infer<typeof photo>;

/** CC0, CC BY, CC BY-SA et domaine public : ni NC, ni ND, ni licence maison. */
export const isFree = (license: string): boolean => /^(?:CC0(?: 1\.0)?|CC BY(?:-SA)? \d\.\d(?: [a-z]{2})?|Public domain)$/i.test(license);

export async function loadPhotos(): Promise<Photo[]> {
  return z.array(photo).parse(JSON.parse(await readFile(PHOTOS_FILE, 'utf8')));
}

/** Donne sa photo à un lieu qui n'en a pas. Une photo déjà présente n'est jamais remplacée. */
export function illustrator(photos: readonly Photo[]) {
  const byPlace = new Map(photos.filter(({ license }) => isFree(license)).map(({ place_id, ...image }) => [place_id, image]));
  return (id: string, images: PlaceImage[]): PlaceImage[] => {
    const found = byPlace.get(id);
    return images.length === 0 && found ? [found] : images;
  };
}
