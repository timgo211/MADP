import { describe, expect, it } from 'vitest';
import { architectOf, contemporarySummary, isLabelLost, noticeText, positionOf, shortTitle, townOfNotice } from '../lib/contemporary.ts';
import { siteMatch } from '../lib/labels.ts';
import { groupDuplicates } from '../lib/merge.ts';

describe('notice ACR', () => {
  it('lit la commune, les architectes et le statut du label', () => {
    expect(townOfNotice('Lyon 3e Arrondissement;Métropole de Lyon')).toBe('Lyon');
    expect(architectOf('Pottier Henri (architecte);Delfante Charles (architecte);Isautier Charles (entrepreneur)')).toBe('Pottier Henri et Delfante Charles');
    expect(architectOf('')).toBeNull();
    expect(isLabelLost('Anciennement labellisé Architecture contemporaine remarquable')).toBe(true);
    expect(isLabelLost('Labellisé Architecture contemporaine remarquable')).toBe(false);
  });
  it('nettoie les textes et raccourcit les titres qui énumèrent', () => {
    expect(noticeText('"Livrée en 1970, la cité"')).toBe('Livrée en 1970, la cité');
    expect(noticeText('"Une cité dite "Les Bleuets" fermée')).toBe('Une cité dite "Les Bleuets" fermée');
    expect(noticeText('o Le premier lycée-pilote de France')).toBe('Le premier lycée-pilote de France');
    expect(shortTitle("Station balnéaire de Port Leucate ; VVF les Rives des Corbières ; village grec ; station balnéaire")).toBe('Station balnéaire de Port Leucate');
    expect(shortTitle('Palais Bulles')).toBe('Palais Bulles');
  });
  it('compose une description avec les seuls faits de la notice', () => {
    expect(contemporarySummary({ title: 'Gare', town: 'Chartres', dates: '1933', architect: 'Pacon Henri', label: '2019' })).toBe(
      'Gare, Chartres. Construction : 1933. Architecte : Pacon Henri. Label Architecture contemporaine remarquable en 2019.',
    );
    expect(contemporarySummary({ title: 'Poste', town: null, dates: '', architect: null, label: '' })).toBe('Poste. Label Architecture contemporaine remarquable.');
  });
});

describe('position d’une notice', () => {
  const town = { lat: 43.5, lng: 6.94, score: 1, city: 'Théoule-sur-Mer' };
  const item = { id: 'Q3360831', name: 'palais Bulles', lat: 43.4886, lng: 6.9436 };
  const clues = { name: 'Palais Bulles', notice: null, item: undefined, town, address: undefined };
  it('préfère Wikidata à une position hors de la commune', () => {
    expect(positionOf({ ...clues, notice: { lat: 44.0852, lng: 7.5924 }, item })).toEqual({ lat: 43.4886, lng: 6.9436 });
  });
  it('garde la notice quand les deux concordent, et remet à l’endroit une position inversée', () => {
    const notice = { lat: 43.489, lng: 6.944 };
    expect(positionOf({ ...clues, notice, item })).toEqual(notice);
    expect(positionOf({ ...clues, notice: { lat: 6.944, lng: 43.489 } })).toEqual(notice);
  });
  it('ignore un élément Wikidata d’une autre commune et une adresse douteuse', () => {
    expect(positionOf({ ...clues, item: { ...item, lat: 45 } })).toBeNull();
    expect(positionOf({ ...clues, address: { ...town, score: 0.3 } })).toBeNull();
    expect(positionOf({ ...clues, address: { ...town, score: 0.9 } })).toEqual({ lat: 43.5, lng: 6.94 });
  });
});

describe('rattachement d’un édifice contemporain', () => {
  const base = { description: null, lat: 49.25, lng: 4.03, commune: 'Reims', dept: '51', url_official: null, unesco_year: null, wikidata_id: null };
  it('ne prend pas « Maison, Reims » pour la cathédrale ni pour une autre maison', () => {
    const label = { ...base, name: 'Maison, Reims', categories: ['architecture_contemporaine' as const] };
    expect(siteMatch(label, { name: 'Cathédrale Notre-Dame, Reims', categories: ['unesco'] }, 0.05)).toBeNull();
    const house = { ...base, source: 'merimee', source_id: 'PA1', name: 'Maison', categories: ['monument_historique' as const] };
    expect(groupDuplicates([house, { ...label, source: 'architecture_contemporaine', source_id: 'ACR1' }])).toHaveLength(2);
  });
});
