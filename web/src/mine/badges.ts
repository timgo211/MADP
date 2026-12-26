import type { CategoryCode, PlaceSummary } from '@atlas/shared';
import type { Flags } from './stats.ts';

export interface Badge {
  id: string;
  title: string;
  goal: string;
  current: number;
  target: number;
}

type Count = (visited: readonly PlaceSummary[]) => number;
const distinct = (values: Iterable<string>): number => new Set(values).size;
const inCategory = (code: CategoryCode): Count => (visited) => visited.filter(({ categories }) => categories.includes(code)).length;
/** Les départements et collectivités d'outre-mer ont un code à trois chiffres. */
const isOverseas = ({ dept }: PlaceSummary): boolean => dept.length === 3;

const all: Count = (visited) => visited.length;

/** Calculés à partir des visites : rien à enregistrer ni à exporter. */
const BADGES: readonly { id: string; title: string; goal: string; target: number; count: Count }[] = [
  { id: 'premier', title: 'Premier pas', goal: '1 lieu visité', target: 1, count: all },
  { id: 'carnet', title: 'Carnet de route', goal: '25 lieux visités', target: 25, count: all },
  { id: 'voyageur', title: 'Grand voyageur', goal: '250 lieux visités', target: 250, count: all },
  { id: 'chateaux', title: 'Vie de château', goal: '100 châteaux', target: 100, count: inCategory('chateau') },
  { id: 'unesco', title: "Patrimoine de l'humanité", goal: '20 biens UNESCO', target: 20, count: inCategory('unesco') },
  { id: 'megalithes', title: 'Âge de pierre', goal: '25 mégalithes', target: 25, count: inCategory('megalithe') },
  { id: 'villages', title: 'Clochers et ruelles', goal: '30 villages remarquables', target: 30, count: inCategory('village_remarquable') },
  { id: 'curieux', title: 'Curieux de tout', goal: '10 catégories différentes', target: 10, count: (visited) => distinct(visited.flatMap(({ categories }) => categories)) },
  { id: 'regions', title: 'Tour de France', goal: 'Les 13 régions de métropole', target: 13, count: (visited) => distinct(visited.filter((place) => !isOverseas(place)).map(({ region_current }) => region_current)) },
  { id: 'outre-mer', title: 'Par-delà les mers', goal: "5 lieux d'outre-mer", target: 5, count: (visited) => visited.filter(isOverseas).length },
];

/** La progression s'arrête à l'objectif : « 100/100 », jamais « 112/100 ». */
export function badgesOf(places: readonly PlaceSummary[], flags: Flags): Badge[] {
  const visited = places.filter(({ id }) => flags[id]?.status === 'visited');
  return BADGES.map(({ count, target, ...badge }) => ({ ...badge, target, current: Math.min(count(visited), target) }));
}
