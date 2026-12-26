/** Nom d'auteur lisible à partir du champ libre de Wikimedia Commons. */

const UNNAMED = 'Auteur non renseigné';
const creditedTo = (name: string): string => `${UNNAMED} · crédit : ${name}`;

/** Phrases toutes faites qui entourent un nom. */
const SENTENCES: readonly RegExp[] = [
  /Please credit this with\s*:\s*©?\s*(.+?) in the immediate vicinity/i,
  /^This (?:illustration|photo|image|picture|photograph|file) (?:was made|has been taken|was taken|was created) by (.+?)(?: and released.*|\. .*|\.)?$/i,
  /^Ce fichier est une réalisation d(?:e |u |['’])(.+?)\. /i,
  /^(.+?) You are free to use this picture/i,
];
const UPLOADER = /(?:\b(?:Photographer and|The) )?\boriginal uploader was (.+?) at (?:\S+ Wikipedia|[\w.-]+\.wikipedia(?:\.org)?)\b.*$/i;

export function creditOf(raw: string): string {
  const text = raw.replace(/\s+/g, ' ').trim();

  const assumed = /^No machine-readable author provided\.\s*(.+?) assumed/i.exec(text)?.[1];
  if (assumed) return creditedTo(tidy(assumed));

  // La même phrase, quand Commons répond en français.
  const supposed = /^L[’']auteur n[’']a pas pu être identifié automatiquement\. Il est supposé qu[’']il s[’']agit de : (.+?) \(étant donné/i.exec(text)?.[1];
  if (supposed) return creditedTo(tidy(supposed));

  const uploader = UPLOADER.exec(text);
  if (uploader?.[1]) {
    // Le nom écrit avant la phrase est celui du photographe.
    const photographer = tidy(text.slice(0, uploader.index));
    if (photographer) return photographer;
    return /photographer and original/i.test(text) ? tidy(uploader[1]) : creditedTo(tidy(uploader[1]));
  }

  if (/^(own work|travail personnel|self[- ]made)$/i.test(text)) return UNNAMED;
  if (/^(unknown|inconnu|anonym)/i.test(text)) {
    const rest = tidy(text.replace(/unknown author( or not provided)?/gi, '').replace(/^(unknown|inconnue?|anonym\w*)(?!\p{L})/iu, ''));
    return rest ? `Auteur inconnu, ${rest}` : 'Auteur inconnu';
  }

  const quoted = SENTENCES.map((sentence) => sentence.exec(text)?.[1]).find(Boolean);
  // Seule trace de l'auteur : l'adresse de sa page.
  return tidy(quoted ?? text) || (/^https?:\/\/(\S+)/.exec(text)?.[1] ?? UNNAMED);
}

/** Retire ce qui n'est pas le nom : liens, pages de discussion, licence déjà affichée à côté. */
function tidy(text: string): string {
  const clean = text
    .replace(/\s*[([]?https?:\/\/[^\s)\]]+[)\]]?/g, '')
    .replace(/\s*\((?:talk|discuter|discussion|d)?(?:\s*[·|]\s*)?(?:contribs|contributions)?\)/gi, '')
    .replace(/\s*\([^()]*!\)\s*\d\d:\d\d,.*$/, '')
    .replace(/\s*(?:\/|-|–|,)?\s*\(?(?:via )?Wikimedia Commons\)?(?=$|\s*[-/])/gi, '')
    .replace(/\s*[-/,]\s*CC[- ]BY[\w .-]*$/i, '')
    .replace(/^\(?(?:[a-z]{2,3}:)?(?:User|Utilisateur|Utilisatrice|Benutzer|Gebruiker):([^()]+?)\)?$/i, '$1')
    .replace(/\s*\((?:[a-z]{2,3}:)?(?:User|Utilisateur|Benutzer|Gebruiker):[^()]*\)/gi, '')
    .replace(/(?:[a-z]{2,3}:)?\b(?:User|Utilisateur|Benutzer|Gebruiker):/gi, '')
    .replace(/\s+(?:at|on) (?:(?:the )?[\w-]+(?: language)? Wikipedia|[a-z]{2}\.wikipedia(?:\.org)?)\b/gi, '')
    .replace(/~commonswiki/g, '')
    .replace(/\s*(?:Camera|Object) location.*$/, '')
    .replace(/\s*(?:Cette photo a été prise par|View this and other nearby images).*$/i, '')
    .replace(/^(?:I, the copyright holder|You may select the license|Gallery:).*$/i, '')
    .replace(/[\s,;:]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
  const [first, second, ...others] = clean.split(' - ');
  return second !== undefined && others.length === 0 && first === second ? second : clean;
}
