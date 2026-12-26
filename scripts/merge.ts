/** Réunit les sources normalisées dans data/atlas.sqlite. Relançable sans créer de doublon. */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { openDb } from '@atlas/server/db';
import { DepartmentResolver, type Areas } from './lib/geo.ts';
import { ImportLog } from './lib/log.ts';
import { combine, groupDuplicates, joinSelection, locate } from './lib/merge.ts';
import { merimeeSelection, normalizedPlace, readNormalized, wikidataDetails, wikipediaExtract } from './lib/normalized.ts';
import { GEO_DIR, REJECTS_FILE } from './lib/paths.ts';
import { storePlaces, storeReferences } from './lib/store.ts';

const readAreas = async (file: string): Promise<Areas> => JSON.parse(await readFile(join(GEO_DIR, file), 'utf8')) as Areas;

const read = (source: string) => readNormalized(source, normalizedPlace);

const [unesco, merimee, wikidata, plus_beaux_villages, petites_cites, plus_beaux_detours, art_et_histoire, sites_classes, museofile, jardins_remarquables, maisons_des_illustres, architecture_contemporaine, selection, detailList, extractList, articleList, resolver] = await Promise.all([
  read('unesco'),
  read('merimee'),
  read('wikidata'),
  read('plus_beaux_villages'),
  read('petites_cites'),
  read('plus_beaux_detours'),
  read('art_et_histoire'),
  read('sites_classes'),
  read('museofile'),
  read('jardins_remarquables'),
  read('maisons_des_illustres'),
  read('architecture_contemporaine'),
  readNormalized('merimee-selection', merimeeSelection),
  readNormalized('wikidata-details', wikidataDetails),
  readNormalized('wikipedia', wikipediaExtract),
  readNormalized('wikipedia-articles', wikipediaExtract),
  DepartmentResolver.load(),
]);
const details = new Map(detailList.map((detail) => [detail.wikidata_id, detail]));
// Une fiche complétée par la suite de son article garde ce texte plus long.
const extracts = new Map([...extractList, ...articleList].map(({ wikidata_id, text }) => [wikidata_id, text]));

const sources = { unesco, merimee: joinSelection(merimee, selection), wikidata, plus_beaux_villages, petites_cites, plus_beaux_detours, art_et_histoire, sites_classes, museofile, jardins_remarquables, maisons_des_illustres, architecture_contemporaine };
const { located, rejects } = locate(Object.values(sources).flat(), details, (lat, lng) => resolver.resolve(lat, lng));
const places = groupDuplicates(located, details).map((members) => combine(members, details, extracts));

const db = openDb();
storeReferences(db, {
  departments: await readAreas('departments.geojson'),
  current: await readAreas('regions-current.geojson'),
  legacy: await readAreas('regions-legacy.geojson'),
});
const result = storePlaces(db, places);
db.exec('ANALYZE');
db.close();
await writeFile(REJECTS_FILE, `[\n${rejects.map((reject) => JSON.stringify(reject)).join(',\n')}\n]\n`);

for (const [source, list] of Object.entries(sources)) {
  const log = new ImportLog(`fusion:${source}`);
  log.read = list.length;
  log.inserted = places.filter((place) => place.source === source).length;
  for (const reject of rejects) if (reject.source === source) log.reject(reject.reason);
  log.deduplicated = log.read - log.inserted - log.rejected;
  console.log(String(log));
}
console.log(`[fusion] ${merimee.length - sources.merimee.length} notices Mérimée hors sélection`);
console.log(
  `[fusion] ${places.length} lieux : ${result.created} créés, ${result.updated} modifiés, ${result.unchanged} inchangés, ` +
    `${result.removed} supprimés, ${result.kept} gardés pour l'utilisateur`,
);
console.log(`[fusion] ${rejects.length} rejets détaillés dans data/rejects.json`);
