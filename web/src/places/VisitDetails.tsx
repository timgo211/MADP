import { Camera, LoaderCircle, Plus, Trash2, X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { companionTags, isDay, toTag, today } from '../mine/visits.ts';
import { useFlags, type Flag } from '../store/flags.ts';
import { addPhoto, MAX_PHOTOS, readPhoto, removePhoto } from '../store/photos.ts';
import { Button } from '../ui/button.tsx';
import { plain } from './search.ts';

const FIELD = 'h-11 min-w-0 flex-1 rounded-lg border border-ink/20 bg-field px-3 text-base placeholder:text-ink/40 focus-visible:outline-2 focus-visible:outline-ochre';
const SUGGESTIONS = 8;

/** Date, compagnons et photos d'un lieu visité. Tout est facultatif. */
export function VisitDetails({ flag }: { flag: Flag }) {
  return (
    <div className="space-y-4">
      <VisitDate flag={flag} />
      <Companions flag={flag} />
      <Photos flag={flag} />
    </div>
  );
}

function VisitDate({ flag: { place_id, visited_on } }: { flag: Flag }) {
  const id = useId();
  const update = useFlags((state) => state.update);
  const field = useRef<HTMLInputElement>(null);
  const save = (day: string | null) => void update(place_id, { visited_on: day });
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm text-ink/70">Date de visite</label>
      <div className="flex gap-2">
        {/* Non contrôlé : au clavier, une date à moitié tapée serait effacée. */}
        <input
          ref={field}
          id={id}
          type="date"
          min="1900-01-01"
          max={today()}
          defaultValue={visited_on ?? ''}
          onChange={({ target: { value } }) => {
            if (value === '') save(null);
            else if (isDay(value) && value >= '1900') save(value);
          }}
          className={`${FIELD} appearance-none`}
        />
        <Button
          onClick={() => {
            const day = visited_on ? null : today();
            if (field.current) field.current.value = day ?? '';
            save(day);
          }}
        >
          {visited_on ? 'Effacer' : "Aujourd'hui"}
        </Button>
      </div>
    </div>
  );
}

function Companions({ flag: { place_id, companions = [] } }: { flag: Flag }) {
  const id = useId();
  const flags = useFlags((state) => state.flags);
  const update = useFlags((state) => state.update);
  const [text, setText] = useState('');
  const known = useMemo(() => companionTags(flags).map(({ value }) => value), [flags]);

  const query = plain(text);
  const suggestions = known.filter((tag) => !companions.includes(tag) && plain(tag).includes(query)).slice(0, SUGGESTIONS);
  const typed = toTag(text, known);
  const isNew = typed !== null && !known.includes(typed);

  const add = (value: string) => {
    const tag = toTag(value, known);
    if (tag && !companions.includes(tag)) void update(place_id, { companions: [...companions, tag] });
    setText('');
  };

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm text-ink/70">Avec qui</label>
      {companions.length > 0 && (
        <ul aria-label="Compagnons de visite" className="flex flex-wrap gap-2">
          {companions.map((tag) => (
            <li key={tag}>
              <button
                type="button"
                aria-label={`Retirer ${tag}`}
                onClick={() => void update(place_id, { companions: companions.filter((other) => other !== tag) })}
                className="flex min-h-10 max-w-full items-center gap-1.5 rounded-full bg-ink px-3.5 text-sm text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ochre"
              >
                <span className="truncate">{tag}</span><X aria-hidden className="size-4 shrink-0" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          add(text);
        }}
      >
        <input
          id={id}
          value={text}
          maxLength={40}
          autoComplete="off"
          autoCapitalize="words"
          enterKeyHint="done"
          placeholder="Un prénom, un groupe"
          onChange={({ target: { value } }) => (value.endsWith(',') ? add(value.slice(0, -1)) : setText(value))}
          className={FIELD}
        />
        {typed && <Button type="submit"><Plus aria-hidden />{isNew ? 'Créer' : 'Ajouter'}</Button>}
      </form>
      {suggestions.length > 0 && (
        <ul aria-label="Étiquettes déjà utilisées" className="flex flex-wrap gap-2 pt-1">
          {suggestions.map((tag) => (
            <li key={tag} className="max-w-full">
              <button
                type="button"
                aria-label={`Ajouter ${tag}`}
                onClick={() => add(tag)}
                className="flex min-h-10 max-w-full items-center gap-1.5 rounded-full border border-ink/20 px-3.5 text-sm hover:bg-ink/5 focus-visible:outline-2 focus-visible:outline-ochre"
              >
                <Plus aria-hidden className="size-4 shrink-0" /><span className="truncate">{tag}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Photos({ flag: { place_id, photos = [] } }: { flag: Flag }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const add = async (file: File) => {
    setBusy(true);
    setError(null);
    try {
      await addPhoto(place_id, file);
    } catch (reason) {
      console.error(reason);
      setError(reason instanceof Error ? reason.message : "La photo n'a pas pu être ajoutée.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <p className="text-sm text-ink/70">Mes photos</p>
      <div className="grid grid-cols-3 gap-2">
        {photos.map((id, index) => <OwnPhoto key={id} id={id} placeId={place_id} label={`Ma photo ${index + 1}`} />)}
        {photos.length < MAX_PHOTOS && (
          <button
            type="button"
            disabled={busy}
            onClick={() => input.current?.click()}
            className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-ink/35 text-[13px] text-ink/70 hover:bg-ink/5 focus-visible:outline-2 focus-visible:outline-ochre"
          >
            {busy ? <LoaderCircle aria-hidden className="size-5 animate-spin" /> : <Camera aria-hidden className="size-5" />}
            {busy ? 'Un instant' : 'Ajouter'}
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        aria-label="Ajouter une photo"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void add(file);
        }}
      />
      {error && <p role="alert" className="text-sm text-alert">{error}</p>}
    </div>
  );
}

/** Adresse temporaire de la photo. Indéfinie pendant la lecture, nulle si elle manque. */
function usePhotoUrl(id: string): string | null | undefined {
  const [url, setUrl] = useState<string | null>();
  useEffect(() => {
    let current: string | null = null;
    let active = true;
    readPhoto(id)
      .then((photo) => {
        if (!active) return;
        current = photo ? URL.createObjectURL(photo.blob) : null;
        setUrl(current);
      })
      .catch((error: unknown) => {
        console.error(error);
        if (active) setUrl(null);
      });
    return () => {
      active = false;
      if (current) URL.revokeObjectURL(current);
    };
  }, [id]);
  return url;
}

function OwnPhoto({ id, placeId, label }: { id: string; placeId: string; label: string }) {
  const url = usePhotoUrl(id);
  const [confirming, setConfirming] = useState(false);
  return (
    <Dialog.Root onOpenChange={() => setConfirming(false)}>
      <Dialog.Trigger aria-label={label} className="flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-ink/8 text-[13px] text-ink/65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ochre">
        {url ? <img src={url} alt="" className="size-full object-cover" /> : url === null && 'Introuvable'}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/85" />
        <Dialog.Content aria-describedby={undefined} className="fixed inset-0 z-50 flex flex-col gap-3 p-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1rem+env(safe-area-inset-bottom))] outline-none">
          <Dialog.Title className="sr-only">{label}</Dialog.Title>
          <div className="flex min-h-0 flex-1 items-center justify-center">{url ? <img src={url} alt={label} className="max-h-full max-w-full rounded-lg object-contain" /> : <p className="text-white">Cette photo n'est plus sur cet appareil.</p>}</div>
          <div className="mx-auto flex w-full max-w-md gap-2">
            {confirming ? (
              <>
                <Button className="flex-1" onClick={() => setConfirming(false)}>Garder</Button>
                <Button className="flex-1 border-alert text-alert" onClick={() => void removePhoto(placeId, id).catch(console.error)}>Supprimer la photo</Button>
              </>
            ) : (
              <>
                <Button className="flex-1" onClick={() => setConfirming(true)}><Trash2 aria-hidden />Supprimer</Button>
                <Dialog.Close asChild><Button className="flex-1">Fermer</Button></Dialog.Close>
              </>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
