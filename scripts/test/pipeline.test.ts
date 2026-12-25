import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb, type Db } from '@atlas/server/db';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Areas } from '../lib/geo.ts';
import { pickLocalName } from '../lib/languages.ts';
import { combine, groupDuplicates, joinSelection, locate } from '../lib/merge.ts';
import type { NormalizedPlace, WikidataDetails } from '../lib/normalized.ts';
import { storePlaces, storeReferences } from '../lib/store.ts';

const place = (over: Partial<NormalizedPlace>): NormalizedPlace => ({
  source: 'wikidata', source_id: 'Q1', name: 'Val sans retour', description: null, categories: ['legende_mythe'],
  lat: 48, lng: -2.28, commune: null, dept: null, wikidata_id: 'Q1', url_official: null, unesco_year: null, ...over,
});
const detail = (over: Partial<WikidataDetails>): WikidataDetails => ({
  wikidata_id: 'Q1', name: null, description: null, lat: null, lng: null, images: [], url_official: null,
  url_wikipedia: null, local_names: [], ...over,
});
const none = new Map<string, WikidataDetails>();
const inMorbihan = (): string => '56';
const merge = (places: NormalizedPlace[], details = none) =>
  groupDuplicates(locate(places, details, inMorbihan).located).map((members) => combine(members, details));

describe('jointure Mérimée', () => {
  it('ne garde que les notices sélectionnées', () => {
    const merimee = ['PA1', 'PA2'].map((source_id) => place({ source: 'merimee', source_id, wikidata_id: null }));
    const joined = joinSelection(merimee, [{ merimee_id: 'PA2', wikidata_id: 'Q9', sitelinks: 4 }]);
    expect(joined.map((p) => [p.source_id, p.wikidata_id])).toEqual([['PA2', 'Q9']]);
  });
  it('garde séparées deux notices voisines de même titre, et précise leur commune', () => {
    const notices = ['PA1', 'PA2'].map((source_id) => place({ source: 'merimee', source_id, wikidata_id: null, name: 'Maison', commune: 'Cayenne' }));
    const merged = merge(joinSelection(notices, notices.map(({ source_id }) => ({ merimee_id: source_id, wikidata_id: null, sitelinks: 0 }))));
    expect(merged.map((p) => p.name)).toEqual(['Maison (Cayenne)', 'Maison (Cayenne)']);
  });
});

describe('description', () => {
  const intro = 'Le Val sans retour est un lieu de la légende arthurienne, en forêt de Paimpont, où la fée Morgane enferme les amants infidèles.';
  const describeWith = (description: string | null, extract = intro) =>
    combine([{ ...place({ description }), lat: 48, lng: -2.28, dept: '56' }], none, new Map([['Q1', extract]]));
  it('remplace un texte trop court par l’introduction de Wikipédia', () => {
    expect(describeWith('Vallée bretonne')).toMatchObject({ description: intro, description_source: 'wikipedia' });
  });
  it('garde une vraie description, et un texte court plus long que l’introduction', () => {
    expect(describeWith('x'.repeat(150))).toMatchObject({ description_source: 'wikidata' });
    expect(describeWith('Vallée bretonne', 'Vallée')).toMatchObject({ description: 'Vallée bretonne' });
  });
});

describe('localisation', () => {
  it('complète les coordonnées avec Wikidata', () => {
    const { located } = locate([place({ lat: null, lng: null })], new Map([['Q1', detail({ lat: 47.5, lng: -3 })]]), inMorbihan);
    expect(located[0]).toMatchObject({ lat: 47.5, lng: -3, dept: '56' });
  });
  it('note chaque rejet avec sa raison', () => {
    const { located, rejects } = locate([place({ lat: null, lng: null }), place({ source_id: 'Q2', lat: 0, lng: 0 })], none, () => null);
    expect(located).toEqual([]);
    expect(rejects.map((r) => [r.source_id, r.reason])).toEqual([['Q1', 'sans_coordonnees'], ['Q2', 'hors_departement']]);
  });
});

describe('dédoublonnage', () => {
  it('réunit les notices de même identifiant Wikidata et leurs catégories', () => {
    const [merged, ...rest] = merge([place({}), place({ source: 'unesco', source_id: '80', categories: ['unesco'], unesco_year: 1979, name: 'Le Val' })]);
    expect(rest).toEqual([]);
    expect(merged).toMatchObject({ name: 'Le Val', category: 'unesco', categories: ['legende_mythe', 'unesco'], unesco_year: 1979 });
  });
  it('réunit deux noms équivalents proches, pas éloignés', () => {
    const near = place({ source: 'merimee', source_id: 'PA1', wikidata_id: null, name: 'Le val, sans retour', lat: 48.002 });
    const far = place({ source: 'merimee', source_id: 'PA2', wikidata_id: null, lat: 48.1 });
    expect(merge([place({}), near, far]).map((p) => p.sources.length)).toEqual([2, 1]);
  });
  it('ne réunit jamais deux éléments Wikidata distincts', () => {
    expect(merge([place({}), place({ source_id: 'Q2', wikidata_id: 'Q2' })])).toHaveLength(2);
  });
});

describe('noms régionaux', () => {
  const names: WikidataDetails['local_names'] = [
    { name: 'Lerroak', lang: 'eu', origin: 'natif' },
    { name: 'Karnag', lang: 'br', origin: 'libelle' },
  ];
  it('ignore une langue étrangère au département', () => {
    expect(pickLocalName(names, '56')?.name).toBe('Karnag');
    expect(pickLocalName(names, '64')?.name).toBe('Lerroak');
    expect(pickLocalName(names, '75')).toBeNull();
  });
  it('préfère le nom natif au libellé traduit', () => {
    const [label] = merge([place({})], new Map([['Q1', detail({ local_names: names })]]));
    expect(label).toMatchObject({ name_local: 'Karnag', categories: ['legende_mythe'] });
    const native = detail({ local_names: [...names, { name: 'Karnag-Enez', lang: 'br', origin: 'natif' }] });
    expect(merge([place({})], new Map([['Q1', native]]))[0]?.name_local).toBe('Karnag-Enez');
  });
});

describe('écriture en base', () => {
  let dir: string;
  let db: Db;
  const square = (code: string, name: string): Areas => ({
    type: 'FeatureCollection',
    features: [{ type: 'Feature', properties: { code, name }, geometry: { type: 'Polygon', coordinates: [[[-4, 47], [-2, 47], [-2, 49], [-4, 49], [-4, 47]]] } }],
  });
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'atlas-'));
    db = openDb(join(dir, 'test.sqlite'));
    storeReferences(db, { departments: square('56', 'Morbihan'), current: square('R-53', 'Bretagne'), legacy: square('L-53', 'Bretagne') });
  });
  afterEach(() => {
    db.close();
    rmSync(dir, { recursive: true });
  });
  const ids = () => db.prepare('SELECT id FROM places ORDER BY id').pluck().all();
  const flag = (id: string) => db.prepare("INSERT INTO user_flags (place_id, status, updated_at) VALUES (?, 'visited', 'x')").run(id);

  it('est idempotente', () => {
    const places = merge([place({}), place({ source_id: 'Q2', wikidata_id: 'Q2' })]);
    expect(storePlaces(db, places, 't1')).toMatchObject({ created: 2 });
    expect(storePlaces(db, places, 't2')).toEqual({ created: 0, updated: 0, unchanged: 2, removed: 0, kept: 0 });
    expect(db.prepare('SELECT DISTINCT updated_at FROM places').pluck().all()).toEqual(['t1']);
  });
  it("garde l'identifiant et les notes quand un lieu gagne un identifiant Wikidata", () => {
    const merimee = place({ source: 'merimee', source_id: 'PA1', wikidata_id: null });
    storePlaces(db, merge([merimee]));
    flag('merimee-PA1');
    storePlaces(db, merge([{ ...merimee, wikidata_id: 'Q1' }, place({})]));
    expect(ids()).toEqual(['merimee-PA1']);
    expect(db.prepare('SELECT place_id FROM user_flags').pluck().all()).toEqual(['merimee-PA1']);
  });
  it('transmet les notes quand deux lieux connus sont réunis', () => {
    const merimee = place({ source: 'merimee', source_id: 'PA1', wikidata_id: null, lat: 48.5 });
    storePlaces(db, merge([merimee, place({})]));
    flag('Q1');
    storePlaces(db, merge([{ ...merimee, wikidata_id: 'Q1' }, place({})]));
    expect(ids()).toEqual(['merimee-PA1']);
    expect(db.prepare('SELECT place_id FROM user_flags').pluck().all()).toEqual(['merimee-PA1']);
  });
  it("supprime un lieu disparu, sauf si l'utilisateur l'a marqué", () => {
    storePlaces(db, merge([place({}), place({ source_id: 'Q2', wikidata_id: 'Q2' })]));
    flag('Q1');
    expect(storePlaces(db, [])).toMatchObject({ removed: 1, kept: 1 });
    expect(ids()).toEqual(['Q1']);
  });
});
