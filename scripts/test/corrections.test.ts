import { describe, expect, it } from 'vitest';
import { corrector, loadCorrections, tidy } from '../lib/corrections.ts';
import { readDetails } from '../lib/details.ts';

describe('coquilles', () => {
  it('rend les apostrophes, « œ » et tirets devenus invisibles', () => {
    expect(tidy('L\x92\x9cuvre d\x92un ch\x9cur \x96 dit-on\x85')).toBe('L’œuvre d’un chœur – dit-on…');
    expect(tidy("son \x9cœuvre, quartier d'\x92Empalot")).toBe('son œuvre, quartier d’Empalot');
  });
  it('retire les espaces en trop, sans toucher aux points de suspension ni à une date manquante', () => {
    expect(tidy('Bâti ( vers 1750) , puis agrandi . Fin .')).toBe('Bâti (vers 1750), puis agrandi. Fin.');
    for (const kept of ['Pupitres, ...).', 'Un silo ... ) à côté', 'En , Antoine en hérite.', "Les 'mas' anciens", 'Est-ce « ouvert » ?']) expect(tidy(kept)).toBe(kept);
  });
  it("répare les codes affichés, l'apostrophe suivie d'un espace, les siècles coupés et les lettres soudées", () => {
    expect(tidy('Le jardin.&nbsp,Sur 6&nbsp,000&nbsp,m²&nbsp,, un bassin.&nbsp,')).toBe('Le jardin. Sur 6 000 m², un bassin.');
    expect(tidy("L' allée du XIII e siècle, d’une superﬁcie")).toBe("L'allée du XIIIe siècle, d’une superficie");
  });
  it("corrige l'extrait voulu, dans le bon champ, une seule fois", () => {
    const correct = corrector([{ place_id: 'Q1', field: 'description', before: 'un muolin à eau', after: 'un moulin à eau', reason: 'faute de frappe' }]);
    const once = correct('Q1', 'description', 'Il y a un muolin à eau.');
    expect(once).toBe('Il y a un moulin à eau.');
    expect(correct('Q1', 'description', once)).toBe(once);
    expect(correct('Q1', 'name', 'un muolin à eau')).toBe('un muolin à eau');
    expect(correct('Q2', 'description', 'un muolin à eau')).toBe('un muolin à eau');
    expect(correct('Q1', 'description', null)).toBeNull();
  });
  it('est appliqué à tout le catalogue publié', async () => {
    const [corrections, details] = await Promise.all([loadCorrections(), readDetails()]);
    const left = corrections.filter(({ place_id, field, before }) => field === 'description' && details.get(place_id)?.description?.includes(before));
    expect(left).toEqual([]);
    expect([...details.values()].filter(({ description }) => description && tidy(description) !== description)).toEqual([]);
  });
});
