import { afterEach, describe, expect, it, vi } from 'vitest';
import { distance, formatDistance, formatNearby, formatDuration, roadRoute, simplify, straightRoute } from './routing.ts';
import type { Coordinates } from './types.ts';

const PARIS: Coordinates = [2.3522, 48.8566];
const LYON: Coordinates = [4.8357, 45.764];
const FORT_DE_FRANCE: Coordinates = [-61.07, 14.6];

describe('itinéraire en ligne droite', () => {
  it('mesure Paris-Lyon', () => {
    expect(distance(PARIS, LYON) / 1000).toBeCloseTo(392, -1);
  });

  it('additionne les étapes', () => {
    const { distance_m, duration_s, routing } = straightRoute([PARIS, LYON, PARIS]);
    expect(distance_m).toBe(Math.round(2 * distance(PARIS, LYON)));
    expect(duration_s).toBeGreaterThan(0);
    expect(routing).toBe('straight');
  });

  it("n'annonce pas de durée en voiture à travers l'Atlantique", () => {
    expect(straightRoute([PARIS, FORT_DE_FRANCE]).duration_s).toBeNull();
  });
});

describe('itinéraire par la route', () => {
  afterEach(() => vi.unstubAllGlobals());
  const answer = (snap: number) => ({
    code: 'Ok',
    waypoints: [{ distance: 12 }, { distance: snap }],
    routes: [{ distance: 465_000, duration: 16_000, geometry: { coordinates: [PARIS, LYON] } }],
  });
  const stub = (body: unknown) => vi.stubGlobal('fetch', async () => new Response(JSON.stringify(body)));

  it('garde le trajet d’OSRM', async () => {
    stub(answer(80));
    expect(await roadRoute([PARIS, LYON])).toMatchObject({ routing: 'osrm', distance_m: 465_000 });
  });
  it('refuse un trajet qui part d’une route à des milliers de kilomètres', async () => {
    stub(answer(19_045_702));
    expect(await roadRoute([PARIS, LYON])).toBeNull();
  });
  it('rend null si OSRM ne répond pas', async () => {
    vi.stubGlobal('fetch', async () => Promise.reject(new Error('hors ligne')));
    expect(await roadRoute([PARIS, LYON])).toBeNull();
  });
  it('allège le tracé sans perdre les virages', () => {
    const turn: Coordinates = [2.5, 48];
    expect(simplify([[2, 48], [2.25, 48.00001], turn, [2.5, 47.5]])).toEqual([[2, 48], turn, [2.5, 47.5]]);
  });
});

describe('formats', () => {
  it('écrit distances et durées à la française', () => {
    expect(formatDistance(3_450)).toBe('3,5 km');
    expect(formatDistance(42_400)).toBe('42 km');
    expect(formatDuration(3_900)).toBe('1 h 05');
    expect(formatDuration(1_500)).toBe('25 min');
  });
});

it('donne les petites distances en mètres', () => {
  expect([3, 123, 994, 1500].map(formatNearby)).toEqual(['10 m', '120 m', '990 m', '1,5 km']);
});
