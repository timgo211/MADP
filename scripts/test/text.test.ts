import { describe, expect, it } from 'vitest';
import { fileNameOf, toImage } from '../lib/commons.ts';
import { htmlToText, normalizeName, safeUrl, truncate } from '../lib/text.ts';

describe('texte', () => {
  it('nettoie le HTML et les entités', () => {
    expect(htmlToText('<p>Crit&#xe8;re &amp; <em>baie</em></p><p>Fin</p>')).toBe('Critère & baie Fin');
  });
  it('rapproche les noms équivalents', () => {
    expect(normalizeName("Église de l'Œuvre")).toBe(normalizeName('eglise, oeuvre'));
  });
  it('coupe à la fin d’une phrase', () => {
    expect(truncate('Une phrase. Une autre phrase plus longue.', 18)).toBe('Une phrase.');
  });
  it('complète ou refuse une adresse', () => {
    expect(safeUrl('www.musee.fr')).toBe('https://www.musee.fr/');
    expect(safeUrl('aucun')).toBeNull();
  });
});

describe('crédits photo', () => {
  const page = (extmetadata: Record<string, { value: string }>) => ({
    title: 'File:A.jpg',
    imageinfo: [{ url: 'https://upload.wikimedia.org/a/A.jpg?utm_source=x', descriptionurl: 'https://commons.wikimedia.org/wiki/File:A.jpg', extmetadata }],
  });
  it('lit auteur et licence', () => {
    expect(toImage(page({ Artist: { value: '<a href="//x">Ralph</a>' }, LicenseShortName: { value: 'CC BY-SA 4.0' } }))).toEqual({
      url: 'https://upload.wikimedia.org/a/A.jpg', author: 'Ralph', license: 'CC BY-SA 4.0', license_url: null, page: 'https://commons.wikimedia.org/wiki/File:A.jpg',
    });
  });
  it('écarte une photo sans licence', () => {
    expect(toImage(page({ Artist: { value: 'Ralph' } }))).toBeNull();
  });
  it('retrouve le nom du fichier', () => {
    expect(fileNameOf('http://commons.wikimedia.org/wiki/Special:FilePath/Ch%C3%A2teau_fort.jpg')).toBe('Château fort.jpg');
  });
});
