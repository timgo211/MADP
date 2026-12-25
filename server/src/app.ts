import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { CATEGORY_CODES } from '@atlas/shared';
import { Hono } from 'hono';
import { compress } from 'hono/compress';
import { cors } from 'hono/cors';
import { etag } from 'hono/etag';
import { z } from 'zod';
import type { Db } from './db.ts';
import { getPlace, listDepartments, listPlaces, listRegions } from './places.ts';

const GEO_DIR = new URL('../../data/geo/', import.meta.url);
const GEO_LAYERS = ['departments', 'regions-current', 'regions-legacy', 'outside'] as const;

const list = z.string().transform((value) => value.split(',').filter(Boolean));
const placesQuery = z.object({
  bbox: list
    .pipe(z.array(z.string().transform(Number).pipe(z.number())).length(4))
    .refine(([, south = 0, , north = 0]) => south <= north, 'le sud doit précéder le nord')
    .transform((box) => box as [number, number, number, number])
    .optional(),
  categories: list.pipe(z.array(z.enum(CATEGORY_CODES))).optional(),
  region: z.string().optional(),
  dept: z.string().optional(),
  name_local: z.literal('1').optional(),
});

export interface AppOptions {
  /** Origines autorisées quand le site et l'API sont sur deux domaines. */
  corsOrigins?: string[];
}

export function createApp(db: Db, { corsOrigins = [] }: AppOptions = {}): Hono {
  const app = new Hono();
  app.use(compress());
  app.use(etag());
  if (corsOrigins.length > 0) app.use(cors({ origin: corsOrigins }));

  app.get('/places', (c) => {
    const query = placesQuery.safeParse(c.req.query());
    if (!query.success) return c.json({ error: z.prettifyError(query.error) }, 400);
    const { name_local, ...filter } = query.data;
    return c.json(listPlaces(db, { ...filter, localName: name_local === '1' }));
  });
  app.get('/places/:id', (c) => {
    const place = getPlace(db, c.req.param('id'));
    return place ? c.json(place) : c.json({ error: 'Lieu introuvable' }, 404);
  });
  app.get('/regions', (c) => c.json(listRegions(db)));
  app.get('/departments', (c) => c.json(listDepartments(db)));
  app.get('/geo/:file', async (c) => {
    const layer = GEO_LAYERS.find((name) => `${name}.geojson` === c.req.param('file'));
    if (!layer) return c.json({ error: 'Contour introuvable' }, 404);
    const body = await readFile(fileURLToPath(new URL(`${layer}.geojson`, GEO_DIR)), 'utf8');
    return c.body(body, 200, { 'Content-Type': 'application/geo+json', 'Cache-Control': 'public, max-age=86400' });
  });
  return app;
}
