import { ArrowLeft } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Button } from '../ui/button.tsx';
import { RELEASES } from './changelog.ts';

export function WhatsNewPage({ onBack }: { onBack: () => void }) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus({ preventScroll: true });
    title.current?.parentElement?.scrollIntoView();
  }, []);
  return (
    <div className="space-y-6 px-5 py-5">
      <Button size="sm" onClick={onBack}><ArrowLeft aria-hidden />Mes Pépites</Button>
      <h2 ref={title} tabIndex={-1} className="font-serif text-2xl outline-none">Quoi de neuf</h2>
      {RELEASES.map(({ date, title: name, changes }) => (
        <section key={name}>
          <h3 className="font-serif text-lg">{name}</h3>
          <p className="text-sm text-ink/65">{new Date(`${date}T12:00`).toLocaleDateString('fr', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[15px] leading-snug marker:text-ochre">
            {changes.map((change) => <li key={change}>{change}</li>)}
          </ul>
        </section>
      ))}
    </div>
  );
}
