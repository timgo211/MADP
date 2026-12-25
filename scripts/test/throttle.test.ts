import { expect, it } from 'vitest';
import { Throttle } from '../lib/throttle.ts';

it('espace les appels parallèles à un hôte limité, et lui seul', async () => {
  const throttle = new Throttle({ lent: 40 });
  const start = Date.now();
  const times = await Promise.all(['lent', 'lent', 'lent', 'libre'].map(async (host) => {
    await throttle.wait(host);
    return Date.now() - start;
  }));
  expect(times[1]).toBeGreaterThanOrEqual(38);
  expect(times[2]).toBeGreaterThanOrEqual(78);
  expect(times[3]).toBeLessThan(30);
});
