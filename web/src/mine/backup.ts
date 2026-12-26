import type { Itinerary } from '../itineraries/types.ts';
import { readSettings, type Settings } from '../settings/store.ts';
import type { Flag } from '../store/flags.ts';

/** Fichier de sauvegarde : mêmes noms que les tables du serveur. */
export interface Backup {
  format: 'atlas-des-pepites';
  version: 2;
  exported_at: string;
  user_flags: Flag[];
  itineraries: Itinerary[];
  /** Nuls dans une sauvegarde de la version 1. */
  settings: Settings | null;
}

export const makeBackup = (flags: Readonly<Record<string, Flag>>, itineraries: Readonly<Record<string, Itinerary>>, settings: Settings, now = new Date()): Backup => ({
  format: 'atlas-des-pepites',
  version: 2,
  exported_at: now.toISOString(),
  user_flags: Object.values(flags),
  itineraries: Object.values(itineraries),
  settings,
});

type Fields = Record<string, unknown>;
const isObject = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === 'string';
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
  (value.added_at === undefined || isDate(value.added_at));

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

/** Lit un fichier de sauvegarde. Tout est vérifié avant d'écrire quoi que ce soit. */
export function parseBackup(text: string): Backup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("Ce fichier n'est pas une sauvegarde de l'atlas.");
  }
  if (!isObject(data) || data.format !== 'atlas-des-pepites') throw new Error("Ce fichier n'est pas une sauvegarde de l'atlas.");
  if (data.version !== 1 && data.version !== 2) throw new Error("Cette sauvegarde vient d'une version plus récente de l'atlas.");
  const { user_flags, itineraries } = data;
  if (!Array.isArray(user_flags) || !user_flags.every(isFlag) || !Array.isArray(itineraries) || !itineraries.every(isItinerary)) {
    throw new Error('Cette sauvegarde est abîmée : rien n\'a été importé.');
  }
  return { format: 'atlas-des-pepites', version: 2, exported_at: isText(data.exported_at) ? data.exported_at : '', user_flags, itineraries, settings: isObject(data.settings) ? readSettings(data.settings) : null };
}

/** Éléments à écrire : ceux que l'appareil n'a pas, ou qu'il a en version plus ancienne. */
export function newer<T extends { updated_at: string }>(incoming: readonly T[], known: Readonly<Record<string, T>>, key: (item: T) => string): T[] {
  return incoming.filter((item) => {
    const mine = known[key(item)];
    return !mine || Date.parse(mine.updated_at) < Date.parse(item.updated_at);
  });
}
