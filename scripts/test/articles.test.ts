import { describe, expect, it } from 'vitest';
import { longerExtract, nextParagraph } from '../lib/articles.ts';
import { withExtract } from '../lib/merge.ts';
import { articleTitle } from '../lib/text.ts';

const article = (body: string) => `{{Infobox Monument\n| nom = Menhir\n| image = [[Fichier:a.jpg]]\n}}\nLe '''menhir''' est un [[mégalithe]].\n\n${body}`;
const long = 'Le menhir mesure {{unité|4,60|m}} de hauteur, et sa face nord porte une croix gravée au {{s-|XVIII}}<ref name="a">Voir {{sfn|Le Roux|p=3}}</ref>.';
const clean = 'Le menhir mesure 4,60 m de hauteur, et sa face nord porte une croix gravée au XVIIIe siècle.';

describe('suite des articles', () => {
  it('rend un paragraphe lisible : liens, modèles, notes et images', () => {
    expect(nextParagraph(article(`== Description ==\n[[Fichier:b.jpg|vignette|Vue du [[menhir]]]]\n${long}`))).toBe(clean);
    expect(nextParagraph(article("== Histoire ==\nLe site fut fouillé le {{date-|1 mai 1904}} par l'[[Paul Labrie|abbé Labrie]], qui y trouva {{unité|12500}} éclats aux {{s2-|XV|XVI}} dit-on."))).toBe(
      "Le site fut fouillé le 1er mai 1904 par l'abbé Labrie, qui y trouva 12 500 éclats aux XVe et XVIe siècles dit-on.",
    );
  });
  it("garde l'apostrophe collée à l'italique", () => {
    expect(nextParagraph(article("== Histoire ==\nLe bâtiment ouvre en 1936 sous le nom de l'''Auberge du pin'', face aux collines de Saint-Péray, en Ardèche."))).toContain('de l’Auberge du pin, face');
  });
  it('préfère décrire le lieu que répéter où il est', () => {
    const place = "Le menhir est situé sur la commune de Dol-de-Bretagne, dans le département français d'Ille-et-Vilaine.";
    expect(nextParagraph(article(`== Localisation ==\n${place}\n== Description ==\n${long}`))).toBe(clean);
    expect(nextParagraph(article(`== Localisation ==\n${place}`))).toBeNull();
  });
  it('écarte un paragraphe troué, une liste, une section de sources ou une suite de phrase', () => {
    expect(nextParagraph(article(`== Description ==\n${long.replace('{{unité|4,60|m}}', '{{modèle inconnu|4}}')}`))).toBeNull();
    expect(nextParagraph(article(`== Description ==\n* ${long}`))).toBeNull();
    expect(nextParagraph(article(`== Notes et références ==\n${long}`))).toBeNull();
    expect(nextParagraph(article(`== Description ==\nCependant, ${long}`))).toBeNull();
  });
  it('coupe à la fin d’une phrase, sans dépasser la limite', () => {
    const source = article('== Histoire ==\nBâti par M. de La Tour au Ier siècle av. J.-C. selon la légende locale, le lieu est célèbre. Il fut ensuite oublié pendant plusieurs siècles.');
    expect(longerExtract('Un menhir.', source, 120)).toBe('Un menhir. Bâti par M. de La Tour au Ier siècle av. J.-C. selon la légende locale, le lieu est célèbre.');
    expect(longerExtract('Un menhir.', source, 60)).toBeNull();
  });
  it("ne remplace qu'un texte trop court ou déjà pris à Wikipédia, et seulement par un plus long", () => {
    const ministry = { description: 'x'.repeat(150), description_source: 'merimee' };
    expect(withExtract(ministry, 'y'.repeat(300))).toEqual(ministry);
    expect(withExtract({ description: 'Court.', description_source: 'merimee' }, 'Bien plus long.')).toEqual({ description: 'Bien plus long.', description_source: 'wikipedia' });
    expect(withExtract({ description: 'Assez long.', description_source: 'wikipedia' }, 'Court.')).toMatchObject({ description: 'Assez long.' });
  });
  it("retrouve le titre d'un article d'après son adresse", () => {
    expect(articleTitle('https://fr.wikipedia.org/wiki/Cluse_des_H%C3%B4pitaux')).toBe('Cluse des Hôpitaux');
  });
});
