import { describe, expect, it } from 'vitest';
import { distance, formatDistance, formatDuration, straightRoute } from './routing.ts';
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

describe('formats', () => {
  it('écrit distances et durées à la française', () => {
    expect(formatDistance(3_450)).toBe('3,5 km');
    expect(formatDistance(42_400)).toBe('42 km');
    expect(formatDuration(3_900)).toBe('1 h 05');
    expect(formatDuration(1_500)).toBe('25 min');
  });
});
