import { create } from 'zustand';
import { useAtlas } from '../store/atlas.ts';
import { localDb } from '../store/db.ts';
import { roadRoute, straightRoute } from './routing.ts';
import type { Coordinates, Itinerary } from './types.ts';

interface ItinerariesState {
  itineraries: Readonly<Record<string, Itinerary>>;
  /** Itinéraire ouvert : tracé sur la carte, et complété depuis les fiches. */
  currentId: string | null;
  failed: boolean;
  load: () => Promise<void>;
  open: (id: string | null) => void;
  create: (stops?: string[]) => void;
  edit: (id: string, patch: Partial<Pick<Itinerary, 'name' | 'planned_on'>>) => void;
  setStops: (id: string, stops: string[]) => void;
  /** Ajoute le lieu à l'itinéraire ouvert, ou en commence un. L'enlève s'il y est déjà. */
  toggleStop: (placeId: string) => void;
  remove: (id: string) => void;
  /** Écrit des itinéraires venus d'une sauvegarde, avec leur date d'origine. */
  restore: (itineraries: readonly Itinerary[]) => Promise<void>;
}

/** Coordonnées des étapes ; un lieu disparu de l'atlas est ignoré. */
export function coordinatesOf(stops: readonly string[]): Coordinates[] {
  const places = new Map(useAtlas.getState().places.map((place) => [place.id, place]));
  return stops.flatMap((id) => {
    const place = places.get(id);
    return place ? [[place.lng, place.lat] satisfies Coordinates] : [];
  });
}

export const useItineraries = create<ItinerariesState>((set, get) => {
  const persist = async (action: (db: Awaited<ReturnType<typeof localDb>>) => Promise<unknown>) => {
    try {
      await action(await localDb());
      set({ failed: false });
    } catch (error) {
      console.error(error);
      set({ failed: true });
    }
  };

  const save = (itinerary: Itinerary) => {
    const updated = { ...itinerary, updated_at: new Date().toISOString() };
    set(({ itineraries }) => ({ itineraries: { ...itineraries, [updated.id]: updated } }));
    void persist((db) => db.put('itineraries', updated));
  };

  /** Ligne droite tout de suite, puis la route dès qu'OSRM répond. */
  const setStops = (id: string, stops: string[]) => {
    const itinerary = get().itineraries[id];
    if (!itinerary) return;
    const points = coordinatesOf(stops);
    save({ ...itinerary, stops, ...straightRoute(points) });
    if (points.length < 2) return;
    // Un temps d'attente : plusieurs étapes déplacées d'affilée ne font qu'un appel.
    setTimeout(() => {
      if (get().itineraries[id]?.stops !== stops) return;
      void roadRoute(points).then((route) => {
        const latest = get().itineraries[id];
        if (route && latest?.stops === stops) save({ ...latest, ...route });
      });
    }, 700);
  };

  const create = (stops: string[] = []) => {
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    save({ id, name: '', planned_on: null, stops: [], distance_m: null, duration_s: null, geometry: null, routing: 'straight', created_at: now, updated_at: now });
    set({ currentId: id });
    if (stops.length > 0) setStops(id, stops);
  };

  return {
    itineraries: {},
    currentId: null,
    failed: false,
    load: () =>
      persist(async (db) => {
        const stored = await db.getAll('itineraries');
        set(({ itineraries }) => ({ itineraries: { ...Object.fromEntries(stored.map((item) => [item.id, item])), ...itineraries } }));
      }),
    open: (currentId) => set({ currentId }),
    create,
    edit: (id, patch) => {
      const itinerary = get().itineraries[id];
      if (itinerary) save({ ...itinerary, ...patch });
    },
    setStops,
    toggleStop: (placeId) => {
      const { currentId, itineraries } = get();
      const current = currentId ? itineraries[currentId] : undefined;
      if (!current) return create([placeId]);
      const { id, stops } = current;
      setStops(id, stops.includes(placeId) ? stops.filter((stop) => stop !== placeId) : [...stops, placeId]);
    },
    restore: async (incoming) => {
      const transaction = (await localDb()).transaction('itineraries', 'readwrite');
      await Promise.all([...incoming.map((itinerary) => transaction.store.put(itinerary)), transaction.done]);
      set(({ itineraries }) => ({ itineraries: { ...itineraries, ...Object.fromEntries(incoming.map((item) => [item.id, item])) } }));
    },
    remove: (id) => {
      set(({ itineraries, currentId }) => {
        const { [id]: _removed, ...rest } = itineraries;
        return { itineraries: rest, currentId: currentId === id ? null : currentId };
      });
      void persist((db) => db.delete('itineraries', id));
    },
  };
});

export const nameOf = ({ name }: Itinerary): string => name.trim() || 'Itinéraire sans nom';
