import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Place, PlaceSummary, Region } from '@atlas/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { openDb, type Db } from '../src/db.ts';

let dir: string;
let db: Db;
let app: ReturnType<typeof createApp>;

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'atlas-api-'));
  db = openDb(join(dir, 'test.sqlite'));
  db.exec(`
    INSERT INTO regions VALUES ('R-53', 'Bretagne', 'current', 48, -3), ('L-53', 'Bretagne', 'legacy', 48, -3), ('C-988', 'Nouvelle-Calédonie', 'collectivity', -21, 165);
    INSERT INTO departments VALUES ('56', 'Morbihan', 'R-53', 'L-53', 47.8, -2.8), ('988', 'Nouvelle-Calédonie', 'C-988', 'C-988', -21, 165);
    INSERT INTO categories VALUES ('unesco', 'UNESCO', 0), ('legende_mythe', 'Légendes', 1);
    INSERT INTO places (id, name, category, lat, lng, dept, region_current, region_legacy, source, source_id, images, updated_at) VALUES
      ('a', 'Val sans retour', 'legende_mythe', 48, -2.28, '56', 'R-53', 'L-53', 'wikidata', 'Q1', '[{"url":"u","author":"Ralph","license":"CC0","license_url":null,"page":"p"}]', 'x'),
      ('b', 'Lagons', 'unesco', -21, 165, '988', 'C-988', 'C-988', 'unesco', '1115', '[]', 'x');
    UPDATE places SET name_local = 'Traoñ an Distro' WHERE id = 'a';
    INSERT INTO place_categories VALUES ('a', 'legende_mythe'), ('b', 'unesco'), ('b', 'legende_mythe');
    INSERT INTO place_sources VALUES ('wikidata', 'Q1', 'a'), ('unesco', '1115', 'b');
  `);
  app = createApp(db);
});
afterAll(() => {
  db.close();
  rmSync(dir, { recursive: true });
});

const get = async <T>(path: string): Promise<T> => (await app.request(path)).json() as Promise<T>;
const ids = async (path: string) => (await get<PlaceSummary[]>(path)).map((place) => place.id);

describe('GET /places', () => {
  it('renvoie tout sans filtre, avec les catégories de chaque lieu', async () => {
    const places = await get<PlaceSummary[]>('/places');
    expect(places.map((place) => place.categories)).toEqual([['legende_mythe'], ['legende_mythe', 'unesco']]);
  });
  it('filtre par zone, catégorie, région et département', async () => {
    expect(await ids('/places?bbox=-5,47,0,49')).toEqual(['a']);
    expect(await ids('/places?categories=unesco')).toEqual(['b']);
    expect(await ids('/places?categories=legende_mythe,unesco&bbox=-5,47,0,49')).toEqual(['a']);
    expect(await ids('/places?region=L-53')).toEqual(['a']);
    expect(await ids('/places?dept=988')).toEqual(['b']);
    expect(await ids('/places?name_local=1')).toEqual(['a']);
  });
  it("accepte une zone qui franchit l'antiméridien", async () => {
    expect(await ids('/places?bbox=160,-30,-140,0')).toEqual(['b']);
  });
  it.each(['bbox=1,2,3', 'bbox=a,b,c,d', 'bbox=0,49,1,47', 'categories=cathedrale'])('refuse %s', async (query) => {
    expect((await app.request(`/places?${query}`)).status).toBe(400);
  });
});

describe('GET /places/:id', () => {
  it('renvoie la fiche avec ses photos et ses sources', async () => {
    const place = await get<Place>('/places/a');
    expect(place.images[0]?.author).toBe('Ralph');
    expect(place.sources).toEqual([{ source: 'wikidata', source_id: 'Q1' }]);
  });
  it('répond 404 pour un lieu inconnu', async () => {
    expect((await app.request('/places/zzz')).status).toBe(404);
  });
});

it('GET /regions et /departments comptent les lieux', async () => {
  const regions = await get<Region[]>('/regions');
  expect(Object.fromEntries(regions.map((region) => [region.code, region.count]))).toEqual({ 'R-53': 1, 'L-53': 1, 'C-988': 1 });
  expect(await get('/departments')).toMatchObject([{ code: '56', count: 1 }, { code: '988', count: 1 }]);
});

it('GET /geo ne sert que les contours connus', async () => {
  expect((await app.request('/geo/departments.geojson')).status).toBe(200);
  expect((await app.request('/geo/..%2F..%2Fpackage.json')).status).toBe(404);
});
