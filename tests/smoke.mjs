/* Test de fumée TexSurge — vérifie que le bundle vendor expose l'API
 * attendue et qu'un .gabc minimal se rend en SVG (headless, sans DOM :
 * stratégie de mesure OpenTypeJS, polices de fallback).
 *
 * Usage : node tests/smoke.mjs
 */
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const siteRoot = join(root, 'site');
const require = createRequire(import.meta.url);

// ---------- 1. Le bundle vendor est présent et expose l'API ----------
const bundlePath = join(siteRoot, 'assets', 'vendor', 'texsurge.min.js');
assert.ok(existsSync(bundlePath), 'site/assets/vendor/texsurge.min.js manquant');
assert.ok(!existsSync(join(siteRoot, 'assets', 'vendor', 'exsurge.min.js')),
  'exsurge.min.js ne devrait plus être vendorisé');

const exsurge = require(bundlePath);
for (const name of ['ChantContext', 'ChantScore', 'Gabc', 'GabcHeader',
                   'TextMeasuringStrategy']) {
  assert.ok(exsurge[name], `export manquant : ${name}`);
}
assert.equal(typeof exsurge.Gabc.createMappingsFromSource, 'function');

// L'API GregorioTeX (ctxt.gregorio) doit être présente : c'est elle
// qui applique les \grechangedim du JSON (distances nommées).
{
  const ctxt = new exsurge.ChantContext(
    exsurge.TextMeasuringStrategy.OpenTypeJS);
  assert.ok(ctxt.gregorio, 'ctxt.gregorio manquant');
  assert.equal(typeof ctxt.gregorio.changeDim, 'function');
  ctxt.gregorio.changeDim('braceshift', '-1pt', 'scalable');
  // -1pt = -65536 sp, rapporte a l'interlignage de portee d'exsurge
  // (6.25 px a 96 dpi = 308352 sp) : -0.2125. L'ancien bundle divisait
  // par celui de GregorioTeX (267750 sp, -0.2448) : longueurs ~15 % trop
  // grandes (TexSurge 33606bf).
  assert.ok(Math.abs(ctxt.gregorio.distance('braceshift') + 0.2125) < 0.005,
    'changeDim n\'a pas appliqué la longueur TeX');
  // \gresetlastline{justified} : champ natif ajouté à TexSurge.
  assert.equal(ctxt.lastLineJustified, false, 'lastLineJustified absent');
  ctxt.lastLineJustified = true;
}

// ---------- 2. Les pages référencent le bon bundle ----------
for (const page of ['editor.html', 'aide.html']) {
  const html = readFileSync(join(siteRoot, page), 'utf8');
  assert.match(html, /assets\/vendor\/texsurge\.min\.js/,
    `${page} ne charge pas texsurge.min.js`);
  assert.doesNotMatch(html, /vendor\/exsurge\.min\.js/,
    `${page} référence encore exsurge.min.js`);
}

// ---------- 3. Rendu SVG d'un .gabc minimal ----------
const SAMPLE = 'name:smoke\nmode:1\n%%\n(c4) A(g)men.\n';

function render(gabc) {
  return new Promise((resolve, reject) => {
    const ctxt = new exsurge.ChantContext(
      exsurge.TextMeasuringStrategy.OpenTypeJS);
    ctxt.setGlyphScaling(1 / 16);
    try {
      const mappings = exsurge.Gabc.createMappingsFromSource(ctxt, gabc);
      const score = new exsurge.ChantScore(ctxt, mappings, false);
      score.performLayoutAsync(ctxt, () => {
        score.layoutChantLines(ctxt, 600, () => {
          try {
            resolve(score.createSvg(ctxt));
          } catch (e) { reject(e); }
        });
      });
    } catch (e) { reject(e); }
    setTimeout(() => reject(new Error('délai de rendu dépassé')), 10000);
  });
}

const svg = await render(SAMPLE);
assert.match(svg, /<svg[\s>]/, 'le rendu ne produit pas de <svg>');
assert.match(svg, /chantLine|Notations/, 'SVG sans contenu de portée');

// ---------- 4. Entrée invalide : pas de crash, SVG ou rejet propre ----
try {
  await render('ceci n\'est pas du gabc');
} catch (e) {
  // Un rejet propre est acceptable ; une exception non gérée ne l'est pas.
  assert.ok(e instanceof Error);
}

console.log('smoke OK — TexSurge rend', svg.length, 'caractères SVG');
process.exit(0);
