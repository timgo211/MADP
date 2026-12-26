import type { PlaceSummary } from '@atlas/shared';
import { distance } from '../itineraries/routing.ts';
import type { Coordinates } from '../itineraries/types.ts';
import type { Sort } from '../settings/store.ts';
import type { Flag } from '../store/flags.ts';

export const SORT_LABELS: Readonly<Record<Sort, string>> = {
  notoriety: 'Notoriété',
  name: 'Nom, de A à Z',
  visited: "Visités d'abord",
  unvisited: "Non visités d'abord",
  rating: 'Ma note',
  recent: 'Ajouts récents à mes pépites',
};

const collator = new Intl.Collator('fr', { numeric: true, sensitivity: 'base', ignorePunctuation: true });
const byNotoriety = (a: PlaceSummary, b: PlaceSummary): number => (b.links ?? 0) - (a.links ?? 0) || collator.compare(a.name, b.name);

/** Date du premier ajout ; à défaut, celle de la dernière modification. */
const addedAt = (flag: Flag | undefined): string => flag?.added_at ?? flag?.updated_at ?? '';

/** À égalité, le plus connu passe devant. */
export function sortPlaces(places: readonly PlaceSummary[], sort: Sort | 'distance', flags: Readonly<Record<string, Flag>>, center?: Coordinates): PlaceSummary[] {
  if (sort === 'distance') {
    if (!center) return [...places];
    return places.map((place) => ({ place, away: distance(center, [place.lng, place.lat]) })).sort((a, b) => a.away - b.away).map(({ place }) => place);
  }
  if (sort === 'name') return places.toSorted((a, b) => collator.compare(a.name, b.name));
  const visited = ({ id }: PlaceSummary): number => (flags[id]?.status === 'visited' ? 1 : 0);
  const compare: Record<Exclude<Sort, 'name'>, (a: PlaceSummary, b: PlaceSummary) => number> = {
    notoriety: () => 0,
    visited: (a, b) => visited(b) - visited(a),
    unvisited: (a, b) => visited(a) - visited(b),
    rating: (a, b) => (flags[b.id]?.rating ?? 0) - (flags[a.id]?.rating ?? 0),
    recent: (a, b) => Number(addedAt(flags[b.id]) > addedAt(flags[a.id])) - Number(addedAt(flags[b.id]) < addedAt(flags[a.id])),
  };
  return places.toSorted((a, b) => compare[sort](a, b) || byNotoriety(a, b));
}
