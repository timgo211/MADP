import type { Db } from '@atlas/server/db';
import { CATEGORIES, CATEGORY_CODES, COLLECTIVITIES, regionsOf, type RegionKind } from '@atlas/shared';
import { anchorOf, type Areas } from './geo.ts';
import type { MergedPlace } from './merge.ts';

export interface AreaFiles {
  departments: Areas;
  current: Areas;
  legacy: Areas;
}

const kindOf = (code: string): RegionKind => (code.startsWith('C-') ? 'collectivity' : code.startsWith('L-') ? 'legacy' : 'current');

export function storeReferences(db: Db, areas: AreaFiles): void {
  const region = db.prepare(`INSERT INTO regions (code, name, kind, lat, lng) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (code) DO UPDATE SET name = excluded.name, kind = excluded.kind, lat = excluded.lat, lng = excluded.lng`);
  const department = db.prepare(`INSERT INTO departments (code, name, region_current, region_legacy, lat, lng) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT (code) DO UPDATE SET name = excluded.name, region_current = excluded.region_current,
      region_legacy = excluded.region_legacy, lat = excluded.lat, lng = excluded.lng`);
  const category = db.prepare(`INSERT INTO categories (code, label, priority) VALUES (?, ?, ?)
    ON CONFLICT (code) DO UPDATE SET label = excluded.label, priority = excluded.priority`);
  db.transaction(() => {
    for (const area of [...areas.current.features, ...areas.legacy.features]) {
      const { lat, lng } = anchorOf(area);
      region.run(area.properties.code, area.properties.name, kindOf(area.properties.code), lat, lng);
    }
    for (const area of areas.departments.features) {
      const { code, name } = area.properties;
      const { lat, lng } = anchorOf(area);
      const { region_current, region_legacy } = regionsOf(code);
      department.run(code, COLLECTIVITIES[code]?.name ?? name, region_current, region_legacy, lat, lng);
    }
    CATEGORY_CODES.forEach((code, priority) => category.run(code, CATEGORIES[code].label, priority));
  })();
}

export interface StoreResult {
  created: number;
  updated: number;
  unchanged: number;
  removed: number;
  /** Lieux disparus des sources, gardés car l'utilisateur les a marqués ou mis dans un itinéraire. */
  kept: number;
}

const COLUMNS = [
  'name', 'name_local', 'name_local_lang', 'alias', 'description', 'description_source', 'category', 'lat', 'lng', 'dept', 'region_current', 'region_legacy',
  'source', 'source_id', 'wikidata_id', 'images', 'url_official', 'url_wikipedia', 'unesco_year',
] as const;
type PlaceRow = Record<(typeof COLUMNS)[number], string | number | null>;

const toRow = (place: MergedPlace): PlaceRow => ({ ...place, images: JSON.stringify(place.images) });
const fingerprint = (row: PlaceRow, categories: readonly string[]): string =>
  JSON.stringify([COLUMNS.map((column) => row[column]), categories.toSorted()]);

/** Met la base à l'image des lieux fusionnés, sans changer l'identifiant d'un lieu déjà connu. */
export function storePlaces(db: Db, places: readonly MergedPlace[], now = new Date().toISOString()): StoreResult {
  const result: StoreResult = { created: 0, updated: 0, unchanged: 0, removed: 0, kept: 0 };
  db.transaction(() => {
    const owners = new Map(
      (db.prepare('SELECT source, source_id, place_id FROM place_sources').all() as { source: string; source_id: string; place_id: string }[]).map(
        (row) => [`${row.source}:${row.source_id}`, row.place_id],
      ),
    );
    const categories = Map.groupBy(
      db.prepare('SELECT place_id, category FROM place_categories').all() as { place_id: string; category: string }[],
      (row) => row.place_id,
    );
    const before = new Map(
      (db.prepare('SELECT * FROM places').all() as (PlaceRow & { id: string; updated_at: string })[]).map((row) => [
        row.id,
        { updatedAt: row.updated_at, print: fingerprint(row, (categories.get(row.id) ?? []).map((c) => c.category)) },
      ]),
    );

    const taken = new Set<string>();
    const absorbed: { from: string; to: string }[] = [];
    const incoming = places.map((place) => {
      const known = [...new Set(place.sources.flatMap(({ source, source_id }) => owners.get(`${source}:${source_id}`) ?? []))];
      const fresh = place.wikidata_id ?? `${place.source}-${place.source_id}`;
      const id = [...known, fresh, `${place.source}-${place.source_id}`].find((candidate) => !taken.has(candidate));
      if (!id) throw new Error(`Identifiant déjà pris : ${fresh}`);
      taken.add(id);
      absorbed.push(...known.filter((other) => other !== id).map((other) => ({ from: other, to: id })));
      return { id, place };
    });

    // Libère les clés uniques avant d'écrire : deux lieux peuvent échanger leur notice.
    db.exec('DELETE FROM place_sources; DELETE FROM place_categories');
    const release = db.prepare(`UPDATE places SET wikidata_id = NULL, source_id = 'tmp:' || id WHERE id = ?`);
    for (const { id } of incoming) if (before.has(id)) release.run(id);

    const upsert = db.prepare(`INSERT INTO places (id, ${COLUMNS.join(', ')}, updated_at)
      VALUES (@id, ${COLUMNS.map((column) => `@${column}`).join(', ')}, @updated_at)
      ON CONFLICT (id) DO UPDATE SET ${[...COLUMNS, 'updated_at'].map((column) => `${column} = excluded.${column}`).join(', ')}`);
    const addCategory = db.prepare('INSERT INTO place_categories (place_id, category) VALUES (?, ?)');
    const addSource = db.prepare('INSERT INTO place_sources (source, source_id, place_id) VALUES (?, ?, ?)');

    const stale = [...before.keys()].filter((id) => !taken.has(id));
    const wikidataOwner = db.prepare('UPDATE places SET wikidata_id = NULL WHERE wikidata_id = ? AND id <> ?');
    for (const { id, place } of incoming) {
      const row = toRow(place);
      const old = before.get(id);
      const same = old?.print === fingerprint(row, place.categories);
      if (!old) result.created++;
      else if (same) result.unchanged++;
      else result.updated++;
      if (place.wikidata_id) wikidataOwner.run(place.wikidata_id, id);
      upsert.run({ ...Object.fromEntries(COLUMNS.map((column) => [column, row[column]])), id, updated_at: old && same ? old.updatedAt : now });
      for (const category of place.categories) addCategory.run(id, category);
      for (const { source, source_id } of place.sources) addSource.run(source, source_id, id);
    }

    // Un lieu absorbé par un autre lui transmet les notes et les étapes de l'utilisateur.
    const moveFlags = db.prepare('UPDATE OR IGNORE user_flags SET place_id = @to WHERE place_id = @from');
    const moveStops = db.prepare('UPDATE itinerary_stops SET place_id = @to WHERE place_id = @from');
    for (const move of absorbed) {
      if (taken.has(move.from)) continue;
      moveFlags.run(move);
      moveStops.run(move);
    }
    const inUse = db.prepare(`SELECT EXISTS (SELECT 1 FROM user_flags WHERE place_id = @id)
      OR EXISTS (SELECT 1 FROM itinerary_stops WHERE place_id = @id)`).pluck();
    const remove = db.prepare('DELETE FROM places WHERE id = ?');
    for (const id of stale) {
      if (inUse.get({ id })) {
        for (const { category } of categories.get(id) ?? []) addCategory.run(id, category);
        result.kept++;
      } else {
        remove.run(id);
        result.removed++;
      }
    }
  })();
  return result;
}
