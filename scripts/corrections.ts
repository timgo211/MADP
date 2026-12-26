/** Applique les coquilles validées au catalogue exporté, sans base ni nouvel import. Relançable sans effet. */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { packPlace, unpackPlace, type PackedPlace } from '@atlas/shared';
import { corrector, loadCorrections } from './lib/corrections.ts';
import { readDetails, writeDetails } from './lib/details.ts';
import { lines } from './lib/lines.ts';
import { ATLAS_DIR } from './lib/paths.ts';

const corrections = await loadCorrections();
const correct = corrector(corrections);
const file = join(ATLAS_DIR, 'places.json');
const places = (JSON.parse(await readFile(file, 'utf8')) as PackedPlace[]).map((place) => unpackPlace(place));
const details = await readDetails();

const texts = new Map(places.flatMap(({ id, name }) => [[`${id} name`, name], [`${id} description`, details.get(id)?.description ?? '']] as const));
const found = corrections.filter(({ place_id, field, before }) => texts.get(`${place_id} ${field}`)?.includes(before)).length;

const named = places.map((place) => ({ ...place, name: correct(place.id, 'name', place.name) }));
const described = new Map([...details].map(([id, place]) => [id, { ...place, description: correct(id, 'description', place.description) }]));
await writeFile(file, lines(named.map(packPlace)));
await writeDetails(described);

const changed = new Set([
  ...named.filter(({ name }, index) => name !== places[index]?.name).map(({ id }) => id),
  ...[...described].filter(([id, { description }]) => description !== details.get(id)?.description).map(([id]) => id),
]);
console.log(`[corrections] traitées ${corrections.length} | appliquées ${found} | ignorées ${corrections.length - found} (texte absent ou déjà corrigé) | ${changed.size} fiches modifiées`);
