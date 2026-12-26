import { describe, expect, it } from 'vitest';
import type { Itinerary } from '../itineraries/types.ts';
import { DEFAULT_SETTINGS } from '../settings/store.ts';
import { emptyFlag, type Flag } from '../store/flags.ts';
import { makeBackup, newer, parseBackup } from './backup.ts';

const flag = (place_id: string, updated_at: string): Flag => ({ ...emptyFlag(place_id), status: 'visited', rating: 4, note: 'Superbe', updated_at });
const itinerary: Itinerary = {
  id: 'i1', name: 'Bretagne', planned_on: '2027-05-14', stops: ['Q1', 'Q2'], distance_m: 1000, duration_s: 60,
  geometry: [[-3, 47.5], [-1.5, 48.6]], routing: 'osrm', created_at: '2026-12-25T10:00:00.000Z', updated_at: '2026-12-25T10:00:00.000Z',
};
const backup = makeBackup({ Q1: flag('Q1', '2026-12-25T10:00:00.000Z') }, { i1: itinerary }, DEFAULT_SETTINGS);

describe('sauvegarde', () => {
  it('se relit à l\'identique', () => {
    expect(parseBackup(JSON.stringify(backup))).toEqual(backup);
  });
  it.each([
    ['du texte', 'bonjour'],
    ['un autre JSON', '{"places":[]}'],
    ['une version inconnue', JSON.stringify({ ...backup, version: 3 })],
    ['une note hors échelle', JSON.stringify({ ...backup, user_flags: [{ ...backup.user_flags[0], rating: 9 }] })],
    ['un itinéraire incomplet', JSON.stringify({ ...backup, itineraries: [{ id: 'i1' }] })],
  ])('refuse %s', (_, text) => {
    expect(() => parseBackup(text)).toThrow();
  });
  it("n'écrase pas une version plus récente", () => {
    const known = { Q1: flag('Q1', '2026-12-26T00:00:00.000Z'), Q2: flag('Q2', '2026-01-01T00:00:00.000Z') };
    const incoming = ['Q1', 'Q2', 'Q3'].map((id) => flag(id, '2026-12-25T00:00:00.000Z'));
    expect(newer(incoming, known, (item) => item.place_id).map((item) => item.place_id)).toEqual(['Q2', 'Q3']);
  });
});
