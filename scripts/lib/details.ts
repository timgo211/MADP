import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { PlaceDetails } from '@atlas/shared';
import { ATLAS_DIR } from './paths.ts';

/** Toutes les fiches du catalogue exporté, par identifiant de lieu. */
export async function readDetails(): Promise<Map<string, PlaceDetails>> {
  const all = new Map<string, PlaceDetails>();
  for (const name of (await readdir(join(ATLAS_DIR, 'details'))).sort()) {
    const details = JSON.parse(await readFile(join(ATLAS_DIR, 'details', name), 'utf8')) as Record<string, PlaceDetails>;
    for (const [id, place] of Object.entries(details)) all.set(id, place);
  }
  return all;
}
