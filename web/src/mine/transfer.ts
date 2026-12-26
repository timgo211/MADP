import { useItineraries } from '../itineraries/store.ts';
import { downloadFile } from '../lib/download.ts';
import { useSettings } from '../settings/store.ts';
import { useFlags } from '../store/flags.ts';
import { makeBackup, newer, parseBackup, type Backup } from './backup.ts';
import { useReminder } from './reminder.ts';

/** Tout ce qui est personnel sur cet appareil. */
export const currentBackup = (now = new Date()): Backup =>
  makeBackup(useFlags.getState().flags, useItineraries.getState().itineraries, useSettings.getState().settings, now);

export function saveBackup(): Backup {
  const backup = currentBackup();
  downloadFile(`atlas-pepites-${backup.exported_at.slice(0, 10)}.json`, 'application/json', JSON.stringify(backup, null, 2));
  useReminder.getState().markSaved(backup.exported_at);
  return backup;
}

/** Ajoute le contenu d'un fichier de sauvegarde, sans écraser une note ou un itinéraire plus récent. Les réglages du fichier remplacent ceux de l'appareil. */
export async function restoreBackup(text: string): Promise<{ flags: number; itineraries: number; settings: boolean }> {
  const backup = parseBackup(text);
  const flags = newer(backup.user_flags, useFlags.getState().flags, (flag) => flag.place_id);
  const itineraries = newer(backup.itineraries, useItineraries.getState().itineraries, (itinerary) => itinerary.id);
  await useFlags.getState().restore(flags);
  await useItineraries.getState().restore(itineraries);
  const settings = backup.settings !== null && backup.settings.updated_at !== '' && JSON.stringify(backup.settings) !== JSON.stringify(useSettings.getState().settings);
  if (settings && backup.settings) useSettings.getState().restore(backup.settings);
  return { flags: flags.length, itineraries: itineraries.length, settings };
}
