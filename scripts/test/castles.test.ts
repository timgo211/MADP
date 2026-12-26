import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { placeImage } from '../lib/normalized.ts';
import type { PlaceDetails, PlaceSummary } from '@atlas/shared';
import { unpackPlace, type PackedPlace } from '@atlas/shared';
import { describe, expect, it } from 'vitest';
import { ATLAS_DIR } from '../lib/paths.ts';

const read = (file: string): unknown => JSON.parse(readFileSync(join(ATLAS_DIR, file), 'utf8'));

describe.runIf(existsSync(join(ATLAS_DIR, 'details')))('catalogue embarqué', () => {
  const places = (read('places.json') as PackedPlace[]).map((place) => unpackPlace(place));
  const details = Object.assign({}, ...readdirSync(join(ATLAS_DIR, 'details')).map((file) => read(`details/${file}`))) as Record<string, PlaceDetails>;
  const castles = places.filter((place) => place.categories.includes('chateau')).map((place) => ({ ...place, ...details[place.id] }) as PlaceSummary & PlaceDetails);

  it('a un volume plausible et une fiche par lieu', () => {
    expect(places.length).toBeGreaterThan(16_000);
    expect(castles.length).toBeGreaterThan(7_000);
    expect(Object.keys(details).length).toBe(places.length);
  });
  it('donne une description à chaque château, même sans article', () => {
    const without = castles.filter((place) => !place.url_wikipedia);
    expect(without.length).toBeGreaterThan(1_000);
    expect(castles.filter((place) => !place.description?.trim() || !place.description_source).map((place) => place.name)).toEqual([]);
  });
  it('ne montre que des photos créditées, sinon aucune', () => {
    const broken = castles.filter((place) => !Array.isArray(place.images) || place.images.some((image) => !placeImage.safeParse(image).success));
    expect(broken.map((place) => place.name)).toEqual([]);
    expect(castles.some((place) => place.images.length === 0)).toBe(true);
  });
  it('compte aussi chaque château parmi les monuments historiques', () => {
    expect(castles.filter((place) => !place.categories.includes('monument_historique')).map((place) => place.name)).toEqual([]);
    expect(castles.some((place) => place.category === 'chateau')).toBe(true);
    expect(castles.some((place) => place.category === 'unesco')).toBe(true);
  });
});
