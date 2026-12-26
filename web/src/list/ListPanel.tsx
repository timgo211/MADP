import { CATEGORIES, type PlaceSummary } from '@atlas/shared';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Bookmark, Check, Heart, Map as MapIcon, SlidersHorizontal, Star } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { distance, formatNearby } from '../itineraries/routing.ts';
import { useIsDesktop } from '../lib/useMediaQuery.ts';
import { AroundBar } from '../nearby/AroundBar.tsx';
import { CategoryDot } from '../places/CategoryDot.tsx';
import { SORTS, useSettings, type Sort } from '../settings/store.ts';
import { useAtlas } from '../store/atlas.ts';
import { activeCount, useFilters, useKeptPlaces } from '../store/filters.ts';
import { useFlags, type Flag } from '../store/flags.ts';
import { useUi } from '../store/ui.ts';
import { Button } from '../ui/button.tsx';
import { SORT_LABELS, sortPlaces } from './sort.ts';
import { thumbUrl, useThumbs } from './thumbs.ts';

/** Hauteur fixe : la liste sait où se trouve chaque lieu sans rien mesurer. */
const ROW_HEIGHT = 84;

export function ListPanel() {
  const { regions, status } = useAtlas();
  const around = useFilters((state) => state.around);
  const filterCount = useFilters(activeCount);
  const flags = useFlags((state) => state.flags);
  const { settings, change } = useSettings();
  const { selectedId, select, setListOpen, setFiltersOpen } = useUi();
  const { paths, load } = useThumbs();
  const isDesktop = useIsDesktop();
  const scroller = useRef<HTMLDivElement>(null);
  // Autour de soi, la distance prime tant qu'on ne choisit pas un autre tri.
  const [byDistance, setByDistance] = useState(true);
  const sort = around && byDistance ? 'distance' : settings.sort;

  useEffect(() => void load(), [load]);

  const kept = useKeptPlaces();
  // Seuls les tris personnels dépendent des notes : les autres ne sont pas refaits à chaque étoile.
  const personal = sort === 'notoriety' || sort === 'name' || sort === 'distance' ? null : flags;
  const sorted = useMemo(() => sortPlaces(kept, sort, personal ?? {}, around?.center), [kept, sort, personal, around]);
  const regionNames = useMemo(() => new Map(regions.map(({ code, name }) => [code, name])), [regions]);

  const rows = useVirtualizer({ count: sorted.length, getScrollElement: () => scroller.current, estimateSize: () => ROW_HEIGHT, overscan: 6 });
  // Accolades voulues : les navigateurs récents renvoient une promesse, que React prendrait pour un nettoyage.
  useEffect(() => {
    void scroller.current?.scrollTo(0, 0);
  }, [kept, sort]);

  return (
    <section aria-label="Liste des lieux" className="flex h-full flex-col">
      <header className="shrink-0 space-y-2 border-b border-ink/15 px-4 py-3">
        <div className="flex items-center gap-2">
          <h2 className="min-w-0 flex-1 font-serif text-xl" aria-live="polite">{sorted.length.toLocaleString('fr')} {sorted.length > 1 ? 'lieux' : 'lieu'}</h2>
          {!isDesktop && (
            <Button size="sm" onClick={() => setFiltersOpen(true)}>
              <SlidersHorizontal aria-hidden />Filtres
              {filterCount > 0 && <span className="rounded-full bg-ink px-1.5 text-xs leading-5 text-paper tabular-nums">{filterCount}</span>}
            </Button>
          )}
          <Button size="sm" onClick={() => setListOpen(false)}>
            {isDesktop ? <SlidersHorizontal aria-hidden /> : <MapIcon aria-hidden />}
            {isDesktop ? 'Filtres' : 'Carte'}
          </Button>
        </div>
        <label className="flex items-center gap-2 text-sm text-ink/70">
          Trier par
          <select
            value={sort}
            onChange={(event) => {
              const isDistance = event.target.value === 'distance';
              setByDistance(isDistance);
              if (!isDistance) change({ sort: event.target.value as Sort });
            }}
            className="h-10 min-w-0 flex-1 rounded-lg border border-ink/20 bg-paper px-2 text-base text-ink focus-visible:outline-2 focus-visible:outline-ochre"
          >
            {around && <option value="distance">Distance</option>}
            {SORTS.map((value) => <option key={value} value={value}>{SORT_LABELS[value]}</option>)}
          </select>
        </label>
      </header>
      {around && !isDesktop && <div className="shrink-0 border-b border-ink/15 px-4 py-2"><AroundBar /></div>}
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {status === 'ready' && sorted.length === 0 && <p className="px-4 py-6 text-ink/70">Aucun lieu avec ces filtres.</p>}
        <ul className="relative" style={{ height: rows.getTotalSize() }}>
          {rows.getVirtualItems().map(({ index, start }) => {
            const place = sorted[index];
            return (
              place && (
                <li key={place.id} aria-setsize={sorted.length} aria-posinset={index + 1} className="absolute inset-x-0 top-0" style={{ height: ROW_HEIGHT, transform: `translateY(${start}px)` }}>
                  <Row place={place} area={[place.commune === place.name ? null : place.commune, around ? `à ${formatNearby(distance(around.center, [place.lng, place.lat]))}` : regionNames.get(place.region_current)].filter(Boolean).join(', ')} flag={flags[place.id]} path={paths[place.id]} still={!rows.isScrolling} selected={place.id === selectedId} onOpen={select} />
                </li>
              )
            );
          })}
        </ul>
      </div>
    </section>
  );
}

interface RowProps {
  place: PlaceSummary;
  area: string;
  flag: Flag | undefined;
  path: string | undefined;
  /** Faux pendant le défilement : les photos qui ne font que passer ne sont pas demandées. */
  still: boolean;
  selected: boolean;
  onOpen: (id: string) => void;
}

function Row({ place: { id, name, name_local, category }, area, flag, path, still, selected, onOpen }: RowProps) {
  return (
    <button
      type="button"
      aria-current={selected || undefined}
      onClick={() => onOpen(id)}
      className="flex h-full w-full items-center gap-3 border-b border-ink/10 px-4 text-left hover:bg-ink/4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ochre aria-[current=true]:bg-ink/8"
    >
      <Thumb path={path} still={still} />
      <span className="min-w-0 flex-1">
        <span className="block truncate leading-snug">{name}{name_local && <i className="text-ink/65"> · {name_local}</i>}</span>
        <span className="block truncate text-[13px] text-ink/65">{area}</span>
        <span className="flex items-center gap-1.5 truncate text-[13px] text-ink/65"><CategoryDot category={category} />{CATEGORIES[category].singular}</span>
      </span>
      {flag && (
        <span className="flex shrink-0 flex-col items-end gap-1 text-[13px]">
          <span className="flex items-center gap-1.5">
            {flag.is_favorite && <Heart role="img" aria-label="Favori" className="size-4 fill-ochre text-ochre" />}
            {flag.status === 'visited' && <span className="flex items-center gap-1"><Check aria-hidden className="size-4" />Visité</span>}
            {flag.status === 'to_visit' && <span className="flex items-center gap-1"><Bookmark aria-hidden className="size-4" />À visiter</span>}
          </span>
          {flag.rating && <span className="flex items-center gap-1 tabular-nums"><span className="sr-only">Ma note :</span>{flag.rating}<Star aria-hidden className="size-4 fill-ochre text-ochre" /></span>}
        </span>
      )}
    </button>
  );
}

function Thumb({ path, still }: { path: string | undefined; still: boolean }) {
  const [asked, setAsked] = useState(still);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (still) setAsked(true);
  }, [still]);
  return (
    <span aria-hidden className="size-15 shrink-0 overflow-hidden rounded-lg bg-ink/8">
      {path && asked && !failed && <img src={thumbUrl(path)} alt="" crossOrigin="anonymous" decoding="async" onError={() => setFailed(true)} className="size-full object-cover" />}
    </span>
  );
}
