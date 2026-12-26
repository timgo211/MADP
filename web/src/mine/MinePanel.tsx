import { CATEGORIES, isCategory, type PlaceSummary } from '@atlas/shared';
import { Star } from 'lucide-react';
import { useMemo, useState } from 'react';
import { cn } from '../lib/cn.ts';
import { CategoryDot } from '../places/CategoryDot.tsx';
import { useAtlas } from '../store/atlas.ts';
import { useFlags, type Flag } from '../store/flags.ts';
import { SettingsSection } from '../settings/SettingsSection.tsx';
import { useUi } from '../store/ui.ts';
import { BackupSection } from './BackupSection.tsx';
import { SourcesPage } from './SourcesPage.tsx';
import { WhatsNewPage } from './WhatsNewPage.tsx';
import { Badges } from './Badges.tsx';
import { badgesOf } from './badges.ts';
import { Visits } from './Visits.tsx';
import { dayLabel } from './visits.ts';
import { byCategory, byRegion, formatShare, mostVisited, progressBy, type Progress } from './stats.ts';

const LISTS = {
  favorites: { label: 'Favoris', keep: (flag: Flag) => flag.is_favorite, empty: "Touche le cœur d'une fiche pour garder un lieu ici." },
  to_visit: { label: 'À visiter', keep: (flag: Flag) => flag.status === 'to_visit', empty: 'Les lieux marqués « À visiter » apparaîtront ici.' },
  visited: { label: 'Visités', keep: (flag: Flag) => flag.status === 'visited', empty: 'Les lieux marqués « Visité » apparaîtront ici.' },
} as const;

type View = keyof typeof LISTS | 'stats';
/** Pages ouvertes depuis le bas de l'onglet. */
const PAGES = [
  { key: 'news', label: 'Quoi de neuf', Page: WhatsNewPage },
  { key: 'sources', label: 'Sources et licences', Page: SourcesPage },
] as const;
type PageKey = (typeof PAGES)[number]['key'];
const VIEWS: readonly View[] = ['favorites', 'to_visit', 'visited', 'stats'];

export function MinePanel() {
  const [view, setView] = useState<View>('favorites');
  const [page, setPage] = useState<PageKey | null>(null);
  // Au retour, le focus revient sur le lien de la page quittée.
  const [left, setLeft] = useState<PageKey | null>(null);
  const opened = PAGES.find(({ key }) => key === page);
  if (opened) {
    return (
      <opened.Page
        onBack={() => {
          setLeft(opened.key);
          setPage(null);
        }}
      />
    );
  }
  return (
    <div className="space-y-4 px-5 py-5">
      <h2 className="font-serif text-2xl">Mes Pépites</h2>
      <div role="group" aria-label="Afficher" className="-mx-5 flex gap-1.5 overflow-x-auto px-5 [scrollbar-width:none]">
        {VIEWS.map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={item === view}
            onClick={() => setView(item)}
            className={cn('min-h-10 shrink-0 rounded-full border border-ink/20 px-3.5 text-sm focus-visible:outline-2 focus-visible:outline-ochre', item === view && 'border-ink bg-ink text-paper')}
          >
            {item === 'stats' ? 'Statistiques' : LISTS[item].label}
          </button>
        ))}
      </div>
      {view === 'stats' ? <Stats /> : <PlaceList view={view} />}
      <SettingsSection />
      <BackupSection />
      <div className="flex flex-col items-start">
        {PAGES.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            autoFocus={left === key}
            onClick={() => setPage(key)}
            className="min-h-11 text-sm text-ink/70 underline decoration-ochre underline-offset-3 focus-visible:outline-2 focus-visible:outline-ochre"
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

function PlaceList({ view }: { view: keyof typeof LISTS }) {
  const { places, departments, status } = useAtlas();
  const flags = useFlags((state) => state.flags);
  const { select, setTab } = useUi();
  const { keep, empty } = LISTS[view];
  const names = useMemo(() => new Map(departments.map(({ code, name }) => [code, name])), [departments]);
  const kept = useMemo(
    () =>
      places
        .flatMap((place): { place: PlaceSummary; flag: Flag }[] => {
          const flag = flags[place.id];
          return flag && keep(flag) ? [{ place, flag }] : [];
        })
        .sort((a, b) => b.flag.updated_at.localeCompare(a.flag.updated_at)),
    [places, flags, keep],
  );

  if (status !== 'ready') return null;
  if (kept.length === 0) return <p className="text-ink/70">{empty}</p>;
  return (
    <ul className="divide-y divide-ink/12 border-y border-ink/12">
      {kept.map(({ place, flag }) => (
        <li key={place.id}>
          <button
            type="button"
            onClick={() => {
              setTab('map');
              select(place.id);
            }}
            className="flex w-full items-start gap-3 py-3 text-left hover:bg-ink/4 focus-visible:outline-2 focus-visible:outline-ochre"
          >
            <CategoryDot category={place.category} className="mt-1.5" />
            <span className="min-w-0 flex-1">
              <span className="block leading-snug">{place.name}</span>
              <span className="block text-sm text-ink/65">{names.get(place.dept)}</span>
              {flag.status === 'visited' && (flag.visited_on || flag.companions?.length) && (
                <span className="block text-sm text-ink/65">{[flag.visited_on && dayLabel(flag.visited_on), flag.companions?.length && `avec ${flag.companions.join(', ')}`].filter(Boolean).join(', ')}</span>
              )}
              {flag.note.trim() && <span className="mt-1 line-clamp-2 text-sm italic">{flag.note}</span>}
            </span>
            {flag.rating && (
              <span className="flex items-center gap-1 text-sm tabular-nums">
                <span className="sr-only">Ma note :</span>
                {flag.rating}
                <Star aria-hidden className="size-4 fill-ochre text-ochre" />
              </span>
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}

function Stats() {
  const { places, regions, departments } = useAtlas();
  const flags = useFlags((state) => state.flags);
  const { all, categories, areas, top, badges } = useMemo(
    () => ({
      all: progressBy(places, flags, () => ['all'])[0],
      categories: progressBy(places, flags, byCategory),
      areas: progressBy(places, flags, byRegion),
      top: mostVisited(progressBy(places, flags, ({ dept }) => [dept])),
      badges: badgesOf(places, flags),
    }),
    [places, flags],
  );
  const regionName = (code: string) => regions.find((region) => region.code === code)?.name ?? code;
  if (!all) return null;
  return (
    <div className="space-y-7">
      <div>
        <p className="font-serif text-xl">
          {all.visited.toLocaleString('fr')} {all.visited > 1 ? 'lieux visités' : 'lieu visité'} sur {all.total.toLocaleString('fr')} ({formatShare(all)})
        </p>
        {top && <p className="mt-1 text-sm text-ink/70">Département le plus visité : {departments.find(({ code }) => code === top.code)?.name ?? top.code} ({top.visited.toLocaleString('fr')})</p>}
      </div>
      <Badges badges={badges} />
      <Visits flags={flags} />
      <Bars title="Par catégorie" rows={categories.map((row) => ({ ...row, label: isCategory(row.code) ? CATEGORIES[row.code].label : row.code }))} />
      <Bars title="Par région" rows={areas.map((row) => ({ ...row, label: regionName(row.code) }))} />
    </div>
  );
}

function Bars({ title, rows }: { title: string; rows: (Progress & { label: string })[] }) {
  return (
    <section>
      <h3 className="font-serif text-lg">{title}</h3>
      <ul className="mt-2 space-y-3">
        {rows.map((row) => (
          <li key={row.code}>
            <div className="flex justify-between gap-3 text-sm">
              <span>{row.label}</span>
              <span className="shrink-0 text-ink/70 tabular-nums">
                {row.visited.toLocaleString('fr')} / {row.total.toLocaleString('fr')} · {formatShare(row)}
              </span>
            </div>
            <div aria-hidden className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink/10">
              <div className="h-full rounded-full bg-ochre" style={{ width: `${(100 * row.visited) / row.total}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
