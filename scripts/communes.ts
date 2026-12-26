/** Ajoute ou refait la commune des lieux du catalogue exporté, sans base ni nouvel import. */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { packPlace, unpackPlace, type PackedPlace } from '@atlas/shared';
import { loadCommunes, withCommunes } from './lib/communes.ts';
import { lines } from './lib/lines.ts';
import { ATLAS_DIR } from './lib/paths.ts';

const file = join(ATLAS_DIR, 'places.json');
const places = withCommunes((JSON.parse(await readFile(file, 'utf8')) as PackedPlace[]).map((place) => unpackPlace(place)), await loadCommunes());
await writeFile(file, lines(places.map(packPlace)));
console.log(`[communes] ${places.filter(({ commune }) => commune).length} lieux sur ${places.length} ont une commune`);
