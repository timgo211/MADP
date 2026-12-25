/**
 * Architecture contemporaine remarquable : notices ACR de la base Mérimée (Licence Ouverte), reliées à Wikidata par leur référence.
 * Le label a remplacé « Patrimoine du XXe siècle » en 2016.
 */
import { parse } from 'csv-parse/sync';
import { locate, type Located } from '../lib/addresses.ts';
import { cached, fetchText } from '../lib/http.ts';
import { ItemClaims, itemsOf, trustedItem, withTown } from '../lib/labels.ts';
import { ImportLog } from '../lib/log.ts';
import { readCoordinates } from '../lib/merimee.ts';
import { bySourceId, normalizedPlace, writeNormalized, type NormalizedPlace } from '../lib/normalized.ts';
import { sparql } from '../lib/sparql.ts';
import { capitalize, normalizeName, truncate } from '../lib/text.ts';
import { contemporaryQuery } from '../lib/wikidata-queries.ts';
import { architectOf, contemporarySummary, isLabelLost, noticeText, positionOf, shortTitle, townOfNotice } from '../lib/contemporary.ts';

const SOURCE = 'architecture_contemporaine';
const CSV_URL = 'https://ministere-culture.s3.sbg.io.cloud.ovh.net/POP/merimee_acr.csv';
/** Une ligne plus courte ne décrit rien : « label patrimoine du XXe siècle ». */
const MIN_TEXT = 40;
/** « Église Saint-Martin » ou « Cité Jean-Moulin » se répètent d'une ville à l'autre. */
const COMMON = /^(Ancienne? )?(Église|Chapelle|Temple|Synagogue|Cité|Collège|Lycée|École|Groupe scolaire|Résidence|Stade|Piscine|Théâtre|Marché|Halles?|Immeuble|Quartier)\b/i;

/** Éléments Wikidata donnés à la main : la référence désigne le bâtiment, l'atlas connaît le musée. */
const ITEMS: Readonly<Record<string, string>> = { ACR0000140: 'Q509' };
/** Noms d'usage, quand le titre de la notice est administratif. */
const NAMES: Readonly<Record<string, string>> = { ACR0000721: 'Centre Pompidou' };

interface NoticeRow {
  INSEE: string;
  Adresse_forme_editoriale: string;
  Reference_de_la_notice: string;
  Cadre_de_l_etude: string;
  Titre_courant: string;
  Commune_forme_editoriale: string;
  Numero_departement: string;
  Coordonnees: string;
  Datation_de_l_edifice: string;
  Auteur_de_l_edifice: string;
  Date_de_Label: string;
  Description_historique: string;
  Description_de_l_edifice: string;
  etat_de_conservation: string;
}

const csv = await cached('labels/architecture-contemporaine.csv', () => fetchText(CSV_URL, { timeoutMs: 300_000 }));
const rows = parse<NoticeRow>(csv, { columns: true, delimiter: '|', bom: true, relax_quotes: true, skip_empty_lines: true });
const items = new Map(itemsOf(await sparql(contemporaryQuery, 'architecture-contemporaine')).map((item) => [item.reference, item]));
const clean = (text: string): string => text.replace(/\s+/g, ' ').trim();
/** « 45006;45274 » ou « 25 388 » : première commune, sans espace. */
const code = (row: NoticeRow): string => (row.INSEE.split(';')[0] ?? '').replace(/\s/g, '');
/** La base adresse range Paris, Lyon et Marseille sous un seul code de commune. */
const wholeTown = (insee: string): string => insee.replace(/^751\d\d$/, '75056').replace(/^6938\d$/, '69123').replace(/^132\d\d$/, '13055');
const townKey = (row: NoticeRow): string => `${code(row)} ${townOfNotice(row.Commune_forme_editoriale) ?? ''}`;
const towns = await locate(
  [...new Map(rows.map((row) => [townKey(row), row]))].map(([id, row]) => ({ id, text: townOfNotice(row.Commune_forme_editoriale) ?? '', insee: wholeTown(code(row)) })),
  'communes-architecture',
);
/** Quelques codes INSEE désignent une autre commune que celle de la notice : ils ne prouvent alors rien. */
function townOf(row: NoticeRow): Located | undefined {
  const found = towns.get(townKey(row));
  const names = normalizeName(townOfNotice(row.Commune_forme_editoriale) ?? '').split(' ');
  return found && normalizeName(found.city).split(' ').some((word) => names.includes(word)) ? found : undefined;
}
const addresses = await locate(
  rows
    .map((row) => ({ id: clean(row.Reference_de_la_notice), text: clean(row.Adresse_forme_editoriale.split(';')[0] ?? ''), insee: code(row) }))
    .filter(({ text }) => text !== ''),
  'architecture',
);
const namesakes = Map.groupBy(rows, (row) => normalizeName(row.Titre_courant));

let moved = 0;
const log = new ImportLog(SOURCE);
const claims = new ItemClaims();
const places = new Map<string, NormalizedPlace>();
for (const row of rows) {
  log.read++;
  const id = clean(row.Reference_de_la_notice);
  const title = NAMES[id] ?? shortTitle(clean(row.Titre_courant));
  if (!id || !title) {
    log.reject('sans_reference_ou_titre');
    continue;
  }
  if (places.has(id)) {
    log.deduplicated++;
    continue;
  }
  const town = townOfNotice(row.Commune_forme_editoriale);
  const item = items.get(id);
  const notice = readCoordinates(row.Coordonnees);
  const position = positionOf({ name: title, notice, item, town: townOf(row), address: townOf(row) && addresses.get(id) });
  if (position && !(notice && notice.lat === position.lat)) moved++;
  const found = ITEMS[id] ? { id: ITEMS[id], km: 0 } : position ? trustedItem({ name: title, ...position }, item) : null;
  claims.add(id, found);
  const text = [row.Description_historique, row.Description_de_l_edifice].map(noticeText).find((value) => value.length >= MIN_TEXT);
  const excluded = isLabelLost(row.Cadre_de_l_etude) ? 'label_perdu' : /^détruit/i.test(row.etat_de_conservation) ? 'detruit' : null;
  const ambiguous = COMMON.test(title) || (namesakes.get(normalizeName(title))?.length ?? 0) > 1;
  places.set(id, {
    source: SOURCE,
    source_id: id,
    name: withTown(capitalize(title), town, ambiguous),
    description: text
      ? truncate(text, 800)
      : contemporarySummary({ title: capitalize(title), town, dates: row.Datation_de_l_edifice, architect: architectOf(row.Auteur_de_l_edifice), label: row.Date_de_Label }),
    categories: ['architecture_contemporaine'],
    lat: position?.lat ?? null,
    lng: position?.lng ?? null,
    commune: town,
    dept: clean(row.Numero_departement) || null,
    wikidata_id: found?.id ?? null,
    url_official: null,
    ...(excluded && { excluded }),
    unesco_year: null,
  });
}
claims.release(places.values());
log.inserted = places.size;
await writeNormalized(SOURCE, normalizedPlace, [...places.values()].sort(bySourceId));
console.log(String(log));
const list = [...places.values()];
console.log(
  `[${SOURCE}] ${list.filter((place) => place.wikidata_id).length} édifices reliés à Wikidata, ` +
    `${list.filter((place) => place.lat === null).length} sans coordonnées, ${moved} positions reprises de Wikidata ou de l'adresse, ${list.filter((place) => place.excluded).length} sans label en vigueur ou détruits`,
);
