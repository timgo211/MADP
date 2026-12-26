import { fileURLToPath } from 'node:url';

const root = new URL('../../', import.meta.url);
export const RAW_DIR = fileURLToPath(new URL('data/raw/', root));
export const NORMALIZED_DIR = fileURLToPath(new URL('data/normalized/', root));
export const GEO_DIR = fileURLToPath(new URL('data/geo/', root));
export const ATLAS_DIR = fileURLToPath(new URL('data/atlas/', root));
export const ENV_FILE = fileURLToPath(new URL('.env', root));
export const REJECTS_FILE = fileURLToPath(new URL('data/rejects.json', root));
export const CORRECTIONS_FILE = fileURLToPath(new URL('data/manual/corrections.json', root));
export const PHOTOS_FILE = fileURLToPath(new URL('data/manual/photos.json', root));
export const POSITIONS_FILE = fileURLToPath(new URL('data/coord-corrections.json', root));
