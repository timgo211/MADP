import { ChevronDown, Navigation } from 'lucide-react';
import { DropdownMenu } from 'radix-ui';
import { useSettings } from '../settings/store.ts';
import { Button } from '../ui/button.tsx';
import { APP_NAMES, appsFor, openDirections, platformOf } from './directions.ts';

/** Au premier appui, le menu demande l'application. Ensuite, le bouton ouvre directement celle choisie. */
export function DirectionsButton({ lat, lng }: { lat: number; lng: number }) {
  const { settings, change } = useSettings();
  const platform = platformOf(navigator);
  const apps = appsFor(platform);
  const chosen = settings.gps && apps.includes(settings.gps) ? settings.gps : null;
  return (
    <DropdownMenu.Root modal={false}>
      <div className="flex gap-2">
        {chosen ? (
          <>
            <Button variant="primary" className="flex-1" onClick={() => openDirections(chosen, platform, { lat, lng })}>
              <Navigation aria-hidden />
              Y aller avec {APP_NAMES[chosen]}
            </Button>
            <DropdownMenu.Trigger asChild>
              <Button size="icon" aria-label="Changer d'application"><ChevronDown aria-hidden /></Button>
            </DropdownMenu.Trigger>
          </>
        ) : (
          <DropdownMenu.Trigger asChild>
            <Button variant="primary" className="flex-1"><Navigation aria-hidden />Y aller<ChevronDown aria-hidden /></Button>
          </DropdownMenu.Trigger>
        )}
      </div>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={6} className="z-50 min-w-52 rounded-2xl border border-ink/20 bg-paper p-1.5 text-ink shadow-xl">
          <DropdownMenu.Label className="px-3 py-1.5 text-[13px] text-ink/60">Ouvrir dans</DropdownMenu.Label>
          {apps.map((app) => (
            <DropdownMenu.Item
              key={app}
              onSelect={() => {
                change({ gps: app });
                openDirections(app, platform, { lat, lng });
              }}
              className="flex min-h-11 cursor-pointer items-center rounded-xl px-3 text-[15px] outline-none data-highlighted:bg-ink/8"
            >
              {APP_NAMES[app]}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
