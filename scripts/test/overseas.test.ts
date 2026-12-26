import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { PlaceDetails } from '@atlas/shared';
import { unpackPlace, type PackedPlace } from '@atlas/shared';
import { describe, expect, it } from 'vitest';
import { classifyOverseas, overseasSummary } from '../lib/overseas.ts';
import { ATLAS_DIR } from '../lib/paths.ts';

const types = {
  nature: new Set(['Q23442']),
  islets: new Set(['Q1402592']),
  heritage: new Set(['Q24398318', 'Q870455']),
  documented: new Set(['Q39614']),
  memory: new Set(['Q870455', 'Q39614']),
  museum: new Set(['Q33506']),
};
const known = { article: 'https://fr.wikipedia.org/wiki/X', image: 'http://commons.wikimedia.org/x.jpg', liens: '5', lieux: 'Q126125' };

describe('tri des lieux d’outre-mer', () => {
  it('range chaque type dans sa catégorie', () => {
    expect(classifyOverseas({ ...known, types: 'Q23442' }, types)).toEqual(['site_naturel']);
    expect(classifyOverseas({ ...known, types: 'Q24398318' }, types)).toEqual(['patrimoine_outre_mer']);
    expect(classifyOverseas({ ...known, types: 'Q24398318', protections: 'Q10387575' }, types)).toEqual(['monument_historique']);
    expect(classifyOverseas({ lieux: 'Q142', types: 'Q33506' }, types)).toEqual(['musee']);
    expect(classifyOverseas({ ...known, types: 'Q870455' }, types)).toEqual(['patrimoine_outre_mer', 'lieu_memoire']);
  });
  it('garde une église sans photo ni article, mais pas un cimetière', () => {
    expect(classifyOverseas({ lieux: 'Q142', types: 'Q24398318' }, types)).toEqual(['patrimoine_outre_mer']);
    expect(classifyOverseas({ lieux: 'Q142', types: 'Q39614' }, types)).toEqual([]);
  });
  it('écarte les pays voisins, les écoles et la nature peu connue', () => {
    expect(classifyOverseas({ ...known, types: 'Q24398318', lieux: 'Q26273' }, types)).toEqual([]);
    expect(classifyOverseas({ ...known, types: 'Q3914' }, types)).toEqual([]);
    expect(classifyOverseas({ ...known, types: 'Q23442', liens: '1' }, types)).toEqual([]);
  });
  it('n’accepte les îlots modestes et les groupes d’îles que là où ils se visitent', () => {
    expect(classifyOverseas({ ...known, types: 'Q23442', liens: '1' }, types, { modest: true })).toEqual(['site_naturel']);
    expect(classifyOverseas({ ...known, image: undefined, types: 'Q23442', liens: '1' }, types, { modest: true })).toEqual([]);
    expect(classifyOverseas({ ...known, types: 'Q1402592' }, types)).toEqual([]);
    expect(classifyOverseas({ ...known, types: 'Q1402592' }, types, { islets: true })).toEqual(['site_naturel']);
  });
});

describe('description de repli', () => {
  it('assemble les seuls faits connus', () => {
    const row = { description: 'église située en Polynésie française, en France', commune: 'Reao', annee: '1875-01-01T00:00:00Z' };
    expect(overseasSummary(row, 'Polynésie française')).toBe('Église située en Polynésie française, commune de Reao. Construction : 1875.');
    expect(overseasSummary({ nature: 'cimetière' }, 'Nouvelle-Calédonie')).toBe('Cimetière, Nouvelle-Calédonie.');
    expect(overseasSummary({}, 'Mayotte')).toBeNull();
  });
});

describe.runIf(existsSync(join(ATLAS_DIR, 'details')))('catalogue embarqué : outre-mer', () => {
  const read = (file: string): unknown => JSON.parse(readFileSync(join(ATLAS_DIR, file), 'utf8'));
  const details = Object.assign({}, ...readdirSync(join(ATLAS_DIR, 'details')).map((file) => read(`details/${file}`))) as Record<string, PlaceDetails>;
  const places = (read('places.json') as PackedPlace[]).map((place) => unpackPlace(place));
  it.each([
    ['973', 170],
    ['976', 40],
    ['986', 45],
    ['987', 190],
    ['988', 85],
  ])('a un volume plausible dans le %s', (dept, min) => {
    expect(places.filter((place) => place.dept === dept).length).toBeGreaterThan(min);
  });
  it('décrit chaque lieu d’outre-mer trouvé par Wikidata et lui donne une catégorie principale valide', () => {
    const found = places.filter(({ category }) => category === 'patrimoine_outre_mer');
    expect(found.filter(({ id, category, categories }) => !details[id]?.description?.trim() || !categories.includes(category))).toEqual([]);
  });
  it('ne contient aucun lieu de Sint Maarten', () => {
    const island = places.filter(({ lat, lng }) => lat > 18 && lat < 18.14 && lng > -63.2 && lng < -62.97);
    expect(island.length).toBeGreaterThan(10);
    expect(island.filter(({ dept }) => dept !== '978')).toEqual([]);
  });
});
