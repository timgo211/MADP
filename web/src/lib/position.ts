import type { Coordinates } from '../itineraries/types.ts';

/** Position de l'appareil. Le navigateur demande l'autorisation au premier appel. */
export function currentPosition(): Promise<Coordinates> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('Géolocalisation absente'));
    navigator.geolocation.getCurrentPosition(({ coords }) => resolve([coords.longitude, coords.latitude]), reject, { timeout: 10_000, maximumAge: 60_000 });
  });
}
