import { describe, expect, it } from 'vitest';
import { classifyOverseas } from '../lib/overseas.ts';

const types = { nature: new Set(['Q23442']), heritage: new Set(['Q24398318']), museum: new Set(['Q33506']) };
const known = { article: 'https://fr.wikipedia.org/wiki/X', image: 'http://commons.wikimedia.org/x.jpg', liens: '5', lieux: 'Q126125' };

describe('tri des lieux d’outre-mer', () => {
  it('range chaque type dans sa catégorie', () => {
    expect(classifyOverseas({ ...known, types: 'Q23442' }, types)).toBe('site_naturel');
    expect(classifyOverseas({ ...known, types: 'Q24398318' }, types)).toBe('patrimoine_outre_mer');
    expect(classifyOverseas({ ...known, types: 'Q24398318', protections: 'Q10387575' }, types)).toBe('monument_historique');
    expect(classifyOverseas({ lieux: 'Q142', types: 'Q33506' }, types)).toBe('musee');
  });
  it('écarte les pays voisins, les écoles et les lieux sans rien à montrer', () => {
    expect(classifyOverseas({ ...known, types: 'Q24398318', lieux: 'Q26273' }, types)).toBeNull();
    expect(classifyOverseas({ ...known, types: 'Q3914' }, types)).toBeNull();
    expect(classifyOverseas({ lieux: 'Q142', types: 'Q24398318' }, types)).toBeNull();
    expect(classifyOverseas({ ...known, types: 'Q23442', liens: '1' }, types)).toBeNull();
  });
});
