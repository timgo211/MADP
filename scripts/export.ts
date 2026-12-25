/** Écrit le catalogue en fichiers statiques dans data/atlas : l'application les embarque et n'a besoin d'aucun serveur. */
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { openDb } from '@atlas/server/db';
import { getPlace, listDepartments, listPlaces, listRegions } from '@atlas/server/places';
import type { PlaceDetails, PlaceSummary } from '@atlas/shared';
import { ATLAS_DIR } from './lib/paths.ts';

const db = openDb();
const places = listPlaces(db, {});
if (places.length === 0) throw new Error('Base vide : lancer d’abord npm run merge');

const detailsOf = (summary: PlaceSummary): PlaceDetails => {
  const place = getPlace(db, summary.id);
  if (!place) throw new Error(`Lieu introuvable : ${summary.id}`);
  return Object.fromEntries(Object.entries(place).filter(([key]) => !(key in summary))) as unknown as PlaceDetails;
};

// Une entrée par ligne : les différences entre deux exports restent lisibles.
const lines = (items: readonly unknown[]): string => `[\n${items.map((item) => JSON.stringify(item)).join(',\n')}\n]\n`;
// Un fichier de fiches par département : ouvrir un lieu ne fait lire que son département.
const details = [...Map.groupBy(places, (place) => place.dept)].map(([dept, members]) => [
  `details/${dept}.json`,
  `{\n${members.map((place) => `${JSON.stringify(place.id)}:${JSON.stringify(detailsOf(place))}`).join(',\n')}\n}\n`,
]);
const files: Record<string, string> = {
  'places.json': lines(places),
  ...Object.fromEntries(details),
  'regions.json': lines(listRegions(db)),
  'departments.json': lines(listDepartments(db)),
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
