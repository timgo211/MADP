/**
 * Wikidata, en trois fichiers :
 * - wikidata.json : lieux de légende, de mémoire, de gastronomie et de nature (requêtes 1 à 4) ;
 * - merimee-selection.json : monuments historiques à garder (requête 6) ;
 * - wikidata-details.json : noms régionaux, descriptions et photos des lieux retenus (requêtes 5 et 7, Commons).
 */
import type { CategoryCode } from '@atlas/shared';
import { fetchImages, fileNameOf } from '../lib/commons.ts';
import { ImportLog } from '../lib/log.ts';
import {
  bySourceId,
  merimeeSelection,
  normalizedPlace,
  readNormalized,
  wikidataDetails,
  writeNormalized,
  type MerimeeSelection,
  type NormalizedPlace,
  type WikidataDetails,
} from '../lib/normalized.ts';
import { classifyOverseas, overseasSummary, SURVEYED, type OverseasTypes } from '../lib/overseas.ts';
import { chunk, entityId, sparql, sparqlBatches, type Row } from '../lib/sparql.ts';
import { capitalize, parseNumber, safeUrl } from '../lib/text.ts';
import {
  castlesAmongQuery,
  categoryQuery,
  detailsQuery,
  factsQuery,
  famousMonumentsQuery,
  inFranceQuery,
  labelsQuery,
  NATIONAL_PROTECTIONS,
  localNamesQuery,
  merimeeItemsQuery,
  merimeeQuery,
  OVERSEAS_TYPES,
  protectedAmongQuery,
  overseasQuery,
  subclassesQuery,
  TYPE_GROUPS,
  typeQuery,
  usedIds,
  WIKIPEDIA_CATEGORIES,
} from '../lib/wikidata-queries.ts';

/** Importées avant Wikidata : leurs lieux reçoivent eux aussi photo, nom régional et liens. */
const DETAILED_SOURCES = ['unesco', 'plus_beaux_villages', 'petites_cites', 'plus_beaux_detours', 'art_et_histoire', 'sites_classes', 'museofile', 'jardins_remarquables', 'maisons_des_illustres', 'architecture_contemporaine'];
const MERIMEE_TARGET = 3000;
const SUBCLASS_BATCH = 60;
const ITEM_BATCH = 200;
const NOTICE_BATCH = 400;
const CATEGORY_PAGE_LIMIT = 500;
const RESTAURANT = 'Q11707';
const RESTAURANT_LIMIT = 1500;

interface Candidate {
  lat: number;
  lng: number;
  categories: Set<CategoryCode>;
}

/** Requête 0 : arrête l'import si un identifiant ne désigne pas ce qu'on croit. */
async function checkIds(): Promise<void> {
  const rows = await sparql(labelsQuery(usedIds()), 'controle');
  const labels = new Map(rows.map((row) => [entityId(row.id), row.label]));
  const expected = Object.assign({}, NATIONAL_PROTECTIONS, ...Object.values(OVERSEAS_TYPES), ...TYPE_GROUPS.map((group) => group.types)) as Record<string, string>;
  const errors = usedIds().flatMap((id) => {
    const label = labels.get(id);
    if (!label) return [`${id} : aucun libellé`];
    return expected[id] && expected[id] !== label ? [`${id} : « ${label} » au lieu de « ${expected[id]} »`] : [];
  });
  if (errors.length > 0) throw new Error(`Identifiants Wikidata à revoir :\n${errors.join('\n')}`);
  console.log(`[wikidata] ${labels.size} identifiants contrôlés`);
}

const log = new ImportLog('wikidata');
const candidates = new Map<string, Candidate>();

function collect(rows: Row[], category: CategoryCode): number {
  const seen = new Set<string>();
  for (const row of rows) {
    const id = entityId(row.item);
    const lat = parseNumber(row.lat);
    const lng = parseNumber(row.lng);
    if (seen.has(id) || lat === null || lng === null) continue;
    seen.add(id);
    log.read++;
    const known = candidates.get(id);
    if (known) {
      known.categories.add(category);
      log.deduplicated++;
    } else {
      candidates.set(id, { lat, lng, categories: new Set([category]) });
    }
  }
  return seen.size;
}

async function collectCategories(): Promise<void> {
  for (const [category, names] of Object.entries(WIKIPEDIA_CATEGORIES) as [CategoryCode, readonly string[]][]) {
    for (const name of names) {
      const pages = (await sparql(categoryQuery(name), 'categorie')).flatMap((row) => (row.item ? entityId(row.item) : [])).sort();
      const count = pages.length > 0 ? collect(await sparql(inFranceQuery(pages), 'categorie-france'), category) : 0;
      const warning = pages.length >= CATEGORY_PAGE_LIMIT ? ' (vérifier la pagination)' : '';
      console.log(`[wikidata] ${category} | catégorie « ${name} » : ${count} lieux sur ${pages.length} pages${warning}`);
    }
  }
}

async function collectTypes(): Promise<void> {
  for (const { category, types, filter, exact } of TYPE_GROUPS) {
    for (const [type, label] of Object.entries(types)) {
      const classes = exact ? [type] : (await sparql(subclassesQuery(type), 'sous-types')).map((row) => entityId(row.classe)).sort();
      const rows = await sparqlBatches(classes, SUBCLASS_BATCH, (batch) => typeQuery(batch, filter), 'type');
      const count = collect(rows, category);
      console.log(`[wikidata] ${category} | ${label} : ${count}`);
      if (type === RESTAURANT && count > RESTAURANT_LIMIT) {
        console.warn(`[wikidata] ATTENTION : ${count} restaurants, au-delà de ${RESTAURANT_LIMIT} il faut un critère de plus`);
      }
    }
  }
}

/** Lieux trouvés par la requête 9, et leur territoire. */
const overseasIds = new Map<string, string>();

/** Requête 9, territoire par territoire. */
async function collectOverseas(): Promise<void> {
  const subtypes = async (types: Readonly<Record<string, string>>): Promise<Set<string>> => {
    const classes = new Set<string>();
    for (const type of Object.keys(types)) for (const row of await sparql(subclassesQuery(type), 'sous-types')) classes.add(entityId(row.classe));
    return classes;
  };
  const types: OverseasTypes = {
    nature: await subtypes(OVERSEAS_TYPES.nature),
    islets: await subtypes(OVERSEAS_TYPES.islets),
    heritage: await subtypes(OVERSEAS_TYPES.heritage),
    documented: await subtypes(OVERSEAS_TYPES.documented),
    memory: await subtypes(OVERSEAS_TYPES.memory),
    museum: await subtypes(OVERSEAS_TYPES.museum),
  };
  for (const [code, territory] of Object.entries(SURVEYED)) {
    const { name, bboxes } = territory;
    const rows = (await Promise.all(bboxes.map((bbox) => sparql(overseasQuery(bbox), `outre-mer-${code}`)))).flat();
    const byCategory = new Map<CategoryCode, Row[]>();
    for (const row of rows) {
      for (const category of classifyOverseas(row, types, territory)) {
        overseasIds.set(entityId(row.item), name);
        byCategory.set(category, [...(byCategory.get(category) ?? []), row]);
      }
    }
    const counts = [...byCategory].map(([category, list]) => `${category} ${collect(list, category)}`);
    console.log(`[wikidata] ${name} : ${counts.join(', ')} sur ${rows.length} éléments`);
  }
}

/** Requête 8 : monuments célèbres que la requête 6 ne peut pas relier à une notice. */
async function collectFamousMonuments(selection: readonly MerimeeSelection[]): Promise<void> {
  const selected = new Set(selection.map((row) => row.wikidata_id));
  const rows = (await sparql(famousMonumentsQuery, 'monuments-celebres')).filter((row) => !selected.has(entityId(row.item)));
  const castles = new Set((await sparql(castlesAmongQuery(rows.map((row) => entityId(row.item)).sort()), 'chateaux-celebres')).map((row) => entityId(row.item)));
  const isCastle = (row: Row): boolean => castles.has(entityId(row.item));
  const total = collect(rows, 'monument_historique');
  console.log(`[wikidata] monuments célèbres hors sélection Mérimée : ${total}, dont ${collect(rows.filter(isCastle), 'chateau')} châteaux`);
}

/** Requête 8 ter : un dolmen classé est aussi un monument historique. */
async function collectProtectedMegaliths(): Promise<void> {
  const megaliths = [...candidates].filter(([, { categories }]) => categories.has('megalithe')).map(([id]) => id).sort();
  const rows = await sparqlBatches(megaliths, ITEM_BATCH, protectedAmongQuery, 'megalithes-proteges');
  const found = new Set(rows.map((row) => entityId(row.item)));
  for (const id of found) candidates.get(id)?.categories.add('monument_historique');
  console.log(`[wikidata] mégalithes protégés : ${found.size} sur ${megaliths.length}`);
}

/** Requête 6 bis : relie des notices à l'élément Wikidata qui porte leur numéro, le plus traduit s'il y en a plusieurs. */
async function withItems(notices: readonly string[], label: string): Promise<MerimeeSelection[]> {
  const items = new Map<string, { id: string; sitelinks: number }>();
  for (const row of await sparqlBatches(notices, NOTICE_BATCH, merimeeItemsQuery, label)) {
    const item = { id: entityId(row.item), sitelinks: Number(row.liens) };
    const best = items.get(row.merimee ?? '');
    if (!best || item.sitelinks > best.sitelinks || (item.sitelinks === best.sitelinks && item.id < best.id)) items.set(row.merimee ?? '', item);
  }
  return notices.map((merimee_id) => ({ merimee_id, wikidata_id: items.get(merimee_id)?.id ?? null, sitelinks: items.get(merimee_id)?.sitelinks ?? 0 }));
}

/** Requête 6 : les monuments les plus traduits d'abord. */
async function selectMerimee(): Promise<MerimeeSelection[]> {
  const all = await readNormalized('merimee', normalizedPlace);
  const known = new Set(all.map((place) => place.source_id));
  const rows = (await sparql(merimeeQuery, 'merimee'))
    .map((row) => ({ merimee_id: row.merimee ?? '', wikidata_id: entityId(row.item), sitelinks: Number(row.liens) }))
    .filter((row) => known.has(row.merimee_id))
    .sort((a, b) => b.sitelinks - a.sitelinks || a.wikidata_id.localeCompare(b.wikidata_id) || a.merimee_id.localeCompare(b.merimee_id));
  // Une notice citée par deux éléments Wikidata revient au plus traduit des deux.
  const notices = [...Map.groupBy(rows, (row) => row.merimee_id).values()].flatMap(([best]) => (best ? [best] : []));
  // Un même monument peut réunir plusieurs notices : on compte les monuments, pas les notices.
  const monuments = [...new Set(notices.map((row) => row.wikidata_id))];
  const kept = new Set(monuments.slice(0, MERIMEE_TARGET));
  const selection = notices.filter((row) => kept.has(row.wikidata_id));
  console.log(`[wikidata] sélection Mérimée : ${kept.size} monuments (${selection.length} notices) sur ${monuments.length} ayant un article`);

  // Outre-mer, peu de monuments ont un article : on garde toutes les notices.
  const taken = new Set(selection.map((row) => row.merimee_id));
  const overseas = await withItems(all.filter((place) => place.dept?.startsWith('97') && !taken.has(place.source_id)).map((place) => place.source_id), 'merimee-outre-mer');
  console.log(`[wikidata] Mérimée outre-mer : ${overseas.length} notices ajoutées, dont ${overseas.filter((row) => row.wikidata_id).length} connues de Wikidata`);

  // Châteaux et manoirs : on garde aussi toutes les notices, au-delà du plafond et même sans article.
  for (const row of overseas) taken.add(row.merimee_id);
  const missing = all.filter((place) => place.categories.includes('chateau') && !taken.has(place.source_id)).map((place) => place.source_id);
  const castles = await withItems(missing, 'chateaux');
  console.log(`[wikidata] châteaux : ${castles.length} notices ajoutées, dont ${castles.filter((row) => row.wikidata_id).length} connues de Wikidata`);
  return [...selection, ...overseas, ...castles];
}

/** Requêtes 5 et 7. `files` associe à chaque lieu le nom de sa photo. */
async function loadDetails(ids: readonly string[]): Promise<{ details: WikidataDetails[]; files: Map<string, string> }> {
  const details = new Map<string, WikidataDetails>();
  const files = new Map<string, string>();
  const batches = chunk([...ids].sort(), ITEM_BATCH);
  for (const batch of batches) {
    for (const row of await sparql(detailsQuery(batch), 'details')) {
      const id = entityId(row.item);
      if (details.has(id)) continue; // plusieurs photos ou sites : on garde la première ligne
      if (row.image) files.set(id, fileNameOf(row.image));
      details.set(id, {
        wikidata_id: id,
        name: row.nom ? capitalize(row.nom) : null,
        description: row.description ? capitalize(row.description) : null,
        lat: parseNumber(row.lat),
        lng: parseNumber(row.lng),
        images: [],
        url_official: safeUrl(row.site),
        url_wikipedia: row.article ?? null,
        local_names: [],
      });
    }
    for (const row of await sparql(localNamesQuery(batch), 'noms')) {
      const origin = row.origine as WikidataDetails['local_names'][number]['origin'];
      if (row.nom && row.langue) details.get(entityId(row.item))?.local_names.push({ name: row.nom, lang: row.langue, origin });
    }
  }
  return { details: [...details.values()].sort((a, b) => a.wikidata_id.localeCompare(b.wikidata_id)), files };
}

/** Ajoute à chaque fiche sa photo, avec auteur et licence. */
async function addImages(details: readonly WikidataDetails[], files: ReadonlyMap<string, string>): Promise<void> {
  const images = await fetchImages([...files.values()]);
  for (const detail of details) {
    const image = images.get(files.get(detail.wikidata_id) ?? '');
    if (image) detail.images = [image];
  }
  const credited = details.filter((detail) => detail.images.length > 0).length;
  console.log(
    `[commons] ${credited} photos créditées, ${files.size - credited} écartées sans auteur ou licence, ` +
      `${details.length - files.size} lieux sans photo`,
  );
}

await checkIds();
await collectCategories();
await collectTypes();
await collectProtectedMegaliths();
await collectOverseas();
const selection = await selectMerimee();
await collectFamousMonuments(selection);
const labelled = (await Promise.all(DETAILED_SOURCES.map((source) => readNormalized(source, normalizedPlace)))).flat();

const ids = new Set([
  ...candidates.keys(),
  ...selection.flatMap((row) => row.wikidata_id ?? []),
  ...labelled.flatMap((place) => place.wikidata_id ?? []),
]);
const { details, files } = await loadDetails([...ids]);
const byId = new Map(details.map((detail) => [detail.wikidata_id, detail]));

const undocumented = [...overseasIds.keys()].filter((id) => !byId.get(id)?.url_wikipedia).sort();
const summaries = new Map((await sparqlBatches(undocumented, ITEM_BATCH, factsQuery, 'outre-mer-faits')).map((row) => [entityId(row.item), overseasSummary(row, overseasIds.get(entityId(row.item)) ?? '')]));

const places: NormalizedPlace[] = [];
for (const [id, { lat, lng, categories }] of candidates) {
  const detail = byId.get(id);
  if (!detail?.name) {
    log.reject('sans_nom_francais');
    continue;
  }
  places.push({
    source: 'wikidata',
    source_id: id,
    name: detail.name,
    description: summaries.get(id) ?? detail.description,
    categories: [...categories].sort(),
    lat,
    lng,
    commune: null,
    dept: null,
    wikidata_id: id,
    url_official: detail.url_official,
    unesco_year: null,
  });
}
log.inserted = places.length;
await writeNormalized('wikidata', normalizedPlace, places.sort(bySourceId));
await writeNormalized('merimee-selection', merimeeSelection, selection);
await writeNormalized('wikidata-details', wikidataDetails, details);
console.log(String(log));

// Commons limite fortement le débit : tout le reste est déjà écrit si cette étape est interrompue.
await addImages(details, files);
await writeNormalized('wikidata-details', wikidataDetails, details);
