import type { PlaceSummary } from '@atlas/shared';
import { expect, it } from 'vitest';
import { emptyFlag, type Flag } from '../store/flags.ts';
import { sortPlaces } from './sort.ts';

const place = (id: string, name: string, links?: number) => ({ id, name, links }) as PlaceSummary;
const places = [place('dolmen', 'Dolmen'), place('louvre', 'Louvre', 171), place('eiffel', 'Tour Eiffel', 193), place('eglise', 'Église', 2)];
const flag = (id: string, patch: Partial<Flag>): Flag => ({ ...emptyFlag(id), updated_at: '2026-12-26T10:00:00.000Z', ...patch });
const flags = {
  dolmen: flag('dolmen', { status: 'visited', rating: 3, added_at: '2026-12-26T09:00:00.000Z' }),
  louvre: flag('louvre', { status: 'to_visit', added_at: '2026-12-26T09:30:00.000Z' }),
  // Note d'avant la vue liste : sa dernière modification fait foi.
  eglise: flag('eglise', { rating: 5, updated_at: '2026-12-20T00:00:00.000Z' }),
};
const order = (sort: Parameters<typeof sortPlaces>[1]) => sortPlaces(places, sort, flags).map(({ id }) => id);

it.each([
  ['notoriety', ['eiffel', 'louvre', 'eglise', 'dolmen']],
  ['name', ['dolmen', 'eglise', 'louvre', 'eiffel']],
  ['visited', ['dolmen', 'eiffel', 'louvre', 'eglise']],
  ['unvisited', ['eiffel', 'louvre', 'eglise', 'dolmen']],
  ['rating', ['eglise', 'dolmen', 'eiffel', 'louvre']],
  ['recent', ['louvre', 'dolmen', 'eglise', 'eiffel']],
] as const)('trie par %s', (sort, expected) => {
  expect(order(sort)).toEqual(expected);
});
