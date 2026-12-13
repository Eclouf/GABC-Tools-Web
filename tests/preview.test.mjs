/* Fonctions pures de l'aperçu et de l'export (site/assets/js/preview.js) :
 * pagination A4/Letter, couleurs, unités. Le rendu complet est couvert
 * par tests/smoke.mjs.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSiteScripts, plain } from './helpers.mjs';

const { GABCPreview } = loadSiteScripts('preview.js');
const { pageTiles, cssColor, ptToPx, fontCandidates } = GABCPreview._internals;
const { a4 } = GABCPreview.PAGE_FORMATS;
const MARGIN = 48;
const UW = a4.w - 2 * MARGIN; // largeur utile A4 portrait
const UH = a4.h - 2 * MARGIN;

const area = (tiles) => tiles.reduce((s, t) => s + t.sw * t.sh, 0);

test('pageTiles : un petit score tient sur une page', () => {
  const box = { x: 0, y: 0, w: 400, h: 300 };
  assert.deepEqual(plain(pageTiles(box, a4)), [{ sx: 0, sy: 0, sw: 400, sh: 300 }]);
});

test('pageTiles : un score haut est découpé en pages successives', () => {
  const box = { x: 0, y: 0, w: 400, h: UH * 2.5 };
  const tiles = pageTiles(box, a4);
  assert.equal(tiles.length, 3);
  assert.deepEqual(plain(tiles.map((t) => t.sy)), [0, UH, 2 * UH]);
  assert.ok(Math.abs(area(tiles) - box.w * box.h) < 1e-6, 'tuiles ≠ score');
});

test('pageTiles : respecte l\'origine du viewBox', () => {
  const tiles = pageTiles({ x: -10, y: 5, w: 100, h: 100 }, a4);
  assert.equal(tiles[0].sx, -10);
  assert.equal(tiles[0].sy, 5);
});

test('pageTiles : la hauteur exacte d\'une page ne crée pas de page vide', () => {
  assert.equal(pageTiles({ x: 0, y: 0, w: UW, h: UH }, a4).length, 1);
});

test('export « Score seul » : seule la racine du SVG perd width/height/style (1.1)', () => {
  const inner = '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="50" ' +
    'style="a" viewBox="0 0 100 50"><rect class="staffLine" x="0" y="0" ' +
    'width="100" height="1"/><text><tspan style="font-variant:small-caps">' +
    'A</tspan></text></svg>';
  const { GABCPreview: GP } = loadSiteScripts('preview.js', {
    XMLSerializer: class { serializeToString(el) { return el.xml; } },
  });
  const svgEl = { xml: inner, viewBox: { baseVal: { x: 0, y: 0, width: 100, height: 50 } } };
  const out = GP.buildPageSvg(svgEl, 'auto', null);
  assert.match(out, /<rect class="staffLine" x="0" y="0" width="100" height="1"\/>/,
    'lignes de portée sans dimensions');
  assert.match(out, /<tspan style="font-variant:small-caps">/, 'style des tspan perdu');
  // 1re balise : enveloppe de l'export (dimensionnée) ; 2e : racine TexSurge.
  const tags = out.match(/<svg\b[^>]*>/g);
  assert.equal(tags.length, 2);
  assert.match(tags[0], /\swidth="100"/);
  assert.doesNotMatch(tags[1], /\s(width|height|style)=/, 'racine encore dimensionnée');
});

test('cssColor : couleurs valides', () => {
  assert.equal(cssColor('#c82823'), '#c82823');
  assert.equal(cssColor('rgb(1, 2, 3)'), 'rgb(1, 2, 3)');
  assert.equal(cssColor('red'), 'red');
  assert.equal(cssColor('ancientBlue'), '#1e4178');
  assert.equal(cssColor(true), '#c82823');
});

test('cssColor : valeurs vides ou non textuelles → null', () => {
  for (const v of ['', null, undefined, 3, false]) assert.equal(cssColor(v), null);
});

test('cssColor : refuse une valeur qui injecte du HTML (XSS, 1.3)', () => {
  for (const v of [
    '#fff"><img src=x onerror=alert(1)>',
    'rgb(0,0,0)</style><script>x</script>',
    'red;}</style>',
    '#12345',
    'url(x)',
  ]) assert.equal(cssColor(v), null, v);
  assert.equal(cssColor(' #ABCDEF '), '#ABCDEF');
  assert.equal(cssColor('hsla(120deg, 50%, 50%, .5)'), 'hsla(120deg, 50%, 50%, .5)');
});

test('fontCandidates : noms valides, suffixes retirés', () => {
  assert.deepEqual(plain(fontCandidates('Change-SemiBoldItalic')), ['Change-SemiBoldItalic', 'Change']);
  assert.deepEqual(plain(fontCandidates('BarcelonaITC-Medium')),
    ['BarcelonaITC-Medium', 'BarcelonaITC', 'Barcelona ITC']);
  assert.deepEqual(plain(fontCandidates('Linux Libertine Ô')), ['Linux Libertine Ô']);
});

test('fontCandidates : nom piégé ignoré (XSS, 1.3)', () => {
  for (const v of ["x'><img src=y onerror=alert(9)>", 'x"><img>', "a'b", 'a;b', 'a<b']) {
    assert.deepEqual(plain(fontCandidates(v)), [], v);
  }
});

test('ptToPx : conversions pt / px', () => {
  assert.equal(ptToPx('12pt'), 16);
  assert.equal(ptToPx('10px'), 10);
  assert.equal(ptToPx(' 9 '), 12);
  assert.equal(ptToPx('abc'), null);
});
