/**
 * Contours des départements et des régions (actuelles et anciennes).
 * Départements : france-geojson (IGN). Collectivités : côtes d'OpenStreetMap, et Natural Earth pour
 * les Terres australes. L'île de Saint-Martin est dessinée entière, partie néerlandaise comprise. Les régions sont
 * obtenues en réunissant leurs départements, pour que les deux tracés coïncident.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { COLLECTIVITIES, collectivityAt, CURRENT_REGIONS, DEPARTMENT_CODES, LEGACY_REGIONS, regionsOf } from '@atlas/shared';
import type { FeatureCollection, MultiPolygon, Polygon, Position } from 'geojson';
import { feature, merge } from 'topojson-client';
import { topology } from 'topojson-server';
import { presimplify, simplify } from 'topojson-simplify';
import type { GeometryCollection, MultiPolygon as TopoMultiPolygon, Polygon as TopoPolygon, Topology } from 'topojson-specification';
import type { AreaProperties, Areas } from './lib/geo.ts';
import { cached, fetchText } from './lib/http.ts';
import { GEO_DIR } from './lib/paths.ts';

const DEPARTMENTS_URL =
  'https://raw.githubusercontent.com/gregoiredavid/france-geojson/master/departements-avec-outre-mer.geojson';
const COLLECTIVITIES_URL =
  'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_map_units.geojson';
const NATURAL_EARTH_CODES: Readonly<Record<string, string>> = {
  SPM: '975',
  BLM: '977',
  MAF: '978',
  ATF: '984',
  WLF: '986',
  PYF: '987',
  NCL: '988',
};
const COASTS_URL = 'https://registry.npmjs.org/@geo-maps/earth-lands-100m/-/earth-lands-100m-0.6.0.tgz';
/** Surface minimale (en degrés carrés) d'un détail conservé à l'affichage. */
const DETAIL = 0.00004;

type Shapes = FeatureCollection<Polygon | MultiPolygon, Record<string, string>>;
type AreaTopology = Topology<{ areas: GeometryCollection<AreaProperties> }>;

const download = async (file: string, url: string): Promise<Shapes> =>
  JSON.parse(await cached(`geo/${file}`, () => fetchText(url))) as Shapes;

/** Côtes du monde entier tirées d'OpenStreetMap, simplifiées à 100 m. On n'en garde que les îles des collectivités. */
async function downloadIslands(): Promise<string> {
  const response = await fetch(COASTS_URL, { signal: AbortSignal.timeout(300_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status} pour ${COASTS_URL}`);
  const { geometries } = JSON.parse(fileInTar(gunzipSync(await response.arrayBuffer()), 'package/map.geo.json')) as { geometries: MultiPolygon[] };
  const found: Record<string, Position[][][]> = {};
  for (const polygon of geometries.flatMap(({ coordinates }) => coordinates)) {
    // Tous les points : le début du contour de Saint-Martin peut tomber du côté néerlandais.
    const code = (polygon[0] ?? []).map(([lng = 0, lat = 0]) => collectivityAt(lat, lng)).find(Boolean);
    if (code && code !== '984') (found[code] ??= []).push(polygon);
  }
  return JSON.stringify(found);
}

function fileInTar(tar: Buffer, name: string): string {
  for (let offset = 0; offset < tar.length; ) {
    const size = Number.parseInt(tar.toString('latin1', offset + 124, offset + 136), 8) || 0;
    const start = offset + 512;
    if (tar.toString('latin1', offset, offset + 100).replace(/\0.*$/s, '') === name) return tar.toString('utf8', start, start + size);
    offset = start + Math.ceil(size / 512) * 512;
  }
  throw new Error(`${name} absent de l'archive`);
}

const raw = await download('departments.geojson', DEPARTMENTS_URL);
const world = await download('natural-earth.geojson', COLLECTIVITIES_URL);

const departments: Areas = {
  type: 'FeatureCollection',
  features: raw.features.map(({ geometry, properties }) => ({
    type: 'Feature',
    geometry,
    properties: { code: properties.code ?? '', name: properties.nom ?? '' },
  })),
};
const islands = JSON.parse(await cached('geo/iles-osm.json', downloadIslands)) as Record<string, Position[][][]>;
const collectivities: Areas = {
  type: 'FeatureCollection',
  features: world.features.flatMap(({ geometry, properties }) => {
    const code = NATURAL_EARTH_CODES[properties.GU_A3 ?? ''];
    const name = code && COLLECTIVITIES[code]?.name;
    if (!code || !name) return [];
    const coordinates = islands[code];
    return [{ type: 'Feature' as const, geometry: coordinates ? { type: 'MultiPolygon' as const, coordinates } : geometry, properties: { code, name } }];
  }),
};

/** Les deux moitiés de l'île, pour écarter les lieux du côté néerlandais. */
const saintMartin: Areas = {
  type: 'FeatureCollection',
  features: world.features.flatMap(({ geometry, properties }) => {
    const side = { MAF: { code: '978', name: 'Saint-Martin' }, SXM: { code: 'SXM', name: 'Sint Maarten' } }[properties.GU_A3 ?? ''];
    return side ? [{ type: 'Feature' as const, geometry, properties: side }] : [];
  }),
};

const all: Areas = { type: 'FeatureCollection', features: [...departments.features, ...collectivities.features] };
const found = all.features.map((area) => area.properties.code).sort();
if (found.join() !== DEPARTMENT_CODES.join()) {
  throw new Error(`Contours incomplets : ${DEPARTMENT_CODES.filter((code) => !found.includes(code)).join(', ')}`);
}

// Les petites îles disparaîtraient à la simplification : seuls les départements sont allégés.
const full = topology({ areas: departments }) as unknown as AreaTopology;
const light = simplify(presimplify(full), DETAIL) as AreaTopology;
const shapes = light.objects.areas.geometries as (TopoPolygon<AreaProperties> | TopoMultiPolygon<AreaProperties>)[];

function regions(kind: 'region_current' | 'region_legacy', names: Record<string, string>): Areas {
  const groups = Map.groupBy(shapes, (shape) => regionsOf(shape.properties?.code ?? '')[kind]);
  return {
    type: 'FeatureCollection',
    features: [
      ...[...groups].map(([code, members]) => ({
        type: 'Feature' as const,
        geometry: merge(light, members),
        properties: { code, name: names[code.slice(2)] ?? code },
      })),
      ...collectivities.features.map((area) => ({
        ...area,
        properties: { ...area.properties, code: `C-${area.properties.code}` },
      })),
    ].sort((a, b) => a.properties.code.localeCompare(b.properties.code)),
  };
}

/** Tout sauf la France : cache les pays voisins du fond de carte. */
function outside(): Areas {
  const [west, east, north] = [-180, 180, 85];
  const territories = [merge(light, shapes), ...collectivities.features.map(({ geometry }) => geometry)];
  const coasts = territories.flatMap((geometry) =>
    (geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates).map(([outer = []]) => outer),
  );
  const world = [[west, -north], [east, -north], [east, north], [west, north], [west, -north]];
  return {
    type: 'FeatureCollection',
    features: [{ type: 'Feature', geometry: { type: 'Polygon', coordinates: [world, ...coasts] }, properties: { code: 'outside', name: '' } }],
  };
}

const display: Areas = {
  type: 'FeatureCollection',
  features: [...(feature(light, light.objects.areas) as Areas).features, ...collectivities.features],
};
const legacyNames = Object.fromEntries(Object.entries(LEGACY_REGIONS).map(([code, { name }]) => [code, name]));

async function write(file: string, areas: Areas): Promise<void> {
  // 4 décimales = 11 m, bien assez pour un trait à l'écran.
  const precision = file.includes('full') ? 5 : 4;
  const json = JSON.stringify(areas, (_, value: unknown) =>
    typeof value === 'number' ? Number(value.toFixed(precision)) : value,
  );
  await writeFile(join(GEO_DIR, file), json);
  console.log(`[geo] ${file} : ${areas.features.length} contours, ${Math.round(json.length / 1024)} Ko`);
}

await mkdir(GEO_DIR, { recursive: true });
await write('departments-full.geojson', departments);
await write('departments.geojson', display);
await write('saint-martin.geojson', saintMartin);
await write('outside.geojson', outside());
await write('regions-current.geojson', regions('region_current', CURRENT_REGIONS));
await write('regions-legacy.geojson', regions('region_legacy', legacyNames));
