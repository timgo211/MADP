/**
 * Contours des départements et des régions (actuelles et anciennes).
 * Départements : france-geojson (IGN). Collectivités : Natural Earth. Les régions sont
 * obtenues en réunissant leurs départements, pour que les deux tracés coïncident.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { COLLECTIVITIES, CURRENT_REGIONS, DEPARTMENT_CODES, LEGACY_REGIONS, regionsOf } from '@atlas/shared';
import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson';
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
/** Surface minimale (en degrés carrés) d'un détail conservé à l'affichage. */
const DETAIL = 0.00004;

type Shapes = FeatureCollection<Polygon | MultiPolygon, Record<string, string>>;
type AreaTopology = Topology<{ areas: GeometryCollection<AreaProperties> }>;

const download = async (file: string, url: string): Promise<Shapes> =>
  JSON.parse(await cached(`geo/${file}`, () => fetchText(url))) as Shapes;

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
const collectivities: Areas = {
  type: 'FeatureCollection',
  features: world.features.flatMap(({ geometry, properties }) => {
    const code = NATURAL_EARTH_CODES[properties.GU_A3 ?? ''];
    const name = code && COLLECTIVITIES[code]?.name;
    return code && name ? [{ type: 'Feature' as const, geometry, properties: { code, name } }] : [];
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
await write('outside.geojson', outside());
await write('regions-current.geojson', regions('region_current', CURRENT_REGIONS));
await write('regions-legacy.geojson', regions('region_legacy', legacyNames));
