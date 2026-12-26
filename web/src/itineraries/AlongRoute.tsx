import { ChevronDown, Plus } from 'lucide-react';
import { useDeferredValue, useMemo, useState } from 'react';
import { cn } from '../lib/cn.ts';
import { useIsDesktop } from '../lib/useMediaQuery.ts';
import { CategoryDot } from '../places/CategoryDot.tsx';
import { CORRIDORS, useSettings } from '../settings/store.ts';
import { activeCount, useFilters, useKeptPlaces } from '../store/filters.ts';
import { useUi } from '../store/ui.ts';
import { Button } from '../ui/button.tsx';
import { bestPosition, placesAlong } from './along.ts';
import { formatNearby } from './routing.ts';
import { coordinatesOf, useItineraries } from './store.ts';
import type { Itinerary } from './types.ts';

const PAGE = 20;

/** Pépites proches du tracé, à ajouter d'un geste. */
export function AlongRoute({ itinerary: { id, stops, geometry } }: { itinerary: Itinerary }) {
  const { settings, change } = useSettings();
  const setStops = useItineraries((state) => state.setStops);
  const { select, setTab } = useUi();
  const isDesktop = useIsDesktop();
  // Une route sort vite du cercle « Autour de moi » : ce filtre-là ne compte pas ici.
  const kept = useKeptPlaces(false);
  const filters = useFilters();
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const km = useDeferredValue(settings.corridor);

  const points = useMemo(() => coordinatesOf(stops), [stops]);
  const found = useMemo(() => placesAlong(kept, geometry ?? points, points, new Set(stops), km), [kept, geometry, points, stops, km]);
  const filterCount = activeCount({ ...filters, around: null });

  const show = (placeId: string) => {
    if (!isDesktop) setTab('map');
    select(placeId);
  };

  return (
    <section className="rounded-2xl border border-ink/20">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-12 w-full items-center gap-2 rounded-2xl px-4 text-left font-serif text-lg focus-visible:outline-2 focus-visible:outline-ochre">
        <span className="flex-1">Pépites sur la route ({found.length.toLocaleString('fr')})</span>
        <ChevronDown aria-hidden className={cn('size-5 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="space-y-3 px-4 pb-4">
          <div role="group" aria-label="Distance à la route" className="grid grid-cols-3 rounded-full border border-ink/20 p-1">
            {CORRIDORS.map((width) => (
              <button
                key={width}
                type="button"
                aria-pressed={settings.corridor === width}
                onClick={() => {
                  change({ corridor: width });
                  setShown(PAGE);
                }}
                className={cn('min-h-9 rounded-full text-sm tabular-nums focus-visible:outline-2 focus-visible:outline-ochre', settings.corridor === width && 'bg-ink text-paper')}
              >
                {width} km
              </button>
            ))}
          </div>
          {!geometry && <p className="text-sm text-ink/65">Calculé en ligne droite entre les étapes, faute de tracé par la route.</p>}
          {filterCount > 0 && (
            <p className="flex items-center justify-between gap-2 text-sm text-ink/65">
              Les filtres de la carte s'appliquent ici.
              <Button size="sm" onClick={filters.reset}>Effacer</Button>
            </p>
          )}
          {found.length === 0 && <p className="text-sm text-ink/70">Aucun lieu à moins de {km} km de la route.</p>}
          <ul className="divide-y divide-ink/12">
            {found.slice(0, shown).map(({ place, away, stop, stopAway }) => (
              <li key={place.id} className="flex items-center gap-2 py-1.5">
                <CategoryDot category={place.category} />
                <button type="button" onClick={() => show(place.id)} className="min-h-11 min-w-0 flex-1 px-1 text-left leading-snug focus-visible:outline-2 focus-visible:outline-ochre">
                  <span className="block text-[15px]">{place.name}</span>
                  <span className="block text-[13px] text-ink/65">{away < 100 ? 'sur la route' : `à ${formatNearby(away)} de la route`}, {formatNearby(stopAway)} de l'étape {stop + 1}</span>
                </button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="-mr-2"
                  aria-label={`Ajouter ${place.name} à l'itinéraire`}
                  onClick={() => setStops(id, stops.toSpliced(bestPosition(points, [place.lng, place.lat]), 0, place.id))}
                >
                  <Plus aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
          {found.length > shown && <Button className="w-full" onClick={() => setShown(shown + PAGE)}>Voir plus</Button>}
        </div>
      )}
    </section>
  );
}
