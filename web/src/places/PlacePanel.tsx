import { CATEGORIES } from '@atlas/shared';
import { ExternalLink, Heart, X } from 'lucide-react';
import { useState } from 'react';
import { ItineraryButton } from '../itineraries/ItineraryButton.tsx';
import { cn } from '../lib/cn.ts';
import { useAtlas } from '../store/atlas.ts';
import { useFlags } from '../store/flags.ts';
import { useUi } from '../store/ui.ts';
import { Button } from '../ui/button.tsx';
import { CategoryDot } from './CategoryDot.tsx';
import { sourceLinks, thumbnail } from './links.ts';
import { PersonalNotes } from './PersonalNotes.tsx';
import { usePlace } from './usePlace.ts';
import { useWikipediaExtract } from './useWikipediaExtract.ts';

/** En dessous, la description vient de Wikidata et tient en quelques mots. */
const SHORT_DESCRIPTION = 160;
const LONG_DESCRIPTION = 320;

export function PlacePanel({ id }: { id: string }) {
  const { place, failed } = usePlace(id);
  const summary = useAtlas((state) => state.places.find((item) => item.id === id));
  const { regions, departments } = useAtlas();
  const favorite = useFlags((state) => state.flags[id]?.is_favorite ?? false);
  const update = useFlags((state) => state.update);
  const select = useUi((state) => state.select);

  const isShort = (place?.description?.length ?? 0) < SHORT_DESCRIPTION;
  const extract = useWikipediaExtract(place && isShort ? place.url_wikipedia : null);

  if (!summary) return null;
  const nameOf = (list: { code: string; name: string }[], code: string) => list.find((item) => item.code === code)?.name;
  const area = [...new Set([nameOf(departments, summary.dept), nameOf(regions, summary.region_current)])].filter(Boolean).join(', ');
  const image = place?.images[0];
  const description = extract ?? place?.description;

  return (
    <article key={id} className="pb-6">
      {image && <Photo key={image.url} image={image} name={summary.name} />}
      <div className="space-y-5 px-5 pt-4">
        <header className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h2 className="font-serif text-2xl leading-tight text-balance">{summary.name}</h2>
            {place?.name_local && <p lang={place.name_local_lang ?? undefined} className="mt-1 font-serif text-lg text-ink/70 italic">{place.name_local}</p>}
            <p className="mt-1.5 text-sm text-ink/70">{area}</p>
          </div>
          <Button variant="ghost" size="icon" aria-pressed={favorite} aria-label={favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'} onClick={() => void update(id, { is_favorite: !favorite })}>
            <Heart aria-hidden className={cn('size-5.5! text-ochre', favorite && 'fill-ochre')} />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Fermer la fiche" className="-mr-2" onClick={() => select(null)}>
            <X aria-hidden className="size-5!" />
          </Button>
        </header>

        <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
          {summary.categories.map((category) => (
            <li key={category} className="flex items-center gap-1.5">
              <CategoryDot category={category} />
              {CATEGORIES[category].label}
              {category === 'unesco' && place?.unesco_year && `, ${place.unesco_year}`}
            </li>
          ))}
        </ul>

        {failed && <p className="text-ink/70">Cette fiche n'a pas encore été consultée. Reconnecte-toi pour la charger.</p>}
        {description && <Description key={description} text={description} fromWikipedia={extract !== null} />}

        <PersonalNotes placeId={id} />
        <ItineraryButton placeId={id} />

        {place && (
          <footer className="space-y-3 border-t border-ink/15 pt-4 text-sm">
            {place.url_official && (
              <Button asChild className="w-full">
                <a href={place.url_official} target="_blank" rel="noreferrer">Site officiel<ExternalLink aria-hidden /></a>
              </Button>
            )}
            <p className="text-ink/70">
              Sources :{' '}
              {[...sourceLinks(place), ...(place.url_wikipedia ? [{ label: 'Wikipédia', url: place.url_wikipedia }] : [])].map(({ label, url }, index) => (
                <span key={url}>
                  {index > 0 && ', '}
                  <a href={url} target="_blank" rel="noreferrer" className="underline decoration-ochre underline-offset-3">{label}</a>
                </span>
              ))}
            </p>
          </footer>
        )}
      </div>
    </article>
  );
}

function Photo({ image, name }: { image: Parameters<typeof thumbnail>[0]; name: string }) {
  // Une photo plus petite que la vignette demandée n'a pas de vignette : on prend l'original.
  const [attempt, setAttempt] = useState<'thumbnail' | 'original' | 'none'>('thumbnail');
  if (attempt === 'none') return null;
  return (
    <figure>
      <img
        src={attempt === 'original' ? image.url : thumbnail(image, 960)}
        srcSet={attempt === 'original' ? undefined : `${thumbnail(image, 500)} 500w, ${thumbnail(image, 960)} 960w`}
        sizes="(min-width: 900px) 400px, 100vw"
        alt={name}
        crossOrigin="anonymous"
        onError={() => setAttempt(attempt === 'thumbnail' ? 'original' : 'none')}
        className="h-52 w-full bg-ink/10 object-cover"
      />
      <figcaption className="truncate px-5 pt-1.5 text-xs text-ink/60">
        <a href={image.page} target="_blank" rel="noreferrer" className="hover:underline">{image.author}</a>
        {', '}
        {image.license_url ? <a href={image.license_url} target="_blank" rel="noreferrer" className="hover:underline">{image.license}</a> : image.license}
      </figcaption>
    </figure>
  );
}

function Description({ text, fromWikipedia }: { text: string; fromWikipedia: boolean }) {
  const [open, setOpen] = useState(false);
  const long = text.length > LONG_DESCRIPTION;
  return (
    <div className="text-[15px] leading-relaxed">
      <p className={cn(long && !open && 'line-clamp-5')}>{text}</p>
      {long && (
        <button type="button" onClick={() => setOpen(!open)} className="mt-1 min-h-9 text-sm font-medium underline decoration-ochre underline-offset-3">
          {open ? 'Réduire' : 'Lire la suite'}
        </button>
      )}
      {fromWikipedia && <p className="mt-1 text-xs text-ink/60">Texte de Wikipédia, CC BY-SA 4.0</p>}
    </div>
  );
}
