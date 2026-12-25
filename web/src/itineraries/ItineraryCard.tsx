import { Route, X } from 'lucide-react';
import { Button } from '../ui/button.tsx';
import { formatDistance, formatDuration } from './routing.ts';
import { nameOf, useItineraries } from './store.ts';

/** Rappel de l'itinéraire tracé sur la carte, quand son panneau n'est pas affiché. */
export function ItineraryCard({ onOpen }: { onOpen: () => void }) {
  const itinerary = useItineraries(({ itineraries, currentId }) => (currentId ? itineraries[currentId] : undefined));
  const open = useItineraries((state) => state.open);
  if (!itinerary || itinerary.stops.length < 2) return null;
  const { stops, distance_m, duration_s, routing } = itinerary;
  const summary = [
    `${stops.length} étapes`,
    formatDistance(distance_m ?? 0) + (routing === 'straight' ? " à vol d'oiseau" : ''),
    duration_s === null ? null : `${routing === 'straight' ? 'environ ' : ''}${formatDuration(duration_s)}`,
  ];
  return (
    <section aria-label="Itinéraire affiché" className="flex max-w-sm items-center rounded-2xl border border-ink/20 bg-paper shadow-md">
      <button type="button" onClick={onOpen} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-l-2xl py-2 pl-4 text-left hover:bg-ink/4 focus-visible:outline-2 focus-visible:outline-ochre">
        <Route aria-hidden className="size-5 shrink-0 text-ochre" />
        <span className="min-w-0">
          <span className="block truncate font-serif text-lg leading-tight">{nameOf(itinerary)}</span>
          <span className="block truncate text-[13px] text-ink/70">{summary.filter(Boolean).join(' · ')}</span>
        </span>
      </button>
      <Button variant="ghost" size="icon" aria-label="Retirer l'itinéraire de la carte" onClick={() => open(null)}><X aria-hidden /></Button>
    </section>
  );
}
