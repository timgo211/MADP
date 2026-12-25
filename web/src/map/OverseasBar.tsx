import { useEffect, useMemo, useRef } from 'react';
import { cn } from '../lib/cn.ts';
import { useAtlas } from '../store/atlas.ts';
import { distance } from '../itineraries/routing.ts';
import { useUi } from '../store/ui.ts';

/** Cadrage de chaque territoire, du plus proche de la métropole au plus lointain. */
const VIEWS = [
  { name: 'Métropole', lat: 46.6, lng: 2.4, zoom: 4.7 },
  { name: 'Guadeloupe', lat: 16.2, lng: -61.5, zoom: 8.4 },
  { name: 'Martinique', lat: 14.65, lng: -61.0, zoom: 8.8 },
  { name: 'Guyane', lat: 4.4, lng: -52.8, zoom: 6.4 },
  { name: 'La Réunion', lat: -21.13, lng: 55.53, zoom: 8.8 },
  { name: 'Mayotte', lat: -12.82, lng: 45.15, zoom: 9.6 },
  { name: 'Saint-Martin et Saint-Barth', lat: 17.99, lng: -62.95, zoom: 9.6 },
  { name: 'Saint-Pierre-et-Miquelon', lat: 46.93, lng: -56.3, zoom: 8.8 },
  { name: 'Nouvelle-Calédonie', lat: -21.3, lng: 165.6, zoom: 6.2 },
  { name: 'Polynésie', lat: -17.2, lng: -149.9, zoom: 6.6 },
  { name: 'Wallis-et-Futuna', lat: -13.8, lng: -177.2, zoom: 8 },
  { name: 'Terres australes', lat: -47, lng: 63, zoom: 3 },
] as const;

/** Au-delà, la carte ne montre plus un territoire français en particulier. */
const NEARBY = 1_800_000;

export function OverseasBar() {
  const { flyTo, center } = useUi();
  const ready = useAtlas((state) => state.status === 'ready');
  const bar = useRef<HTMLElement>(null);

  const active = useMemo(() => {
    const [nearest] = VIEWS.map((view) => ({ name: view.name, away: distance([view.lng, view.lat], [center.lng, center.lat]) })).sort((a, b) => a.away - b.away);
    return nearest && nearest.away < NEARBY ? nearest.name : null;
  }, [center]);

  useEffect(() => {
    const chip = bar.current?.querySelector<HTMLElement>('[aria-current]');
    if (chip && bar.current) bar.current.scrollTo({ left: chip.offsetLeft - 12, behavior: 'smooth' });
  }, [active]);

  if (!ready) return null;
  return (
    <nav ref={bar} aria-label="Territoires" className="relative -mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1 [scrollbar-width:none]">
      {VIEWS.map((view) => (
        <button
          key={view.name}
          type="button"
          aria-current={view.name === active ? 'location' : undefined}
          onClick={() => flyTo(view)}
          className={cn(
            'min-h-9 shrink-0 rounded-full border border-ink/20 bg-paper/95 px-3 text-[13px] shadow-sm transition-colors hover:bg-paper focus-visible:outline-2 focus-visible:outline-ochre',
            view.name === active && 'border-ink bg-ink text-paper hover:bg-ink',
          )}
        >
          {view.name}
        </button>
      ))}
    </nav>
  );
}
