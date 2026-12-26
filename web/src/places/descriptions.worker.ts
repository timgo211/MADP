/** Recherche dans les descriptions, à côté de l'affichage : préparer tous les textes figerait la carte. */
import { fetchDepartments, fetchPlaces, readDescriptions } from '../lib/catalogue.ts';
import { describedPlace, searchDescriptions, type DescribedPlace, type DescriptionMatch } from './descriptions.ts';

export interface SearchRequest {
  key: number;
  query: string;
  limit: number;
}
export interface SearchAnswer {
  key: number;
  /** Nul si les fiches n'ont pas pu être lues. */
  matches: DescriptionMatch[] | null;
}

let prepared: Promise<DescribedPlace[]> | null = null;

async function prepare(): Promise<DescribedPlace[]> {
  const [places, departments, descriptions] = await Promise.all([fetchPlaces(), fetchDepartments(), readDescriptions()]);
  const names = new Map(departments.map(({ code, name }) => [code, name]));
  return places.map(({ id, name, name_local, alias, commune, dept }) => describedPlace(id, descriptions.get(id) ?? '', name, name_local, alias, commune, names.get(dept)));
}

self.addEventListener('message', ({ data: { key, query, limit } }: MessageEvent<SearchRequest>) => {
  prepared ??= prepare();
  prepared.then(
    (places) => self.postMessage({ key, matches: searchDescriptions(places, query, limit) } satisfies SearchAnswer),
    (error: unknown) => {
      console.error(error);
      prepared = null; // la prochaine recherche réessaie
      self.postMessage({ key, matches: null } satisfies SearchAnswer);
    },
  );
});
