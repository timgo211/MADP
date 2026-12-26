import { addProtocol, type HillshadeLayerSpecification, type Map as MapLibreMap } from 'maplibre-gl';
import { create } from 'zustand';

const ID = 'relief';
const TILES_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
/** Montré par la carte tant que la source sert. Les phrases entières sont dans « Sources et licences ». */
const ATTRIBUTION =
  'Relief : Copernicus EU-DEM, USGS, NOAA, par <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noreferrer">AWS</a>';
/** Au-delà, les tuiles pèsent sans rien montrer de plus : la source a une maille de 30 m environ. */
const MAX_ZOOM = 12;

/** Tuiles demandées sans réponse, « z/x/y ». Vide en ligne. */
export const useMissingRelief = create<{ missing: ReadonlySet<string> }>(() => ({ missing: new Set() }));

function setMissing(tile: string, isMissing: boolean): void {
  const { missing } = useMissingRelief.getState();
  if (missing.has(tile) === isMissing) return;
  const next = new Set(missing);
  if (isMissing) next.add(tile);
  else next.delete(tile);
  useMissingRelief.setState({ missing: next });
}

/** Met la mer à zéro : la source contient aussi les fonds marins. Altitude = rouge × 256 + vert + bleu / 256 − 32 768. */
export function flattenSea(pixels: Uint8ClampedArray): void {
  for (let i = 0; i < pixels.length; i += 4) {
    if ((pixels[i] ?? 0) >= 128) continue;
    pixels[i] = 128;
    pixels[i + 1] = 0;
    pixels[i + 2] = 0;
  }
}

async function withoutSeabed(png: ArrayBuffer): Promise<ArrayBuffer | ImageBitmap> {
  if (typeof OffscreenCanvas === 'undefined') return png;
  // Les couleurs sont des altitudes : aucune conversion permise.
  const image = await createImageBitmap(new Blob([png], { type: 'image/png' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const canvas = new OffscreenCanvas(image.width, image.height);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return png;
  context.drawImage(image, 0, 0);
  image.close();
  const data = context.getImageData(0, 0, canvas.width, canvas.height);
  flattenSea(data.data);
  context.putImageData(data, 0, 0);
  return canvas.transferToImageBitmap();
}

addProtocol(ID, async ({ url }, { signal }) => {
  const tile = url.slice(`${ID}://`.length);
  const [z = '', x = '', y = ''] = tile.split('/');
  let response: Response;
  try {
    response = await fetch(TILES_URL.replace('{z}', z).replace('{x}', x).replace('{y}', y), { signal });
  } catch (error) {
    if (!signal.aborted) setMissing(tile, true);
    throw error;
  }
  if (!response.ok) throw new Error(`Relief ${tile} : ${response.status}`);
  setMissing(tile, false);
  return { data: await withoutSeabed(await response.arrayBuffer()) };
});

/** Ombres d'encre sur papier ; en sombre, des reliefs éclairés plutôt que creusés, pour garder les noms lisibles. */
export const reliefPaint = (isDark: boolean): NonNullable<HillshadeLayerSpecification['paint']> => ({
  'hillshade-exaggeration': isDark ? 0.45 : 0.35,
  'hillshade-shadow-color': isDark ? 'rgb(0 0 0 / 0.6)' : '#4a3b2a',
  'hillshade-highlight-color': isDark ? 'rgb(237 228 214 / 0.35)' : '#fffaf0',
  'hillshade-accent-color': isDark ? 'rgb(0 0 0 / 0.3)' : '#6b5842',
});

/** Sous les contours, les pins et le cache de la mer. Éteint, la source n'existe pas : rien n'est téléchargé. */
export function showRelief(map: MapLibreMap, isOn: boolean, isDark: boolean): void {
  if (map.getLayer(ID)) map.removeLayer(ID);
  if (map.getSource(ID)) map.removeSource(ID);
  useMissingRelief.setState({ missing: new Set() });
  if (!isOn) return;
  map.addSource(ID, { type: 'raster-dem', encoding: 'terrarium', tiles: [`${ID}://{z}/{x}/{y}`], tileSize: 512, maxzoom: MAX_ZOOM, attribution: ATTRIBUTION });
  map.addLayer({ id: ID, type: 'hillshade', source: ID, paint: reliefPaint(isDark) }, 'outside');
}

interface View {
  zoom: number;
  bounds: readonly [west: number, south: number, east: number, north: number];
}

/** Vrai si une tuile manquante touche la vue, au niveau que MapLibre affiche : le plus proche du zoom. */
export function isReliefMissing(missing: ReadonlySet<string>, { zoom, bounds: [west, south, east, north] }: View): boolean {
  const level = Math.min(Math.round(zoom), MAX_ZOOM);
  return [...missing].some((tile) => {
    const [z = 0, x = 0, y = 0] = tile.split('/').map(Number);
    if (z !== level) return false;
    const size = 2 ** z;
    const lng = (column: number) => (column / size) * 360 - 180;
    const lat = (row: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * row) / size))) * 180) / Math.PI;
    return lng(x) < east && lng(x + 1) > west && lat(y + 1) < north && lat(y) > south;
  });
}
