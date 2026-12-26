import { unpackPlace, type Department, type PackedPlace, type Place, type PlaceDetails, type PlaceSummary, type Region } from '@atlas/shared';
import departmentsUrl from '../../../data/atlas/departments.json?url';
import placesUrl from '../../../data/atlas/places.json?url';
import regionsUrl from '../../../data/atlas/regions.json?url';
import departmentsGeo from '../../../data/geo/departments.geojson?url';
import outsideGeo from '../../../data/geo/outside.geojson?url';
import currentGeo from '../../../data/geo/regions-current.geojson?url';
import legacyGeo from '../../../data/geo/regions-legacy.geojson?url';

async function get<T>(url: string, priority: RequestPriority = 'auto'): Promise<T> {
  const response = await fetch(url, { priority });
  if (!response.ok) throw new Error(`${url} : HTTP ${response.status}`);
  return (await response.json()) as T;
}

export const fetchPlaces = async (): Promise<PlaceSummary[]> => (await get<PackedPlace[]>(placesUrl)).map(unpackPlace);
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

/** Descriptions de tous les lieux. Les fiches ne sont pas gardées en mémoire. */
export async function readDescriptions(): Promise<Map<string, string>> {
  const descriptions = new Map<string, string>();
  const urls = Object.values(detailsUrls).values();
  // Deux fichiers à la fois, en priorité basse : à la première visite, la fiche qu'on ouvre ne doit pas attendre derrière eux.
  const reader = async () => {
    for (const url of urls) {
      for (const [id, { description }] of Object.entries(await get<Record<string, PlaceDetails>>(url, 'low'))) if (description) descriptions.set(id, description);
    }
  };
  await Promise.all([reader(), reader()]);
  return descriptions;
}

export const completePlace = (summary: PlaceSummary, extra: PlaceDetails): Place => ({ ...summary, ...extra });

const GEO = { departments: departmentsGeo, 'regions-current': currentGeo, 'regions-legacy': legacyGeo, outside: outsideGeo };
export const geoUrl = (layer: keyof typeof GEO): string => new URL(GEO[layer], window.location.href).href;
