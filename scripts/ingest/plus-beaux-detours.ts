/** Les Plus Beaux Détours de France : communes membres de l'association d'après Wikidata (CC0), faute de liste officielle ouverte. */
import { ImportLog } from '../lib/log.ts';
import { bySourceId, normalizedPlace, writeNormalized, type NormalizedPlace } from '../lib/normalized.ts';
import { itemsOf } from '../lib/labels.ts';
import { sparql } from '../lib/sparql.ts';
import { associationQuery } from '../lib/wikidata-queries.ts';

const SOURCE = 'plus_beaux_detours';
const PLUS_BEAUX_DETOURS = 'Q3234783';
/** L'adhésion est portée par la commune fusionnée, alors que la ville a son propre élément, déjà dans l'atlas ou seul relié à l'article. */
const TOWNS: Readonly<Record<string, string>> = {
  Q60847728: 'Q177352', // Brantôme en Périgord → Brantôme
  Q210787: 'Q131581675', // Neufchâteau, avant et après la fusion de 2025
};

const log = new ImportLog(SOURCE);
const places = new Map<string, NormalizedPlace>();
for (const { id, name, lat, lng } of itemsOf(await sparql(associationQuery(PLUS_BEAUX_DETOURS), 'plus-beaux-detours'))) {
  log.read++;
  if (!name) {
    log.reject('sans_nom_francais');
    continue;
  }
  if (places.has(id)) {
    log.deduplicated++;
    continue;
  }
  places.set(id, {
    source: SOURCE,
    source_id: id,
    name,
    description: null,
    categories: ['village_remarquable'],
    lat,
    lng,
    commune: name,
    dept: null,
    wikidata_id: TOWNS[id] ?? id,
    url_official: null,
    unesco_year: null,
  });
}
log.inserted = places.size;
await writeNormalized(SOURCE, normalizedPlace, [...places.values()].sort(bySourceId));
console.log(String(log));
