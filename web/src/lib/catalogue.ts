import type { Department, Place, PlaceDetails, PlaceSummary, Region } from '@atlas/shared';
import departmentsUrl from '../../../data/atlas/departments.json?url';
import placesUrl from '../../../data/atlas/places.json?url';
import regionsUrl from '../../../data/atlas/regions.json?url';
import departmentsGeo from '../../../data/geo/departments.geojson?url';
import outsideGeo from '../../../data/geo/outside.geojson?url';
import currentGeo from '../../../data/geo/regions-current.geojson?url';
import legacyGeo from '../../../data/geo/regions-legacy.geojson?url';

async function get<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} : HTTP ${response.status}`);
  return (await response.json()) as T;
}

export const fetchPlaces = (): Promise<PlaceSummary[]> => get(placesUrl);
export const fetchRegions = (): Promise<Region[]> => get(regionsUrl);
export const fetchDepartments = (): Promise<Department[]> => get(departmentsUrl);

const detailsUrls = import.meta.glob<string>('../../../data/atlas/details/*.json', { query: '?url', import: 'default', eager: true });
const details = new Map<string, Promise<Record<string, PlaceDetails>>>();

/** Fiches d'un département, lues une fois. Un échec n'est pas retenu. */
export function loadDetails(dept: string): Promise<Record<string, PlaceDetails>> {
  const known = details.get(dept);
  if (known) return known;
  const loading = get<Record<string, PlaceDetails>>(detailsUrls[`../../../data/atlas/details/${dept}.json`] ?? '').catch((error: unknown) => {
    details.delete(dept);
    throw error;
  });
  details.set(dept, loading);
  return loading;
}

export const completePlace = (summary: PlaceSummary, extra: PlaceDetails): Place => ({ ...summary, ...extra });

const GEO = { departments: departmentsGeo, 'regions-current': currentGeo, 'regions-legacy': legacyGeo, outside: outsideGeo };
export const geoUrl = (layer: keyof typeof GEO): string => new URL(GEO[layer], window.location.href).href;
