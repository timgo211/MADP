import { Award } from 'lucide-react';
import { cn } from '../lib/cn.ts';
import type { Badge } from './badges.ts';

export function Badges({ badges }: { badges: readonly Badge[] }) {
  const earned = badges.filter(({ current, target }) => current >= target).length;
  return (
    <section>
      <h3 className="font-serif text-lg">Badges ({earned}/{badges.length})</h3>
      <ul className="mt-2 grid grid-cols-2 gap-2">
        {badges.map(({ id, title, goal, current, target }) => {
          const done = current >= target;
          return (
            <li key={id} className={cn('flex flex-col rounded-xl border p-3', done ? 'border-ochre bg-ochre/12' : 'border-ink/15')}>
              <span className="flex items-start gap-1.5 text-[15px] leading-tight font-medium">
                <Award aria-hidden className={cn('size-4.5 shrink-0', done ? 'text-ochre' : 'text-ink/35')} />
                {title}
              </span>
              <span className="mt-1 mb-2 flex-1 text-[13px] leading-snug text-ink/65">{goal}</span>
              <span className="text-[13px] tabular-nums">{done ? 'Obtenu' : `${current.toLocaleString('fr')}/${target.toLocaleString('fr')}`}</span>
              <span aria-hidden className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink/10">
                <span className="block h-full rounded-full bg-ochre" style={{ width: `${(100 * current) / target}%` }} />
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
