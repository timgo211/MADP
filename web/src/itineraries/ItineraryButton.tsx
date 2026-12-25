import { Route } from 'lucide-react';
import { Button } from '../ui/button.tsx';
import { nameOf, useItineraries } from './store.ts';

/** Ajoute le lieu à l'itinéraire ouvert, ou l'en retire. */
export function ItineraryButton({ placeId }: { placeId: string }) {
  const { itineraries, currentId, toggleStop } = useItineraries();
  const current = currentId ? itineraries[currentId] : undefined;
  const position = current?.stops.indexOf(placeId) ?? -1;
  return (
    <div>
      <Button className="w-full" aria-pressed={position >= 0} onClick={() => toggleStop(placeId)}>
        <Route aria-hidden />
        {position >= 0 ? "Retirer de l'itinéraire" : "Ajouter à l'itinéraire"}
      </Button>
      {current && (
        <p className="mt-1.5 text-center text-sm text-ink/65">
          {position >= 0 ? `Étape ${position + 1} de « ${nameOf(current)} »` : `Itinéraire ouvert : « ${nameOf(current)} »`}
        </p>
      )}
    </div>
  );
}
