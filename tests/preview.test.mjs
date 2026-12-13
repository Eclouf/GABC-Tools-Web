/* Fonctions pures de l'aperçu et de l'export (site/assets/js/preview.js) :
 * pagination A4/Letter, couleurs, unités. Le rendu complet est couvert
 * par tests/smoke.mjs.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSiteScripts, plain } from './helpers.mjs';

const { GABCPreview } = loadSiteScripts('preview.js');
const { pageTiles, pageSlices, canvasFit, fontFaceBlocks, exportWidth, stemFrom,
  cssColor, ptToPx, fontCandidates } = GABCPreview._internals;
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

// ---------- 4.2 : pages coupees entre deux systemes ----------

// n systemes de hauteur h, separes de gap, a partir de y0.
const systems = (n, h, gap, y0 = 0) =>
  Array.from({ length: n }, (_, i) => ({ y: y0 + i * (h + gap), h }));

test('pageSlices : aucune coupure au milieu d\'un système', () => {
  const lines = systems(14, 100, 20);            // 14 × 120 px ≈ 1,6 page
  const box = { x: 0, y: 0, w: UW, h: 14 * 120 - 20 };
  const pages = pageSlices(box, lines, a4);
  assert.equal(pages.length, 2);
  for (const p of pages) {
    assert.ok(p.sh <= UH + 1e-6, 'page plus haute que la zone utile');
    const start = p.sy, end = p.sy + p.sh;
    for (const l of lines) {
      const inside = l.y >= start - 1e-6 && l.y + l.h <= end + 1e-6;
      const outside = l.y + l.h <= start + 1e-6 || l.y >= end - 1e-6;
      assert.ok(inside || outside, `système ${l.y} coupé par la page ${start}–${end}`);
    }
  }
  // Pages contiguës : tout le score est couvert, une seule fois.
  assert.equal(pages[0].sy, 0);
  assert.ok(Math.abs(pages[1].sy - (pages[0].sy + pages[0].sh)) < 1e-6);
  assert.ok(Math.abs(pages[1].sy + pages[1].sh - box.h) < 1e-6);
});

test('pageSlices : la coupure passe au milieu de l\'espace entre systèmes', () => {
  const lines = systems(10, 100, 40);
  const box = { x: 0, y: 0, w: 600, h: 10 * 140 - 40 };
  const pages = pageSlices(box, lines, a4);
  const cut = pages[0].sy + pages[0].sh;
  const i = lines.findIndex((l) => l.y > cut);
  assert.ok(Math.abs(cut - (lines[i - 1].y + 100 + 20)) < 1e-6);
});

test('pageSlices : un score court tient sur une page', () => {
  const pages = pageSlices({ x: 0, y: 0, w: 600, h: 300 }, systems(2, 140, 20), a4);
  assert.deepEqual(plain(pages), [{ sx: 0, sy: 0, sw: 600, sh: 300 }]);
});

test('pageSlices : sans lignes ou trop large, repli sur les tuiles', () => {
  const box = { x: 0, y: 0, w: 400, h: UH * 2.5 };
  assert.deepEqual(plain(pageSlices(box, null, a4)), plain(pageTiles(box, a4)));
  const wide = { x: 0, y: 0, w: UW + 50, h: 300 };
  assert.deepEqual(plain(pageSlices(wide, systems(2, 100, 20), a4)), plain(pageTiles(wide, a4)));
});

test('pageSlices : un système plus haut qu\'une page est découpé', () => {
  const pages = pageSlices({ x: 0, y: 0, w: 600, h: UH * 1.5 }, [{ y: 0, h: UH * 1.5 }], a4);
  assert.equal(pages.length, 2);
  assert.ok(pages.every((p) => p.sh <= UH + 1e-6));
});

// ---------- 4.4 : limite de taille des canvas ----------

test('canvasFit : pas de réduction sous les limites', () => {
  assert.equal(canvasFit(1588, 2246), 1);
});

test('canvasFit : côté et surface plafonnés', () => {
  const f = canvasFit(1400, 60000);
  assert.ok(1400 * f <= 32767 && 60000 * f <= 32767);
  assert.ok(1400 * 60000 * f * f <= 16777216 + 1);
  const g = canvasFit(5000, 5000);
  assert.ok(Math.abs(5000 * 5000 * g * g - 16777216) < 10);
});

// ---------- 4.3 : polices Google intégrées ----------

test('fontFaceBlocks : garde latin et latin-ext seulement', () => {
  const css = [
    '/* cyrillic */\n@font-face { font-family: X; src: url(a.woff2); }',
    '/* latin-ext */\n@font-face { font-family: X; src: url(b.woff2); }',
    '/* latin */\n@font-face { font-family: X; src: url(c.woff2); }'
  ].join('\n');
  const blocks = fontFaceBlocks(css);
  assert.equal(blocks.length, 2);
  assert.ok(blocks[0].includes('b.woff2') && blocks[1].includes('c.woff2'));
  assert.equal(fontFaceBlocks('@font-face { src: url(z.woff2); }').length, 1);
});

// ---------- 4.1 / 4.5 : largeur et nom de l'export ----------

test('exportWidth : largeur utile de la page, sinon celle de l\'aperçu', () => {
  assert.equal(exportWidth(a4, {}, 300), UW);
  assert.equal(exportWidth(GABCPreview.PAGE_FORMATS.auto, {}, 512), 512);
  assert.equal(exportWidth(GABCPreview.PAGE_FORMATS.auto, {}, 0), 680);
});

test('stemFrom : name de l\'en-tête, sinon le nom du fichier', () => {
  assert.equal(stemFrom('name: Kyrie XI / Orbis;\n%%\n', 'x'), 'Kyrie_XI___Orbis');
  assert.equal(stemFrom('name: ;\n%%\n', 'introit-noel'), 'introit-noel');
});
