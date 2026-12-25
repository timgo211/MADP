/** « Base des lieux » du ministère de la Culture : un même format de fiche pour plusieurs labels (Licence Ouverte). */
import type { CategoryCode } from '@atlas/shared';
import { parse } from 'csv-parse/sync';
import { cached, fetchText } from './http.ts';
import { readList, townOf, withTown, type FoundItem } from './labels.ts';
import { ImportLog } from './log.ts';
import { bySourceId, normalizedPlace, writeNormalized, type NormalizedPlace } from './normalized.ts';
import { capitalize, normalizeName, parseNumber, safeUrl, truncate } from './text.ts';

const FOLDER = 'https://ministere-culture.s3.sbg.io.cloud.ovh.net/BASE_DES_LIEUX';

export type LabelRow = Record<string, string | undefined>;

interface Label {
  source: string;
  category: CategoryCode;
  file: string;
  /** Colonne du nom. */
  nameColumn: string;
  /** « label Jardin remarquable », pour les fiches sans description. */
  title: string;
  /** Noms à corriger : fiches qui réunissent plusieurs lieux, s'écartent du nom d'usage ou contiennent une coquille. */
  names: Readonly<Record<string, string>>;
  /** Éléments Wikidata donnés à la main, quand les coordonnées ou les noms divergent trop. */
  items?: Readonly<Record<string, string>>;
  itemOf: (place: { name: string; lat: number; lng: number }, row: LabelRow) => FoundItem | null;
}

export async function importLabel({ source, category, file, nameColumn, title, names, items = {}, itemOf }: Label): Promise<void> {
  const csv = await cached(`labels/${source.replaceAll('_', '-')}.csv`, () => fetchText(`${FOLDER}/${file}`));
  const rows = parse<LabelRow>(csv, { columns: true, delimiter: ';', bom: true, relax_quotes: true, skip_empty_lines: true });
  const read = (row: LabelRow, column: string): string => (row[column] ?? '').replace(/\s+/g, ' ').trim();
  const namesakes = Map.groupBy(rows, (row) => normalizeName(read(row, nameColumn)));

  const log = new ImportLog(source);
  const places = new Map<string, NormalizedPlace>();
  /** Élément Wikidata → la fiche la plus proche, seule à le garder. */
  const claims = new Map<string, { sheet: string; km: number }>();
  for (const row of rows) {
    log.read++;
    const id = read(row, 'id');
    const official = read(row, nameColumn);
    if (!id || !official) {
      log.reject('sans_identifiant_ou_nom');
      continue;
    }
    if (places.has(id)) {
      log.deduplicated++;
      continue;
    }
    const name = capitalize(names[official] ?? official);
    const town = townOf(read(row, 'adresse_complete') || read(row, 'adresse_entree_public'), read(row, 'commune'));
    const lat = parseNumber(row.latitude);
    const lng = parseNumber(row.longitude);
    const located = lat !== null && lng !== null;
    const year = read(row, 'annee_obtention');
    const summary = [name, town && `à ${town}`, `${title}${year ? ` obtenu en ${year}` : ''}`];
    const known = items[official];
    const item = known ? { id: known, km: 0 } : located ? itemOf({ name, lat, lng }, row) : null;
    if (item && item.km < (claims.get(item.id)?.km ?? Infinity)) claims.set(item.id, { sheet: id, km: item.km });
    places.set(id, {
      source,
      source_id: id,
      name: withTown(name, town, (namesakes.get(normalizeName(official))?.length ?? 0) > 1),
      description: truncate(readList(row.description ?? '').join(' '), 800) || `${summary.filter(Boolean).join(', ')}.`,
      categories: [category],
      lat: located ? lat : null,
      lng: located ? lng : null,
      commune: town,
      dept: read(row, 'code_departement') || null,
      wikidata_id: item?.id ?? null,
      url_official: safeUrl(readList(row.site_internet_et_autres_liens ?? '')[0]),
      unesco_year: null,
    });
  }
  for (const place of places.values()) {
    if (place.wikidata_id && claims.get(place.wikidata_id)?.sheet !== place.source_id) place.wikidata_id = null;
  }
  log.inserted = places.size;
  await writeNormalized(source, normalizedPlace, [...places.values()].sort(bySourceId));
  console.log(String(log));
  console.log(`[${source}] ${[...places.values()].filter((place) => place.wikidata_id).length} fiches reliées à Wikidata`);
}
