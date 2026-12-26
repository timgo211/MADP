const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (match, code: string) => {
    if (code.startsWith('#')) {
      const hex = code[1]?.toLowerCase() === 'x';
      return String.fromCodePoint(Number.parseInt(code.slice(hex ? 2 : 1), hex ? 16 : 10));
    }
    return ENTITIES[code] ?? match;
  });
}

export function htmlToText(html: string): string {
  return decodeEntities(html.replace(/<\/p>|<br[^>]*>/g, ' ').replace(/<[^>]+>/g, ''))
    .replace(/\s+/g, ' ')
    .trim();
}

/** Coupe à la fin d'une phrase, sans dépasser `max` caractères. */
export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const end = cut.lastIndexOf('. ');
  return end > max / 2 ? cut.slice(0, end + 1) : `${cut.slice(0, cut.lastIndexOf(' '))}…`;
}

/** Forme comparable d'un nom : sans accents, casse, ponctuation ni mots de liaison. */
export function normalizeName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b(le|la|les|l|de|du|des|d|et|a|au|aux|dit|dite)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const capitalize = (text: string): string => text.charAt(0).toLocaleUpperCase('fr') + text.slice(1);

export function safeUrl(value: string | undefined): string | null {
  const text = value?.trim();
  if (!text) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    return url.hostname.includes('.') ? url.href : null;
  } catch {
    return null;
  }
}

export function parseNumber(value: string | undefined): number | null {
  const number = Number.parseFloat(value ?? '');
  return Number.isFinite(number) ? number : null;
}

/** « commune du Mans », « commune d'Albi ». */
export function inCommune(commune: string): string {
  if (/^Les? /.test(commune)) return `commune ${commune.startsWith('Les') ? 'des' : 'du'} ${commune.replace(/^Les? /, '')}`;
  return `commune ${/^[AEIOUÉÈÊÎÔ]/i.test(commune) ? "d'" : 'de '}${commune}`;
}

/** Titre d'un article d'après son adresse : « …/wiki/Pointe_du_Raz » → « Pointe du Raz ». */
export const articleTitle = (url: string): string => decodeURIComponent(url.replace(/^.*\/wiki\//, '')).replace(/_/g, ' ');
