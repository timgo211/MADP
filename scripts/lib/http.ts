import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { RAW_DIR } from './paths.ts';

const USER_AGENT = process.env.ATLAS_USER_AGENT ?? 'mon-atlas-des-pepites/0.1 (open data ingestion)';
/** `--refresh` ignore les fichiers déjà téléchargés. */
const REFRESH = process.argv.includes('--refresh');

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly retryAfter: number,
    url: string,
  ) {
    super(`HTTP ${status} pour ${url}`);
  }
}

interface FetchOptions {
  init?: RequestInit;
  attempts?: number;
  timeoutMs?: number;
  /** Lève une erreur si la réponse est incomplète : l'appel est alors réessayé. */
  check?: (body: string) => void;
}

/** Télécharge un texte, en réessayant sur les erreurs passagères (429, 5xx, délai dépassé). */
export async function fetchText(url: string, options: FetchOptions = {}): Promise<string> {
  const { init = {}, attempts = 6, timeoutMs = 120_000, check } = options;
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, {
        ...init,
        headers: { 'User-Agent': USER_AGENT, ...init.headers },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) {
        await response.body?.cancel();
        throw new HttpError(response.status, Number(response.headers.get('retry-after')) || 0, url);
      }
      const body = await response.text();
      check?.(body);
      return body;
    } catch (error) {
      const http = error instanceof HttpError ? error : null;
      const permanent = http !== null && http.status < 500 && http.status !== 429;
      if (permanent || attempt >= attempts) throw error;
      const seconds = http?.retryAfter ? Math.min(http.retryAfter + 1, 90) : Math.min(2 ** attempt, 30);
      await sleep(seconds * 1000);
    }
  }
}

/** Renvoie data/raw/<file>, ou l'y télécharge. */
export async function cached(file: string, load: () => Promise<string>): Promise<string> {
  const path = join(RAW_DIR, file);
  if (!REFRESH && existsSync(path)) return readFile(path, 'utf8');
  const text = await load();
  await mkdir(dirname(path), { recursive: true });
  await writeFile(`${path}.tmp`, text);
  await rename(`${path}.tmp`, path);
  return text;
}
