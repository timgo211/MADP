import { CATEGORIES, CATEGORY_CODES } from '@atlas/shared';
import { useId, useMemo } from 'react';
import { cn } from '../lib/cn.ts';
import type { Flags } from '../mine/stats.ts';
import { periodLabel, visitsByCompanion, visitsByPeriod } from '../mine/visits.ts';
import { useAtlas } from '../store/atlas.ts';
import { activeCount, matches, regionField, useFilters, useKeptPlaces, type RegionScheme } from '../store/filters.ts';
import { useFlags } from '../store/flags.ts';
import { RandomPlace } from '../nearby/RandomPlace.tsx';
import { Button } from '../ui/button.tsx';
import { CategoryDot } from './CategoryDot.tsx';

const SCHEMES: { value: RegionScheme; label: string }[] = [
  { value: 'current', label: 'Actuelles' },
  { value: 'legacy', label: 'Avant 2016' },
];

interface SelectProps {
  label: string;
  value: string | null;
  all: string;
  options: { code: string; name: string }[];
  onChange: (value: string | null) => void;
}

function Select({ label, value, all, options, onChange }: SelectProps) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm text-ink/70">{label}</label>
      <select
        id={id}
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value || null)}
        className="h-11 w-full rounded-lg border border-ink/20 bg-paper px-3 text-base focus-visible:outline-2 focus-visible:outline-ochre"
      >
        <option value="">{all}</option>
        {options.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
      </select>
    </div>
  );
}

/** Choix proposés. Celui en cours reste dans la liste même si plus aucune visite n'y répond. */
function visitOptions(flags: Flags, companion: string | null, period: string | null): Record<'companions' | 'periods', { code: string; name: string }[]> {
  const companions = visitsByCompanion(flags).map(({ value, count }) => ({ code: value, name: `${value} (${count.toLocaleString('fr')})` }));
  if (companion && !companions.some(({ code }) => code === companion)) companions.push({ code: companion, name: companion });
  const months = visitsByPeriod(flags, 7);
  const periods = visitsByPeriod(flags, 4).flatMap((year) => [
    { code: year.value, name: `${year.value}, toute l'année (${year.count.toLocaleString('fr')})` },
    ...months.filter(({ value }) => value.startsWith(year.value)).map(({ value, count }) => ({ code: value, name: `${periodLabel(value)} (${count.toLocaleString('fr')})` })),
  ]);
  if (period && !periods.some(({ code }) => code === period)) periods.push({ code: period, name: periodLabel(period) });
  return { companions, periods };
}

export function FiltersPanel({ onDone }: { onDone?: () => void }) {
  const { places, regions, departments } = useAtlas();
  const filters = useFilters();
  const { categories, scheme, region, dept, localName, around, companion, period } = filters;
  const flags = useFlags((state) => state.flags);

  const kept = useKeptPlaces();
  const count = kept.length;
  // Nombre de lieux par catégorie dans la zone choisie, pour ne pas cocher à l'aveugle.
  const { totals, localNames } = useMemo(() => {
    const result = new Map<string, number>();
    let named = 0;
    for (const place of places) {
      if (!matches(place, { categories: [], scheme, region, dept, localName: false, around, companion, period }, flags[place.id])) continue;
      if (place.name_local) named++;
      for (const category of place.categories) result.set(category, (result.get(category) ?? 0) + 1);
    }
    return { totals: result, localNames: named };
  }, [places, scheme, region, dept, around, companion, period, flags]);

  const { companions, periods } = useMemo(() => visitOptions(flags, companion, period), [flags, companion, period]);

  const regionOptions = regions
    .filter(({ kind }) => kind === scheme || kind === 'collectivity')
    .toSorted((a, b) => a.name.localeCompare(b.name, 'fr'));
  const departmentOptions = departments
    .filter((department) => !region || department[regionField(scheme)] === region)
    .map(({ code, name }) => ({ code, name: `${code} · ${name}` }));

  return (
    <div className="space-y-6 px-5 pt-2 pb-5">
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-xl">Filtres</h2>
        <Button variant="ghost" size="sm" onClick={filters.reset} disabled={activeCount(filters) === 0}>Effacer</Button>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm text-ink/70">Catégories</legend>
        <div className="flex flex-wrap gap-2">
          {CATEGORY_CODES.filter((code) => places.some((place) => place.categories.includes(code))).map((code) => {
            const active = categories.includes(code);
            return (
              <button
                key={code}
                type="button"
                aria-pressed={active}
                onClick={() => filters.toggleCategory(code)}
                className={cn(
                  'flex min-h-10 items-center gap-2 rounded-full border px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-ochre',
                  active ? 'border-ink bg-ink text-paper' : 'border-ink/20 hover:bg-ink/5',
                )}
              >
                <CategoryDot category={code} className={cn(active && 'ring-1 ring-paper')} />
                {CATEGORIES[code].label}
                <span className={cn('tabular-nums', active ? 'text-paper/70' : 'text-ink/50')}>{(totals.get(code) ?? 0).toLocaleString('fr')}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
        <input type="checkbox" checked={localName} onChange={filters.toggleLocalName} className="size-5 accent-ink" />
        <span className="flex-1">Avec un nom en langue régionale</span>
        <span className="text-ink/50 tabular-nums">{localNames.toLocaleString('fr')}</span>
      </label>

      {(companions.length > 0 || periods.length > 0) && (
        <div className="space-y-3">
          {companions.length > 0 && <Select label="Visité avec" value={companion} all="Peu importe" options={companions} onChange={filters.setCompanion} />}
          {periods.length > 0 && <Select label="Visité en" value={period} all="Toutes les dates" options={periods} onChange={filters.setPeriod} />}
        </div>
      )}

      <fieldset className="space-y-3">
        <legend className="mb-2 text-sm text-ink/70">Découpage des régions</legend>
        <div className="grid grid-cols-2 rounded-full border border-ink/20 p-1">
          {SCHEMES.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={scheme === value}
              onClick={() => filters.setScheme(value)}
              className={cn('min-h-9 rounded-full text-sm transition-colors focus-visible:outline-2 focus-visible:outline-ochre', scheme === value && 'bg-ink text-paper')}
            >
              {label}
            </button>
          ))}
        </div>
        <Select label="Région" value={region} all="Toutes les régions" options={regionOptions} onChange={filters.setRegion} />
        <Select label="Département" value={dept} all="Tous les départements" options={departmentOptions} onChange={filters.setDept} />
      </fieldset>

      <RandomPlace places={kept} onPicked={onDone} />

      {onDone ? (
        <Button variant="primary" className="w-full" onClick={onDone}>
          {count === 0 ? 'Aucun lieu' : count === 1 ? 'Voir le lieu' : `Voir les ${count.toLocaleString('fr')} lieux`}
        </Button>
      ) : (
        <p className="text-sm text-ink/70" aria-live="polite">{count.toLocaleString('fr')} {count > 1 ? 'lieux affichés' : 'lieu affiché'}</p>
      )}
    </div>
  );
}
