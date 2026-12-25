/** Jardins remarquables, reliés à Wikidata par la référence du label. */
import { importLabel } from '../lib/base-des-lieux.ts';
import { itemsOf, trustedItem } from '../lib/labels.ts';
import { sparql } from '../lib/sparql.ts';
import { gardensQuery } from '../lib/wikidata-queries.ts';

const rows = await sparql(gardensQuery, 'jardins-remarquables');
const items = new Map(itemsOf(rows).map((item) => [item.reference, item]));

await importLabel({
  source: 'jardins_remarquables',
  category: 'jardin_remarquable',
  file: 'base_des_lieux_labels_jardins_remarquables.csv',
  nameColumn: 'nom_du_jardin',
  title: 'label Jardin remarquable',
  names: {
    'Musée du Louvre et jardin des Tuileries': 'Jardin des Tuileries',
    'Jardin des Plantes et grandes serres': 'Jardin des Plantes',
    'Domaine du Palais-Royal': 'Palais-Royal',
    'Musée franco-américain et jardins du Nouveau Monde': 'Musée franco-américain du château de Blérancourt',
  },
  items: { 'Château Lafayette - Manoir des Deux Mondes': 'Q2422758' }, // château de Chavaniac
  itemOf: (place, row) => trustedItem(place, items.get(row.ref_merimee_jardin_remarquable?.trim() ?? '')),
});
