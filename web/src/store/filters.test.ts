import type { PlaceSummary } from '@atlas/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { activeCount, matches, useFilters } from './filters.ts';

const place: PlaceSummary = {
  id: 'Q1', name: 'Haut-Kœnigsbourg', category: 'legende_mythe', categories: ['legende_mythe', 'monument_historique'],
  lat: 48.25, lng: 7.34, dept: '67', region_current: 'R-44', region_legacy: 'L-42', name_local: 'Hohkönigsburg', alias: null,
};
const state = () => useFilters.getState();

describe('filtres', () => {
  beforeEach(() => useFilters.setState(useFilters.getInitialState()));

  it('garde un lieu si une de ses catégories est cochée', () => {
    expect(matches(place, state())).toBe(true);
    state().toggleCategory('monument_historique');
    expect(matches(place, state())).toBe(true);
    state().toggleCategory('monument_historique');
    state().toggleCategory('musee');
    expect(matches(place, state())).toBe(false);
  });
  it('ne garde que les noms régionaux si demandé', () => {
    state().toggleLocalName();
    expect(matches(place, state())).toBe(true);
    expect(matches({ ...place, name_local: null }, state())).toBe(false);
    expect(activeCount(state())).toBe(1);
  });
  it('suit le découpage choisi, actuel ou ancien', () => {
    state().setRegion('R-44');
    expect(matches(place, state())).toBe(true);
    state().setScheme('legacy');
    expect(state().region).toBeNull();
    state().setRegion('L-41');
    expect(matches(place, state())).toBe(false);
    state().setRegion('L-42');
    expect(matches(place, state())).toBe(true);
  });
  it('compte les filtres actifs et les efface', () => {
    state().toggleCategory('musee');
    state().setRegion('R-44');
    state().setDept('67');
    expect(activeCount(state())).toBe(3);
    state().reset();
    expect(activeCount(state())).toBe(0);
  });
});
