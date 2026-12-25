/** Auteur et licence des photos, via l'API de Wikimedia Commons. */
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { PlaceImage } from '@atlas/shared';
import { creditOf } from './credits.ts';
import { cached, fetchText } from './http.ts';
import { RAW_DIR } from './paths.ts';
import { chunk, shortHash } from './sparql.ts';
import { htmlToText, safeUrl, truncate } from './text.ts';

const API = 'https://commons.wikimedia.org/w/api.php';
/** Maximum accepté par l'API en un appel. */
const BATCH = 50;

type Metadata = Record<string, { value: string } | undefined>;
interface CommonsPage {
  title: string;
  imageinfo?: { url: string; descriptionurl: string; extmetadata: Metadata }[];
}
interface CommonsResponse {
  query: { normalized?: { from: string; to: string }[]; pages: CommonsPage[] };
}

/** 'http://commons.wikimedia.org/wiki/Special:FilePath/A%20b.jpg' → 'A b.jpg' */
export const fileNameOf = (url: string): string =>
  decodeURIComponent(url.replace(/^.*Special:FilePath\//, '')).replace(/_/g, ' ');

export function toImage(page: CommonsPage): PlaceImage | null {
  const info = page.imageinfo?.[0];
  if (!info) return null;
  const { Artist, Attribution, Credit, LicenseShortName, LicenseUrl } = info.extmetadata;
  const author = [Attribution, Artist, Credit].map((field) => htmlToText(field?.value ?? '')).find(Boolean);
  const license = htmlToText(LicenseShortName?.value ?? '');
  if (!author || !license) return null;
  return {
    url: info.url.replace(/\?.*$/, ''),
    author: truncate(creditOf(author), 160),
    license,
    license_url: safeUrl(LicenseUrl?.value),
    page: info.descriptionurl,
  };
}

type Lookup = Map<string, PlaceImage | null>;

/** Range les réponses par nom de fichier, tel que demandé et tel que Commons le corrige. */
function addResponse(lookup: Lookup, text: string): void {
  const { query } = JSON.parse(text) as CommonsResponse;
  const requested = new Map(query.normalized?.map(({ from, to }) => [to, from]));
  for (const page of query.pages) {
    const image = toImage(page);
    for (const title of [page.title, requested.get(page.title) ?? page.title]) lookup.set(title.replace(/^File:/, ''), image);
  }
}

/** Photos déjà interrogées, même si la liste des lieux a changé depuis. */
async function readCache(): Promise<Lookup> {
  const lookup: Lookup = new Map();
  const directory = join(RAW_DIR, 'commons');
  if (!existsSync(directory)) return lookup;
  const files = (await readdir(directory)).filter((file) => file.endsWith('.json'));
  for (const file of files) addResponse(lookup, await readFile(join(directory, file), 'utf8'));
  return lookup;
}

const queryBatch = (titles: string): Promise<string> =>
  cached(`commons/${shortHash(titles)}.json`, () =>
    fetchText(API, {
      init: {
        method: 'POST',
        body: new URLSearchParams({
          action: 'query',
          prop: 'imageinfo',
          iiprop: 'url|extmetadata',
          iiextmetadatafilter: 'Artist|Attribution|Credit|LicenseShortName|LicenseUrl',
          format: 'json',
          formatversion: '2',
          titles,
        }),
      },
      attempts: 40, // l'API limite fortement les adresses partagées
      check: (body) => {
        if (!(JSON.parse(body) as Partial<CommonsResponse>).query) throw new Error(`Réponse Commons inattendue : ${body.slice(0, 200)}`);
      },
    }),
  );

/** Une photo sans auteur ou sans licence connue est écartée. */
export async function fetchImages(fileNames: readonly string[]): Promise<Map<string, PlaceImage>> {
  const lookup = await readCache();
  const missing = [...new Set(fileNames)].filter((name) => !lookup.has(name)).sort();
  const batches = chunk(missing, BATCH);
  for (const [index, batch] of batches.entries()) {
    addResponse(lookup, await queryBatch(batch.map((name) => `File:${name}`).join('|')));
    if ((index + 1) % 20 === 0) console.log(`[commons] ${index + 1}/${batches.length} lots`);
  }
  return new Map([...lookup].flatMap(([name, image]) => (image ? [[name, image]] : [])));
}
