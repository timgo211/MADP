/** Refait la liste des miniatures du catalogue exporté, sans base ni nouvel import. */
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { readDetails } from './lib/details.ts';
import { ATLAS_DIR } from './lib/paths.ts';
import { thumbLines, thumbsOf } from './lib/thumbs.ts';

const thumbs = thumbsOf(await readDetails());
await writeFile(join(ATLAS_DIR, 'thumbs.json'), thumbLines(thumbs));
console.log(`[miniatures] ${Object.keys(thumbs).length} lieux ont une photo`);
