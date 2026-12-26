import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CategoryCode, PlaceDetails } from '@atlas/shared';
import { unpackPlace, type PackedPlace } from '@atlas/shared';
import { describe, expect, it } from 'vitest';
import { readList, siteMatch, townOf, trustedItem, withTown } from '../lib/labels.ts';
import { combine, groupDuplicates } from '../lib/merge.ts';
import { ATLAS_DIR } from '../lib/paths.ts';

describe('lecture de la Base des lieux', () => {
  it('lit les listes, même quand des guillemets ne sont pas échappés', () => {
    expect(readList('["<p>Un parc&nbsp;paysager.</p>"]')).toEqual(['Un parc paysager.']);
    expect(readList('["<p>Le jardin "La Vallée Heureuse" est privé.</p>"]')).toEqual(['Le jardin "La Vallée Heureuse" est privé.']);
    expect(readList('["https://a.fr","https://b.fr"]')).toEqual(['https://a.fr', 'https://b.fr']);
    expect(readList('')).toEqual([]);
  });
  it('retrouve la commune bien écrite', () => {
    expect(townOf('2 Chemin du Chédal, 19230 Ségur-le-Château, France', 'SEGUR LE CHATEAU')).toBe('Ségur-le-Château');
    expect(townOf('', 'ST ANDRE DE MAJENCOULES')).toBe('Saint-Andre-de-Majencoules');
    expect(townOf('', '')).toBeNull();
  });
  it('précise la commune des noms qui ne disent pas où l’on est', () => {
    expect(withTown('Jardin des Plantes', 'Nantes', false)).toBe('Jardin des Plantes, Nantes');
    expect(withTown('Jardin de Kerdalo', 'Trédarzec', false)).toBe('Jardin de Kerdalo');
    expect(withTown('Parc floral de Paris', 'Paris', true)).toBe('Parc floral de Paris');
  });
  it('écarte un élément Wikidata situé ailleurs', () => {
    const garden = { name: 'Parc Gonzalez', lat: 43.15, lng: 6.34 };
    expect(trustedItem(garden, { id: 'Q597747', name: 'parc Borély', lat: 43.26, lng: 5.38 })).toBeNull();
    expect(trustedItem(garden, { id: 'Q1', name: 'parc Gonzalez', lat: 43.151, lng: 6.35 })?.id).toBe('Q1');
  });
});

describe('rattachement à un lieu connu', () => {
  const castle: CategoryCode[] = ['chateau', 'monument_historique'];
  const match = (name: string, commune: string, host: string, km: number, categories = castle, label: CategoryCode = 'jardin_remarquable') =>
    siteMatch({ name, commune, categories: [label] }, { name: host, categories }, km);
  it('reconnaît les jardins d’un château', () => {
    expect(match('Jardins et parc du château de Hautefort', 'Hautefort', 'Château de Hautefort', 0.03)).toBe('same');
    expect(match('Abbaye de Fontfroide', 'Narbonne', 'Abbaye Sainte-Marie de Fontfroide', 0.04)).toBe('partial');
  });
  it('ne confond pas un jardin avec le château ou le village voisin', () => {
    expect(match("Le Jardin d'Éguilles", 'Éguilles', "Château d'Éguilles", 0.39)).toBeNull();
    expect(match('Domaine de Gerberoy', 'Gerberoy', 'Gerberoy', 0.1, ['village_remarquable'])).toBeNull();
    expect(match('Château de Bouges', 'Bouges', 'Château de Bouges', 4)).toBeNull();
  });
  it("ne confond pas la maison d'un personnage avec son musée, une rue plus loin", () => {
    expect(match('Maison-atelier de Daubigny', 'Auvers-sur-Oise', 'Musée Daubigny', 0.22, ['musee'], 'maison_illustre')).toBeNull();
    expect(match('Musée Eugène Delacroix', 'Paris', 'Musée national Eugène-Delacroix', 0.02, ['musee'], 'maison_illustre')).toBe('same');
  });
  it('ajoute la catégorie sans remplacer celles du château ni son élément Wikidata', () => {
    const base = { description: null, lat: 45, lng: 1, commune: null, dept: '24', url_official: null, unesco_year: null };
    const groups = groupDuplicates([
      { ...base, source: 'merimee', source_id: 'PA1', name: 'Château de Hautefort', categories: castle, wikidata_id: 'Q1' },
      { ...base, source: 'jardins_remarquables', source_id: 'j1', name: 'Jardins du château de Hautefort', categories: ['jardin_remarquable'], wikidata_id: 'Q2' },
    ]);
    const merged = groups.map((members) => combine(members, new Map()));
    expect(merged).toMatchObject([{ name: 'Château de Hautefort', category: 'chateau', wikidata_id: 'Q1', categories: ['chateau', 'jardin_remarquable', 'monument_historique'] }]);
  });
});

/** Une ligne par label importé. */
describe.runIf(existsSync(join(ATLAS_DIR, 'details'))).each([
  { category: 'jardin_remarquable', source: 'jardins_remarquables', min: 470, created: 290 },
  { category: 'maison_illustre', source: 'maisons_des_illustres', min: 250, created: 100 },
  { category: 'architecture_contemporaine', source: 'architecture_contemporaine', min: 1700, created: 1600 },
] as const)(
  'catalogue embarqué : $category',
  ({ category, source, min, created }) => {
    const read = (file: string): unknown => JSON.parse(readFileSync(join(ATLAS_DIR, file), 'utf8'));
    const details = Object.assign({}, ...readdirSync(join(ATLAS_DIR, 'details')).map((file) => read(`details/${file}`))) as Record<string, PlaceDetails>;
    const places = ((read('places.json') as PackedPlace[]).map((place) => unpackPlace(place))).filter((place) => place.categories.includes(category));
    it('a un volume plausible', () => {
      expect(places.length).toBeGreaterThan(min);
      expect(places.filter((place) => place.category === category).length).toBeGreaterThan(created);
      expect(places.every((place) => details[place.id]?.sources.some((entry) => entry.source === source))).toBe(true);
    });
    it('donne à chaque lieu une description et une catégorie principale présente dans ses catégories', () => {
      expect(places.filter((place) => !details[place.id]?.description?.trim()).map((place) => place.name)).toEqual([]);
      expect(places.filter((place) => !place.categories.includes(place.category)).map((place) => place.name)).toEqual([]);
    });
  },
);

describe.runIf(existsSync(join(ATLAS_DIR, 'details')))('catalogue embarqué : Plus Beaux Détours', () => {
  const read = (file: string): unknown => JSON.parse(readFileSync(join(ATLAS_DIR, file), 'utf8'));
  const details = Object.assign({}, ...readdirSync(join(ATLAS_DIR, 'details')).map((file) => read(`details/${file}`))) as Record<string, PlaceDetails>;
  const places = ((read('places.json') as PackedPlace[]).map((place) => unpackPlace(place))).filter(({ id }) => details[id]?.sources.some(({ source }) => source === 'plus_beaux_detours'));
  it('range chaque commune, décrite, dans les villages remarquables, une seule fois', () => {
    expect(places.length).toBeGreaterThan(100);
    expect(places.filter(({ id, category, categories }) => !details[id]?.description?.trim() || !categories.includes('village_remarquable') || !categories.includes(category))).toEqual([]);
    expect(new Set(places.map(({ name }) => name)).size).toBe(places.length);
  });
});
