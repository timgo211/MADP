import { useItineraries } from '../itineraries/store.ts';
import { downloadFile } from '../lib/download.ts';
import { useSettings } from '../settings/store.ts';
import { localDb } from '../store/db.ts';
import { useFlags } from '../store/flags.ts';
import { jsonSize, makeBackup, mergeFlags, newer, readBackup, toJson, toZip, type Backup } from './backup.ts';
import { useReminder } from './reminder.ts';

/** Au-delà, le JSON devient lourd à ouvrir et à envoyer : un ZIP est proposé. */
export const LARGE = 50_000_000;
export const isLarge = (backup: Backup): boolean => jsonSize(backup) > LARGE;

/** Tout ce qui est personnel sur cet appareil. */
export async function currentBackup(now = new Date()): Promise<Backup> {
  const { flags } = useFlags.getState();
  const used = new Set(Object.values(flags).flatMap(({ photos = [] }) => photos));
  const photos = used.size > 0 ? (await (await localDb()).getAll('photos')).filter(({ id }) => used.has(id)) : [];
  return makeBackup(flags, useItineraries.getState().itineraries, useSettings.getState().settings, photos, now);
}

/** Enregistre la sauvegarde dans un fichier, en ZIP d'office si elle est lourde et que rien n'est demandé. */
export async function saveBackup(given?: Backup, format?: 'json' | 'zip'): Promise<Backup> {
  const backup = given ?? (await currentBackup());
  const name = `atlas-pepites-${backup.exported_at.slice(0, 10)}`;
  if ((format ?? (isLarge(backup) ? 'zip' : 'json')) === 'zip') downloadFile(`${name}.zip`, 'application/zip', await toZip(backup));
  else downloadFile(`${name}.json`, 'application/json', await toJson(backup));
  useReminder.getState().markSaved(backup.exported_at);
  return backup;
}

export interface Restored {
  flags: number;
  itineraries: number;
  photos: number;
  settings: boolean;
}

/** Ajoute le contenu d'un fichier de sauvegarde, sans écraser une note ou un itinéraire plus récent. Les réglages du fichier remplacent ceux de l'appareil. */
export async function restoreBackup(file: Blob): Promise<Restored> {
  const backup = await readBackup(file);
  const known = useFlags.getState().flags;
  const flags = mergeFlags(backup.user_flags, known);
  const itineraries = newer(backup.itineraries, useItineraries.getState().itineraries, (itinerary) => itinerary.id);

  // Les photos d'abord : une note ne doit jamais citer une photo absente.
  const after = { ...known, ...Object.fromEntries(flags.map((flag) => [flag.place_id, flag])) };
  const used = new Set(Object.values(after).flatMap(({ photos = [] }) => photos));
  const db = await localDb();
  const present = new Set(await db.getAllKeys('photos'));
  const photos = backup.photos.filter(({ id }) => used.has(id) && !present.has(id));
  const transaction = db.transaction('photos', 'readwrite');
  await Promise.all([...photos.map((photo) => transaction.store.put(photo)), transaction.done]);

  await useFlags.getState().restore(flags);
  await useItineraries.getState().restore(itineraries);
  const settings = backup.settings !== null && backup.settings.updated_at !== '' && JSON.stringify(backup.settings) !== JSON.stringify(useSettings.getState().settings);
  if (settings && backup.settings) useSettings.getState().restore(backup.settings);
  return { flags: flags.length, itineraries: itineraries.length, photos: photos.length, settings };
}
