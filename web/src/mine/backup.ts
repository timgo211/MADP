import type { Itinerary } from '../itineraries/types.ts';
import { readSettings, type Settings } from '../settings/store.ts';
import type { Flag } from '../store/flags.ts';
import type { Photo } from '../store/photos.ts';
import { isDay } from './visits.ts';

/** Fichier de sauvegarde : mêmes noms que les tables du serveur. */
export interface Backup {
  format: 'atlas-des-pepites';
  version: 3;
  exported_at: string;
  user_flags: Flag[];
  itineraries: Itinerary[];
  /** Nuls dans une sauvegarde de la version 1. */
  settings: Settings | null;
  /** Vide avant la version 3. */
  photos: Photo[];
}

/** Dans le fichier, l'image est du texte (data) ou un fichier voisin dans le ZIP (file). */
type SavedPhoto = Omit<Photo, 'blob'> & { type: string } & ({ data: string } | { file: string });
const JSON_NAME = 'sauvegarde.json';

export const makeBackup = (flags: Readonly<Record<string, Flag>>, itineraries: Readonly<Record<string, Itinerary>>, settings: Settings, photos: readonly Photo[], now = new Date()): Backup => ({
  format: 'atlas-des-pepites',
  version: 3,
  exported_at: now.toISOString(),
  user_flags: Object.values(flags),
  itineraries: Object.values(itineraries),
  settings,
  photos: [...photos],
});

function toBase64(bytes: Uint8Array): string {
  const parts: string[] = [];
  // Par morceaux : une photo entière dépasse le nombre d'arguments permis.
  for (let start = 0; start < bytes.length; start += 0x8000) parts.push(String.fromCharCode(...bytes.subarray(start, start + 0x8000)));
  return btoa(parts.join(''));
}

const fromBase64 = (text: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));

const bytesOf = async ({ blob }: Photo): Promise<Uint8Array> => new Uint8Array(await blob.arrayBuffer());
const withPhotos = (backup: Backup, photos: SavedPhoto[]): string => JSON.stringify({ ...backup, photos }, null, 2);

/** Taille du fichier JSON à venir : une photo y pèse un tiers de plus. */
export const jsonSize = (backup: Backup): number =>
  withPhotos(backup, []).length + backup.photos.reduce((total, { blob }) => total + Math.ceil(blob.size / 3) * 4, 0);

export async function toJson(backup: Backup): Promise<string> {
  const photos: SavedPhoto[] = [];
  for (const photo of backup.photos) {
    const { blob, ...fields } = photo;
    photos.push({ ...fields, type: blob.type, data: toBase64(await bytesOf(photo)) });
  }
  return withPhotos(backup, photos);
}

/** Même sauvegarde, avec les photos en vrais fichiers à côté du JSON. */
export async function toZip(backup: Backup): Promise<Uint8Array<ArrayBuffer>> {
  const { strToU8, zipSync } = await import('fflate');
  const files: Record<string, Uint8Array> = {};
  const photos: SavedPhoto[] = [];
  for (const photo of backup.photos) {
    const { blob, ...fields } = photo;
    const file = `photos/${photo.id}.${blob.type === 'image/jpeg' ? 'jpg' : 'img'}`;
    files[file] = await bytesOf(photo);
    photos.push({ ...fields, type: blob.type, file });
  }
  files[JSON_NAME] = strToU8(withPhotos(backup, photos));
  // Un JPEG ne se comprime plus : tout est rangé tel quel, bien plus vite.
  return zipSync(files, { level: 0 });
}

/** Lit un fichier exporté, JSON ou ZIP, reconnu à son contenu. */
export async function readBackup(file: Blob): Promise<Backup> {
  const start = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  if (start[0] !== 0x50 || start[1] !== 0x4b) return parseBackup(await file.text());
  const { strFromU8, unzipSync } = await import('fflate');
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(new Uint8Array(await file.arrayBuffer()));
  } catch (error) {
    throw new Error('Ce fichier ZIP est abîmé : rien n\'a été importé.', { cause: error });
  }
  // Un ZIP refait à la main range souvent tout dans un dossier.
  const path = Object.keys(files).find((name) => name === JSON_NAME || name.endsWith(`/${JSON_NAME}`));
  const json = path === undefined ? undefined : files[path];
  if (path === undefined || !json) throw new Error("Ce fichier n'est pas une sauvegarde de l'atlas.");
  const folder = path.slice(0, -JSON_NAME.length);
  return parseBackup(strFromU8(json), (name) => files[folder + name]);
}

type Fields = Record<string, unknown>;
const isObject = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === 'string';
const isTexts = (value: unknown): value is string[] => Array.isArray(value) && value.every(isText);
const isDate = (value: unknown): boolean => isText(value) && !Number.isNaN(Date.parse(value));
const isNumberOrNull = (value: unknown): boolean => value === null || (typeof value === 'number' && Number.isFinite(value));
const isPoint = (value: unknown): boolean => Array.isArray(value) && value.length === 2 && value.every((number) => typeof number === 'number' && Number.isFinite(number));

const isFlag = (value: unknown): value is Flag =>
  isObject(value) &&
  isText(value.place_id) &&
  (value.status === null || value.status === 'visited' || value.status === 'to_visit') &&
  typeof value.is_favorite === 'boolean' &&
  (value.rating === null || [1, 2, 3, 4, 5].includes(value.rating as number)) &&
  isText(value.note) &&
  isDate(value.updated_at) &&
  (value.added_at === undefined || isDate(value.added_at)) &&
  (value.visited_on === undefined || value.visited_on === null || isDay(value.visited_on)) &&
  (value.companions === undefined || isTexts(value.companions)) &&
  (value.photos === undefined || isTexts(value.photos));

const isItinerary = (value: unknown): value is Itinerary =>
  isObject(value) &&
  isText(value.id) &&
  isText(value.name) &&
  (value.planned_on === null || isDate(value.planned_on)) &&
  Array.isArray(value.stops) &&
  value.stops.every(isText) &&
  isNumberOrNull(value.distance_m) &&
  isNumberOrNull(value.duration_s) &&
  (value.geometry === null || (Array.isArray(value.geometry) && value.geometry.every(isPoint))) &&
  (value.routing === 'straight' || value.routing === 'osrm') &&
  isDate(value.created_at) &&
  isDate(value.updated_at);

/** Nulle si la photo est illisible. */
function readPhoto(value: unknown, fileOf: (name: string) => Uint8Array | undefined): Photo | null {
  if (!isObject(value)) return null;
  const { id, place_id, width, height, added_at, type, data, file } = value;
  if (!isText(id) || !isText(place_id) || typeof width !== 'number' || typeof height !== 'number' || !isText(added_at) || !isDate(added_at)) return null;
  if (!isText(type) || !/^image\/(jpeg|png|webp)$/.test(type)) return null;
  try {
    const bytes = isText(data) ? fromBase64(data) : isText(file) ? fileOf(file) : undefined;
    return bytes?.length ? { id, place_id, blob: new Blob([bytes.slice()], { type }), width, height, added_at } : null;
  } catch {
    return null;
  }
}

/** Lit le texte d'une sauvegarde. Tout est vérifié avant d'écrire quoi que ce soit. */
export function parseBackup(text: string, fileOf: (name: string) => Uint8Array | undefined = () => undefined): Backup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("Ce fichier n'est pas une sauvegarde de l'atlas.");
  }
  if (!isObject(data) || data.format !== 'atlas-des-pepites') throw new Error("Ce fichier n'est pas une sauvegarde de l'atlas.");
  if (data.version !== 1 && data.version !== 2 && data.version !== 3) throw new Error("Cette sauvegarde vient d'une version plus récente de l'atlas.");
  const { user_flags, itineraries, photos: saved = [] } = data;
  const photos = Array.isArray(saved) ? saved.map((photo) => readPhoto(photo, fileOf)) : [null];
  if (!Array.isArray(user_flags) || !user_flags.every(isFlag) || !Array.isArray(itineraries) || !itineraries.every(isItinerary) || !photos.every((photo) => photo !== null)) {
    throw new Error('Cette sauvegarde est abîmée : rien n\'a été importé.');
  }
  return { format: 'atlas-des-pepites', version: 3, exported_at: isText(data.exported_at) ? data.exported_at : '', user_flags, itineraries, settings: isObject(data.settings) ? readSettings(data.settings) : null, photos };
}

/** Éléments à écrire : ceux que l'appareil n'a pas, ou qu'il a en version plus ancienne. */
export function newer<T extends { updated_at: string }>(incoming: readonly T[], known: Readonly<Record<string, T>>, key: (item: T) => string): T[] {
  return incoming.filter((item) => {
    const mine = known[key(item)];
    return !mine || Date.parse(mine.updated_at) < Date.parse(item.updated_at);
  });
}

/**
 * Annotations à écrire. La plus récente gagne, mais un champ qu'elle ne connaît pas (sauvegarde d'avant les visites)
 * garde la valeur de l'autre, et un import n'enlève jamais une photo.
 */
export function mergeFlags(incoming: readonly Flag[], known: Readonly<Record<string, Flag>>): Flag[] {
  return incoming.flatMap((item) => {
    const mine = known[item.place_id];
    if (!mine) return [item];
    const isNewer = Date.parse(mine.updated_at) < Date.parse(item.updated_at);
    const [winner, other] = isNewer ? [item, mine] : [mine, item];
    const merged: Flag = { ...winner };
    if (merged.visited_on === undefined && other.visited_on !== undefined) merged.visited_on = other.visited_on;
    if (merged.companions === undefined && other.companions !== undefined) merged.companions = other.companions;
    if (merged.photos === undefined && other.photos !== undefined) merged.photos = other.photos;
    else if (isNewer && mine.photos?.length) merged.photos = [...new Set([...(item.photos ?? []), ...mine.photos])];
    return isNewer || JSON.stringify(merged) !== JSON.stringify(mine) ? [merged] : [];
  });
}
