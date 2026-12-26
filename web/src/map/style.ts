import { categoryColor, CATEGORY_CODES } from '@atlas/shared';
import type { ExpressionSpecification, Map as MapLibreMap, StyleSpecification } from 'maplibre-gl';
import { geoUrl } from './geo.ts';

const LIGHT = { INK: '#1F1B16', PAPER: '#F5EFE6', OUTSIDE: '#E8E0D1', ROUTE: '#9C3F2E', OCHRE: '#B8884A' };
const DARK = { INK: '#EDE4D6', PAPER: '#1B1815', OUTSIDE: '#12100E', ROUTE: '#E58A76', OCHRE: '#D0A165' };

/** Zoom en dessous duquel on regroupe par région, puis par département. */
export const REGION_MAX_ZOOM = 6;
export const DEPARTMENT_MAX_ZOOM = 8;

const TILES_URL = import.meta.env.VITE_TILES_URL ?? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILES_ATTRIBUTION =
  import.meta.env.VITE_TILES_ATTRIBUTION ??
  '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>';

const outline = (color: string, source: string, minzoom: number, maxzoom: number, width: number) =>
  ({
    id: source,
    type: 'line',
    source,
    minzoom,
    maxzoom,
    layout: { 'line-join': 'round' },
    paint: { 'line-color': color, 'line-width': width, 'line-opacity': 0.8 },
  }) as const;

export const ROUTE_SOURCE = 'route';
export const AROUND_SOURCE = 'around';
export const PLACES_SOURCE = 'places';
const EMPTY = { type: 'FeatureCollection', features: [] } as const;

export function mapStyle(isDark: boolean, hasRelief = false): StyleSpecification {
  const { INK, PAPER, OUTSIDE, ROUTE, OCHRE } = isDark ? DARK : LIGHT;
  const pinColor = ['match', ['get', 'category'], ...CATEGORY_CODES.flatMap((code) => [code, categoryColor(code, isDark)]), INK] as unknown as ExpressionSpecification;
  return {
    version: 8,
    sources: {
      tiles: { type: 'raster', tiles: [TILES_URL], tileSize: 256, maxzoom: 19, attribution: TILES_ATTRIBUTION },
      'regions-current': { type: 'geojson', data: geoUrl('regions-current') },
      'regions-legacy': { type: 'geojson', data: geoUrl('regions-legacy') },
      departments: { type: 'geojson', data: geoUrl('departments') },
      outside: { type: 'geojson', data: geoUrl('outside') },
      [AROUND_SOURCE]: { type: 'geojson', data: EMPTY },
      [ROUTE_SOURCE]: { type: 'geojson', data: EMPTY },
      [PLACES_SOURCE]: { type: 'geojson', data: EMPTY, cluster: true, clusterRadius: 24, clusterMaxZoom: 12 },
    },
    layers: [
      { id: 'paper', type: 'background', paint: { 'background-color': PAPER } },
      {
        id: 'tiles',
        type: 'raster',
        source: 'tiles',
        // Fond délavé : la carte doit rester derrière les lieux.
        paint: {
          'raster-saturation': -0.75,
          // Les noms sont dessinés dans les tuiles : sous l'ombrage, en sombre, il faut les éclaircir.
          'raster-contrast': isDark && hasRelief ? 0.45 : -0.05,
          // En sombre, les mêmes tuiles inversées : rien de plus à télécharger ni à garder hors ligne. La rotation rend leurs teintes aux forêts et à l'eau.
          'raster-brightness-min': isDark ? 1 : 0,
          'raster-brightness-max': isDark ? 0 : 1,
          'raster-hue-rotate': isDark ? 180 : 0,
          'raster-opacity': ['interpolate', ['linear'], ['zoom'], 5, 0.35, 9, isDark && hasRelief ? 1 : 0.6, 14, isDark && hasRelief ? 1 : 0.8],
        },
      },
      {
        id: 'outside',
        type: 'fill',
        source: 'outside',
        maxzoom: 10.5,
        // Cache mer et pays voisins, avec leurs noms en langues étrangères ; s'efface de près, où les côtes simplifiées seraient fausses.
        paint: { 'fill-color': OUTSIDE, 'fill-antialias': false, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 8, 1, 10.5, 0] },
      },
      outline(INK, 'regions-current', 0, 24, 1.4),
      outline(INK, 'regions-legacy', 0, 24, 1.4),
      outline(INK, 'departments', REGION_MAX_ZOOM, 24, 0.6),
      { id: AROUND_SOURCE, type: 'fill', source: AROUND_SOURCE, layout: { visibility: 'none' }, paint: { 'fill-color': OCHRE, 'fill-opacity': 0.12 } },
      { id: 'around-edge', type: 'line', source: AROUND_SOURCE, layout: { visibility: 'none' }, paint: { 'line-color': OCHRE, 'line-width': 2, 'line-dasharray': [3, 2] } },
      {
        id: ROUTE_SOURCE,
        type: 'line',
        source: ROUTE_SOURCE,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': ROUTE, 'line-width': 3.5, 'line-opacity': 0.85 },
      },
      {
        id: 'clusters',
        type: 'circle',
        source: PLACES_SOURCE,
        minzoom: DEPARTMENT_MAX_ZOOM,
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': PAPER,
          'circle-radius': ['step', ['get', 'point_count'], 14, 10, 17, 50, 21],
          'circle-stroke-color': INK,
          'circle-stroke-width': 1.2,
        },
      },
      {
        id: 'cluster-count',
        type: 'symbol',
        source: PLACES_SOURCE,
        minzoom: DEPARTMENT_MAX_ZOOM,
        filter: ['has', 'point_count'],
        layout: {
          'text-field': ['get', 'point_count_abbreviated'],
          'text-font': ['Inter Variable', 'sans-serif'],
          'text-size': 12,
          'text-allow-overlap': true,
        },
        paint: { 'text-color': INK },
      },
      {
        id: 'pins',
        type: 'circle',
        source: PLACES_SOURCE,
        minzoom: DEPARTMENT_MAX_ZOOM,
        filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-color': pinColor,
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 6, 14, 9],
          'circle-stroke-color': PAPER,
          'circle-stroke-width': 1.8,
        },
      },
    ],
  };
}

/** Change les couleurs sans recharger la carte ni ses lieux. */
export function recolor(map: MapLibreMap, isDark: boolean, hasRelief: boolean): void {
  for (const { id, paint } of mapStyle(isDark, hasRelief).layers) {
    for (const [property, value] of Object.entries(paint ?? {})) map.setPaintProperty(id, property as Parameters<MapLibreMap['setPaintProperty']>[1], value);
  }
}
