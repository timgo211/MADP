import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { regionsOf, unpackPlace, type Department, type PackedPlace, type PlaceDetails, type PlaceSummary, type Region } from '@atlas/shared';
import { describe, expect, it } from 'vitest';
import { DepartmentResolver } from '../lib/geo.ts';
import { ATLAS_DIR } from '../lib/paths.ts';
import { loadPositions, recount, relocator, type Position } from '../lib/positions.ts';

const read = async <T>(name: string): Promise<T> => JSON.parse(await readFile(join(ATLAS_DIR, name), 'utf8')) as T;
const CHOISEL = unpackPlace({ id: 'Q1', name: 'Camp', categories: ['lieu_memoire'], lat: 48.68669, lng: 2.01864, dept: '78' });
const MOVE: Position = {
  place_id: 'Q1',
  name: 'Camp',
  expected_commune: 'Châteaubriant',
  before: { lat: 48.68669, lng: 2.01864, dept: '78', km_to_centroid: 274.2 },
  after: { lat: 47.7178, lng: -1.375, dept: '44', km_to_centroid: 1 },
  reason: 'essai',
};

describe('positions corrigées', () => {
  it('déplace le lieu avec son département et ses régions, une seule fois', async () => {
    const relocate = relocator([MOVE], await DepartmentResolver.load());
    const moved = relocate(CHOISEL);
    expect(moved).toMatchObject({ lat: 47.7178, lng: -1.375, dept: '44', region_current: 'R-52' });
    expect(relocate(moved)).toBe(moved);
  });
  it('ne touche ni un autre lieu, ni une source corrigée depuis', async () => {
    const relocate = relocator([MOVE], await DepartmentResolver.load());
    const other: PlaceSummary = { ...CHOISEL, id: 'Q2' };
    expect(relocate(other)).toBe(other);
    const fixed: PlaceSummary = { ...CHOISEL, lat: 47.72, lng: -1.37 };
    expect(relocate(fixed)).toBe(fixed);
  });
  it('refuse un déplacement qui tombe dans un autre département que prévu', async () => {
    const relocate = relocator([{ ...MOVE, after: { ...MOVE.after, dept: '35' } }], await DepartmentResolver.load());
    expect(() => relocate(CHOISEL)).toThrow('département 44 au lieu de 35');
  });
  it('est appliqué au catalogue publié : position, fichier de fiches et décomptes', async () => {
    const [positions, packed, departments, regions] = await Promise.all([loadPositions(), read<PackedPlace[]>('places.json'), read<Department[]>('departments.json'), read<Region[]>('regions.json')]);
    const places = packed.map((place) => unpackPlace(place));
    const byId = new Map(places.map((place) => [place.id, place]));
    const resolver = await DepartmentResolver.load();
    for (const { place_id, before, after } of positions) {
      const { lat, lng, dept } = after;
      const place = byId.get(place_id);
      expect(place).toMatchObject({ lat, lng, dept, ...regionsOf(dept) });
      expect(resolver.resolve(lat, lng)).toBe(dept);
      expect(after.km_to_centroid).toBeLessThan(before.km_to_centroid);
      expect(await read<Record<string, PlaceDetails>>(`details/${place?.dept}.json`)).toHaveProperty([place_id]);
    }
    expect(recount(places, departments, regions)).toEqual({ departments, regions });
  });
});
