import type { PlaceSummary } from '@atlas/shared';
import { distance, simplify } from './routing.ts';
import type { Coordinates } from './types.ts';

export interface AlongPlace {
  place: PlaceSummary;
  /** Écart à la route, en mètres. */
  away: number;
  /** Étape la plus proche, à partir de zéro, et sa distance en mètres. */
  stop: number;
  stopAway: number;
}

const METERS_PER_DEGREE = 111_195;
/** Segments regroupés sous un même rectangle : un lieu éloigné écarte tout le groupe d'un coup. */
const GROUP = 24;
/** Détail inutile à cette échelle : il ne ferait que ralentir. */
const DETAIL = 150;

/** Écart en mètres entre un point et un segment, dans un plan centré sur le point. */
function gap([lng, lat]: Coordinates, [ax, ay]: Coordinates, [bx, by]: Coordinates): number {
  const wide = METERS_PER_DEGREE * Math.cos((lat * Math.PI) / 180);
  const px = (ax - lng) * wide;
  const py = (ay - lat) * METERS_PER_DEGREE;
  const dx = (bx - ax) * wide;
  const dy = (by - ay) * METERS_PER_DEGREE;
  const length = dx * dx + dy * dy;
  const t = length === 0 ? 0 : Math.max(0, Math.min(1, -(px * dx + py * dy) / length));
  return Math.hypot(px + t * dx, py + t * dy);
}

/** Lieux à moins de `km` du tracé, du plus proche au plus loin d'une étape. Les étapes elles-mêmes sont exclues. */
export function placesAlong(places: readonly PlaceSummary[], line: readonly Coordinates[], stops: readonly Coordinates[], excluded: ReadonlySet<string>, km: number): AlongPlace[] {
  if (line.length < 2 || stops.length === 0) return [];
  const path = simplify(line, DETAIL);
  const limit = km * 1000;
  const groups = [];
  for (let from = 0; from < path.length - 1; from += GROUP) {
    const points = path.slice(from, from + GROUP + 1);
    const lngs = points.map(([lng]) => lng);
    const lats = points.map(([, lat]) => lat);
    const [south, north] = [Math.min(...lats), Math.max(...lats)];
    const high = limit / METERS_PER_DEGREE;
    const wide = high / Math.cos((Math.min(80, Math.max(Math.abs(south), Math.abs(north)) + high) * Math.PI) / 180);
    groups.push({ points, west: Math.min(...lngs) - wide, east: Math.max(...lngs) + wide, south: south - high, north: north + high });
  }
  const found: AlongPlace[] = [];
  for (const place of places) {
    if (excluded.has(place.id)) continue;
    const point: Coordinates = [place.lng, place.lat];
    let away = Infinity;
    for (const { points, west, east, south, north } of groups) {
      if (place.lng < west || place.lng > east || place.lat < south || place.lat > north) continue;
      for (let index = 1; index < points.length; index++) away = Math.min(away, gap(point, points[index - 1] ?? point, points[index] ?? point));
    }
    if (away > limit) continue;
    const distances = stops.map((stop) => distance(point, stop));
    const stopAway = Math.min(...distances);
    found.push({ place, away, stop: distances.indexOf(stopAway), stopAway });
  }
  return found.sort((a, b) => a.stopAway - b.stopAway);
}

/** Rang où glisser une nouvelle étape pour allonger le moins possible, entre la première et la dernière. */
export function bestPosition(stops: readonly Coordinates[], point: Coordinates): number {
  let best = { position: stops.length, detour: Infinity };
  for (let index = 1; index < stops.length; index++) {
    const [before, after] = [stops[index - 1] ?? point, stops[index] ?? point];
    const detour = distance(before, point) + distance(point, after) - distance(before, after);
    if (detour < best.detour) best = { position: index, detour };
  }
  return best.position;
}
