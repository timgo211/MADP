import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { DepartmentResolver } from '../lib/geo.ts';
import type { Reject } from '../lib/merge.ts';
import { merimeeSelection, type MerimeeSelection, normalizedPlace, readNormalized, wikidataDetails, type NormalizedPlace } from '../lib/normalized.ts';
import { NORMALIZED_DIR, REJECTS_FILE } from '../lib/paths.ts';

const present = (source: string): boolean => existsSync(join(NORMALIZED_DIR, `${source}.json`));

/** Cohérence des fichiers importés. Un fichier pas encore importé est ignoré. */
describe.each([
  { source: 'unesco', min: 50 },
  { source: 'wikidata', min: 1000 },
  { source: 'plus_beaux_villages', min: 150 },
  { source: 'petites_cites', min: 180 },
  { source: 'art_et_histoire', min: 100 },
  { source: 'sites_classes', min: 500 },
  { source: 'museofile', min: 1100 },
])('$source.json', ({ source, min }) => {
  describe.runIf(present(source) && existsSync(REJECTS_FILE))('contenu', () => {
    let places: NormalizedPlace[];
    beforeAll(async () => {
      places = await readNormalized(source, normalizedPlace); // contrôle aussi le format
    });
    it('a un volume plausible et des identifiants uniques', () => {
      expect(places.length).toBeGreaterThanOrEqual(min);
      expect(new Set(places.map((place) => place.source_id)).size).toBe(places.length);
    });
    it('a des coordonnées et un département partout, sinon un rejet écrit', async () => {
      const resolver = await DepartmentResolver.load();
      const rejects = new Set((JSON.parse(await readFile(REJECTS_FILE, 'utf8')) as Reject[]).map((r) => `${r.source}:${r.source_id}`));
      const lost = places
        .filter(({ lat, lng }) => lat === null || lng === null || !resolver.resolve(lat, lng))
        .filter((place) => !rejects.has(`${place.source}:${place.source_id}`));
      expect(lost.map((place) => place.name)).toEqual([]);
      expect(rejects.size).toBeLessThan(places.length);
    });
  });
});

describe.runIf(present('merimee') && present('merimee-selection'))('merimee.json', () => {
  it('contient chaque notice sélectionnée, avec des coordonnées quelque part', async () => {
    const places = new Map((await readNormalized('merimee', normalizedPlace)).map((place) => [place.source_id, place]));
    const details = new Map((await readNormalized('wikidata-details', wikidataDetails)).map((d) => [d.wikidata_id, d]));
    const selection = await readNormalized('merimee-selection', merimeeSelection);
    const overseas = (id: string): boolean => places.get(id)?.dept?.startsWith('97') ?? false;
    const mainland = selection.filter((row) => !overseas(row.merimee_id));
    expect(new Set(mainland.map((row) => row.wikidata_id)).size).toBeGreaterThan(2900);
    expect(selection.length - mainland.length).toBe([...places.keys()].filter(overseas).length);
    const located = (row: MerimeeSelection) => places.get(row.merimee_id)?.lat ?? details.get(row.wikidata_id ?? '')?.lat ?? null;
    const lost = mainland.filter((row) => located(row) === null);
    expect(lost).toEqual([]);
  }, 20_000);
});
