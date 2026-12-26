-- Schéma de l'atlas. Types simples et dates ISO en texte pour faciliter un passage à Postgres.

CREATE TABLE IF NOT EXISTS regions (
  code   TEXT PRIMARY KEY,              -- 'R-53' (actuelle), 'L-53' (ancienne), 'C-988' (collectivité)
  name   TEXT NOT NULL,
  kind   TEXT NOT NULL CHECK (kind IN ('current', 'legacy', 'collectivity')),
  lat    REAL NOT NULL,                 -- point d'ancrage de la bulle de regroupement
  lng    REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS departments (
  code            TEXT PRIMARY KEY,
  name            TEXT NOT NULL,
  region_current  TEXT NOT NULL REFERENCES regions(code),
  region_legacy   TEXT NOT NULL REFERENCES regions(code),
  lat             REAL NOT NULL,
  lng             REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
  code     TEXT PRIMARY KEY,
  label    TEXT NOT NULL,
  priority INTEGER NOT NULL             -- choisit la catégorie principale lors de la fusion
);

CREATE TABLE IF NOT EXISTS places (
  id              TEXT PRIMARY KEY,     -- stable d'un import à l'autre
  name            TEXT NOT NULL,
  name_local      TEXT,
  name_local_lang TEXT,
  alias           TEXT,
  description     TEXT,
  description_source TEXT,
  category        TEXT NOT NULL REFERENCES categories(code),
  lat             REAL NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lng             REAL NOT NULL CHECK (lng BETWEEN -180 AND 180),
  dept            TEXT NOT NULL REFERENCES departments(code),
  region_current  TEXT NOT NULL REFERENCES regions(code),
  region_legacy   TEXT NOT NULL REFERENCES regions(code),
  source          TEXT NOT NULL,
  source_id       TEXT NOT NULL,
  wikidata_id     TEXT UNIQUE,
  images          TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(images)),  -- [{url, author, license, license_url, page}]
  url_official    TEXT,
  url_wikipedia   TEXT,
  unesco_year     INTEGER,
  updated_at      TEXT NOT NULL,
  UNIQUE (source, source_id)
);
CREATE INDEX IF NOT EXISTS places_geo    ON places (lat, lng);
CREATE INDEX IF NOT EXISTS places_dept   ON places (dept);
CREATE INDEX IF NOT EXISTS places_region ON places (region_current);
CREATE INDEX IF NOT EXISTS places_legacy ON places (region_legacy);

CREATE TABLE IF NOT EXISTS place_categories (
  place_id TEXT NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  category TEXT NOT NULL REFERENCES categories(code),
  PRIMARY KEY (place_id, category)
);
CREATE INDEX IF NOT EXISTS place_categories_cat ON place_categories (category);

CREATE TABLE IF NOT EXISTS place_sources (
  source    TEXT NOT NULL,
  source_id TEXT NOT NULL,
  place_id  TEXT NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  PRIMARY KEY (source, source_id)
);
CREATE INDEX IF NOT EXISTS place_sources_place ON place_sources (place_id);

CREATE TABLE IF NOT EXISTS user_flags (
  user_id     TEXT NOT NULL DEFAULT 'local',
  place_id    TEXT NOT NULL REFERENCES places(id) ON DELETE RESTRICT,
  status      TEXT CHECK (status IN ('visited', 'to_visit')),
  is_favorite INTEGER NOT NULL DEFAULT 0 CHECK (is_favorite IN (0, 1)),
  rating      INTEGER CHECK (rating BETWEEN 1 AND 5),
  note        TEXT,
  updated_at  TEXT NOT NULL,
  added_at    TEXT,                     -- première annotation, inconnue pour les plus anciennes
  PRIMARY KEY (user_id, place_id)
);

CREATE TABLE IF NOT EXISTS itineraries (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL DEFAULT 'local',
  name        TEXT NOT NULL,
  planned_on  TEXT,
  distance_m  INTEGER,
  duration_s  INTEGER,
  geometry    TEXT CHECK (geometry IS NULL OR json_valid(geometry)),
  routing     TEXT NOT NULL DEFAULT 'straight' CHECK (routing IN ('straight', 'osrm')),
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS itinerary_stops (
  itinerary_id TEXT NOT NULL REFERENCES itineraries(id) ON DELETE CASCADE,
  position     INTEGER NOT NULL,
  place_id     TEXT NOT NULL REFERENCES places(id) ON DELETE RESTRICT,
  PRIMARY KEY (itinerary_id, position)
);
