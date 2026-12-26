import { describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ addProtocol: vi.fn() }));
const { flattenSea, isReliefMissing, showRelief } = await import('./relief.ts');

const pixel = (meters: number) => {
  const value = meters + 32768;
  return [Math.floor(value / 256), Math.floor(value) % 256, Math.floor((value % 1) * 256), 255];
};

/** Une carte réduite à ses sources et à ses couches. */
function fakeMap() {
  const layers = ['tiles', 'outside', 'regions-current', 'pins'];
  const sources = new Map<string, unknown>();
  return {
    layers,
    sources,
    getLayer: (id: string) => layers.includes(id) || undefined,
    getSource: (id: string) => sources.get(id),
    removeLayer: (id: string) => void layers.splice(layers.indexOf(id), 1),
    removeSource: (id: string) => void sources.delete(id),
    addSource: (id: string, source: unknown) => void sources.set(id, source),
    addLayer: ({ id }: { id: string }, before: string) => void layers.splice(layers.indexOf(before), 0, id),
  };
}

describe('relief', () => {
  it('met la mer à zéro sans toucher aux terres', () => {
    const pixels = Uint8ClampedArray.from([...pixel(-3200), ...pixel(-0.5), ...pixel(0), ...pixel(4805.5)]);
    flattenSea(pixels);
    expect([...pixels]).toEqual([...pixel(0), ...pixel(0), ...pixel(0), ...pixel(4805.5)]);
  });
  it("s'allume juste au-dessus du fond, et s'éteint sans rien laisser", () => {
    const map = fakeMap();
    const show = (isOn: boolean) => showRelief(map as unknown as Parameters<typeof showRelief>[0], isOn, false);
    show(false);
    expect(map.sources.size).toBe(0);
    show(true);
    show(true);
    expect(map.layers).toEqual(['tiles', 'relief', 'outside', 'regions-current', 'pins']);
    expect(JSON.stringify(map.sources.get('relief'))).toMatch(/Copernicus.*USGS.*NOAA/);
    show(false);
    expect(map.layers).toEqual(['tiles', 'outside', 'regions-current', 'pins']);
    expect(map.sources.size).toBe(0);
  });
  it('ne signale que les tuiles manquantes de la vue', () => {
    const chamonix = { zoom: 10.4, bounds: [6.7, 45.8, 7, 46.1] as const };
    expect(isReliefMissing(new Set(), chamonix)).toBe(false);
    expect(isReliefMissing(new Set(['10/531/364']), chamonix)).toBe(true);
    expect(isReliefMissing(new Set(['10/500/364']), chamonix)).toBe(false);
    expect(isReliefMissing(new Set(['9/265/182', '11/1062/728']), chamonix)).toBe(false);
    expect(isReliefMissing(new Set(['11/1062/728']), { ...chamonix, zoom: 10.6 })).toBe(true);
  });
});
