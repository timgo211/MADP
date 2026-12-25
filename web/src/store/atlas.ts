import type { Department, PlaceSummary, Region } from '@atlas/shared';
import { create } from 'zustand';
import { fetchDepartments, fetchPlaces, fetchRegions } from '../lib/catalogue.ts';

interface AtlasState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  places: PlaceSummary[];
  regions: Region[];
  departments: Department[];
  load: () => Promise<void>;
}

/** Les lieux, régions et départements, chargés une fois au démarrage. */
export const useAtlas = create<AtlasState>((set, get) => ({
  status: 'idle',
  places: [],
  regions: [],
  departments: [],
  load: async () => {
    if (get().status === 'loading' || get().status === 'ready') return;
    set({ status: 'loading' });
    try {
      const [places, regions, departments] = await Promise.all([fetchPlaces(), fetchRegions(), fetchDepartments()]);
      set({ status: 'ready', places, regions, departments });
    } catch (error) {
      console.error(error);
      set({ status: 'error' });
    }
  },
}));
