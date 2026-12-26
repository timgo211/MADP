/** Suite d'un article de Wikipédia, tirée de son texte source : assez pour compléter une fiche trop courte. */
import { decodeEntities } from './text.ts';

/** Même limite que pour les introductions. */
const MAX_LENGTH = 600;
const MIN_PARAGRAPH = 80;
/** Remplace un modèle inconnu : le paragraphe qui le contient est écarté, plutôt que d'être cité avec un trou. */
const HOLE = '\uFFFC';
const ROMAN = /^[IVXLC]+$/;

const century = (roman: string): string => `${roman}${roman === 'I' ? 'er' : 'e'}`;
const NUMBER = /^-?\d+([.,]\d+)?$/;
const number = (value: string): string => {
  const text = value.replace(/\s/g, '');
  if (!NUMBER.test(text)) return value.trim();
  const [whole = '', decimals] = text.split(/[.,]/);
  return `${whole.length > 4 ? whole.replace(/\B(?=(\d{3})+$)/g, ' ') : whole}${decimals ? `,${decimals}` : ''}`;
};

/** « 2|ha », « 3.5|km|2 », « 12|à=15|m » : nombre, unité, puis exposants. */
function quantity(args: readonly string[]): string {
  if (args.some((arg) => arg.includes('='))) return HOLE;
  const [value = '', ...units] = args.map((arg) => arg.trim());
  const text = units.map((unit) => (unit === '2' ? '²' : unit === '3' ? '³' : unit === '' ? '' : NUMBER.test(unit) ? HOLE : ` ${unit}`)).join('');
  return `${number(value)}${text}`;
}

/** Texte affiché par un modèle courant. */
function template(source: string): string {
  // Un bloc (infobox, palette, galerie) n'appartient pas aux phrases.
  if (source.includes('\n')) return '';
  const [title = '', ...rest] = source.split('|');
  const name = title.trim().toLowerCase();
  const args = rest.filter((arg) => !/^\s*(date|id|p|lang|trad|accord|groupe|nom|texte|source)\s*=/.test(arg));
  const [first = '', second = '', third = ''] = args.map((arg) => arg.replace(/^\s*\d\s*=/, '').trim());

  if (/^(sfn|efn|note|refsou|refnec|refins|référence (souhaitée|nécessaire|insuffisante|à confirmer)|source (insuffisante|à préciser)|,|coord|quoi|secsou|r|harv\w*|clr|clear|article détaillé|voir)$/.test(name)) return args.length === 1 && /^(refnec|référence (nécessaire|souhaitée))$/.test(name) ? first : '';
  if (/^(quand|pas clair|lequel|c'est à dire|passage non neutre|nobr|nobr romains|noble|noble-|souverain-?|souverain[23]|citation|incise|abréviation|date[-+]?|date républicaine|exp|e|er|mlle|en langue)$/.test(name)) {
    if (name === 'citation') return `« ${first} »`;
    if (name === 'incise') return second === 'stop' ? ` – ${first}` : ` – ${first} –`;
    if (name === 'e' || name === 'er') return `${name}${first ? ` ${first}` : ''}`;
    if (name === 'mlle') return `Mlle ${first}`;
    if (name === 'souverain2') return second ? `${first} ${second}` : first;
    if (name === 'en langue') return second;
    if (name.startsWith('date') && name !== 'date républicaine') return [first, second, third].filter(Boolean).join(' ').replace(/^1 (?=\p{L})/u, '1er ');
    return first;
  }
  if (/^(unité|nombre|nb|tmp)$/.test(name)) return quantity(name === 'tmp' && !second ? [first, '°C'] : args);
  if (name === 'euro') return `${number(first)} €`;
  if (name.startsWith('formatnum')) return number(name.replace(/^formatnum\s*:?/, '') || first);
  if (/^-?(s|sp|s2|siècle|s mini)-?$/.test(name)) {
    const romans = args.map((arg) => arg.trim()).filter((arg) => ROMAN.test(arg));
    if (romans.length === 0 || args.some((arg) => !ROMAN.test(arg.trim()) && !/^(e|er|s|-|et|ou|au|)$/.test(arg.trim()))) return HOLE;
    const link = args.map((arg) => arg.trim()).find((arg) => /^(et|ou|au)$/.test(arg)) ?? (/^-?sp/.test(name) ? '-' : 'et');
    const text = romans.map(century).join(link === '-' ? '-' : ` ${link} `);
    return `${text} ${romans.length > 1 ? 'siècles' : 'siècle'}${name.startsWith('-') ? ' av. J.-C.' : ''}`;
  }
  const named = /^([ivxlc]+)(er|e)( siècle)?$/.exec(name);
  if (named?.[1]) return `${named[1].toUpperCase()}${named[2]}${named[3] ?? (first === 's' ? ' siècle' : '')}`;
  const ordinal = /^(\d+)(er|re|e|ère|ème)$/.exec(name);
  if (ordinal) return `${ordinal[1]}${ordinal[2]?.replace('ère', 're').replace('ème', 'e')}${first ? ` ${first}` : ''}`;
  if (/^(henri|louis|jean|françois|napoléon|hugues|guillaume|charles|philippe) [ivxer]+$/.test(name)) return title.trim();
  if (/^(n°|numéro)$/.test(name)) return `no ${first}`.replace('no ', 'n° ');
  if (/^(lang|langue)$/.test(name)) return second || HOLE;
  if (/^lien$/.test(name)) return args.some((arg) => arg.includes('=')) ? HOLE : second && !/^\w\w$/.test(second) ? second : first;
  if (/^(mgr|mme|m\.|dr|etc\.?|et al\.)$/.test(name)) return `${title.trim()}${name === 'etc' ? '.' : ''}${first ? ` ${first}` : ''}`;
  if (/^['’3]$/.test(name)) return name === '3' ? '³' : '’';
  if (name === '...') return '…';
  return HOLE;
}

/** Texte source → lignes de texte simple, titres de section gardés sous la forme « == Titre == ». */
function plain(source: string): string {
  let text = source
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<ref\b[^>]*\/>/gi, '')
    .replace(/<ref\b[\s\S]*?<\/ref>/gi, '')
    .replace(/<(gallery|math|timeline|imagemap|table|poem|blockquote)\b[\s\S]*?<\/\1>/gi, '\n');
  // De l'intérieur vers l'extérieur : un modèle peut en contenir d'autres.
  for (let before = ''; before !== text; ) {
    before = text;
    text = text.replace(/\{\{([^{}]*)\}\}/g, (_, body: string) => template(body));
  }
  text = text.replace(/\{\|[\s\S]*?\n\|\}/g, '\n');
  for (let before = ''; before !== text; ) {
    before = text;
    text = text.replace(/\[\[([^[\]]*)\]\]/g, (_, body: string) => {
      if (/^\s*:?\s*(fichier|file|image|catégorie|category)\s*:/i.test(body)) return '';
      return body.includes('|') ? body.slice(body.lastIndexOf('|') + 1) : body.replace(/^:/, '');
    });
  }
  return decodeEntities(
    text
      .replace(/\[https?:\/\/\S+ ([^\]]+)\]/g, '$1')
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<sup>([^<]*)<\/sup>/gi, '$1')
      .replace(/<\/?[a-z][^>]*>/gi, '')
      // « l'''Auberge'' » : une apostrophe, puis l'italique.
      .replace(/(?<=(?:^|[^\p{L}])(?:[cdjlmnst]|qu))'{3,4}/giu, '’')
      .replace(/'{2,}/g, ''),
  );
}

const tidy = (line: string): string =>
  line
    .replace(/[\s\u00A0\u202F]+/g, ' ')
    .replace(/\s*\(\s*[,;]?\s*\)/g, '')
    .replace(/\(\s+/g, '(')
    .replace(/\s+([,.)])/g, '$1')
    .replace(/– ([,.])/g, '$1')
    .replace(/\.…$/, '.')
    .trim();

/** Sections sans intérêt pour une fiche. */
const SKIPPED = /^(notes?\b|r[ée]f[ée]rences|sources?\b|bibliographi|pour approfondir|voir aussi|annexes?|liens?\b|articles?\b|galeries?|images?|photo|iconographie|filmographie|discographie|personnalit|h[ée]raldique|blason|d[ée]mographi|population|transports?|acc[èe]s|aux alentours|[àa] proximit|communes? |liste|horaires|visites?\b|propri[ée]taires?|m[ée]dias|dans la culture|jumelage|politique|administration|urbanisme|typologie|intercommunalit|toponym|[ée]tymolog|d[ée]nomination|noms?\b|climat|équipe|palmar|r[ée]sultats|sports?\b)/i;
/** Utiles, mais le résumé dit déjà souvent où est le lieu et s'il est protégé. */
const SECONDARY = /^(localisation|situation|emplacement|g[ée]ographie|protections?|classement|statut)/i;
/** Phrases qui s'appuient sur ce qui n'est pas repris. */
const DANGLING = /^(cependant|toutefois|mais|or|en effet|ainsi|de plus|en outre|par ailleurs|enfin|ensuite|puis|cel(ui|le)-ci|ceux-ci|celles-ci|ce(tte)? derni|ces derni|ils?\b|elles?\b|on y|y |les deux|l'autre|une autre|un autre|d'autres|aussi|également|à cette|cet(te)? |ces? )|ci-(contre|dessous|dessus|après|joint)|(image|photo|carte|tableau|plan|figure) (à|de) (droite|gauche|suivant)/i;

/** « Le manoir est situé sur la commune de Rougé » : la fiche le dit déjà. */
const isOnlyPlace = (paragraph: string): boolean => paragraph.length < 220 && /(situ[ée]e?s?|se situe|se trouve|sise?s?)(?= )/.test(paragraph) && /(commune|département|municipalité|région)/.test(paragraph) && !/\d{3}/.test(paragraph);

/** Phrases toutes faites de l'Insee, et témoignages à la première personne. */
const OFF_TOPIC = /cat[ée]goris[ée]e|unité urbaine|aire d['’]attraction|\bInsee\b|\b(je|j['’]ai|me suis|mes)\b/i;

function isUsable(paragraph: string): boolean {
  return (
    paragraph.length >= MIN_PARAGRAPH &&
    !paragraph.includes(HOLE) &&
    /^[\p{Lu}«"]/u.test(paragraph) &&
    /[.!?»…]$/.test(paragraph) &&
    !/https?:|[{}[\]|<>=]|\(\?\)|\s,|,,/.test(paragraph) &&
    !DANGLING.test(paragraph) &&
    !OFF_TOPIC.test(paragraph) &&
    !isOnlyPlace(paragraph) &&
    (paragraph.match(/\(/g)?.length ?? 0) === (paragraph.match(/\)/g)?.length ?? 0) &&
    (paragraph.match(/«/g)?.length ?? 0) === (paragraph.match(/»/g)?.length ?? 0)
  );
}

/** Premier vrai paragraphe après l'introduction, de préférence dans une section qui décrit ou raconte le lieu. */
export function nextParagraph(source: string): string | null {
  const sections = plain(source).split(/^==(?!=)/m).slice(1);
  const candidates = sections.flatMap((section) => {
    const end = section.indexOf('==');
    const title = section.slice(0, end).trim();
    if (end === -1 || SKIPPED.test(title)) return [];
    // Sous une section utile, une sous-section peut ne pas l'être.
    let isSkipped = false;
    for (const line of section.slice(end + 2).split('\n')) {
      const heading = /^=+\s*(.*?)\s*=+\s*$/.exec(line);
      if (heading) isSkipped = SKIPPED.test(heading[1] ?? '');
      else if (!isSkipped && !/^\s*[*#:;|!]/.test(line) && isUsable(tidy(line))) return [{ text: tidy(line), isSecondary: SECONDARY.test(title) }];
    }
    return [];
  });
  return (candidates.find(({ isSecondary }) => !isSecondary) ?? candidates[0])?.text ?? null;
}

/** Fin de phrase, sauf après une abréviation ou une initiale. */
const SENTENCE_END = /(?<!\b(?:\p{Lu}|av|ap|apr|M|MM|Mme|Mgr|Dr|St|Ste|env|cf|etc|vol|no|p|ex|dir|éd)|J\.-C)[.!?…](?: »)?(?= |$)/gu;

/** L'introduction, puis autant de phrases de la suite que la place le permet. Nul si aucune n'entre. */
export function longerExtract(intro: string, source: string, max = MAX_LENGTH): string | null {
  const paragraph = nextParagraph(source);
  if (!paragraph) return null;
  // Certains articles répètent leur introduction.
  if (paragraph.slice(0, 60) === intro.slice(0, 60)) return paragraph.length > intro.length && paragraph.length <= max ? paragraph : null;
  const start = `${intro}${/[.!?…»]$/.test(intro) ? '' : '.'} `;
  const ends = [...paragraph.matchAll(SENTENCE_END)].map((match) => match.index + match[0].length).filter((end) => start.length + end <= max);
  const end = ends.at(-1);
  return end ? start + paragraph.slice(0, end) : null;
}
