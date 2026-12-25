/** Langues régionales parlées dans chaque département : un nom breton n'a de sens qu'en Bretagne. */
import type { WikidataDetails } from './normalized.ts';

const DEPARTMENTS_BY_LANGUAGE: Readonly<Record<string, string>> = {
  br: '22 29 35 44 56',
  oc: '03 04 05 06 07 09 11 12 13 15 16 19 23 24 26 30 31 32 33 34 38 40 42 43 46 47 48 63 64 65 66 81 82 83 84 87',
  co: '2A 2B',
  eu: '64',
  ca: '66',
  gsw: '57 67 68',
  frp: '01 25 26 38 39 42 69 71 73 74',
  pcd: '02 59 60 62 80',
  nrm: '14 27 50 61 76',
  vls: '59',
  gcf: '971 972 977 978',
  gcr: '973',
  rcf: '974',
  swb: '976',
  wls: '986',
  fud: '986',
  ty: '987',
};

/** Dans un même département, la langue au territoire le plus petit passe d'abord. */
const LANGUAGES = Object.entries(DEPARTMENTS_BY_LANGUAGE)
  .map(([lang, departments]) => ({ lang, departments: new Set(departments.split(' ')) }))
  .sort((a, b) => a.departments.size - b.departments.size);

const ORIGINS = ['natif', 'officiel', 'surnom', 'libelle'] as const;

type LocalName = WikidataDetails['local_names'][number];

export function pickLocalName(names: readonly LocalName[], dept: string): LocalName | null {
  const spoken = LANGUAGES.filter(({ departments }) => departments.has(dept)).map(({ lang }) => lang);
  const rank = (name: LocalName): number => ORIGINS.indexOf(name.origin) * 100 + spoken.indexOf(name.lang);
  return (
    names
      .filter((name) => spoken.includes(name.lang))
      .toSorted((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))[0] ?? null
  );
}
