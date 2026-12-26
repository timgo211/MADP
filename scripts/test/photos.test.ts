import { describe, expect, it } from 'vitest';
import { readDetails } from '../lib/details.ts';
import { illustrator, isFree, loadPhotos, type Photo } from '../lib/photos.ts';

const PHOTO: Photo = {
  place_id: 'Q1',
  url: 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Halle.jpg',
  author: 'Sotos',
  license: 'CC BY-SA 4.0',
  license_url: 'https://creativecommons.org/licenses/by-sa/4.0',
  page: 'https://commons.wikimedia.org/wiki/File:Halle.jpg',
};
const { place_id: _, ...IMAGE } = PHOTO;

describe('photos manquantes', () => {
  it('n’accepte que les licences libres et claires', () => {
    for (const license of ['CC0', 'CC BY 4.0', 'CC BY-SA 2.0', 'CC BY-SA 3.0 fr', 'Public domain']) expect(isFree(license), license).toBe(true);
    for (const license of ['CC BY-NC 4.0', 'CC BY-ND 2.0', 'GFDL', 'Copyrighted free use', 'Attribution', '']) expect(isFree(license), license).toBe(false);
  });
  it('illustre un lieu sans photo, avec son crédit, et ne remplace jamais une photo', () => {
    const illustrate = illustrator([PHOTO, { ...PHOTO, place_id: 'Q2', license: 'CC BY-NC 4.0' }]);
    expect(illustrate('Q1', [])).toEqual([IMAGE]);
    const known = [{ ...IMAGE, author: 'Quelqu’un d’autre' }];
    expect(illustrate('Q1', known)).toBe(known);
    expect(illustrate('Q2', [])).toEqual([]);
    expect(illustrate('Q3', [])).toEqual([]);
  });
  it('est appliqué à tout le catalogue publié', async () => {
    const [photos, details] = await Promise.all([loadPhotos(), readDetails()]);
    expect(new Set(photos.map(({ place_id }) => place_id)).size).toBe(photos.length);
    expect(photos.filter(({ license }) => !isFree(license))).toEqual([]);
    expect(photos.filter(({ place_id }) => !details.get(place_id)?.images.length)).toEqual([]);
  });
});
