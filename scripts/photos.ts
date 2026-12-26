/** Ajoute les photos validées au catalogue exporté, sans base ni nouvel import. Relançable sans effet. */
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { readDetails, writeDetails } from './lib/details.ts';
import { ATLAS_DIR } from './lib/paths.ts';
import { illustrator, isFree, loadPhotos } from './lib/photos.ts';
import { thumbLines, thumbsOf } from './lib/thumbs.ts';

const photos = await loadPhotos();
const illustrate = illustrator(photos);
const details = await readDetails();
const illustrated = new Map([...details].map(([id, place]) => [id, { ...place, images: illustrate(id, place.images) }]));
await writeDetails(illustrated);
await writeFile(join(ATLAS_DIR, 'thumbs.json'), thumbLines(thumbsOf(illustrated)));

const added = [...illustrated].filter(([id, { images }]) => images.length !== details.get(id)?.images.length).length;
const rejected = photos.filter(({ license }) => !isFree(license)).length;
console.log(`[photos] traitées ${photos.length} | ajoutées ${added} | ignorées ${photos.length - added - rejected} (lieu absent ou déjà illustré) | rejetées ${rejected} (licence)`);
