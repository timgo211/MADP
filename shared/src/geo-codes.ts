/**
 * Découpage administratif : départements, régions actuelles et anciennes, collectivités.
 * Codes : https://www.insee.fr/fr/information/7929495 et Code officiel géographique.
 */
export type Bbox = readonly [west: number, south: number, east: number, north: number];

interface LegacyRegion {
  name: string;
  current: string;
  departments: readonly string[];
}

export const CURRENT_REGIONS: Readonly<Record<string, string>> = {
  '01': 'Guadeloupe',
  '02': 'Martinique',
  '03': 'Guyane',
  '04': 'La Réunion',
  '06': 'Mayotte',
  '11': 'Île-de-France',
  '24': 'Centre-Val de Loire',
  '27': 'Bourgogne-Franche-Comté',
  '28': 'Normandie',
  '32': 'Hauts-de-France',
  '44': 'Grand Est',
  '52': 'Pays de la Loire',
  '53': 'Bretagne',
  '75': 'Nouvelle-Aquitaine',
  '76': 'Occitanie',
  '84': 'Auvergne-Rhône-Alpes',
  '93': "Provence-Alpes-Côte d'Azur",
  '94': 'Corse',
};

export const LEGACY_REGIONS: Readonly<Record<string, LegacyRegion>> = {
  '01': { name: 'Guadeloupe', current: '01', departments: ['971'] },
  '02': { name: 'Martinique', current: '02', departments: ['972'] },
  '03': { name: 'Guyane', current: '03', departments: ['973'] },
  '04': { name: 'La Réunion', current: '04', departments: ['974'] },
  '06': { name: 'Mayotte', current: '06', departments: ['976'] },
  '11': { name: 'Île-de-France', current: '11', departments: ['75', '77', '78', '91', '92', '93', '94', '95'] },
  '21': { name: 'Champagne-Ardenne', current: '44', departments: ['08', '10', '51', '52'] },
  '22': { name: 'Picardie', current: '32', departments: ['02', '60', '80'] },
  '23': { name: 'Haute-Normandie', current: '28', departments: ['27', '76'] },
  '24': { name: 'Centre', current: '24', departments: ['18', '28', '36', '37', '41', '45'] },
  '25': { name: 'Basse-Normandie', current: '28', departments: ['14', '50', '61'] },
  '26': { name: 'Bourgogne', current: '27', departments: ['21', '58', '71', '89'] },
  '31': { name: 'Nord-Pas-de-Calais', current: '32', departments: ['59', '62'] },
  '41': { name: 'Lorraine', current: '44', departments: ['54', '55', '57', '88'] },
  '42': { name: 'Alsace', current: '44', departments: ['67', '68'] },
  '43': { name: 'Franche-Comté', current: '27', departments: ['25', '39', '70', '90'] },
  '52': { name: 'Pays de la Loire', current: '52', departments: ['44', '49', '53', '72', '85'] },
  '53': { name: 'Bretagne', current: '53', departments: ['22', '29', '35', '56'] },
  '54': { name: 'Poitou-Charentes', current: '75', departments: ['16', '17', '79', '86'] },
  '72': { name: 'Aquitaine', current: '75', departments: ['24', '33', '40', '47', '64'] },
  '73': { name: 'Midi-Pyrénées', current: '76', departments: ['09', '12', '31', '32', '46', '65', '81', '82'] },
  '74': { name: 'Limousin', current: '75', departments: ['19', '23', '87'] },
  '82': { name: 'Rhône-Alpes', current: '84', departments: ['01', '07', '26', '38', '42', '69', '73', '74'] },
  '83': { name: 'Auvergne', current: '84', departments: ['03', '15', '43', '63'] },
  '91': { name: 'Languedoc-Roussillon', current: '76', departments: ['11', '30', '34', '48', '66'] },
  '93': { name: "Provence-Alpes-Côte d'Azur", current: '93', departments: ['04', '05', '06', '13', '83', '84'] },
  '94': { name: 'Corse', current: '94', departments: ['2A', '2B'] },
};

/** Collectivités d'outre-mer. Les rectangles englobent les lagons et les îlots. */
export const COLLECTIVITIES: Readonly<Record<string, { name: string; bboxes: readonly Bbox[] }>> = {
  '975': { name: 'Saint-Pierre-et-Miquelon', bboxes: [[-56.55, 46.7, -56.05, 47.2]] },
  '977': { name: 'Saint-Barthélemy', bboxes: [[-62.97, 17.84, -62.75, 17.99]] },
  '978': { name: 'Saint-Martin', bboxes: [[-63.17, 18.03, -62.97, 18.14]] },
  '984': {
    name: 'Terres australes et antarctiques françaises',
    bboxes: [
      [68.3, -50.2, 70.8, -48.3], // Kerguelen
      [50.0, -46.7, 52.5, -45.8], // Crozet
      [77.3, -38.9, 77.8, -37.6], // Saint-Paul et Amsterdam
      [136.0, -90.0, 142.0, -60.0], // Terre Adélie
      [40.2, -22.5, 40.5, -22.2], // Europa
      [39.5, -21.7, 39.9, -21.3], // Bassas da India
      [42.6, -17.2, 42.9, -16.9], // Juan de Nova
      [47.2, -11.7, 47.5, -11.4], // Glorieuses
      [54.4, -16.0, 54.6, -15.8], // Tromelin
    ],
  },
  '986': { name: 'Wallis-et-Futuna', bboxes: [[-178.4, -14.5, -175.9, -13.0]] },
  '987': { name: 'Polynésie française', bboxes: [[-155.0, -28.5, -134.0, -7.5]] },
  '988': { name: 'Nouvelle-Calédonie', bboxes: [[157.0, -23.5, 172.5, -17.5]] },
};

export interface AdminCodes {
  region_current: string;
  region_legacy: string;
}

const BY_DEPARTMENT: ReadonlyMap<string, AdminCodes> = new Map([
  ...Object.entries(LEGACY_REGIONS).flatMap(([code, region]) =>
    region.departments.map((dept): [string, AdminCodes] => [
      dept,
      { region_current: `R-${region.current}`, region_legacy: `L-${code}` },
    ]),
  ),
  ...Object.keys(COLLECTIVITIES).map((code): [string, AdminCodes] => [
    code,
    { region_current: `C-${code}`, region_legacy: `C-${code}` },
  ]),
]);

export const DEPARTMENT_CODES: readonly string[] = [...BY_DEPARTMENT.keys()].sort();

/** Région actuelle et ancienne région d'un département ou d'une collectivité. */
export function regionsOf(dept: string): AdminCodes {
  const codes = BY_DEPARTMENT.get(dept);
  if (!codes) throw new Error(`Département inconnu : ${dept}`);
  return codes;
}

/** Collectivité contenant ce point, ou null. */
export function collectivityAt(lat: number, lng: number): string | null {
  for (const [code, { bboxes }] of Object.entries(COLLECTIVITIES)) {
    if (bboxes.some(([w, s, e, n]) => lng >= w && lng <= e && lat >= s && lat <= n)) return code;
  }
  return null;
}
