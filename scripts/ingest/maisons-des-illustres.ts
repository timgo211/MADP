/** Maisons des Illustres, reliées à Wikidata par la proximité et le nom : aucune référence commune n'existe. */
import { importLabel } from '../lib/base-des-lieux.ts';
import { itemsOf, nearestItem } from '../lib/labels.ts';
import { sparql } from '../lib/sparql.ts';
import { labelledQuery } from '../lib/wikidata-queries.ts';

const MAISONS_DES_ILLUSTRES = 'Q3280355';
const items = itemsOf(await sparql(labelledQuery(MAISONS_DES_ILLUSTRES), 'maisons-des-illustres'));

await importLabel({
  source: 'maisons_des_illustres',
  category: 'maison_illustre',
  file: 'base_des_lieux_labels_maisons_des_illustres.csv',
  nameColumn: 'nom_mdi',
  title: 'label Maisons des Illustres',
  names: { 'Maison Édoaurd Glissant': 'Maison Édouard Glissant' },
  items: {
    'Château Lafayette - Manoir des Deux Mondes': 'Q2422758', // château de Chavaniac
    'Datcha Ivan Tourguéniev': 'Q3329211',
    'Maison natale de Clemenceau': 'Q110235011',
    'Musée national des Deux Victoires': 'Q3330714', // musée Clemenceau-de-Lattre
    "Musée de l'atelier de Paul Cézanne": 'Q754053',
    'Musée Jean Aicard - Paulin Bertrand': 'Q21541621',
    'Musée Yves Saint Laurent': 'Q43688220',
  },
  itemOf: (place) => nearestItem(place, items),
});
