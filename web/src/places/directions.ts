import type { GpsApp } from '../settings/store.ts';

export type Platform = 'ios' | 'android' | 'desktop';
type Point = { lat: number; lng: number };

export function platformOf({ userAgent, maxTouchPoints }: { userAgent: string; maxTouchPoints: number }): Platform {
  if (/android/i.test(userAgent)) return 'android';
  // Un iPad se présente comme un Mac, mais avec un écran tactile.
  if (/iphone|ipad|ipod/i.test(userAgent) || (/macintosh/i.test(userAgent) && maxTouchPoints > 1)) return 'ios';
  return 'desktop';
}

export const APP_NAMES: Readonly<Record<GpsApp, string>> = { plans: 'Plans', google: 'Google Maps', waze: 'Waze' };

/** La première application est celle du téléphone. Une page web ne peut pas savoir lesquelles sont installées. */
export const appsFor = (platform: Platform): readonly GpsApp[] => (platform === 'ios' ? ['plans', 'google', 'waze'] : ['google', 'waze']);

export function directionsUrl(app: GpsApp, platform: Platform, { lat, lng }: Point): string {
  const point = `${lat},${lng}`;
  if (app === 'plans') return `maps://?daddr=${point}`;
  if (app === 'waze') return platform === 'desktop' ? `https://www.waze.com/ul?ll=${point}&navigate=yes` : `waze://?ll=${point}&navigate=yes`;
  return platform === 'android' ? `geo:${point}?q=${point}` : `https://www.google.com/maps/dir/?api=1&destination=${point}`;
}

const WAZE_DELAY = 1500;

/** Ouvre le guidage. Si Waze ne prend pas la main, l'application de cartes du téléphone le remplace. */
export function openDirections(app: GpsApp, platform: Platform, point: Point): void {
  const url = directionsUrl(app, platform, point);
  if (url.startsWith('https:')) {
    window.open(url, '_blank', 'noreferrer');
    return;
  }
  window.location.href = url;
  const [fallback] = appsFor(platform);
  if (app !== 'waze' || !fallback) return;
  const timer = setTimeout(() => {
    document.removeEventListener('visibilitychange', cancel);
    if (document.visibilityState === 'visible') window.location.href = directionsUrl(fallback, platform, point);
  }, WAZE_DELAY);
  const cancel = () => clearTimeout(timer);
  document.addEventListener('visibilitychange', cancel, { once: true });
}
