export const CATEGORY_CODES = [
  'unesco',
  'legende_mythe',
  'megalithe',
  'village_remarquable',
  'lieu_memoire',
  'site_naturel',
  'gastronomie',
  'musee',
  'art_et_histoire',
  'site_classe',
  'monument_historique',
  'patois_local',
] as const;

export type CategoryCode = (typeof CATEGORY_CODES)[number];

export const CATEGORIES: Readonly<Record<CategoryCode, { label: string; color: string }>> = {
  unesco: { label: 'UNESCO', color: '#B8884A' },
  legende_mythe: { label: 'Légendes', color: '#6E4567' },
  megalithe: { label: 'Mégalithes', color: '#7D6B58' },
  village_remarquable: { label: 'Villages remarquables', color: '#C4785F' },
  lieu_memoire: { label: 'Lieux de mémoire', color: '#5F6B75' },
  site_naturel: { label: 'Sites naturels', color: '#3F6B4F' },
  gastronomie: { label: 'Gastronomie', color: '#8A8738' },
  musee: { label: 'Musées', color: '#2F4E73' },
  art_et_histoire: { label: "Villes d'art et d'histoire", color: '#C4785F' },
  site_classe: { label: 'Sites classés', color: '#3F6B4F' },
  monument_historique: { label: 'Monuments historiques', color: '#9C3F2E' },
  patois_local: { label: 'Noms en langue régionale', color: '#6E4567' },
};

/** La première catégorie de CATEGORY_CODES l'emporte : elle donne la couleur du pin. */
export function mainCategory(categories: readonly CategoryCode[]): CategoryCode {
  const main = CATEGORY_CODES.find((code) => categories.includes(code));
  if (!main) throw new Error('Un lieu doit avoir au moins une catégorie');
  return main;
}

export function isCategory(value: string): value is CategoryCode {
  return (CATEGORY_CODES as readonly string[]).includes(value);
}
