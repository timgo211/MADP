/**
 * Villes et Pays d'art et d'histoire, d'après les catégories de Wikipédia :
 * aucune liste nationale ouverte n'est publiée, et Wikidata n'en connaît qu'une dizaine.
 */
import { ImportLog } from '../lib/log.ts';
import { bySourceId, normalizedPlace, writeNormalized } from '../lib/normalized.ts';
import { articlesIn, placesFromArticles } from '../lib/wikipedia.ts';

const log = new ImportLog('art_et_histoire');
const articles = await articlesIn(["Catégorie:Ville d'art et d'histoire", "Catégorie:Pays d'art et d'histoire"], true);
const places = await placesFromArticles('art_et_histoire', 'art_et_histoire', articles, log);
await writeNormalized('art_et_histoire', normalizedPlace, places.sort(bySourceId));
console.log(String(log));
