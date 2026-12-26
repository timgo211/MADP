/** Commune de chaque lieu, déduite de ses coordonnées. Contours de france-geojson (IGN), comme les départements. */
import type { PlaceSummary } from '@atlas/shared';
import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import { areaFinder, type Areas } from './geo.ts';
import { cached, fetchText } from './http.ts';

const COMMUNES_URL = 'https://raw.githubusercontent.com/gregoiredavid/france-geojson/master/communes-avec-outre-mer.geojson';

export async function loadCommunes(): Promise<Areas> {
  const raw = JSON.parse(await cached('geo/communes.geojson', () => fetchText(COMMUNES_URL))) as FeatureCollection<Polygon | MultiPolygon, { code: string; nom: string }>;
  return {
    type: 'FeatureCollection',
    features: raw.features.map(({ geometry, properties: { code, nom } }) => ({ type: 'Feature', geometry, properties: { code, name: nom } })),
  };
}

/** Le contour doit être dans le département du lieu : un point en mer ou en limite ne change pas de département. */
export function withCommunes(places: readonly PlaceSummary[], communes: Areas): PlaceSummary[] {
  const names = new Map(communes.features.map(({ properties: { code, name } }) => [code, name]));
  const byDept = Map.groupBy(communes.features, ({ properties: { code } }) => code.slice(0, code.startsWith('97') ? 3 : 2));
  const finders = new Map([...byDept].map(([dept, features]) => [dept, areaFinder({ type: 'FeatureCollection', features })]));
  return places.map(({ commune: _previous, ...place }) => {
    const code = finders.get(place.dept)?.(place.lat, place.lng);
    const commune = code && names.get(code);
    return commune ? { ...place, commune } : place;
  });
}
