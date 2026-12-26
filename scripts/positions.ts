/** Applique les positions validées au catalogue exporté, sans base ni nouvel import. Relançable sans effet. */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { packPlace, unpackPlace, type Department, type PackedPlace, type PlaceDetails, type Region } from '@atlas/shared';
import { loadCommunes, withCommunes } from './lib/communes.ts';
import { detailLines, readDetails } from './lib/details.ts';
import { DepartmentResolver } from './lib/geo.ts';
import { lines } from './lib/lines.ts';
import { ATLAS_DIR } from './lib/paths.ts';
import { loadPositions, recount, relocator } from './lib/positions.ts';

const read = async <T>(name: string): Promise<T> => JSON.parse(await readFile(join(ATLAS_DIR, name), 'utf8')) as T;

const positions = await loadPositions();
const relocate = relocator(positions, await DepartmentResolver.load());
const places = (await read<PackedPlace[]>('places.json')).map((place) => unpackPlace(place));
const moved = new Map(places.map((place) => [place.id, relocate(place)] as const).filter(([, place], index) => place !== places[index]));
const located = new Map(withCommunes([...moved.values()], await loadCommunes()).map((place) => [place.id, place]));
const all = places.map((place) => located.get(place.id) ?? place);

const details = await readDetails();
// Un lieu qui change de département change aussi de fichier de fiches.
const crossed = all.filter((place, index) => place.dept !== places[index]?.dept);
const touched = new Set([...crossed.map(({ dept }) => dept), ...places.filter(({ id }) => crossed.some((place) => place.id === id)).map(({ dept }) => dept)]);
for (const dept of touched) {
  const cards = all.filter((place) => place.dept === dept).flatMap(({ id }) => (details.has(id) ? [[id, details.get(id) as PlaceDetails] as const] : []));
  await writeFile(join(ATLAS_DIR, 'details', `${dept}.json`), detailLines(cards));
}
await writeFile(join(ATLAS_DIR, 'places.json'), lines(all.map(packPlace)));
const { departments, regions } = recount(all, await read<Department[]>('departments.json'), await read<Region[]>('regions.json'));
await writeFile(join(ATLAS_DIR, 'departments.json'), lines(departments));
await writeFile(join(ATLAS_DIR, 'regions.json'), lines(regions));

console.log(`[positions] traitées ${positions.length} | déplacées ${located.size} | ignorées ${positions.length - located.size} (lieu absent ou déjà déplacé) | ${crossed.length} changent de département`);
