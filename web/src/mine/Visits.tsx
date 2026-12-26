import { ChevronRight } from 'lucide-react';
import { useMemo } from 'react';
import { useFilters } from '../store/filters.ts';
import { useUi } from '../store/ui.ts';
import type { Flags } from './stats.ts';
import { visitsByCompanion, visitsByPeriod, type Tally } from './visits.ts';

/** Visites par personne et par année. Un appui montre les lieux en liste. */
export function Visits({ flags }: { flags: Flags }) {
  const { reset, setCompanion, setPeriod } = useFilters();
  const { setTab, setListOpen } = useUi();
  const companions = useMemo(() => visitsByCompanion(flags), [flags]);
  const years = useMemo(() => visitsByPeriod(flags, 4), [flags]);
  // Les autres filtres cacheraient une partie des lieux annoncés.
  const show = (apply: () => void) => {
    reset();
    apply();
    setListOpen(true);
    setTab('map');
  };
  return (
    <>
      <Rows title="Visité avec" rows={companions} onOpen={(value) => show(() => setCompanion(value))} />
      <Rows title="Par année" rows={years} onOpen={(value) => show(() => setPeriod(value))} />
    </>
  );
}

function Rows({ title, rows, onOpen }: { title: string; rows: readonly Tally[]; onOpen: (value: string) => void }) {
  if (rows.length === 0) return null;
  return (
    <section>
      <h3 className="font-serif text-lg">{title}</h3>
      <ul className="mt-1 divide-y divide-ink/12">
        {rows.map(({ value, count }) => (
          <li key={value}>
            <button type="button" onClick={() => onOpen(value)} className="flex min-h-11 w-full items-center gap-2 text-left text-sm hover:bg-ink/4 focus-visible:outline-2 focus-visible:outline-ochre">
              <span className="min-w-0 flex-1 truncate">{value}</span>
              <span className="text-ink/70 tabular-nums">{count.toLocaleString('fr')} {count > 1 ? 'lieux' : 'lieu'}</span>
              <ChevronRight aria-hidden className="size-4 text-ink/50" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
