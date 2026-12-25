import { CATEGORIES } from '@atlas/shared';
import { Search } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useDeferredValue, useMemo, useState } from 'react';
import { useAtlas } from '../store/atlas.ts';
import { useUi } from '../store/ui.ts';
import { CategoryDot } from './CategoryDot.tsx';
import { plain, searchPlaces } from './search.ts';

export function SearchDialog() {
  const { searchOpen, setSearchOpen, select, setTab } = useUi();
  const { places, departments } = useAtlas();
  const [text, setText] = useState('');
  const query = useDeferredValue(text);

  const index = useMemo(() => places.map((place) => ({ place, key: plain(place.name), local: plain(place.name_local ?? ''), alias: plain(place.alias ?? '') })), [places]);
  const names = useMemo(() => new Map(departments.map(({ code, name }) => [code, name])), [departments]);
  const results = useMemo(() => searchPlaces(index, query, 40), [index, query]);

  const open = (id: string) => {
    setSearchOpen(false);
    setTab('map');
    select(id);
  };

  return (
    <Dialog.Root open={searchOpen} onOpenChange={setSearchOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/30" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 top-0 z-50 mx-auto flex max-h-[85dvh] max-w-xl flex-col bg-paper pt-[env(safe-area-inset-top)] shadow-xl outline-none sm:top-16 sm:rounded-2xl"
        >
          <Dialog.Title className="sr-only">Rechercher un lieu</Dialog.Title>
          <form
            className="flex items-center gap-3 border-b border-ink/15 px-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (results[0]) open(results[0].id);
            }}
          >
            <Search aria-hidden className="size-5 text-ink/50" />
            <input
              type="search"
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Rechercher un lieu"
              aria-label="Rechercher un lieu"
              className="h-14 flex-1 bg-transparent text-base outline-none placeholder:text-ink/45"
            />
            <Dialog.Close className="min-h-11 px-1 text-sm text-ink/70">Fermer</Dialog.Close>
          </form>
          <ul className="overflow-y-auto overscroll-contain">
            {results.map(({ id, name, name_local, category, dept }) => (
              <li key={id}>
                <button type="button" onClick={() => open(id)} className="flex min-h-13 w-full items-center gap-3 px-4 py-2 text-left hover:bg-ink/5 focus-visible:bg-ink/5 focus-visible:outline-none">
                  <CategoryDot category={category} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{name}</span>
                    <span className="block text-[13px] text-ink/60">{CATEGORIES[category].singular} · {names.get(dept)}{name_local && <i> · {name_local}</i>}</span>
                  </span>
                </button>
              </li>
            ))}
            {plain(query) !== '' && results.length === 0 && <li className="px-4 py-6 text-ink/60">Aucun lieu ne correspond à « {query} ».</li>}
          </ul>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
