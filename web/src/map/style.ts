import { CATEGORIES, CATEGORY_CODES } from '@atlas/shared';
import type { ExpressionSpecification, StyleSpecification } from 'maplibre-gl';
import { geoUrl } from '../lib/catalogue.ts';

const INK = '#1F1B16';
const PAPER = '#F5EFE6';
const OUTSIDE = '#E8E0D1';

/** Zoom en dessous duquel on regroupe par région, puis par département. */
export const REGION_MAX_ZOOM = 6;
export const DEPARTMENT_MAX_ZOOM = 8;

const TILES_URL = import.meta.env.VITE_TILES_URL ?? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILES_ATTRIBUTION =
  import.meta.env.VITE_TILES_ATTRIBUTION ??
  '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>';

const categoryColor = [
  'match',
  ['get', 'category'],
  ...CATEGORY_CODES.flatMap((code) => [code, CATEGORIES[code].color]),
  INK,
] as unknown as ExpressionSpecification;

const outline = (source: string, minzoom: number, maxzoom: number, width: number) =>
  ({
    id: source,
    type: 'line',
    source,
    minzoom,
    maxzoom,
    layout: { 'line-join': 'round' },
    paint: { 'line-color': INK, 'line-width': width, 'line-opacity': 0.8 },
  }) as const;

export const ROUTE_SOURCE = 'route';
export const PLACES_SOURCE = 'places';
const EMPTY = { type: 'FeatureCollection', features: [] } as const;

export const mapStyle: StyleSpecification = {
  version: 8,
  sources: {
    tiles: { type: 'raster', tiles: [TILES_URL], tileSize: 256, maxzoom: 19, attribution: TILES_ATTRIBUTION },
    'regions-current': { type: 'geojson', data: geoUrl('regions-current') },
    'regions-legacy': { type: 'geojson', data: geoUrl('regions-legacy') },
    departments: { type: 'geojson', data: geoUrl('departments') },
    outside: { type: 'geojson', data: geoUrl('outside') },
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
        'raster-contrast': -0.05,
        'raster-opacity': ['interpolate', ['linear'], ['zoom'], 5, 0.35, 9, 0.6, 14, 0.8],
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
    outline('regions-current', 0, 24, 1.4),
    outline('regions-legacy', 0, 24, 1.4),
    outline('departments', REGION_MAX_ZOOM, 24, 0.6),
    {
      id: ROUTE_SOURCE,
      type: 'line',
      source: ROUTE_SOURCE,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#9C3F2E', 'line-width': 3.5, 'line-opacity': 0.85 },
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
        'circle-color': categoryColor,
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 6, 14, 9],
        'circle-stroke-color': PAPER,
        'circle-stroke-width': 1.8,
      },
    },
  ],
};
