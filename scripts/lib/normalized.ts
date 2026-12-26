import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { CATEGORY_CODES } from '@atlas/shared';
import { z } from 'zod';
import { NORMALIZED_DIR } from './paths.ts';

const lat = z.number().min(-90).max(90);
const lng = z.number().min(-180).max(180);
const wikidataId = z.string().regex(/^Q\d+$/);
const text = z.string().min(1);

/** Un lieu tel que sa source le décrit. */
export const normalizedPlace = z.object({
  source: text,
  source_id: text,
  name: text,
  alias: text.optional(),
  description: text.nullable(),
  categories: z.array(z.enum(CATEGORY_CODES)).min(1),
  lat: lat.nullable(),
  lng: lng.nullable(),
  /** Commune et département écrits dans la source, pour mémoire : la fusion les déduit des coordonnées. */
  commune: text.nullable(),
  dept: text.nullable(),
  wikidata_id: wikidataId.nullable(),
  url_official: z.url().nullable(),
  /** Châteaux de Mérimée : « inscrit MH en 1978 ». */
  protection: text.optional(),
  /** Pourquoi une notice de Mérimée ne donne pas de lieu. */
  excluded: z.enum(['notice_de_renvoi', 'detruit', 'non_protege', 'label_perdu']).optional(),
  unesco_year: z.number().int().min(1978).nullable(),
});
export type NormalizedPlace = z.infer<typeof normalizedPlace>;

/** Requête 6 : les monuments Mérimée à garder, du plus traduit au moins traduit. */
export const merimeeSelection = z.object({
  merimee_id: text,
  /** Nul pour une notice d'outre-mer absente de Wikidata. */
  wikidata_id: wikidataId.nullable(),
  sitelinks: z.number().int(),
});
export type MerimeeSelection = z.infer<typeof merimeeSelection>;

export const placeImage = z.object({
  url: z.url(),
  author: text,
  license: text,
  license_url: z.url().nullable(),
  page: z.url(),
});

/** Requêtes 5 et 7 et API Commons : ce que Wikidata sait d'un lieu retenu. */
export const wikidataDetails = z.object({
  wikidata_id: wikidataId,
  name: text.nullable(),
  description: text.nullable(),
  lat: lat.nullable(),
  lng: lng.nullable(),
  images: z.array(placeImage),
  url_official: z.url().nullable(),
  url_wikipedia: z.url().nullable(),
  local_names: z.array(z.object({ name: text, lang: text, origin: z.enum(['natif', 'officiel', 'surnom', 'libelle']) })),
});
export type WikidataDetails = z.infer<typeof wikidataDetails>;

export const wikipediaExtract = z.object({ wikidata_id: wikidataId, text });
export type WikipediaExtract = z.infer<typeof wikipediaExtract>;

export const sitelinks = z.object({ wikidata_id: wikidataId, sitelinks: z.number().int() });
export type Sitelinks = z.infer<typeof sitelinks>;

/** Contrôle puis écrit data/normalized/<file>.json, une ligne par entrée. */
export async function writeNormalized<T>(file: string, schema: z.ZodType<T>, rows: readonly T[]): Promise<void> {
  const checked = z.array(schema).parse(rows);
  await mkdir(NORMALIZED_DIR, { recursive: true });
  const lines = checked.map((row) => JSON.stringify(row)).join(',\n');
  await writeFile(join(NORMALIZED_DIR, `${file}.json`), `[\n${lines}\n]\n`);
}

export async function readNormalized<T>(file: string, schema: z.ZodType<T>): Promise<T[]> {
  return z.array(schema).parse(JSON.parse(await readFile(join(NORMALIZED_DIR, `${file}.json`), 'utf8')));
}

export const bySourceId = (a: NormalizedPlace, b: NormalizedPlace): number =>
  a.source_id < b.source_id ? -1 : a.source_id > b.source_id ? 1 : 0;
