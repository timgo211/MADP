import { create } from 'zustand';

export const THEMES = ['system', 'light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];
export const GPS_APPS = ['plans', 'google', 'waze'] as const;
export type GpsApp = (typeof GPS_APPS)[number];
/** Rayons proposés, en kilomètres. */
export const RADII = [10, 25, 50] as const;
export type Radius = (typeof RADII)[number];

export const SORTS = ['notoriety', 'name', 'visited', 'unvisited', 'rating', 'recent'] as const;
export type Sort = (typeof SORTS)[number];

/** Largeurs proposées de chaque côté de la route, en kilomètres. */
export const CORRIDORS = [5, 15, 30] as const;
export type Corridor = (typeof CORRIDORS)[number];

export interface Settings {
  theme: Theme;
  /** Application de guidage choisie pour « Y aller ». Nulle tant que rien n'est choisi. */
  gps: GpsApp | null;
  radius: Radius;
  corridor: Corridor;
  /** Ordre de la vue liste. */
  sort: Sort;
  /** Ombrage du relief sur la carte. */
  relief: boolean;
  /** Vide tant qu'aucun réglage n'a été touché. */
  updated_at: string;
}

/** Aussi lue par le script de web/index.html, qui pose le thème avant le premier affichage. */
const KEY = 'atlas-reglages';
export const DEFAULT_SETTINGS: Settings = { theme: 'system', gps: null, radius: 25, corridor: 15, sort: 'notoriety', relief: false, updated_at: '' };

const oneOf = <T>(list: readonly T[], value: unknown, fallback: T): T => (list.includes(value as T) ? (value as T) : fallback);

/** Un réglage inconnu ou abîmé reprend sa valeur de départ, sans perdre les autres. */
export function readSettings(value: unknown): Settings {
  const { theme, gps, radius, corridor, sort, relief, updated_at } = (typeof value === 'object' && value !== null ? value : {}) as Partial<Record<keyof Settings, unknown>>;
  return {
    theme: oneOf(THEMES, theme, DEFAULT_SETTINGS.theme),
    gps: oneOf<GpsApp | null>(GPS_APPS, gps, null),
    radius: oneOf(RADII, radius, DEFAULT_SETTINGS.radius),
    corridor: oneOf(CORRIDORS, corridor, DEFAULT_SETTINGS.corridor),
    sort: oneOf(SORTS, sort, DEFAULT_SETTINGS.sort),
    relief: relief === true,
    updated_at: typeof updated_at === 'string' && !Number.isNaN(Date.parse(updated_at)) ? updated_at : '',
  };
}

function stored(): Settings {
  try {
    return readSettings(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
  } catch {
    return DEFAULT_SETTINGS;
  }
}

interface SettingsState {
  settings: Settings;
  change: (patch: Partial<Omit<Settings, 'updated_at'>>) => void;
  /** Reprend les réglages d'une sauvegarde, avec leur date d'origine. */
  restore: (settings: Settings) => void;
}

export const useSettings = create<SettingsState>((set, get) => {
  const write = (settings: Settings) => {
    set({ settings });
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch (error) {
      console.error(error);
    }
  };
  return {
    settings: stored(),
    change: (patch) => write({ ...get().settings, ...patch, updated_at: new Date().toISOString() }),
    restore: write,
  };
});
