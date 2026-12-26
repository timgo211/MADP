import type { Coordinates } from '../itineraries/types.ts';

const POINTS = 72;
const KM_PER_DEGREE = 111.195;

/** Contour fermé d'un cercle tracé autour d'un point de la Terre. */
export function circle([lng, lat]: Coordinates, km: number): Coordinates[] {
  const high = km / KM_PER_DEGREE;
  const wide = high / Math.cos((lat * Math.PI) / 180);
  return Array.from({ length: POINTS + 1 }, (_, index) => {
    const angle = ((index % POINTS) / POINTS) * 2 * Math.PI;
    return [lng + wide * Math.cos(angle), lat + high * Math.sin(angle)];
  });
}
