import { existsSync } from 'node:fs';
import { relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { createApp } from './app.ts';
import { openDb } from './db.ts';

const port = Number(process.env.PORT ?? 8787);
const corsOrigins = (process.env.CORS_ORIGINS ?? '').split(',').filter(Boolean);
const app = createApp(openDb(), { corsOrigins });

// En production, le même serveur livre aussi l'application compilée.
const webDist = fileURLToPath(new URL('../../web/dist', import.meta.url));
if (existsSync(webDist)) app.use('*', serveStatic({ root: relative(process.cwd(), webDist) }));

serve({ fetch: app.fetch, port }, () => console.log(`Atlas : port ${port}`));
