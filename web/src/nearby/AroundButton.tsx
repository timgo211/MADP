import { LocateFixed } from 'lucide-react';
import { useState } from 'react';
import { cn } from '../lib/cn.ts';
import { currentPosition } from '../lib/position.ts';
import { useSettings } from '../settings/store.ts';
import { useFilters } from '../store/filters.ts';
import { Button } from '../ui/button.tsx';

/** Demande la position au premier appui, puis limite la carte et la liste aux lieux du rayon. */
export function AroundButton() {
  const setAround = useFilters((state) => state.setAround);
  const km = useSettings((state) => state.settings.radius);
  const [state, setState] = useState<'idle' | 'searching' | 'failed'>('idle');
  const locate = () => {
    setState('searching');
    currentPosition().then(
      (center) => {
        setState('idle');
        setAround({ center, km });
      },
      () => setState('failed'),
    );
  };
  return (
    <div className="flex items-center gap-2">
      {state === 'failed' && <p role="alert" className="rounded-full bg-paper px-3 py-2 text-sm shadow-md">Position indisponible</p>}
      <Button size="icon" className="shadow-md" aria-label="Autour de moi" onClick={locate}>
        <LocateFixed aria-hidden className={cn('size-5!', state === 'searching' && 'animate-pulse')} />
      </Button>
    </div>
  );
}
