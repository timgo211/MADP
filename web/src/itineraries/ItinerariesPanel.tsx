import type { PlaceSummary } from '@atlas/shared';
import { ArrowDown, ArrowLeft, ArrowUp, CalendarPlus, Map as MapIcon, Plus, Trash2, X } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { downloadFile } from '../lib/download.ts';
import { useIsDesktop } from '../lib/useMediaQuery.ts';
import { plain } from '../places/search.ts';
import { useAtlas } from '../store/atlas.ts';
import { useUi } from '../store/ui.ts';
import { Button } from '../ui/button.tsx';
import { AlongRoute } from './AlongRoute.tsx';
import { toCalendar } from './calendar.ts';
import { formatDistance, formatDuration } from './routing.ts';
import { coordinatesOf, nameOf, useItineraries } from './store.ts';
import type { Itinerary } from './types.ts';

export function ItinerariesPanel() {
  const { itineraries, currentId } = useItineraries();
  const current = currentId ? itineraries[currentId] : undefined;
  return current ? <ItineraryEditor key={current.id} itinerary={current} /> : <ItineraryList />;
}

const formatDay = (day: string): string => new Date(`${day}T12:00`).toLocaleDateString('fr', { day: 'numeric', month: 'long', year: 'numeric' });

const stopsLabel = (count: number): string => (count === 0 ? 'Aucune étape' : count === 1 ? '1 étape' : `${count} étapes`);

function ItineraryList() {
  const { itineraries, open, create, failed } = useItineraries();
  const sorted = Object.values(itineraries).sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  return (
    <div className="space-y-5 px-5 py-5">
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-2xl">Itinéraires</h2>
        <Button variant="primary" onClick={() => create()}><Plus aria-hidden />Nouveau</Button>
      </div>
      {failed && <StorageWarning />}
      {sorted.length === 0 && <p className="text-ink/70">Ouvre la fiche d'un lieu et ajoute-le à un itinéraire. Les étapes s'afficheront ici, avec la distance et le temps de route.</p>}
      <ul className="divide-y divide-ink/12 border-y border-ink/12 empty:hidden">
        {sorted.map((itinerary) => (
          <li key={itinerary.id}>
            <button type="button" onClick={() => open(itinerary.id)} className="w-full py-3.5 text-left hover:bg-ink/4 focus-visible:outline-2 focus-visible:outline-ochre">
              <span className="block font-serif text-lg">{nameOf(itinerary)}</span>
              <span className="mt-0.5 block text-sm text-ink/65">
                {[stopsLabel(itinerary.stops.length), itinerary.distance_m ? formatDistance(itinerary.distance_m) : null, itinerary.planned_on ? formatDay(itinerary.planned_on) : null].filter(Boolean).join(' · ')}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ItineraryEditor({ itinerary }: { itinerary: Itinerary }) {
  const { open, edit, remove, setStops, failed } = useItineraries();
  const { setTab, showAll, select } = useUi();
  // Sur ordinateur, le panneau reste ouvert à côté de la carte.
  const isDesktop = useIsDesktop();
  const revealMap = () => {
    if (!isDesktop) setTab('map');
  };
  const places = useAtlas((state) => state.places);
  const byId = useMemo(() => new Map(places.map((place) => [place.id, place])), [places]);
  const [confirming, setConfirming] = useState(false);
  const fieldId = useId();
  const { id, stops } = itinerary;

  const swap = (from: number, to: number) => {
    const next = [...stops];
    const [moved] = next.splice(from, 1);
    if (moved) next.splice(to, 0, moved);
    setStops(id, next);
  };

  const show = () => {
    select(null);
    revealMap();
    showAll(coordinatesOf(stops));
  };

  const addToCalendar = () => {
    const calendar = toCalendar(itinerary, byId);
    if (calendar) downloadFile(`${plain(nameOf(itinerary)).replaceAll(' ', '-') || 'itineraire'}.ics`, 'text/calendar', calendar);
  };

  return (
    <div className="space-y-5 px-5 py-4">
      <Button variant="ghost" size="sm" className="-ml-3" onClick={() => open(null)}><ArrowLeft aria-hidden />Tous les itinéraires</Button>
      {failed && <StorageWarning />}
      <div className="space-y-3">
        <label className="block">
          <span className="text-sm text-ink/70">Nom</span>
          <input
            value={itinerary.name}
            onChange={(event) => edit(id, { name: event.target.value })}
            placeholder="Trois jours en Bretagne"
            className="mt-1 h-11 w-full rounded-lg border border-ink/20 bg-field px-3 font-serif text-lg placeholder:text-ink/40 focus-visible:outline-2 focus-visible:outline-ochre"
          />
        </label>
        <label htmlFor={fieldId} className="block">
          <span className="text-sm text-ink/70">Date</span>
          <input
            id={fieldId}
            type="date"
            value={itinerary.planned_on ?? ''}
            onChange={(event) => edit(id, { planned_on: event.target.value || null })}
            className="mt-1 block h-11 w-full appearance-none rounded-lg border border-ink/20 bg-field px-3 text-base focus-visible:outline-2 focus-visible:outline-ochre"
          />
        </label>
      </div>

      {stops.length >= 2 && <Totals itinerary={itinerary} />}

      {stops.length === 0 ? (
        <p className="text-ink/70">Aucune étape pour l'instant. Ouvre la fiche d'un lieu et choisis « Ajouter à l'itinéraire ».</p>
      ) : (
        <ol className="divide-y divide-ink/12 border-y border-ink/12">
          {stops.map((stop, index) => (
            <Stop
              key={stop}
              number={index + 1}
              place={byId.get(stop)}
              onOpen={() => {
                revealMap();
                select(stop);
              }}
              onUp={index > 0 ? () => swap(index, index - 1) : undefined}
              onDown={index < stops.length - 1 ? () => swap(index, index + 1) : undefined}
              onRemove={() => setStops(id, stops.filter((other) => other !== stop))}
            />
          ))}
        </ol>
      )}

      {stops.length >= 2 && <AlongRoute itinerary={itinerary} />}

      {stops.length > 0 && <Button variant="primary" className="w-full" onClick={show}><MapIcon aria-hidden />Voir sur la carte</Button>}
      {stops.length > 0 && (
        <div>
          <Button className="w-full" disabled={!itinerary.planned_on} aria-describedby={itinerary.planned_on ? undefined : `${fieldId}-agenda`} onClick={addToCalendar}>
            <CalendarPlus aria-hidden />Ajouter à l'agenda
          </Button>
          {!itinerary.planned_on && <p id={`${fieldId}-agenda`} className="mt-1.5 text-center text-sm text-ink/65">Ajoute une date à l'itinéraire pour l'envoyer dans ton agenda.</p>}
        </div>
      )}
      {confirming ? (
        <div className="space-y-2 rounded-lg border border-ink/20 p-3">
          <p className="text-sm">Supprimer « {nameOf(itinerary)} » ?</p>
          <div className="flex gap-2">
            <Button className="flex-1" onClick={() => setConfirming(false)}>Garder</Button>
            <Button className="flex-1 border-alert text-alert" onClick={() => remove(id)}>Supprimer</Button>
          </div>
        </div>
      ) : (
        <Button variant="ghost" className="w-full text-ink/70" onClick={() => setConfirming(true)}><Trash2 aria-hidden />Supprimer l'itinéraire</Button>
      )}
    </div>
  );
}

function Totals({ itinerary: { distance_m, duration_s, routing } }: { itinerary: Itinerary }) {
  return (
    <div>
      <p className="font-serif text-xl">
        {formatDistance(distance_m ?? 0)}
        {duration_s !== null && `, ${routing === 'straight' ? 'environ ' : ''}${formatDuration(duration_s)} de route`}
      </p>
      <p className="mt-0.5 text-sm text-ink/65">{routing === 'osrm' ? 'Par la route, sans compter les visites' : "Distance à vol d'oiseau, le trajet par la route n'est pas disponible"}</p>
    </div>
  );
}

interface StopProps {
  number: number;
  place: PlaceSummary | undefined;
  onOpen: () => void;
  onUp: (() => void) | undefined;
  onDown: (() => void) | undefined;
  onRemove: () => void;
}

function Stop({ number, place, onOpen, onUp, onDown, onRemove }: StopProps) {
  const name = place?.name ?? "Lieu retiré de l'atlas";
  return (
    <li className="flex items-center gap-2 py-1.5">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-semibold text-paper tabular-nums">{number}</span>
      <button type="button" disabled={!place} onClick={onOpen} className="min-h-11 min-w-0 flex-1 px-1 text-left text-[15px] leading-snug hover:underline disabled:text-ink/50">{name}</button>
      <Button variant="ghost" size="icon" className="w-9" aria-label={`Monter ${name}`} disabled={!onUp} onClick={onUp}><ArrowUp aria-hidden /></Button>
      <Button variant="ghost" size="icon" className="w-9" aria-label={`Descendre ${name}`} disabled={!onDown} onClick={onDown}><ArrowDown aria-hidden /></Button>
      <Button variant="ghost" size="icon" className="-mr-2 w-9" aria-label={`Retirer ${name}`} onClick={onRemove}><X aria-hidden /></Button>
    </li>
  );
}

const StorageWarning = () => <p role="alert" className="text-sm text-alert">Ce navigateur refuse d'enregistrer tes itinéraires. Ils seront perdus à la fermeture.</p>;
