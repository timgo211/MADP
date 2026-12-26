import { Bookmark, Check, Star } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { cn } from '../lib/cn.ts';
import { emptyFlag, useFlags, type VisitStatus } from '../store/flags.ts';
import { Button } from '../ui/button.tsx';
import { VisitDetails } from './VisitDetails.tsx';

const STATUSES: { value: VisitStatus; label: string; Icon: typeof Check }[] = [
  { value: 'to_visit', label: 'À visiter', Icon: Bookmark },
  { value: 'visited', label: 'Visité', Icon: Check },
];

export function PersonalNotes({ placeId }: { placeId: string }) {
  const flag = useFlags((state) => state.flags[placeId]) ?? emptyFlag(placeId);
  const { update, failed } = useFlags();
  // Repasser à « À visiter » ne cache pas ce qui a été noté.
  const hasVisit = flag.status === 'visited' || Boolean(flag.visited_on || flag.companions?.length || flag.photos?.length);

  return (
    <section aria-label="Mon suivi" className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        {STATUSES.map(({ value, label, Icon }) => {
          const active = flag.status === value;
          return (
            <Button key={value} variant={active ? 'primary' : 'outline'} aria-pressed={active} onClick={() => void update(placeId, { status: active ? null : value })}>
              <Icon aria-hidden />
              {label}
            </Button>
          );
        })}
      </div>
      <div className="flex items-center justify-between">
        <span className="text-sm text-ink/70">Ma note</span>
        <div role="group" aria-label="Ma note" className="-mr-2 flex">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              aria-label={`${value} sur 5`}
              aria-pressed={flag.rating === value}
              onClick={() => void update(placeId, { rating: flag.rating === value ? null : value })}
              className="flex size-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-ochre"
            >
              <Star aria-hidden className={cn('size-5.5 text-ochre', value <= (flag.rating ?? 0) && 'fill-ochre')} />
            </button>
          ))}
        </div>
      </div>
      {hasVisit && <VisitDetails key={`visite-${placeId}`} flag={flag} />}
      <ReviewField key={placeId} placeId={placeId} saved={flag.note} />
      {failed && <p role="alert" className="text-sm text-alert">Ce navigateur refuse d'enregistrer tes notes. Elles seront perdues à la fermeture.</p>}
    </section>
  );
}

/** Enregistre l'avis une demi-seconde après la dernière frappe, et à la fermeture de la fiche. */
function ReviewField({ placeId, saved }: { placeId: string; saved: string }) {
  const id = useId();
  const update = useFlags((state) => state.update);
  const [draft, setDraft] = useState<string | null>(null);
  const pending = useRef<string | null>(null);

  useEffect(() => {
    if (draft === null) return;
    pending.current = draft;
    const timer = setTimeout(() => {
      pending.current = null;
      void update(placeId, { note: draft });
    }, 500);
    return () => clearTimeout(timer);
  }, [draft, placeId, update]);

  useEffect(
    () => () => {
      if (pending.current !== null) void update(placeId, { note: pending.current });
    },
    [placeId, update],
  );

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm text-ink/70">Mon avis</label>
      <textarea
        id={id}
        rows={3}
        value={draft ?? saved}
        onChange={(event) => setDraft(event.target.value)}
        placeholder="Un souvenir, un conseil"
        className="w-full resize-y rounded-lg border border-ink/20 bg-field px-3 py-2.5 text-base placeholder:text-ink/40 focus-visible:outline-2 focus-visible:outline-ochre"
      />
    </div>
  );
}
