import { Gem, List, LocateFixed, Map as MapIcon, Route, Search, SlidersHorizontal, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ItinerariesPanel } from './itineraries/ItinerariesPanel.tsx';
import { ItineraryCard } from './itineraries/ItineraryCard.tsx';
import { useItineraries } from './itineraries/store.ts';
import { cn } from './lib/cn.ts';
import { ListPanel } from './list/ListPanel.tsx';
import { useIsOnline } from './lib/offline.ts';
import { currentPosition } from './lib/position.ts';
import { useIsDesktop } from './lib/useMediaQuery.ts';
import { AtlasMap } from './map/AtlasMap.tsx';
import { OverseasBar } from './map/OverseasBar.tsx';
import { MinePanel } from './mine/MinePanel.tsx';
import { Notices } from './Notices.tsx';
import { FiltersPanel } from './places/FiltersPanel.tsx';
import { PlacePanel } from './places/PlacePanel.tsx';
import { SearchDialog } from './places/SearchDialog.tsx';
import { useApplyTheme } from './settings/theme.ts';
import { useAtlas } from './store/atlas.ts';
import { activeCount, useFilters } from './store/filters.ts';
import { useFlags } from './store/flags.ts';
import { useUi, type Tab } from './store/ui.ts';
import { Button } from './ui/button.tsx';
import { FloatingSheet } from './ui/floating-sheet.tsx';
import { Sheet } from './ui/sheet.tsx';

const TABS: { value: Tab; label: string; Icon: typeof Gem }[] = [
  { value: 'map', label: 'Carte', Icon: MapIcon },
  { value: 'itineraries', label: 'Itinéraires', Icon: Route },
  { value: 'mine', label: 'Mes Pépites', Icon: Gem },
];

export function App() {
  useApplyTheme();
  const isDesktop = useIsDesktop();
  const { status, load } = useAtlas();
  const loadFlags = useFlags((state) => state.load);
  const loadItineraries = useItineraries((state) => state.load);
  const isOnline = useIsOnline();
  const { tab, setTab, selectedId, select, filtersOpen, setFiltersOpen, setSearchOpen, listOpen, setListOpen } = useUi();
  const filterCount = useFilters(activeCount);
  const [columnOpen, setColumnOpen] = useState(true);

  useEffect(() => {
    void load();
    void loadFlags();
    void loadItineraries();
  }, [load, loadFlags, loadItineraries]);

  // De retour en ligne, un chargement raté est retenté.
  useEffect(() => {
    if (isOnline && status === 'error') void load();
  }, [isOnline]);

  const openTab = (next: Tab) => {
    setTab(next);
    setListOpen(false);
    setColumnOpen(true);
    if (!isDesktop) select(null);
  };
  // Sur ordinateur, le bouton « Liste » remplace le panneau de gauche ; sur téléphone, il couvre la carte.
  const showList = tab === 'map' && listOpen;
  const page = tab === 'itineraries' ? <ItinerariesPanel /> : tab === 'mine' ? <MinePanel /> : null;

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <header className="z-20 flex h-14 shrink-0 items-center gap-2 border-b border-ink/15 bg-paper pr-2 pl-4 pt-[env(safe-area-inset-top)] box-content">
        <h1 className="min-w-0 flex-1 truncate font-serif text-xl">Mon Atlas des Pépites</h1>
        {isDesktop && <Tabs current={tab} onOpen={openTab} />}
        <Button variant="ghost" size="icon" aria-label="Rechercher un lieu" onClick={() => setSearchOpen(true)}><Search aria-hidden className="size-5!" /></Button>
      </header>

      {!isOnline && (
        <p role="status" className="z-20 flex shrink-0 items-center justify-center gap-2 bg-ink px-4 py-1.5 text-sm text-paper">
          <WifiOff aria-hidden className="size-4" />
          Hors ligne : tes notes sont gardées ici
        </p>
      )}

      <Notices />

      <div className="relative flex min-h-0 flex-1">
        {isDesktop && (
          <aside inert={!columnOpen} className={cn('shrink-0 overflow-x-hidden border-r border-ink/15 bg-paper transition-[width] duration-300', showList ? 'overflow-y-hidden' : 'overflow-y-auto', columnOpen ? (page || showList ? 'w-96' : 'w-80') : 'w-0 border-r-0')}>
            {page ? <div className="w-96">{page}</div> : showList ? <div className="h-full w-96"><ListPanel /></div> : <div className="w-80"><FiltersPanel /></div>}
          </aside>
        )}
        <main className="relative min-w-0 flex-1 overflow-hidden">
          <AtlasMap />
          {status !== 'ready' && <LoadStatus failed={status === 'error'} onRetry={() => void load()} />}

          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 space-y-2 p-3 *:pointer-events-auto">
            {(tab !== 'itineraries' || !columnOpen) && <ItineraryCard onOpen={() => openTab('itineraries')} />}
            <OverseasBar />
            <div className="pointer-events-none! flex items-end justify-between *:pointer-events-auto">
              <div className="flex gap-2">
                <Button className="shadow-md" aria-expanded={isDesktop ? columnOpen : filtersOpen} onClick={() => (isDesktop ? setColumnOpen(!columnOpen) : setFiltersOpen(true))}>
                  <SlidersHorizontal aria-hidden />
                  {isDesktop && (page || showList) ? (columnOpen ? 'Masquer le panneau' : 'Afficher le panneau') : isDesktop && columnOpen ? 'Masquer les filtres' : 'Filtres'}
                  {filterCount > 0 && <span className="rounded-full bg-ink px-1.5 text-xs leading-5 text-paper tabular-nums">{filterCount}</span>}
                </Button>
                {!showList && (
                  <Button
                    className="shadow-md"
                    onClick={() => {
                      setTab('map');
                      setListOpen(true);
                      setColumnOpen(true);
                    }}
                  >
                    <List aria-hidden />Liste
                  </Button>
                )}
              </div>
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
        {!isDesktop && showList && <div className="absolute inset-0 z-20 bg-paper"><ListPanel /></div>}
        {!isDesktop && page && <div className="absolute inset-0 z-20 overflow-y-auto overscroll-contain bg-paper">{page}</div>}
      </div>

      {!isDesktop && <Tabs current={tab} onOpen={openTab} bottom />}

      {!isDesktop && (
        <>
          <Sheet open={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filtres"><FiltersPanel onDone={() => setFiltersOpen(false)} /></Sheet>
          {selectedId && (
            <FloatingSheet onClose={() => select(null)} title="Fiche du lieu">
              <PlacePanel key={selectedId} id={selectedId} />
            </FloatingSheet>
          )}
        </>
      )}
      <SearchDialog />
    </div>
  );
}

function Tabs({ current, onOpen, bottom = false }: { current: Tab; onOpen: (tab: Tab) => void; bottom?: boolean }) {
  return (
    <nav aria-label="Rubriques" className={cn('flex', bottom ? 'z-20 shrink-0 border-t border-ink/15 bg-paper pb-[env(safe-area-inset-bottom)]' : 'gap-1')}>
      {TABS.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          aria-current={value === current ? 'page' : undefined}
          onClick={() => onOpen(value)}
          className={cn(
            'text-ink/60 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ochre aria-[current=page]:text-ink',
            bottom
              ? 'flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs'
              : 'flex min-h-10 items-center gap-2 rounded-full px-3.5 text-sm font-medium hover:bg-ink/6 aria-[current=page]:bg-ink/8',
          )}
        >
          <Icon aria-hidden className={cn(bottom ? 'size-5.5' : 'size-4', value === current && 'text-ochre')} />
          {label}
        </button>
      ))}
    </nav>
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
    setState('searching');
    currentPosition().then(
      ([lng, lat]) => {
        setState('idle');
        flyTo({ lat, lng, zoom: 11 });
      },
      () => setState('failed'),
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
