import type { Coordinates, Route } from './types.ts';

/** Serveur de démonstration OSRM : usage léger seulement. À remplacer par le sien avant une ouverture au public. */
const OSRM_URL = (import.meta.env.VITE_OSRM_URL ?? 'https://router.project-osrm.org').replace(/\/$/, '');

/** Une route est environ 1,3 fois plus longue que la ligne droite. */
const DETOUR = 1.3;
/** Vitesse moyenne en km/h selon la longueur de l'étape : petites routes, puis autoroute. Recalé sur des trajets OSRM. */
const averageSpeed = (km: number): number => (km < 50 ? 50 : km < 200 ? 70 : 90);
/** Au-delà, il y a sans doute une mer à traverser : pas de durée en voiture. */
const MAX_DRIVE = 1_000_000;
/** OSRM part de la route la plus proche, même à des milliers de km : au-delà de cette distance, son trajet n'a pas de sens. */
const MAX_SNAP = 5_000;
/** Écart toléré, en mètres, quand on allège le tracé. */
const TOLERANCE = 25;

const radians = (degrees: number): number => (degrees * Math.PI) / 180;

/** Distance en mètres à vol d'oiseau. */
export function distance([lng1, lat1]: Coordinates, [lng2, lat2]: Coordinates): number {
  const a =
    Math.sin(radians(lat2 - lat1) / 2) ** 2 +
    Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(radians(lng2 - lng1) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(a));
}

export function straightRoute(points: readonly Coordinates[]): Route {
  const legs = points.slice(1).map((point, index) => distance(points[index] ?? point, point));
  const total = legs.reduce((sum, leg) => sum + leg, 0);
  const hours = legs.reduce((sum, leg) => {
    const km = (leg * DETOUR) / 1000;
    return sum + km / averageSpeed(km);
  }, 0);
  return {
    routing: 'straight',
    geometry: null,
    distance_m: Math.round(total),
    duration_s: legs.some((leg) => leg > MAX_DRIVE) ? null : Math.round(hours * 3600),
  };
}

/** Retire les points qui s'écartent peu de la ligne (Douglas-Peucker) : le tracé reste juste de près, sans peser des milliers de points. */
export function simplify(points: readonly Coordinates[], tolerance = TOLERANCE): Coordinates[] {
  const kept = new Set([0, points.length - 1]);
  const spans: [number, number][] = [[0, points.length - 1]];
  for (let span = spans.pop(); span; span = spans.pop()) {
    const [from, to] = span;
    const [ax, ay] = points[from] ?? [0, 0];
    const [bx, by] = points[to] ?? [0, 0];
    const metersY = 111_320;
    const metersX = metersY * Math.cos(radians(ay));
    const dx = (bx - ax) * metersX;
    const dy = (by - ay) * metersY;
    const length = dx * dx + dy * dy;
    let farthest = { index: -1, gap: tolerance };
    for (let index = from + 1; index < to; index++) {
      const [x, y] = points[index] ?? [0, 0];
      const px = (x - ax) * metersX;
      const py = (y - ay) * metersY;
      const t = length === 0 ? 0 : Math.max(0, Math.min(1, (px * dx + py * dy) / length));
      const gap = Math.hypot(px - t * dx, py - t * dy);
      if (gap > farthest.gap) farthest = { index, gap };
    }
    if (farthest.index === -1) continue;
    kept.add(farthest.index);
    spans.push([from, farthest.index], [farthest.index, to]);
  }
  return points.filter((_, index) => kept.has(index));
}

interface OsrmResponse {
  code: string;
  waypoints?: { distance: number }[];
  routes?: { distance: number; duration: number; geometry: { coordinates: Coordinates[] } }[];
}

/** Tracé par la route, ou null si OSRM ne répond pas ou ne trouve pas de chemin. */
export async function roadRoute(points: readonly Coordinates[]): Promise<Route | null> {
  const path = points.map(([lng, lat]) => `${lng.toFixed(5)},${lat.toFixed(5)}`).join(';');
  try {
    const response = await fetch(`${OSRM_URL}/route/v1/driving/${path}?overview=full&geometries=geojson`, { signal: AbortSignal.timeout(10_000) });
    const { code, routes, waypoints } = (await response.json()) as OsrmResponse;
    const route = routes?.[0];
    if (code !== 'Ok' || !route || waypoints?.some((point) => point.distance > MAX_SNAP)) return null;
    return {
      routing: 'osrm',
      geometry: simplify(route.geometry.coordinates),
      distance_m: Math.round(route.distance),
      duration_s: Math.round(route.duration),
    };
  } catch {
    return null;
  }
}

/** Pour un lieu proche : « 120 m » plutôt que « 0,1 km ». */
export const formatNearby = (meters: number): string => (meters < 995 ? `${Math.max(10, Math.round(meters / 10) * 10)} m` : formatDistance(meters));

export const formatDistance = (meters: number): string =>
  meters < 10_000 ? `${(meters / 1000).toLocaleString('fr', { maximumFractionDigits: 1 })} km` : `${Math.round(meters / 1000).toLocaleString('fr')} km`;

export function formatDuration(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60));
  const hours = Math.floor(minutes / 60);
  return hours === 0 ? `${minutes} min` : `${hours} h ${String(minutes % 60).padStart(2, '0')}`;
}
