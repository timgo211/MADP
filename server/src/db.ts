import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';

export type Db = Database.Database;

export const DEFAULT_DB_PATH =
  process.env.ATLAS_DB ?? fileURLToPath(new URL('../../data/atlas.sqlite', import.meta.url));

/** Ouvre la base et crée les tables manquantes. */
export function openDb(path: string = DEFAULT_DB_PATH): Db {
  const db = new Database(path);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  // Base créée avant l'ajout de ces colonnes.
  const columns = db.pragma('table_info(places)') as { name: string }[];
  for (const column of ['description_source', 'alias']) {
    if (!columns.some(({ name }) => name === column)) db.exec(`ALTER TABLE places ADD COLUMN ${column} TEXT`);
  }
  return db;
}
