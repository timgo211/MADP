import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { collectivityAt } from '@atlas/shared';
import type { Feature, FeatureCollection, MultiPolygon, Polygon, Position } from 'geojson';
import { GEO_DIR } from './paths.ts';

export type AreaProperties = { code: string; name: string };
export type Areas = FeatureCollection<Polygon | MultiPolygon, AreaProperties>;

/** Un point en mer à moins de 10 km d'une côte est rattaché au département le plus proche. */
const COAST_TOLERANCE_KM = 10;
const KM_PER_DEGREE = 111.32;

interface Area {
  code: string;
  bbox: [number, number, number, number];
  polygons: Position[][][];
}

export const polygonsOf = (feature: Feature<Polygon | MultiPolygon>): Position[][][] =>
  feature.geometry.type === 'Polygon' ? [feature.geometry.coordinates] : feature.geometry.coordinates;

function inRing([x = 0, y = 0]: Position, ring: Position[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi = 0, yi = 0] = ring[i] ?? [];
    const [xj = 0, yj = 0] = ring[j] ?? [];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Distance en km entre un point et le contour, par projection locale. */
function ringDistance([x = 0, y = 0]: Position, ring: Position[]): number {
  const kx = KM_PER_DEGREE * Math.cos((y * Math.PI) / 180);
  let best = Infinity;
  for (let i = 1; i < ring.length; i++) {
    const [ax = 0, ay = 0] = ring[i - 1] ?? [];
    const [bx = 0, by = 0] = ring[i] ?? [];
    const px = (ax - x) * kx;
    const py = (ay - y) * KM_PER_DEGREE;
    const dx = (bx - ax) * kx;
    const dy = (by - ay) * KM_PER_DEGREE;
    const length = dx * dx + dy * dy;
    const t = length === 0 ? 0 : Math.max(0, Math.min(1, -(px * dx + py * dy) / length));
    best = Math.min(best, Math.hypot(px + t * dx, py + t * dy));
  }
  return best;
}

/** Trouve le département ou la collectivité d'un point, hors ligne. */
export class DepartmentResolver {
  private readonly areas: Area[];
  private readonly saintMartin: Area[];

  /** `saintMartin` : les deux moitiés de l'île, française (978) et néerlandaise. */
  constructor(departments: Areas, saintMartin: Areas) {
    this.areas = DepartmentResolver.index(departments);
    this.saintMartin = DepartmentResolver.index(saintMartin);
  }

  static index(areas: Areas): Area[] {
    return areas.features.map((feature) => {
      const polygons = polygonsOf(feature);
      const points = polygons.flatMap((polygon) => polygon[0] ?? []);
      const bbox: Area['bbox'] = [Infinity, Infinity, -Infinity, -Infinity];
      for (const [x = 0, y = 0] of points) {
        bbox[0] = Math.min(bbox[0], x);
        bbox[1] = Math.min(bbox[1], y);
        bbox[2] = Math.max(bbox[2], x);
        bbox[3] = Math.max(bbox[3], y);
      }
      return { code: feature.properties.code, bbox, polygons };
    });
  }

  static async load(): Promise<DepartmentResolver> {
    const [departments, saintMartin] = await Promise.all(
      ['departments-full.geojson', 'saint-martin.geojson'].map(async (file) => {
        const path = join(GEO_DIR, file);
        if (!existsSync(path)) throw new Error('Contours absents : lance « npm run ingest:geo »');
        return JSON.parse(await readFile(path, 'utf8')) as Areas;
      }),
    );
    if (!departments || !saintMartin) throw new Error('Contours absents');
    return new DepartmentResolver(departments, saintMartin);
  }

  resolve(lat: number, lng: number): string | null {
    // L'outre-mer d'abord : les collectivités n'ont pas de contour IGN.
    const collectivity = collectivityAt(lat, lng);
    // Le rectangle de Saint-Martin couvre toute l'île, or sa moitié sud est néerlandaise.
    if (collectivity === '978') return DepartmentResolver.nearest(this.saintMartin, lat, lng) === '978' ? '978' : null;
    return collectivity ?? DepartmentResolver.nearest(this.areas, lat, lng);
  }

  /** Contour contenant le point, sinon le plus proche à moins de 10 km. */
  static nearest(areas: readonly Area[], lat: number, lng: number): string | null {
    const point: Position = [lng, lat];
    const margin = COAST_TOLERANCE_KM / 60;
    const candidates = areas.filter(
      ({ bbox: [w, s, e, n] }) => lng >= w - margin && lng <= e + margin && lat >= s - margin && lat <= n + margin,
    );
    for (const { code, polygons } of candidates) {
      const inside = polygons.some(
        ([outer = [], ...holes]) => inRing(point, outer) && !holes.some((hole) => inRing(point, hole)),
      );
      if (inside) return code;
    }
    let nearest: { code: string; km: number } | null = null;
    for (const { code, polygons } of candidates) {
      const km = Math.min(...polygons.map(([outer = []]) => ringDistance(point, outer)));
      if (km <= COAST_TOLERANCE_KM && (!nearest || km < nearest.km)) nearest = { code, km };
    }
    return nearest?.code ?? null;
  }
}

/** Même recherche sur d'autres contours, par exemple les communes d'un département. */
export function areaFinder(areas: Areas): (lat: number, lng: number) => string | null {
  const index = DepartmentResolver.index(areas);
  return (lat, lng) => DepartmentResolver.nearest(index, lat, lng);
}

/** Centre du plus grand polygone : point d'ancrage des bulles. */
export function anchorOf(feature: Feature<Polygon | MultiPolygon>): { lat: number; lng: number } {
  let best = { area: 0, lat: 0, lng: 0 };
  for (const [ring = []] of polygonsOf(feature)) {
    const [ox = 0, oy = 0] = ring[0] ?? [];
    let area = 0;
    let cx = 0;
    let cy = 0;
    for (let i = 1; i < ring.length; i++) {
      const ax = (ring[i - 1]?.[0] ?? 0) - ox;
      const ay = (ring[i - 1]?.[1] ?? 0) - oy;
      const bx = (ring[i]?.[0] ?? 0) - ox;
      const by = (ring[i]?.[1] ?? 0) - oy;
      const cross = ax * by - bx * ay;
      area += cross;
      cx += (ax + bx) * cross;
      cy += (ay + by) * cross;
    }
    if (Math.abs(area) > best.area) {
      best = { area: Math.abs(area), lng: ox + cx / (3 * area), lat: oy + cy / (3 * area) };
    }
  }
  return { lat: Number(best.lat.toFixed(4)), lng: Number(best.lng.toFixed(4)) };
}
