import type { CategoryCode, Department, Place, PlaceImage, PlaceSummary, Region } from '@atlas/shared';
import type { Db } from './db.ts';

export interface PlaceFilter {
  bbox?: readonly [west: number, south: number, east: number, north: number] | undefined;
  categories?: readonly CategoryCode[] | undefined;
  region?: string | undefined;
  dept?: string | undefined;
  /** Vrai : seulement les lieux ayant un nom en langue régionale. */
  localName?: boolean | undefined;
}

type SummaryRow = Omit<PlaceSummary, 'categories'> & { categories: string };
type PlaceRow = SummaryRow & Omit<Place, keyof PlaceSummary | 'images' | 'sources'> & { images: string };

const CATEGORIES = `(SELECT group_concat(category) FROM (
  SELECT category FROM place_categories WHERE place_id = p.id ORDER BY category)) AS categories`;
const SUMMARY = `p.id, p.name, p.category, ${CATEGORIES}, p.lat, p.lng, p.dept, p.region_current, p.region_legacy, p.name_local, p.alias`;

const splitCategories = (value: string): CategoryCode[] => value.split(',') as CategoryCode[];

export function listPlaces(db: Db, filter: PlaceFilter): PlaceSummary[] {
  const where: string[] = [];
  const params: (string | number)[] = [];
  if (filter.bbox) {
    const [west, south, east, north] = filter.bbox;
    where.push('p.lat BETWEEN ? AND ?');
    params.push(south, north);
    // Une vue du Pacifique peut franchir l'antiméridien : l'ouest est alors plus grand que l'est.
    where.push(west <= east ? 'p.lng BETWEEN ? AND ?' : '(p.lng >= ? OR p.lng <= ?)');
    params.push(west, east);
  }
  if (filter.categories?.length) {
    const marks = filter.categories.map(() => '?').join(', ');
    where.push(`EXISTS (SELECT 1 FROM place_categories c WHERE c.place_id = p.id AND c.category IN (${marks}))`);
    params.push(...filter.categories);
  }
  if (filter.region) {
    where.push('(p.region_current = ? OR p.region_legacy = ?)');
    params.push(filter.region, filter.region);
  }
  if (filter.dept) {
    where.push('p.dept = ?');
    params.push(filter.dept);
  }
  if (filter.localName) where.push('p.name_local IS NOT NULL');
  const rows = db
    .prepare(`SELECT ${SUMMARY} FROM places p ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY p.id`)
    .all(...params) as SummaryRow[];
  return rows.map((row) => ({ ...row, categories: splitCategories(row.categories) }));
}

export function getPlace(db: Db, id: string): Place | null {
  const row = db
    .prepare(
      `SELECT ${SUMMARY}, p.name_local_lang, p.description, p.description_source, p.source, p.source_id, p.wikidata_id,
        p.images, p.url_official, p.url_wikipedia, p.unesco_year FROM places p WHERE p.id = ?`,
    )
    .get(id) as PlaceRow | undefined;
  if (!row) return null;
  const sources = db
    .prepare('SELECT source, source_id FROM place_sources WHERE place_id = ? ORDER BY source, source_id')
    .all(id) as Place['sources'];
  return { ...row, categories: splitCategories(row.categories), images: JSON.parse(row.images) as PlaceImage[], sources };
}

export const listRegions = (db: Db): Region[] =>
  db
    .prepare(
      `SELECT r.*, (SELECT count(*) FROM places p
        WHERE CASE r.kind WHEN 'legacy' THEN p.region_legacy ELSE p.region_current END = r.code) AS count
       FROM regions r ORDER BY r.kind, r.name`,
    )
    .all() as Region[];

export const listDepartments = (db: Db): Department[] =>
  db
    .prepare('SELECT d.*, (SELECT count(*) FROM places p WHERE p.dept = d.code) AS count FROM departments d ORDER BY d.code')
    .all() as Department[];
