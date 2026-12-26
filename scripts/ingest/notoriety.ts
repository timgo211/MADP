/** Notoriété des lieux du catalogue exporté : leur nombre de pages Wikimedia, puis mise à jour de places.json. */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { packPlace, unpackPlace, type PackedPlace } from '@atlas/shared';
import { readDetails } from '../lib/details.ts';
import { lines } from '../lib/lines.ts';
import { sitelinks, writeNormalized } from '../lib/normalized.ts';
import { withNotoriety } from '../lib/notoriety.ts';
import { ATLAS_DIR } from '../lib/paths.ts';
import { entityId, sparqlBatches } from '../lib/sparql.ts';
import { sitelinksQuery } from '../lib/wikidata-queries.ts';

const file = join(ATLAS_DIR, 'places.json');
const places = (JSON.parse(await readFile(file, 'utf8')) as PackedPlace[]).map((place) => unpackPlace(place));
const items = new Map([...(await readDetails())].flatMap(([id, { wikidata_id }]) => (wikidata_id ? [[id, wikidata_id] as const] : [])));

const ids = [...new Set(items.values())].sort();
const rows = (await sparqlBatches(ids, 800, sitelinksQuery, 'notoriete')).map((row) => ({ wikidata_id: entityId(row.item), sitelinks: Number(row.liens) }));
await writeNormalized('sitelinks', sitelinks, rows.sort((a, b) => (a.wikidata_id < b.wikidata_id ? -1 : 1)));
const ranked = withNotoriety(places, items, rows);
await writeFile(file, lines(ranked.map(packPlace)));
console.log(`[notoriete] ${rows.length} réponses pour ${ids.length} éléments Wikidata, ${ranked.filter(({ links }) => links).length} lieux sur ${places.length} ont au moins une page`);
