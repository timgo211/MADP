import type { Department, Place, PlaceSummary, Region } from '@atlas/shared';

/** Vide = même origine que le site. À renseigner si l'API vit sur un autre domaine (ou dans l'APK). */
export const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

async function get<T>(path: string): Promise<T> {
  const response = await fetch(`${API_URL}${path}`);
  if (!response.ok) throw new Error(`${path} : HTTP ${response.status}`);
  return (await response.json()) as T;
}

export const fetchPlaces = (): Promise<PlaceSummary[]> => get('/places');
export const fetchPlace = (id: string): Promise<Place> => get(`/places/${encodeURIComponent(id)}`);
export const fetchRegions = (): Promise<Region[]> => get('/regions');
export const fetchDepartments = (): Promise<Department[]> => get('/departments');
export const geoUrl = (layer: 'departments' | 'regions-current' | 'regions-legacy' | 'outside'): string =>
  new URL(`${API_URL}/geo/${layer}.geojson`, window.location.href).href;
