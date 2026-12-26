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
      <button
        type="button"
        role="switch"
        aria-checked={settings.relief}
        onClick={() => change({ relief: !settings.relief })}
        className="group flex min-h-11 w-full items-center gap-4 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-ochre"
      >
        <span className="flex-1">
          <span className="block font-medium">Relief</span>
          <span className="block text-sm text-ink/65">Ombre les montagnes et les gorges. Télécharge un peu plus de données.</span>
        </span>
        <span aria-hidden className="h-7 w-12 shrink-0 rounded-full border border-ink/30 p-0.5 transition-colors group-aria-checked:bg-ink">
          <span className="block size-5.5 rounded-full bg-ink/50 transition-transform group-aria-checked:translate-x-5 group-aria-checked:bg-paper" />
        </span>
      </button>
    </section>
  );
}
