import { expect, it } from 'vitest';
import { RELEASES } from './changelog.ts';

it('va de la version la plus récente à la plus ancienne, sans version vide', () => {
  const dates = RELEASES.map(({ date }) => date);
  expect(dates).toEqual(dates.toSorted().reverse());
  expect(RELEASES.every(({ date, title, changes }) => /^\d{4}-\d{2}-\d{2}$/.test(date) && title && changes.length > 0)).toBe(true);
});
