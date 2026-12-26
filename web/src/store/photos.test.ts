import { expect, it } from 'vitest';
import { emptyFlag, isEmpty } from './flags.ts';
import { fitWithin } from './photos.ts';

it('réduit à 1280 px au plus, sans déformer ni agrandir', () => {
  expect(fitWithin(4000, 3000)).toEqual({ width: 1280, height: 960 });
  expect(fitWithin(3000, 4000)).toEqual({ width: 960, height: 1280 });
  expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  expect(fitWithin(20_000, 5)).toEqual({ width: 1280, height: 1 });
});
it('garde une note qui ne contient qu\'une date, un compagnon ou une photo', () => {
  expect(isEmpty({ ...emptyFlag('Q1'), visited_on: null, companions: [], photos: [] })).toBe(true);
  expect(isEmpty({ ...emptyFlag('Q1'), visited_on: '2026-07-14' })).toBe(false);
  expect(isEmpty({ ...emptyFlag('Q1'), companions: ['Léa'] })).toBe(false);
  expect(isEmpty({ ...emptyFlag('Q1'), photos: ['p1'] })).toBe(false);
});
