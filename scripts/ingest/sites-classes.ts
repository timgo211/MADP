/**
 * Sites classés ou inscrits (loi de 1930), d'après les catégories de Wikipédia, une par département :
 * les listes officielles sont dispersées entre les directions régionales, sans fichier national.
 */
import { ImportLog } from '../lib/log.ts';
import { bySourceId, normalizedPlace, writeNormalized } from '../lib/normalized.ts';
import { articlesIn, categoriesByPrefix, placesFromArticles } from '../lib/wikipedia.ts';

const log = new ImportLog('sites_classes');
const categories = await categoriesByPrefix('Site classé ou inscrit');
const places = await placesFromArticles('sites_classes', 'site_classe', await articlesIn(categories), log);
await writeNormalized('sites_classes', normalizedPlace, places.sort(bySourceId));
console.log(`[sites_classes] ${categories.length} catégories parcourues`);
console.log(String(log));
