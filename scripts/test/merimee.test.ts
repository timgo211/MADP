import { describe, expect, it } from 'vitest';
import { combine, locate } from '../lib/merge.ts';
import { exclusionOf, isCastle, protectionOf, readCoordinates } from '../lib/merimee.ts';
import type { NormalizedPlace, WikidataDetails } from '../lib/normalized.ts';

describe('champs de Mérimée', () => {
  it('reconnaît châteaux et manoirs, pas les châteaux d’eau', () => {
    expect(['château', 'ferme;manoir', 'château fort'].every(isCastle)).toBe(true);
    expect(["château d'eau", 'maison forte', ''].some(isCastle)).toBe(false);
  });
  it('écarte les positions au degré près', () => {
    expect(readCoordinates('48.1,4.2')).toEqual({ lat: 48.1, lng: 4.2 });
    expect(readCoordinates('49,3.0000000000000004')).toBeNull();
    expect(readCoordinates('')).toBeNull();
  });
  it('résume les dates de protection', () => {
    expect(protectionOf('1978/02/01 : inscrit MH')).toBe('inscrit MH en 1978');
    expect(protectionOf('1990/12/06 : classé MH ; 1926/09/20:inscrit MH ; 1995/01/01 : inscrit MH')).toBe('inscrit MH en 1926, classé MH en 1990');
    expect(protectionOf('')).toBeNull();
  });
  it('dit pourquoi une notice ne donne pas de lieu', () => {
    const row = { Date_et_typologie_de_la_protection: '1978/02/01 : inscrit MH', Precision_de_la_protection: '', Typologie_du_dossier: 'Dossier de protection', etat_de_conservation: '' };
    expect(exclusionOf(row)).toBeNull();
    expect(exclusionOf({ ...row, Typologie_du_dossier: 'notice de renvoi' })).toBe('notice_de_renvoi');
    expect(exclusionOf({ ...row, etat_de_conservation: 'vestiges;détruit' })).toBe('detruit');
    expect(exclusionOf({ ...row, Date_et_typologie_de_la_protection: '' })).toBe('non_protege');
  });
});

describe('châteaux', () => {
  const castle: NormalizedPlace = {
    source: 'merimee', source_id: 'PA1', name: 'Château', description: null, categories: ['chateau'], lat: 48, lng: 0.2, commune: 'Le Mans',
    dept: '72', wikidata_id: null, url_official: null, protection: 'inscrit MH en 1978', unesco_year: null,
  };
  const merged = (over: Partial<NormalizedPlace>, details = new Map<string, WikidataDetails>()) => {
    const [place] = locate([{ ...castle, ...over }], details, () => '72').located;
    if (!place) throw new Error('rejeté');
    return combine([place], details);
  };
  it('reçoit une description de repli', () => {
    expect(merged({})).toMatchObject({ name: 'Château (Le Mans)', description: 'Château, commune du Mans, inscrit MH en 1978.', description_source: 'merimee', images: [] });
    expect(merged({ name: 'Château de Vaux', commune: 'Albi' }).description).toBe("Château de Vaux, commune d'Albi, inscrit MH en 1978.");
  });
  it('garde son historique quand il existe', () => {
    expect(merged({ description: 'Bâti en 1520.' }).description).toBe('Bâti en 1520.');
  });
  it('est rejeté avec sa raison', () => {
    expect(locate([{ ...castle, excluded: 'detruit' }], new Map(), () => '72')).toMatchObject({ located: [], rejects: [{ source_id: 'PA1', reason: 'detruit' }] });
  });
  it('garde toutes ses catégories, et la teinte des châteaux avant celle des monuments historiques', () => {
    expect(merged({ categories: ['chateau', 'monument_historique'] })).toMatchObject({ category: 'chateau', categories: ['chateau', 'monument_historique'] });
    expect(merged({ categories: ['chateau', 'monument_historique', 'unesco'] })).toMatchObject({ category: 'unesco' });
  });
});
