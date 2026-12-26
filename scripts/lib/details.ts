import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { PlaceDetails } from '@atlas/shared';
import { ATLAS_DIR } from './paths.ts';

/** Fiches d'un département, une par ligne. */
export const detailLines = (cards: Iterable<readonly [string, PlaceDetails]>): string =>
  `{\n${[...cards].map(([id, place]) => `${JSON.stringify(id)}:${JSON.stringify(place)}`).join(',\n')}\n}\n`;

/** Toutes les fiches du catalogue exporté, par identifiant de lieu. */
export async function readDetails(): Promise<Map<string, PlaceDetails>> {
  const all = new Map<string, PlaceDetails>();
  for (const name of (await readdir(join(ATLAS_DIR, 'details'))).sort()) {
    const details = JSON.parse(await readFile(join(ATLAS_DIR, 'details', name), 'utf8')) as Record<string, PlaceDetails>;
    for (const [id, place] of Object.entries(details)) all.set(id, place);
  }
  return all;
}

/** Réécrit les fiches modifiées, chacune à sa place dans le fichier de son département. */
export async function writeDetails(changed: ReadonlyMap<string, PlaceDetails>): Promise<void> {
  for (const name of await readdir(join(ATLAS_DIR, 'details'))) {
    const file = join(ATLAS_DIR, 'details', name);
    const before = await readFile(file, 'utf8');
    const cards = Object.entries(JSON.parse(before) as Record<string, PlaceDetails>);
    const after = detailLines(cards.map(([id, place]) => [id, changed.get(id) ?? place]));
    if (after !== before) await writeFile(file, after);
  }
}
