/** Requêtes Wikidata, numérotées de 0 à 9. */
import type { Bbox, CategoryCode } from '@atlas/shared';

/** France, puis les 11 territoires d'outre-mer. */
const COUNTRIES =
  'wd:Q142 wd:Q17012 wd:Q17054 wd:Q3769 wd:Q17070 wd:Q17063 wd:Q33788 wd:Q30971 wd:Q35555 wd:Q34617 wd:Q25362 wd:Q126125';

const COORDINATES = `?item wdt:P625 ?coord .
  BIND(geof:latitude(?coord) AS ?lat) BIND(geof:longitude(?coord) AS ?lng)`;

const FRENCH_ARTICLE = '?article schema:about ?item ; schema:isPartOf <https://fr.wikipedia.org/> .';

const values = (ids: readonly string[]): string => ids.map((id) => `wd:${id}`).join(' ');

/** 0. Libellé de chaque identifiant utilisé. */
export const labelsQuery = (ids: readonly string[]): string => `SELECT ?id ?label WHERE {
  VALUES ?id { ${values(ids)} }
  OPTIONAL { ?id rdfs:label ?label . FILTER(LANG(?label) = "fr") }
}`;

/** 1. Lieux rangés dans une catégorie de Wikipédia en français. */
export const WIKIPEDIA_CATEGORIES: Readonly<Partial<Record<CategoryCode, readonly string[]>>> = {
  legende_mythe: [
    'Lieu du cycle arthurien',
    'Lieu réputé habité par des fées',
    'Lieu réputé habité par une vouivre',
    'Lieu réputé hanté en France',
    'Château réputé hanté en France',
    'Toponyme lié à une légende',
    'Forêt légendaire',
    'Lieu de la mythologie basque',
    'Pont du Diable',
  ],
  lieu_memoire: ['Nécropole nationale', 'Haut lieu de la mémoire nationale', 'Tourisme de mémoire en France'],
  gastronomie: ['Marché couvert en France', 'Marché couvert à Paris', 'Marché de Provence', 'Marché à La Réunion'],
  site_naturel: ['Grand Site de France'],
};

/** Le service de Wikidata suit lui-même la pagination de Wikipédia (500 pages par appel). */
export const categoryQuery = (category: string): string => `SELECT DISTINCT ?item WHERE {
  SERVICE wikibase:mwapi {
    bd:serviceParam wikibase:endpoint "fr.wikipedia.org" ;
                    wikibase:api "Generator" ;
                    mwapi:generator "categorymembers" ;
                    mwapi:gcmtitle "Catégorie:${category}" ;
                    mwapi:gcmtype "page" ;
                    mwapi:gcmlimit "max" .
    ?item wikibase:apiOutputItem mwapi:item .
  }
}`;

const quoted = (texts: readonly string[]): string => texts.map((text) => JSON.stringify(text)).join(' ');

/** Titres des catégories commençant par `prefix`. */
export const categoriesByPrefixQuery = (prefix: string): string => `SELECT DISTINCT ?titre WHERE {
  SERVICE wikibase:mwapi {
    bd:serviceParam wikibase:endpoint "fr.wikipedia.org" ;
                    wikibase:api "Generator" ;
                    mwapi:generator "allcategories" ;
                    mwapi:gacprefix ${JSON.stringify(prefix)} ;
                    mwapi:gaclimit "max" .
    ?titre wikibase:apiOutput mwapi:title .
  }
}`;

/** Pages ou sous-catégories de plusieurs catégories. */
export const membersQuery = (categories: readonly string[], type: 'page' | 'subcat'): string => `SELECT DISTINCT ?item ?titre WHERE {
  VALUES ?categorie { ${quoted(categories)} }
  SERVICE wikibase:mwapi {
    bd:serviceParam wikibase:endpoint "fr.wikipedia.org" ;
                    wikibase:api "Generator" ;
                    mwapi:generator "categorymembers" ;
                    mwapi:gcmtitle ?categorie ;
                    mwapi:gcmtype "${type}" ;
                    mwapi:gcmlimit "max" .
    ?titre wikibase:apiOutput mwapi:title .
    ?item wikibase:apiOutputItem mwapi:item .
  }
}`;

/** Sujet principal d'une catégorie. */
export const topicsQuery = (categories: readonly string[]): string => `SELECT ?item ?titre WHERE {
  VALUES ?categorie { ${values(categories)} }
  ?categorie wdt:P301 ?item .
  ?item rdfs:label ?titre . FILTER(LANG(?titre) = "fr")
}`;

export const articleItemsQuery = (urls: readonly string[]): string => `SELECT ?article ?item WHERE {
  VALUES ?article { ${urls.map((url) => `<${url}>`).join(' ')} }
  ?article schema:about ?item .
}`;

/** Musées portant un numéro Muséofile. */
export const museofileQuery = 'SELECT ?item ?museofile ?liens WHERE { ?item wdt:P539 ?museofile ; wikibase:sitelinks ?liens }';

/** Suite de la requête 1, à part pour ne pas dépasser 60 secondes : pays et coordonnées. */
export const inFranceQuery = (ids: readonly string[]): string => `SELECT DISTINCT ?item ?lat ?lng WHERE {
  VALUES ?item { ${values(ids)} }
  VALUES ?pays { ${COUNTRIES} }
  ?item wdt:P17 ?pays .
  ${COORDINATES}
}`;

interface TypeGroup {
  category: CategoryCode;
  types: Readonly<Record<string, string>>;
  /** Vrai : ne prend pas les sous-types. */
  exact?: boolean;
  filter?: string;
}

/** 2, 3 et 4. Lieux par type, avec le libellé attendu de chaque identifiant. */
export const TYPE_GROUPS: readonly TypeGroup[] = [
  {
    category: 'lieu_memoire',
    types: {
      Q1241568: 'cimetière militaire',
      Q152081: 'camp de concentration',
      Q2935245: "camp d'internement français",
      Q255595: 'ossuaire',
    },
    filter: 'FILTER NOT EXISTS { ?item wdt:P31 wd:Q575759 }', // monuments aux morts communaux
  },
  {
    // Pour Wikidata, un dolmen, un château d'eau ou un cadran solaire est un sous-type de mémorial :
    // on nomme donc les types voulus, sans leurs sous-types.
    category: 'lieu_memoire',
    exact: true,
    types: {
      Q5003624: 'mémorial',
      Q65096167: 'mémorial de la Commonwealth War Graves Commission',
      Q135645306: 'mémorial du génocide arménien',
      Q136703445: 'mémorial LGBT',
      Q1885014: 'monument commémoratif',
      Q321053: 'cénotaphe',
      Q1930585: 'colonne de la victoire',
    },
    filter: 'FILTER NOT EXISTS { ?item wdt:P31 wd:Q575759 }',
  },
  {
    category: 'megalithe',
    types: {
      Q101659: 'dolmen',
      Q193475: 'menhir',
      Q1428504: 'allée couverte',
      Q1193753: 'alignement mégalithique',
      Q935773: 'cromlech',
      Q34023: 'tumulus',
    },
  },
  {
    category: 'gastronomie',
    types: {
      Q2080521: 'halle',
      Q1188480: 'marché aux poissons',
      Q823196: 'cave coopérative de vinification',
      Q156362: 'domaine viticole',
      Q1251750: 'distillerie',
      Q131734: 'brasserie',
      Q3088348: 'fromagerie',
      Q297163: 'moulin à huile',
      Q762548: 'chocolaterie',
      Q5159627: 'confiserie',
      Q11707: 'restaurant',
    },
    filter: 'FILTER NOT EXISTS { ?item wdt:P576 ?fermeture }', // établissements disparus
  },
  {
    category: 'site_naturel',
    types: {
      Q34038: "chute d'eau",
      Q35509: 'grotte',
      Q1435994: 'gouffre',
      Q55716487: 'aven',
      Q150784: 'gorge',
      Q184368: 'cirque',
      Q8072: 'volcan',
      Q25391: 'dune',
      Q811534: 'arbre remarquable',
      Q46169: 'parc national',
    },
  },
];

/** Sous-types d'un type : cherchés à part, sinon la requête dépasse la limite de 60 secondes. */
export const subclassesQuery = (type: string): string => `SELECT DISTINCT ?classe WHERE { ?classe wdt:P279* wd:${type} }`;

export const typeQuery = (classes: readonly string[], filter = ''): string => `SELECT DISTINCT ?item ?lat ?lng ?liens WHERE {
  hint:Query hint:optimizer "None" .  # part du type, pas de tous les lieux de France
  VALUES ?classe { ${values(classes)} }
  ?item wdt:P31 ?classe ; wdt:P17 ?pays .
  VALUES ?pays { ${COUNTRIES} }
  ${FRENCH_ARTICLE}
  ?item wikibase:sitelinks ?liens .
  ${COORDINATES}
  ${filter}
}`;

/** 5. Noms en langue régionale. */
export const localNamesQuery = (ids: readonly string[]): string => `SELECT ?item ?nom ?langue ?origine WHERE {
  VALUES ?item { ${values(ids)} }
  {
    VALUES (?prop ?origine) { (wdt:P1705 "natif") (wdt:P1448 "officiel") (wdt:P1449 "surnom") }
    ?item ?prop ?nom .
  } UNION {
    ?item rdfs:label ?nom . BIND("libelle" AS ?origine)
  }
  BIND(LANG(?nom) AS ?langue)
  FILTER(?langue IN ("br", "oc", "co", "eu", "ca", "gsw", "frp", "pcd", "nrm", "vls",
                     "gcf", "gcr", "rcf", "swb", "ty", "wls", "fud"))
  OPTIONAL { ?item rdfs:label ?fr . FILTER(LANG(?fr) = "fr") }
  FILTER(!BOUND(?fr) || LCASE(STR(?nom)) != LCASE(STR(?fr)))
}`;

/** 6. Monuments historiques ayant un article en français, avec leur nombre de langues. */
export const merimeeQuery = `SELECT ?item ?merimee ?liens WHERE {
  ?item wdt:P380 ?merimee ; wikibase:sitelinks ?liens .
  FILTER(STRSTARTS(?merimee, "PA"))
  ${FRENCH_ARTICLE}
}`;

/** 6 bis. Éléments portant l'un de ces numéros Mérimée, avec ou sans article. */
export const merimeeItemsQuery = (references: readonly string[]): string => `SELECT ?item ?merimee ?liens WHERE {
  VALUES ?merimee { ${quoted(references)} }
  ?item wdt:P380 ?merimee ; wikibase:sitelinks ?liens .
}`;

/** 9. Notoriété : nombre de pages Wikimedia, toutes langues confondues, qui parlent d'un lieu. */
export const sitelinksQuery = (ids: readonly string[]): string => `SELECT ?item ?liens WHERE {
  VALUES ?item { ${values(ids)} }
  ?item wikibase:sitelinks ?liens .
}`;

/** 6 quater. Lieux portant la référence de leur label dans la base Mérimée : « JAR0000247 », « ACR0000311 ». */
const labelReferenceQuery = (prefix: string): string => `SELECT ?item ?reference ?nom ?lat ?lng ?liens WHERE {
  ?item wdt:P380 ?reference ; wikibase:sitelinks ?liens .
  FILTER(STRSTARTS(?reference, "${prefix}"))
  OPTIONAL { ?item rdfs:label ?nom . FILTER(LANG(?nom) = "fr") }
  OPTIONAL { ${COORDINATES} }
}`;

export const gardensQuery = labelReferenceQuery('JAR');
export const contemporaryQuery = labelReferenceQuery('ACR');

/** 6 quinquies. Lieux français portant un label. */
export const labelledQuery = (label: string): string => `SELECT ?item ?nom ?lat ?lng ?liens WHERE {
  ?item wdt:P1435 wd:${label} ; wikibase:sitelinks ?liens .
  OPTIONAL { ?item rdfs:label ?nom . FILTER(LANG(?nom) = "fr") }
  ${COORDINATES}
}`;

/** 6 sexies. Communes membres d'une association. */
export const associationQuery = (association: string): string => `SELECT ?item ?nom ?lat ?lng ?liens WHERE {
  ?item wdt:P463 wd:${association} ; wikibase:sitelinks ?liens .
  OPTIONAL { ?item rdfs:label ?nom . FILTER(LANG(?nom) = "fr") }
  ${COORDINATES}
}`;

/** 7. Contenu des fiches. */
export const detailsQuery = (ids: readonly string[]): string => `SELECT ?item ?nom ?description ?image ?site ?article ?lat ?lng WHERE {
  VALUES ?item { ${values(ids)} }
  OPTIONAL { ?item rdfs:label ?nom . FILTER(LANG(?nom) = "fr") }
  OPTIONAL { ?item schema:description ?description . FILTER(LANG(?description) = "fr") }
  OPTIONAL { ?item wdt:P18 ?image }
  OPTIONAL { ?item wdt:P856 ?site }
  OPTIONAL { ?item wdt:P625 ?coord .
             BIND(geof:latitude(?coord) AS ?lat) BIND(geof:longitude(?coord) AS ?lng) }
  OPTIONAL { ?article schema:about ?item ; schema:isPartOf <https://fr.wikipedia.org/> }
}`;

/** 8. Monuments historiques traduits en plusieurs langues : certains, comme Chambord, n'ont pas de numéro Mérimée dans Wikidata. */
export const famousMonumentsQuery = `SELECT DISTINCT ?item ?lat ?lng ?liens WHERE {
  VALUES ?protection { wd:Q10387684 wd:Q10387575 }
  ?item wdt:P1435 ?protection ; wikibase:sitelinks ?liens .
  FILTER(?liens >= 5)
  ${FRENCH_ARTICLE}
  ${COORDINATES}
}`;

/** 8 ter. Parmi ces éléments, ceux qui sont monuments historiques. */
export const protectedAmongQuery = (ids: readonly string[]): string => `SELECT DISTINCT ?item WHERE {
  VALUES ?item { ${values(ids)} }
  { VALUES ?protection { wd:Q10387684 wd:Q10387575 } ?item wdt:P1435 ?protection }
  UNION { ?item wdt:P380 ?merimee . FILTER(STRSTARTS(?merimee, "PA")) }
}`;

/** 8 bis. Parmi eux, les châteaux et châteaux forts. */
export const castlesAmongQuery = (ids: readonly string[]): string => `SELECT DISTINCT ?item WHERE {
  VALUES ?item { ${values(ids)} }
  VALUES ?type { wd:Q751876 wd:Q23413 }
  ?item wdt:P31/wdt:P279* ?type .
}`;

export const NATIONAL_PROTECTIONS: Readonly<Record<string, string>> = {
  Q10387684: 'monument historique classé',
  Q10387575: 'monument historique inscrit',
};

/** 9. Tout ce que Wikidata nomme en français dans un rectangle d'outre-mer. Le tri se fait dans lib/overseas.ts. */
export const overseasQuery = ([west, south, east, north]: Bbox): string => `SELECT ?item
  (SAMPLE(?y) AS ?lat) (SAMPLE(?x) AS ?lng) (SAMPLE(?sitelinks) AS ?liens) (SAMPLE(?photo) AS ?image) (SAMPLE(?page) AS ?article)
  (GROUP_CONCAT(DISTINCT STRAFTER(STR(?type), "entity/")) AS ?types)
  (GROUP_CONCAT(DISTINCT STRAFTER(STR(?pays), "entity/")) AS ?lieux)
  (GROUP_CONCAT(DISTINCT STRAFTER(STR(?protection), "entity/")) AS ?protections)
WHERE {
  SERVICE wikibase:box {
    ?item wdt:P625 ?coord .
    bd:serviceParam wikibase:cornerSouthWest "Point(${west} ${south})"^^geo:wktLiteral ;
                    wikibase:cornerNorthEast "Point(${east} ${north})"^^geo:wktLiteral .
  }
  BIND(geof:latitude(?coord) AS ?y) BIND(geof:longitude(?coord) AS ?x)
  ?item rdfs:label ?nom ; wikibase:sitelinks ?sitelinks . FILTER(LANG(?nom) = "fr")
  OPTIONAL { ?item wdt:P31 ?type }
  OPTIONAL { ?item wdt:P17 ?pays }
  OPTIONAL { ?item wdt:P1435 ?protection }
  OPTIONAL { ?item wdt:P18 ?photo }
  OPTIONAL { ?page schema:about ?item ; schema:isPartOf <https://fr.wikipedia.org/> }
} GROUP BY ?item`;

/** Types cherchés outre-mer, sous-types compris. */
export const OVERSEAS_TYPES = {
  islets: { Q1402592: "groupe d'îles" },
  nature: { Q23442: 'île', Q23397: 'lac', Q8502: 'montagne', Q40080: 'plage', Q34038: "chute d'eau", Q35509: 'grotte' },
  /** Gardés même sans photo ni article. */
  heritage: { Q24398318: 'bâtiment religieux', Q57821: 'fortification', Q39715: 'phare', Q870455: 'bagne' },
  documented: {
    Q839954: 'site archéologique', Q16560: 'palais', Q1140316: 'colonie pénale', Q1406569: 'léproserie', Q1655611: 'maison de plantation',
    Q16641077: 'habitation agricole coloniale', Q35112127: 'bâtiment historique', Q3950: 'villa', Q4989906: 'monument', Q39614: 'cimetière',
    Q483453: 'fontaine', Q174782: 'place', Q3126170: 'kiosque à musique', Q167346: 'jardin botanique', Q272231: 'arboretum',
    Q141267696: 'roche ornée', Q852190: 'épave',
  },
  memory: { Q870455: 'bagne', Q1140316: 'colonie pénale', Q575759: 'monument aux morts', Q5003624: 'mémorial', Q39614: 'cimetière' },
  museum: { Q33506: 'musée' },
} as const;

/** 9 bis. De quoi décrire en une phrase un lieu sans article. */
export const factsQuery = (ids: readonly string[]): string => `SELECT ?item (SAMPLE(?texte) AS ?description) (SAMPLE(?type) AS ?nature)
  (SAMPLE(?ville) AS ?commune) (MIN(STR(?date)) AS ?annee) (SAMPLE(?auteur) AS ?architecte)
WHERE {
  VALUES ?item { ${values(ids)} }
  OPTIONAL { ?item schema:description ?texte . FILTER(LANG(?texte) = "fr") }
  OPTIONAL { ?item wdt:P31/rdfs:label ?type . FILTER(LANG(?type) = "fr") }
  OPTIONAL { ?item wdt:P131 ?lieu . ?lieu wdt:P374 [] ; rdfs:label ?ville . FILTER(LANG(?ville) = "fr") }
  OPTIONAL { ?item wdt:P571 ?date }
  OPTIONAL { ?item wdt:P84/rdfs:label ?auteur . FILTER(LANG(?auteur) = "fr") }
} GROUP BY ?item`;

export const FRENCH_TERRITORIES: ReadonlySet<string> = new Set(COUNTRIES.replaceAll('wd:', '').split(' '));

/** Tous les identifiants cités par les requêtes, pour le contrôle 0. */
export function usedIds(): string[] {
  const queries = [
    ...TYPE_GROUPS.map((group) => typeQuery(Object.keys(group.types), group.filter)),
    inFranceQuery(['Q142']),
    subclassesQuery('Q142'),
    localNamesQuery(['Q142']),
    merimeeQuery,
    famousMonumentsQuery,
    castlesAmongQuery(['Q142']),
    protectedAmongQuery(['Q142']),
    ...Object.values(OVERSEAS_TYPES).flatMap((types) => Object.keys(types).map(subclassesQuery)),
    overseasQuery([0, 0, 0, 0]),
    merimeeItemsQuery([]),
    detailsQuery(['Q142']),
  ].join('\n');
  return [...new Set([...queries.matchAll(/\bwdt?:([PQ]\d+)/g)].map((match) => match[1] ?? ''))].sort();
}
