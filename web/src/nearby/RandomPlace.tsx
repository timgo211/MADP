import type { PlaceSummary } from '@atlas/shared';
import { Dices } from 'lucide-react';
import { useState } from 'react';
import { cn } from '../lib/cn.ts';
import { currentPosition } from '../lib/position.ts';
import { RADII, useSettings } from '../settings/store.ts';
import { useUi } from '../store/ui.ts';
import { Button } from '../ui/button.tsx';
import { pickRandom, within } from './random.ts';

/** Tire un lieu autour de soi, parmi ceux que les filtres laissent passer. */
export function RandomPlace({ places, onPicked }: { places: readonly PlaceSummary[]; onPicked: (() => void) | undefined }) {
  const { settings, change } = useSettings();
  const { selectedId, select, setTab } = useUi();
  const [message, setMessage] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const { radius } = settings;

  const draw = async () => {
    setMessage(null);
    setSearching(true);
    try {
      const place = pickRandom(within(places, await currentPosition(), radius), selectedId);
      if (!place) return setMessage(`Aucun lieu à moins de ${radius} km avec ces filtres.`);
      setTab('map');
      select(place.id);
      onPicked?.();
    } catch {
      setMessage('Position indisponible. Autorise la localisation, puis réessaie.');
    } finally {
      setSearching(false);
    }
  };

  return (
    <fieldset className="space-y-3">
      <legend className="mb-2 text-sm text-ink/70">Au hasard autour de moi</legend>
      <div role="group" aria-label="Rayon" className="grid grid-cols-3 rounded-full border border-ink/20 p-1">
        {RADII.map((km) => (
          <button
            key={km}
            type="button"
            aria-pressed={radius === km}
            onClick={() => change({ radius: km })}
            className={cn('min-h-9 rounded-full text-sm tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-ochre', radius === km && 'bg-ink text-paper')}
          >
            {km} km
          </button>
        ))}
      </div>
      <Button className="w-full" disabled={searching} onClick={() => void draw()}>
        <Dices aria-hidden />
        {searching ? 'Localisation…' : 'Tirer un lieu au hasard'}
      </Button>
      {message && <p role="status" className="text-sm text-ink/70">{message}</p>}
    </fieldset>
  );
}
