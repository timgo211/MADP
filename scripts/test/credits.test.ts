import { expect, it } from 'vitest';
import { creditOf } from '../lib/credits.ts';

it.each([
  ['No machine-readable author provided. Calips assumed (based on copyright claims).', 'Auteur non renseigné · crédit : Calips'],
  ["L’auteur n’a pas pu être identifié automatiquement. Il est supposé qu'il s'agit de : Djiboun fr (étant donné la revendication de droit d’auteur).", 'Auteur non renseigné · crédit : Djiboun fr'],
  ['The original uploader was FRED at French Wikipedia.', 'Auteur non renseigné · crédit : FRED'],
  ['Original uploader was Bruno MARC at fr.wikipedia', 'Auteur non renseigné · crédit : Bruno MARC'],
  ['Photographer and original uploader was Koakoo at fr.wikipedia', 'Koakoo'],
  ['François BERNARDIN The original uploader was Freb at French Wikipedia.', 'François BERNARDIN'],
  ['Clément Perez, original uploader was Clement d34 at fr.wikipedia', 'Clément Perez'],
  ['Unknown authorUnknown author', 'Auteur inconnu'],
  ['Unknown authorUnknown author circa 1900', 'Auteur inconnu, circa 1900'],
  ['Own work', 'Auteur non renseigné'],
  ['fr:User:Valéry Beaud', 'Valéry Beaud'],
  ['Utilisateur:Djampa - User:Djampa', 'Djampa'],
  ['Thbz (talk · contribs)', 'Thbz'],
  ['Édouard Hue (User:EdouardHue)', 'Édouard Hue'],
  ['© Raimond Spekking / CC BY-SA 4.0 (via Wikimedia Commons)', '© Raimond Spekking'],
  ['© Ralph Hammann - Wikimedia Commons', '© Ralph Hammann'],
  ['Claude Truong-Ngoc / Wikimedia Commons - cc-by-sa-4.0', 'Claude Truong-Ngoc'],
  ['This illustration was made by (User:Royonx) and released under the license(s) stated above.', 'Royonx'],
  ['This illustration was made by Peter Potrowl. Please credit this with : © Peter Potrowl in the immediate vicinity of the image.', 'Peter Potrowl'],
  ['Yves Picq http://veton.picq.fr', 'Yves Picq'],
  ["Tau'olunga", "Tau'olunga"],
  ['Havang(nl)', 'Havang(nl)'],
])('%s', (raw, credit) => expect(creditOf(raw)).toBe(credit));
