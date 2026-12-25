/** Mêmes champs que les tables itineraries et itinerary_stops du serveur. */
export interface Itinerary {
  id: string;
  name: string;
  planned_on: string | null;
  /** Lieux, dans l'ordre de visite. */
  stops: string[];
  distance_m: number | null;
  duration_s: number | null;
  geometry: Coordinates[] | null;
  /** straight : ligne droite entre les étapes ; osrm : tracé par la route. */
  routing: 'straight' | 'osrm';
  created_at: string;
  updated_at: string;
}

export type Coordinates = [lng: number, lat: number];

export type Route = Pick<Itinerary, 'distance_m' | 'duration_s' | 'geometry' | 'routing'>;
