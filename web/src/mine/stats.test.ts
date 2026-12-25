import type { PlaceSummary } from '@atlas/shared';
import { describe, expect, it } from 'vitest';
import { emptyFlag, type Flag } from '../store/flags.ts';
import { byCategory, byRegion, formatShare, progressBy } from './stats.ts';

const place = (id: string, region_current: string, categories: PlaceSummary['categories']): PlaceSummary => ({
  id,
  name: id,
  category: categories[0] ?? 'unesco',
  categories,
  lat: 0,
  lng: 0,
  dept: '29',
  region_current,
  region_legacy: 'L-53',
  name_local: null,
  alias: null,
});

const places = [place('a', 'R-53', ['unesco', 'monument_historique']), place('b', 'R-53', ['monument_historique']), place('c', 'R-28', ['unesco'])];
const flags: Record<string, Flag> = {
  a: { ...emptyFlag('a'), status: 'visited' },
  b: { ...emptyFlag('b'), status: 'to_visit' },
};

describe('progressBy', () => {
  it('ne compte que les lieux visités', () => {
    expect(progressBy(places, flags, byRegion)).toEqual([
      { code: 'R-53', visited: 1, total: 2 },
      { code: 'R-28', visited: 0, total: 1 },
    ]);
  });

  it('compte un lieu dans chacune de ses catégories', () => {
    expect(progressBy(places, flags, byCategory).every(({ visited, total }) => visited === 1 && total === 2)).toBe(true);
  });
});

describe('formatShare', () => {
  it('garde une décimale sous 10 %', () => {
    expect(formatShare({ code: '', visited: 1, total: 800 }).replace(/\s/g, ' ')).toBe('0,1 %');
    expect(formatShare({ code: '', visited: 0, total: 800 }).replace(/\s/g, ' ')).toBe('0 %');
    expect(formatShare({ code: '', visited: 1, total: 2 }).replace(/\s/g, ' ')).toBe('50 %');
  });
});
