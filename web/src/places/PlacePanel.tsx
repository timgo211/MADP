import { CATEGORIES, type CategoryCode, type PlaceImage } from '@atlas/shared';
import { Castle, ChevronDown, ExternalLink, Heart, ImageOff, X } from 'lucide-react';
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

/** Textes sous licence à créditer. Les autres sources sont citées en bas de la fiche. */
const TEXT_CREDITS: Readonly<Record<string, { label: string; url: string }>> = {
  wikipedia: { label: 'Texte de Wikipédia, CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/deed.fr' },
  unesco: { label: 'Texte : UNESCO, CC BY-SA 3.0 IGO', url: 'https://creativecommons.org/licenses/by-sa/3.0/igo/deed.fr' },
};
const LONG_DESCRIPTION = 320;

export function PlacePanel({ id }: { id: string }) {
  const summary = useAtlas((state) => state.places.find((item) => item.id === id));
  const { place, failed } = usePlace(summary);
  const { regions, departments } = useAtlas();
  const favorite = useFlags((state) => state.flags[id]?.is_favorite ?? false);
  const update = useFlags((state) => state.update);
  const select = useUi((state) => state.select);


  if (!summary) return null;
  const nameOf = (list: { code: string; name: string }[], code: string) => list.find((item) => item.code === code)?.name;
  const area = [...new Set([nameOf(departments, summary.dept), nameOf(regions, summary.region_current)])].filter(Boolean).join(', ');
  const image = place?.images[0];
  const [source] = place ? sourceLinks(place) : [];
  const link = place?.url_official ? { label: 'Site officiel', url: place.url_official } : source && { label: `Voir la source : ${source.label}`, url: source.url };

  return (
    <article key={id} className="pb-6">
      {image ? <Photo key={image.url} image={image} name={summary.name} category={summary.category} /> : place && <NoPhoto category={summary.category} text="Pas de photo libre de droits" />}
      <div className="space-y-5 px-5 pt-4">
        <header className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h2 className="font-serif text-2xl leading-tight text-balance">{summary.name}</h2>
            {place?.name_local && <p lang={place.name_local_lang ?? undefined} className="mt-1 font-serif text-lg text-ink/70 italic">{place.name_local}</p>}
            {summary?.alias && <p className="mt-1 text-sm text-ink/70">{summary.alias}</p>}
            <p className="mt-1.5 text-sm text-ink/70">{area}</p>
          </div>
          <Button variant="ghost" size="icon" aria-pressed={favorite} aria-label={favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'} onClick={() => void update(id, { is_favorite: !favorite })}>
            <Heart aria-hidden className={cn('size-5.5! text-ochre', favorite && 'fill-ochre')} />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Fermer la fiche" className="-mr-2" onClick={() => select(null)}>
            <X aria-hidden className="size-5!" />
          </Button>
        </header>

        <ul aria-label="Catégories" className="flex flex-wrap gap-2 text-[13px]">
          {summary.categories.map((category) => (
            <li key={category} className="flex min-h-7 items-center gap-1.5 rounded-full border border-ink/20 bg-white/35 px-2.5">
              <CategoryDot category={category} />
              {CATEGORIES[category].singular}
              {category === 'unesco' && place?.unesco_year && `, ${place.unesco_year}`}
            </li>
          ))}
        </ul>

        {failed && <p className="text-ink/70">La fiche n'a pas pu être chargée. Vérifie ta connexion, puis rouvre-la.</p>}
        {place?.description && <Description text={place.description} credit={TEXT_CREDITS[place.description_source ?? '']} />}

        <PersonalNotes placeId={id} />
        <ItineraryButton placeId={id} />

        {place && (
          <footer className="space-y-3 border-t border-ink/15 pt-4 text-sm">
            {link && (
              <Button asChild className="w-full">
                <a href={link.url} target="_blank" rel="noreferrer">{link.label}<ExternalLink aria-hidden /></a>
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

/** Même place que la photo, en plus bas : une absence assumée, pas une image cassée. */
function NoPhoto({ category, text }: { category: CategoryCode; text: string }) {
  const Icon = category === 'chateau' ? Castle : ImageOff;
  return (
    <div className="flex h-24 items-center justify-center gap-2 border-b border-ink/10 text-[13px] text-ink/60" style={{ background: `color-mix(in srgb, ${CATEGORIES[category].color} 14%, var(--color-paper))` }}>
      <Icon aria-hidden className={category === 'chateau' ? 'size-7' : 'size-4'} style={category === 'chateau' ? { color: CATEGORIES.chateau.color } : undefined} strokeWidth={1.5} />
      {text}
    </div>
  );
}

function Photo({ image, name, category }: { image: PlaceImage; name: string; category: CategoryCode }) {
  // Une photo plus petite que la vignette demandée n'a pas de vignette : on tente la petite, jamais l'original, trop lourd.
  const [attempt, setAttempt] = useState<'full' | 'small' | 'none'>('full');
  if (attempt === 'none') return <NoPhoto category={category} text="La photo n'a pas pu être chargée" />;
  return (
    <figure>
      <img
        src={thumbnail(image, attempt === 'small' ? 500 : 960)}
        srcSet={attempt === 'small' ? undefined : `${thumbnail(image, 500)} 500w, ${thumbnail(image, 960)} 960w`}
        sizes="(min-width: 900px) 400px, 100vw"
        alt={name}
        crossOrigin="anonymous"
        onError={() => setAttempt(attempt === 'full' ? 'small' : 'none')}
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

function Description({ text, credit }: { text: string; credit: { label: string; url: string } | undefined }) {
  const [open, setOpen] = useState(false);
  const long = text.length > LONG_DESCRIPTION;
  return (
    <div className="text-[15px] leading-relaxed">
      <p className={cn(long && !open && 'line-clamp-5')}>{text}</p>
      {long && (
        <Button size="sm" className="mt-2.5" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Réduire' : 'Lire la suite'}
          <ChevronDown aria-hidden className={cn('transition-transform', open && 'rotate-180')} />
        </Button>
      )}
      {credit && <p className="mt-1 text-xs text-ink/60"><a href={credit.url} target="_blank" rel="noreferrer" className="hover:underline">{credit.label}</a></p>}
    </div>
  );
}
