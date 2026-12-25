import type { Coordinates, Route } from './types.ts';

/** Serveur de démonstration OSRM : usage léger seulement. À remplacer par le sien avant une ouverture au public. */
const OSRM_URL = (import.meta.env.VITE_OSRM_URL ?? 'https://router.project-osrm.org').replace(/\/$/, '');

/** Une route est environ 1,3 fois plus longue que la ligne droite. */
const DETOUR = 1.3;
const AVERAGE_SPEED = 65 / 3.6;
/** Au-delà, il y a sans doute une mer à traverser : pas de durée en voiture. */
const MAX_DRIVE = 1_000_000;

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
  return {
    routing: 'straight',
    geometry: null,
    distance_m: Math.round(total),
    duration_s: legs.some((leg) => leg > MAX_DRIVE) ? null : Math.round((total * DETOUR) / AVERAGE_SPEED),
  };
}

interface OsrmResponse {
  code: string;
  routes?: { distance: number; duration: number; geometry: { coordinates: Coordinates[] } }[];
}

/** Tracé par la route, ou null si OSRM ne répond pas ou ne trouve pas de chemin. */
export async function roadRoute(points: readonly Coordinates[]): Promise<Route | null> {
  const path = points.map(([lng, lat]) => `${lng.toFixed(5)},${lat.toFixed(5)}`).join(';');
  try {
    const response = await fetch(`${OSRM_URL}/route/v1/driving/${path}?overview=simplified&geometries=geojson`, { signal: AbortSignal.timeout(10_000) });
    const { code, routes } = (await response.json()) as OsrmResponse;
    const route = routes?.[0];
    if (code !== 'Ok' || !route) return null;
    return {
      routing: 'osrm',
      geometry: route.geometry.coordinates,
      distance_m: Math.round(route.distance),
      duration_s: Math.round(route.duration),
    };
  } catch {
    return null;
  }
}

export const formatDistance = (meters: number): string =>
  meters < 10_000 ? `${(meters / 1000).toLocaleString('fr', { maximumFractionDigits: 1 })} km` : `${Math.round(meters / 1000).toLocaleString('fr')} km`;

export function formatDuration(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60));
  const hours = Math.floor(minutes / 60);
  return hours === 0 ? `${minutes} min` : `${hours} h ${String(minutes % 60).padStart(2, '0')}`;
}
