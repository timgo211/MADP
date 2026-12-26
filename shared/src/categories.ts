export const CATEGORY_CODES = [
  'unesco',
  'legende_mythe',
  'megalithe',
  'village_remarquable',
  'lieu_memoire',
  'site_naturel',
  'gastronomie',
  'musee',
  'chateau',
  'art_et_histoire',
  'site_classe',
  'monument_historique',
  'architecture_contemporaine',
  // Après les monuments : une abbaye dont le jardin est labellisé reste une abbaye.
  'maison_illustre',
  'jardin_remarquable',
  'patrimoine_outre_mer',
] as const;

export type CategoryCode = (typeof CATEGORY_CODES)[number];

export const CATEGORIES: Readonly<Record<CategoryCode, { label: string; singular: string; color: string; /** Même teinte, éclaircie pour rester lisible sur fond sombre. */ dark: string }>> = {
  unesco: { label: 'UNESCO', singular: 'UNESCO', color: '#B8884A', dark: '#C99A5C' },
  legende_mythe: { label: 'Légendes', singular: 'Légende', color: '#6E4567', dark: '#A9649C' },
  megalithe: { label: 'Mégalithes', singular: 'Mégalithe', color: '#7D6B58', dark: '#A08C76' },
  village_remarquable: { label: 'Villages remarquables', singular: 'Village remarquable', color: '#C4785F', dark: '#DB8F76' },
  lieu_memoire: { label: 'Lieux de mémoire', singular: 'Lieu de mémoire', color: '#5F6B75', dark: '#93A3B1' },
  site_naturel: { label: 'Sites naturels', singular: 'Site naturel', color: '#3F6B4F', dark: '#5C9E78' },
  gastronomie: { label: 'Gastronomie', singular: 'Gastronomie', color: '#8A8738', dark: '#AAA64B' },
  musee: { label: 'Musées', singular: 'Musée', color: '#2F4E73', dark: '#5F86CF' },
  chateau: { label: 'Châteaux', singular: 'Château', color: '#9A6BB0', dark: '#BF92D6' },
  architecture_contemporaine: { label: 'Architecture contemporaine', singular: 'Architecture contemporaine', color: '#5B8FBF', dark: '#86BEEA' },
  maison_illustre: { label: 'Maisons des Illustres', singular: 'Maison des Illustres', color: '#D4A72C', dark: '#DDB540' },
  jardin_remarquable: { label: 'Jardins remarquables', singular: 'Jardin remarquable', color: '#7DAA5A', dark: '#96C873' },
  art_et_histoire: { label: "Villes d'art et d'histoire", singular: "Ville d'art et d'histoire", color: '#C4785F', dark: '#DB8F76' },
  site_classe: { label: 'Sites classés', singular: 'Site classé', color: '#3F6B4F', dark: '#5C9E78' },
  monument_historique: { label: 'Monuments historiques', singular: 'Monument historique', color: '#9C3F2E', dark: '#D0604E' },
  // Collectivités où le classement national ne s'applique pas ou peu : églises, forts, phares, sites archéologiques.
  patrimoine_outre_mer: { label: "Patrimoine d'outre-mer", singular: "Patrimoine d'outre-mer", color: '#2E7F86', dark: '#3DA9B0' },
};

export const categoryColor = (code: CategoryCode, isDark: boolean): string => CATEGORIES[code][isDark ? 'dark' : 'color'];

/** La première catégorie de CATEGORY_CODES l'emporte : elle donne la couleur du pin. */
export function mainCategory(categories: readonly CategoryCode[]): CategoryCode {
  const main = CATEGORY_CODES.find((code) => categories.includes(code));
  if (!main) throw new Error('Un lieu doit avoir au moins une catégorie');
  return main;
}

export function isCategory(value: string): value is CategoryCode {
  return (CATEGORY_CODES as readonly string[]).includes(value);
}
