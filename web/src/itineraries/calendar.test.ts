import type { PlaceSummary } from '@atlas/shared';
import { expect, it } from 'vitest';
import { toCalendar } from './calendar.ts';
import type { Itinerary } from './types.ts';

const itinerary: Itinerary = {
  id: 'i1', name: 'Périgord, châteaux; et grottes', planned_on: '2027-02-28', stops: ['Q1', 'disparu', 'Q2'], distance_m: 12_000, duration_s: 1500,
  geometry: null, routing: 'osrm', created_at: '2026-12-26T08:00:00.000Z', updated_at: '2026-12-26T08:00:00.000Z',
};
const places = new Map([
  ['Q1', { id: 'Q1', name: 'Château de Beynac', commune: 'Beynac-et-Cazenac', lat: 44.84, lng: 1.145 }],
  ['Q2', { id: 'Q2', name: 'Lascaux', commune: 'Montignac', lat: 45.05, lng: 1.17 }],
] as unknown as [string, PlaceSummary][]);
const file = toCalendar(itinerary, places, new Date('2026-12-26T08:00:00.123Z')) ?? '';
const unfolded = file.replace(/\r\n /g, '');

it('crée un seul événement, sur la journée', () => {
  expect(file.match(/BEGIN:VEVENT/g)).toHaveLength(1);
  expect(unfolded).toContain('DTSTART;VALUE=DATE:20270228\r\nDTEND;VALUE=DATE:20270301');
  expect(unfolded).toContain('DTSTAMP:20261226T080000Z');
});
it('liste les étapes dans l\'ordre et protège la ponctuation', () => {
  expect(unfolded).toContain('SUMMARY:Périgord\\, châteaux\\; et grottes');
  expect(unfolded).toMatch(/1\. Château de Beynac\\, Beynac-et-Cazenac\\n.*2\. Lascaux\\, Montignac/);
});
it('coupe les lignes à 75 octets', () => {
  expect(Math.max(...file.split('\r\n').map((line) => new TextEncoder().encode(line).length))).toBeLessThanOrEqual(75);
});
it('ne donne rien sans date', () => {
  expect(toCalendar({ ...itinerary, planned_on: null }, places)).toBeNull();
});
