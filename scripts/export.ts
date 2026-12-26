/** Écrit le catalogue en fichiers statiques dans data/atlas : l'application les embarque et n'a besoin d'aucun serveur. */
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { openDb } from '@atlas/server/db';
import { getPlace, listDepartments, listPlaces, listRegions } from '@atlas/server/places';
import { packPlace, type PlaceDetails, type PlaceSummary } from '@atlas/shared';
import { loadCommunes, withCommunes } from './lib/communes.ts';
import { corrector, loadCorrections } from './lib/corrections.ts';
import { detailLines } from './lib/details.ts';
import { DepartmentResolver } from './lib/geo.ts';
import { lines } from './lib/lines.ts';
import { readNormalized, sitelinks } from './lib/normalized.ts';
import { withNotoriety } from './lib/notoriety.ts';
import { ATLAS_DIR } from './lib/paths.ts';
import { illustrator, loadPhotos } from './lib/photos.ts';
import { loadPositions, recount, relocator } from './lib/positions.ts';
import { thumbLines, thumbsOf } from './lib/thumbs.ts';

const db = openDb();
const correct = corrector(await loadCorrections());
const illustrate = illustrator(await loadPhotos());
const relocate = relocator(await loadPositions(), await DepartmentResolver.load());
const places = listPlaces(db, {}).map((place) => ({ ...relocate(place), name: correct(place.id, 'name', place.name) }));
if (places.length === 0) throw new Error('Base vide : lancer d’abord npm run merge');

const detailsOf = (summary: PlaceSummary): PlaceDetails => {
  const place = getPlace(db, summary.id);
  if (!place) throw new Error(`Lieu introuvable : ${summary.id}`);
  const corrected = { ...place, description: correct(place.id, 'description', place.description), images: illustrate(place.id, place.images) };
  return Object.fromEntries(Object.entries(corrected).filter(([key]) => !(key in summary))) as unknown as PlaceDetails;
};

const cards = new Map(places.map((place) => [place.id, detailsOf(place)]));
const items = new Map([...cards].flatMap(([id, { wikidata_id }]) => (wikidata_id ? [[id, wikidata_id] as const] : [])));
// Un fichier de fiches par département : ouvrir un lieu ne fait lire que son département.
const details = [...Map.groupBy(places, (place) => place.dept)].map(([dept, members]) => [
  `details/${dept}.json`,
  detailLines(members.flatMap(({ id }) => (cards.has(id) ? [[id, cards.get(id) as PlaceDetails] as const] : []))),
]);
const { departments, regions } = recount(places, listDepartments(db), listRegions(db));
const files: Record<string, string> = {
  'places.json': lines(withNotoriety(withCommunes(places, await loadCommunes()), items, await readNormalized('sitelinks', sitelinks)).map(packPlace)),
  'thumbs.json': thumbLines(thumbsOf(cards)),
  ...Object.fromEntries(details),
  'regions.json': lines(regions),
  'departments.json': lines(departments),
};
db.close();

await rm(join(ATLAS_DIR, 'details'), { recursive: true, force: true });
await mkdir(join(ATLAS_DIR, 'details'), { recursive: true });
for (const [name, text] of Object.entries(files)) {
  await writeFile(join(ATLAS_DIR, name), text);
  if (name.startsWith('details/')) continue;
  console.log(`[export] ${name} : ${Math.round(Buffer.byteLength(text) / 1024)} Ko, ${Math.round(gzipSync(text).length / 1024)} Ko compressé`);
}
const detailBytes = details.reduce((sum, [, text = '']) => sum + gzipSync(text).length, 0);
console.log(`[export] details/ : ${details.length} départements, ${Math.round(detailBytes / 1024)} Ko compressé`);
console.log(`[export] ${places.length} lieux`);
