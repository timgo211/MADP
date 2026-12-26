import type { PlaceDetails, PlaceSummary } from '@atlas/shared';
import { expect, it } from 'vitest';
import { withNotoriety } from '../lib/notoriety.ts';
import { thumbsOf } from '../lib/thumbs.ts';

it('donne à chaque lieu le nombre de pages de son élément Wikidata', () => {
  const places = [{ id: 'a' }, { id: 'b', links: 9 }, { id: 'c' }] as PlaceSummary[];
  const items = new Map([['a', 'Q1'], ['b', 'Q2']]);
  const rows = [{ wikidata_id: 'Q1', sitelinks: 12 }, { wikidata_id: 'Q2', sitelinks: 0 }];
  expect(withNotoriety(places, items, rows)).toEqual([{ id: 'a', links: 12 }, { id: 'b' }, { id: 'c' }]);
});
it('ne garde que la première photo de Commons', () => {
  const card = (...urls: string[]) => ({ images: urls.map((url) => ({ url })) }) as PlaceDetails;
  const base = 'https://upload.wikimedia.org/wikipedia/commons/';
  expect(thumbsOf([['a', card(`${base}f/f6/A.jpg`, `${base}0/00/B.jpg`)], ['b', card()]])).toEqual({ a: 'f/f6/A.jpg' });
});
