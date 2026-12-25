import { fileURLToPath } from 'node:url';

const root = new URL('../../', import.meta.url);
export const RAW_DIR = fileURLToPath(new URL('data/raw/', root));
export const NORMALIZED_DIR = fileURLToPath(new URL('data/normalized/', root));
export const GEO_DIR = fileURLToPath(new URL('data/geo/', root));
export const REJECTS_FILE = fileURLToPath(new URL('data/rejects.json', root));
