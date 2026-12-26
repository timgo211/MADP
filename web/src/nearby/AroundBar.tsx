import { X } from 'lucide-react';
import { cn } from '../lib/cn.ts';
import { RADII, useSettings } from '../settings/store.ts';
import { useFilters, useKeptPlaces } from '../store/filters.ts';
import { Button } from '../ui/button.tsx';

/** Rayon de « Autour de moi », nombre de lieux et sortie. */
export function AroundBar() {
  const { around, setAround } = useFilters();
  const change = useSettings((state) => state.change);
  const count = useKeptPlaces().length;
  if (!around) return null;
  return (
    <section aria-label="Autour de moi" className="flex items-center gap-2">
      <p className="min-w-0 flex-1 text-sm leading-tight" aria-live="polite">
        Autour de moi
        <span className="block text-[13px] text-ink/65">{count.toLocaleString('fr')} {count > 1 ? 'lieux' : 'lieu'}</span>
      </p>
      <div role="group" aria-label="Rayon" className="flex rounded-full border border-ink/20 p-0.5">
        {RADII.map((km) => (
          <button
            key={km}
            type="button"
            aria-pressed={around.km === km}
            aria-label={`${km} kilomètres`}
            onClick={() => {
              change({ radius: km });
              setAround({ ...around, km });
            }}
            className={cn('min-h-9 min-w-11 rounded-full px-2 text-[13px] tabular-nums focus-visible:outline-2 focus-visible:outline-ochre', around.km === km && 'bg-ink text-paper')}
          >
            {km} km
          </button>
        ))}
      </div>
      <Button variant="ghost" size="icon" aria-label="Quitter « Autour de moi »" onClick={() => setAround(null)}><X aria-hidden /></Button>
    </section>
  );
}
