import { cn } from '../lib/cn.ts';
import { THEMES, useSettings, type Theme } from './store.ts';

const LABELS: Readonly<Record<Theme, string>> = { system: 'Système', light: 'Clair', dark: 'Sombre' };

export function SettingsSection() {
  const { settings, change } = useSettings();
  return (
    <section className="space-y-3 border-t border-ink/15 pt-5">
      <h3 className="font-serif text-lg">Apparence</h3>
      <div role="group" aria-label="Apparence" className="grid grid-cols-3 rounded-full border border-ink/20 p-1">
        {THEMES.map((theme) => (
          <button
            key={theme}
            type="button"
            aria-pressed={settings.theme === theme}
            onClick={() => change({ theme })}
            className={cn('min-h-9 rounded-full text-sm transition-colors focus-visible:outline-2 focus-visible:outline-ochre', settings.theme === theme && 'bg-ink text-paper')}
          >
            {LABELS[theme]}
          </button>
        ))}
      </div>
    </section>
  );
}
