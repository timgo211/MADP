import type { CategoryCode, PlaceSummary } from '@atlas/shared';
import type { Flag } from '../store/flags.ts';

export interface Progress {
  code: string;
  visited: number;
  total: number;
}

export type Flags = Readonly<Record<string, Flag>>;

/** Part des lieux visités, par groupe. Un lieu compte dans chacun de ses groupes. */
export function progressBy(places: readonly PlaceSummary[], flags: Flags, groupsOf: (place: PlaceSummary) => readonly string[]): Progress[] {
  const groups = new Map<string, Progress>();
  for (const place of places) {
    for (const code of groupsOf(place)) {
      const group = groups.get(code) ?? { code, visited: 0, total: 0 };
      group.total += 1;
      if (flags[place.id]?.status === 'visited') group.visited += 1;
      groups.set(code, group);
    }
  }
  return [...groups.values()].sort((a, b) => b.visited / b.total - a.visited / a.total || b.total - a.total);
}

export const byCategory = ({ categories }: PlaceSummary): readonly CategoryCode[] => categories;
export const byRegion = ({ region_current }: PlaceSummary): readonly string[] => [region_current];

/** Une première visite sur 800 lieux ne doit pas s'afficher « 0 % ». */
export function formatShare({ visited, total }: Progress): string {
  const share = total === 0 ? 0 : visited / total;
  const digits = share > 0 && share < 0.1 ? 1 : 0;
  return share.toLocaleString('fr', { style: 'percent', minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** Groupe qui compte le plus de visites, pas la plus grande part. Nul sans visite. */
export function mostVisited(groups: readonly Progress[]): Progress | null {
  const [first] = groups.toSorted((a, b) => b.visited - a.visited);
  return first && first.visited > 0 ? first : null;
}
