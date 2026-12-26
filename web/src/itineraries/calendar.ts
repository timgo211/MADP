import type { PlaceSummary } from '@atlas/shared';
import { formatDistance, formatDuration } from './routing.ts';
import { nameOf } from './store.ts';
import type { Itinerary } from './types.ts';

const escape = (text: string): string => text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');

/** Une ligne d'agenda ne dépasse pas 75 octets : la suite va à la ligne, après une espace. */
function fold(line: string): string {
  const encoder = new TextEncoder();
  const lines: string[] = [];
  let current = '';
  let size = 0;
  for (const character of line) {
    const bytes = encoder.encode(character).length;
    if (size + bytes > 75) {
      lines.push(current);
      current = ' ';
      size = 1;
    }
    current += character;
    size += bytes;
  }
  return [...lines, current].join('\r\n');
}

const compact = (day: string): string => day.replaceAll('-', '');
const nextDay = (day: string): string => new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/** Un événement sur la journée, avec les étapes en description. Nul sans date. */
export function toCalendar(itinerary: Itinerary, places: ReadonlyMap<string, PlaceSummary>, now = new Date()): string | null {
  const { id, planned_on, stops, distance_m, duration_s } = itinerary;
  if (!planned_on) return null;
  const known = stops.flatMap((stop) => places.get(stop) ?? []);
  const [first] = known;
  const totals = [distance_m ? formatDistance(distance_m) : null, distance_m && duration_s ? `environ ${formatDuration(duration_s)} de route` : null].filter(Boolean).join(', ');
  const steps = known.map(({ name, commune, lat, lng }, index) => `${index + 1}. ${name}${commune && !name.includes(commune) ? `, ${commune}` : ''}\nhttps://www.google.com/maps/search/?api=1&query=${lat},${lng}`);
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mon Atlas des Pepites//FR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${id}@atlas-des-pepites`,
    `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, '')}`,
    `DTSTART;VALUE=DATE:${compact(planned_on)}`,
    `DTEND;VALUE=DATE:${compact(nextDay(planned_on))}`,
    `SUMMARY:${escape(nameOf(itinerary))}`,
    ...(first ? [`LOCATION:${escape([first.name, first.commune].filter(Boolean).join(', '))}`, `GEO:${first.lat};${first.lng}`] : []),
    `DESCRIPTION:${escape([totals, ...steps].filter(Boolean).join('\n'))}`,
    'TRANSP:TRANSPARENT',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].map(fold).join('\r\n');
}
