/* Palette des symboles (site/assets/js/palette-data.js).
 *
 * GABCPalette.iconJob est la seule copie des règles d'icône : palette
 * de l'éditeur, fenêtre d'aide et aide.html l'utilisent (7.2 du plan).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSiteScripts, plain } from './helpers.mjs';

const { GABCPalette: Pal } = loadSiteScripts('palette-data.js');

const find = (title, icon) => {
  const sec = Pal.PALETTE_SECTIONS.find((s) => s[0] === title);
  assert.ok(sec, `section ${title}`);
  const entry = sec[1].find((e) => e[0] === icon);
  assert.ok(entry, `${icon} dans ${title}`);
  return Pal.iconJob(title, entry);
};

test('iconJob : chaque entrée de la palette donne une description complète', () => {
  for (const [title, entries] of Pal.PALETTE_SECTIONS) {
    for (const e of entries) {
      const job = plain(Pal.iconJob(title, e));
      assert.deepEqual(Object.keys(job).sort(), ['code', 'k', 'name', 's', 'staticKind']);
      assert.equal(job.name, e[2]);
      assert.equal(job.code.includes('¦'), false);
    }
  }
});

test('iconJob : clefs, barres, points et texte', () => {
  const clef = Pal.PALETTE_SECTIONS.find((s) => s[0] === 'Clefs');
  const c = Pal.iconJob('Clefs', clef[1][0]);
  assert.equal(c.k, 'clef');
  assert.ok(c.s.startsWith('('));
  assert.equal(find('Rythme', 'g.').staticKind, 'dots1');
  assert.equal(find('Rythme', 'g..').staticKind, 'dots2');
  const bars = Pal.PALETTE_SECTIONS.find((s) => s[0] === 'Barres')[1];
  assert.ok(bars.some((e) => (Pal.iconJob('Barres', e).staticKind || '').startsWith('bar:')));
  const clear = find('Texte', '<clear>');
  assert.deepEqual(plain(clear), { code: '<clear>', name: 'Balise <clear>', s: null, k: null, staticKind: null });
  assert.equal(find('Texte', '<b>').code, '<b></b>');
});

test('Espacement : séparateurs seuls, icône f g / f/g / f//g', () => {
  const sec = Pal.PALETTE_SECTIONS.find((s) => s[0] === 'Espacement');
  assert.ok(sec, 'section Espacement');
  assert.deepEqual(plain(sec[1].map((e) => [e[0], e[1], e[3]])),
    [['f g', ' ', 'sep'], ['f/g', '/', 'sep'], ['f//g', '//', 'sep']]);
  const j = find('Espacement', 'f//g');
  assert.equal(j.s, '(f//g)');
  assert.equal(j.code, 'f//g');
  // Plus d'anciens boutons « liaison » à notes figées.
  const all = Pal.PALETTE_SECTIONS.flatMap((s) => s[1].map((e) => e[0]));
  for (const old of ['f/gh', 'f//gh', 'f gh']) assert.equal(all.includes(old), false);
});
