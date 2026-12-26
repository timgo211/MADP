import { CATEGORIES, type PlaceSummary } from '@atlas/shared';
import { Search } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useDeferredValue, useMemo, useState } from 'react';
import { useAtlas } from '../store/atlas.ts';
import { useUi } from '../store/ui.ts';
import { CategoryDot } from './CategoryDot.tsx';
import { plain, searchEntry, searchPlaces } from './search.ts';
import { useDescriptionSearch } from './useDescriptionSearch.ts';

const LIMIT = 40;

export function SearchDialog() {
  const { searchOpen, setSearchOpen, select, setTab } = useUi();
  const { places, departments } = useAtlas();
  const [text, setText] = useState('');
  const query = useDeferredValue(text);

  const names = useMemo(() => new Map(departments.map(({ code, name }) => [code, name])), [departments]);
  const index = useMemo(() => places.map((place) => searchEntry(place, names.get(place.dept) ?? '')), [places, names]);
  const results = useMemo(() => searchPlaces(index, query, LIMIT), [index, query]);
  const { status, matches } = useDescriptionSearch(query, searchOpen, LIMIT);
  const described = useMemo(() => {
    const listed = new Set(results.map(({ id }) => id));
    const byId = new Map(places.map((place) => [place.id, place]));
    return matches.flatMap(({ id, excerpt }) => {
      const place = byId.get(id);
      return place && !listed.has(id) ? [{ place, excerpt }] : [];
    });
  }, [matches, results, places]);
  const first = results[0] ?? described[0]?.place;

  const open = (id: string) => {
    setSearchOpen(false);
    setTab('map');
    select(id);
  };

  return (
    <Dialog.Root open={searchOpen} onOpenChange={setSearchOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-shade" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 top-0 z-50 mx-auto flex max-h-[85dvh] max-w-xl flex-col bg-paper pt-[env(safe-area-inset-top)] shadow-xl outline-none sm:top-16 sm:rounded-2xl"
        >
          <Dialog.Title className="sr-only">Rechercher un lieu</Dialog.Title>
          <form
            className="flex items-center gap-3 border-b border-ink/15 px-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (first) open(first.id);
            }}
          >
            <Search aria-hidden className="size-5 text-ink/50" />
            <input
              type="search"
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Un nom, une commune, un mot"
              aria-label="Rechercher un lieu"
              className="h-14 flex-1 bg-transparent text-base outline-none placeholder:text-ink/45"
            />
            <Dialog.Close className="min-h-11 px-1 text-sm text-ink/70">Fermer</Dialog.Close>
          </form>
          <ul className="overflow-y-auto overscroll-contain">
            {results.map((place) => <Result key={place.id} place={place} department={names.get(place.dept)} onOpen={open} />)}
            {described.length > 0 && <li className="px-4 pt-4 pb-1 text-[13px] text-ink/60">Dans les descriptions</li>}
            {described.map(({ place, excerpt }) => <Result key={place.id} place={place} department={names.get(place.dept)} excerpt={excerpt} onOpen={open} />)}
            {status === 'searching' && matches.length === 0 && <li role="status" className="px-4 py-3 text-sm text-ink/60">Recherche dans les descriptions…</li>}
            {status === 'failed' && <li role="status" className="px-4 py-3 text-sm text-ink/60">Les descriptions n'ont pas pu être lues. Vérifie ta connexion.</li>}
            {plain(query) !== '' && !first && status === 'idle' && <li className="px-4 py-6 text-ink/60">Aucun lieu ne correspond à « {query} ».</li>}
          </ul>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

interface ResultProps {
  place: PlaceSummary;
  department: string | undefined;
  excerpt?: string;
  onOpen: (id: string) => void;
}

function Result({ place: { id, name, name_local, category, commune }, department, excerpt, onOpen }: ResultProps) {
  const area = [CATEGORIES[category].singular, commune !== name && commune, department].filter(Boolean).join(' · ');
  return (
    <li>
      <button type="button" onClick={() => onOpen(id)} className="flex min-h-13 w-full items-center gap-3 px-4 py-2 text-left hover:bg-ink/5 focus-visible:bg-ink/5 focus-visible:outline-none">
        <CategoryDot category={category} />
        <span className="min-w-0 flex-1">
          <span className="block truncate">{name}</span>
          <span className="block text-[13px] text-ink/60">{area}{name_local && <i> · {name_local}</i>}</span>
          {excerpt && <span className="mt-0.5 line-clamp-2 text-[13px] text-ink/75">{excerpt}</span>}
        </span>
      </button>
    </li>
  );
}
