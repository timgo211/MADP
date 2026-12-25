import { LocateFixed, Search, SlidersHorizontal } from 'lucide-react';
import { useEffect, useState } from 'react';
import { cn } from './lib/cn.ts';
import { useIsDesktop } from './lib/useMediaQuery.ts';
import { AtlasMap } from './map/AtlasMap.tsx';
import { OverseasBar } from './map/OverseasBar.tsx';
import { FiltersPanel } from './places/FiltersPanel.tsx';
import { PlacePanel } from './places/PlacePanel.tsx';
import { SearchDialog } from './places/SearchDialog.tsx';
import { useAtlas } from './store/atlas.ts';
import { activeCount, useFilters } from './store/filters.ts';
import { useFlags } from './store/flags.ts';
import { useUi } from './store/ui.ts';
import { Button } from './ui/button.tsx';
import { Sheet } from './ui/sheet.tsx';

export function App() {
  const isDesktop = useIsDesktop();
  const { status, load } = useAtlas();
  const loadFlags = useFlags((state) => state.load);
  const { selectedId, select, filtersOpen, setFiltersOpen, setSearchOpen } = useUi();
  const filterCount = useFilters(activeCount);
  const [columnOpen, setColumnOpen] = useState(true);

  useEffect(() => {
    void load();
    void loadFlags();
  }, [load, loadFlags]);

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <header className="z-20 flex h-14 shrink-0 items-center gap-2 border-b border-ink/15 bg-paper pr-2 pl-4 pt-[env(safe-area-inset-top)] box-content">
        <h1 className="flex-1 truncate font-serif text-xl">Mon Atlas des Pépites</h1>
        <Button variant="ghost" size="icon" aria-label="Rechercher un lieu" onClick={() => setSearchOpen(true)}><Search aria-hidden className="size-5!" /></Button>
      </header>

      <div className="flex min-h-0 flex-1">
        {isDesktop && (
          <aside inert={!columnOpen} className={cn('shrink-0 overflow-x-hidden overflow-y-auto border-r border-ink/15 bg-paper transition-[width] duration-300', columnOpen ? 'w-80' : 'w-0 border-r-0')}>
            <div className="w-80"><FiltersPanel /></div>
          </aside>
        )}
        <main className="relative min-w-0 flex-1 overflow-hidden">
          <AtlasMap />
          {status !== 'ready' && <LoadStatus failed={status === 'error'} onRetry={() => void load()} />}

          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 space-y-2 p-3 *:pointer-events-auto">
            <OverseasBar />
            <div className="pointer-events-none! flex items-end justify-between *:pointer-events-auto">
              <Button className="shadow-md" aria-expanded={isDesktop ? columnOpen : filtersOpen} onClick={() => (isDesktop ? setColumnOpen(!columnOpen) : setFiltersOpen(true))}>
                <SlidersHorizontal aria-hidden />
                {isDesktop && columnOpen ? 'Masquer les filtres' : 'Filtres'}
                {filterCount > 0 && <span className="rounded-full bg-ink px-1.5 text-xs leading-5 text-paper tabular-nums">{filterCount}</span>}
              </Button>
              <LocateButton />
            </div>
          </div>

          {isDesktop && (
            <aside
              inert={!selectedId}
              aria-label="Fiche du lieu"
              className={cn('absolute inset-y-0 right-0 z-20 w-[400px] overflow-y-auto border-l border-ink/15 bg-paper shadow-2xl transition-transform duration-300', !selectedId && 'translate-x-[110%]')}
            >
              {selectedId && <PlacePanel key={selectedId} id={selectedId} />}
            </aside>
          )}
        </main>
      </div>

      {!isDesktop && (
        <>
          <Sheet open={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filtres"><FiltersPanel onDone={() => setFiltersOpen(false)} /></Sheet>
          <Sheet open={selectedId !== null} onClose={() => select(null)} title="Fiche du lieu" modal={false} className="max-h-[62dvh]">
            {selectedId && <PlacePanel key={selectedId} id={selectedId} />}
          </Sheet>
        </>
      )}
      <SearchDialog />
    </div>
  );
}

function LoadStatus({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  return (
    <div role="status" className="absolute top-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-3 rounded-full border border-ink/20 bg-paper px-4 py-2 text-sm whitespace-nowrap shadow-md">
      {failed ? <>Les lieux n'ont pas pu être chargés.<button type="button" onClick={onRetry} className="min-h-9 font-medium underline">Réessayer</button></> : 'Chargement des lieux…'}
    </div>
  );
}

function LocateButton() {
  const flyTo = useUi((state) => state.flyTo);
  const [state, setState] = useState<'idle' | 'searching' | 'failed'>('idle');
  const locate = () => {
    if (!('geolocation' in navigator)) return setState('failed');
    setState('searching');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setState('idle');
        flyTo({ lat: coords.latitude, lng: coords.longitude, zoom: 11 });
      },
      () => setState('failed'),
      { timeout: 10_000, maximumAge: 60_000 },
    );
  };
  return (
    <div className="flex items-center gap-2">
      {state === 'failed' && <p role="alert" className="rounded-full bg-paper px-3 py-2 text-sm shadow-md">Position indisponible</p>}
      <Button size="icon" className="shadow-md" aria-label="Me localiser" onClick={locate}>
        <LocateFixed aria-hidden className={cn('size-5!', state === 'searching' && 'animate-pulse')} />
      </Button>
    </div>
  );
}
