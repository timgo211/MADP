import { useEffect, useState } from 'react';
import { MIN_QUERY, type DescriptionMatch } from './descriptions.ts';
import type { SearchAnswer, SearchRequest } from './descriptions.worker.ts';
import { plain } from './search.ts';

let worker: Worker | null = null;
let lastKey = 0;

/** Un seul worker, gardé pour toute la visite : les textes ne sont préparés qu'une fois. */
const shared = (): Worker => (worker ??= new Worker(new URL('./descriptions.worker.ts', import.meta.url), { type: 'module' }));

export type DescriptionSearch = { status: 'idle' | 'searching' | 'failed'; matches: readonly DescriptionMatch[] };
const IDLE: DescriptionSearch = { status: 'idle', matches: [] };

export function useDescriptionSearch(query: string, active: boolean, limit: number): DescriptionSearch {
  const [search, setSearch] = useState(IDLE);

  // Les textes se préparent dès l'ouverture, pendant la frappe.
  useEffect(() => {
    if (active) shared().postMessage({ key: 0, query: '', limit: 0 } satisfies SearchRequest);
  }, [active]);

  useEffect(() => {
    if (!active || plain(query).length < MIN_QUERY) return setSearch(IDLE);
    const key = ++lastKey;
    // Les résultats précédents restent affichés : la liste ne clignote pas à chaque lettre.
    setSearch(({ matches }) => ({ status: 'searching', matches }));
    const onAnswer = ({ data }: MessageEvent<SearchAnswer>) => {
      if (data.key === key) setSearch({ status: data.matches ? 'idle' : 'failed', matches: data.matches ?? [] });
    };
    shared().addEventListener('message', onAnswer);
    const timer = setTimeout(() => shared().postMessage({ key, query, limit } satisfies SearchRequest), 80);
    return () => {
      clearTimeout(timer);
      shared().removeEventListener('message', onAnswer);
    };
  }, [query, active, limit]);

  return search;
}
