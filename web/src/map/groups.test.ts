import type { PlaceSummary, Region } from '@atlas/shared';
import { expect, it } from 'vitest';
import { regionBubbles } from './groups.ts';

const place = (id: string, region_current: string, region_legacy: string): PlaceSummary => ({
  id, name: id, category: 'unesco', categories: ['unesco'], lat: 0, lng: 0, dept: 'x', region_current, region_legacy, name_local: null, alias: null,
});
const region = (code: string, kind: Region['kind']): Region => ({ code, name: code, kind, lat: 0, lng: 0, count: 0 });

it('compte les lieux filtrés dans le découpage choisi, outre-mer compris', () => {
  const places = [place('a', 'R-44', 'L-41'), place('b', 'R-44', 'L-42'), place('c', 'C-988', 'C-988')];
  const regions = [region('R-44', 'current'), region('R-53', 'current'), region('L-41', 'legacy'), region('L-42', 'legacy'), region('C-988', 'collectivity')];
  const counts = (scheme: 'current' | 'legacy') => regionBubbles(places, regions, scheme).map((b) => [b.code, b.count]);
  expect(counts('current')).toEqual([['R-44', 2], ['C-988', 1]]);
  expect(counts('legacy')).toEqual([['L-41', 1], ['L-42', 1], ['C-988', 1]]);
});
