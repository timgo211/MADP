import type { CategoryCode } from './categories.ts';

export interface PlaceImage {
  /** Fichier original sur Wikimedia Commons */
  url: string;
  author: string;
  license: string;
  license_url: string | null;
  /** Page Commons de la photo */
  page: string;
}

/** Version légère, pour la carte et les listes. */
export interface PlaceSummary {
  id: string;
  name: string;
  category: CategoryCode;
  categories: CategoryCode[];
  lat: number;
  lng: number;
  dept: string;
  region_current: string;
  region_legacy: string;
  /** Nom en langue régionale, s'il est connu. */
  name_local: string | null;
  /** Autre nom français, plus proche du nom officiel que celui affiché. */
  alias: string | null;
  /** Déduite des coordonnées à l'export. Absente dans les collectivités, sans contours communaux. */
  commune?: string;
  /** Notoriété : nombre de pages Wikimedia sur ce lieu. Absente si Wikidata n'en connaît aucune. */
  links?: number;
}

export interface Place extends PlaceSummary {
  name_local_lang: string | null;
  description: string | null;
  /** Source du texte, à créditer : 'unesco', 'merimee', 'wikipedia', 'wikidata'… */
  description_source: string | null;
  source: string;
  source_id: string;
  wikidata_id: string | null;
  images: PlaceImage[];
  url_official: string | null;
  url_wikipedia: string | null;
  unesco_year: number | null;
  sources: { source: string; source_id: string }[];
}

/** Ce que la fiche ajoute à la version légère. */
export type PlaceDetails = Omit<Place, keyof PlaceSummary>;

export type RegionKind = 'current' | 'legacy' | 'collectivity';

export interface Region {
  code: string;
  name: string;
  kind: RegionKind;
  lat: number;
  lng: number;
  count: number;
}

export interface Department {
  code: string;
  name: string;
  region_current: string;
  region_legacy: string;
  lat: number;
  lng: number;
  count: number;
}
