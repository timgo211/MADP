import { describe, expect, it } from 'vitest';
import { matches, useFilters } from '../store/filters.ts';
import { emptyFlag, type Flag } from '../store/flags.ts';
import { companionTags, isDay, periodLabel, today, toTag, visitsByCompanion, visitsByPeriod } from './visits.ts';

const visit = (id: string, visited_on: string | null, companions: string[], status: Flag['status'] = 'visited'): Flag => ({ ...emptyFlag(id), status, visited_on, companions });
const flags = {
  a: visit('a', '2026-07-14', ['Léa', 'Tom']),
  b: visit('b', '2026-08-02', ['Léa']),
  c: visit('c', '2025-07-01', []),
  d: visit('d', null, ['Zoé'], 'to_visit'),
  e: { ...emptyFlag('e'), status: 'visited' as const },
};
const place = { id: 'a', name: 'A', category: 'musee' as const, categories: ['musee' as const], lat: 0, lng: 0, dept: '01', region_current: '', region_legacy: '', name_local: null, alias: null };
const kept = (patch: { companion?: string; period?: string }) =>
  Object.entries(flags).filter(([id, flag]) => matches({ ...place, id }, { ...useFilters.getInitialState(), ...patch }, flag)).map(([id]) => id);

describe('visites', () => {
  it('filtre par compagnon, par mois et par année', () => {
    expect(kept({})).toHaveLength(5);
    expect(kept({ companion: 'Léa' })).toEqual(['a', 'b']);
    expect(kept({ period: '2026' })).toEqual(['a', 'b']);
    expect(kept({ period: '2026-07' })).toEqual(['a']);
    expect(kept({ companion: 'Léa', period: '2025' })).toEqual([]);
    expect(kept({ companion: 'Zoé' })).toEqual([]);
  });
  it('compte les visites, et propose aussi les étiquettes des lieux à visiter', () => {
    expect(visitsByCompanion(flags)).toEqual([{ value: 'Léa', count: 2 }, { value: 'Tom', count: 1 }]);
    expect(companionTags(flags).map(({ value }) => value)).toEqual(['Léa', 'Tom', 'Zoé']);
    expect(visitsByPeriod(flags, 4)).toEqual([{ value: '2026', count: 2 }, { value: '2025', count: 1 }]);
    expect(visitsByPeriod(flags, 7).map(({ value }) => periodLabel(value))).toEqual(['août 2026', 'juillet 2026', 'juillet 2025']);
  });
  it("reprend l'étiquette existante au lieu d'en créer une presque pareille", () => {
    expect(toTag('  léa ', ['Léa'])).toBe('Léa');
    expect(toTag('Les   cousins', ['Léa'])).toBe('Les cousins');
    expect(toTag('   ', [])).toBeNull();
  });
  it('ne prend que de vrais jours, dans le fuseau de l\'appareil', () => {
    expect(isDay('2024-02-29')).toBe(true);
    expect(isDay('2026-02-29')).toBe(false);
    expect(isDay('14/07/2026')).toBe(false);
    expect(today(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
  });
});
