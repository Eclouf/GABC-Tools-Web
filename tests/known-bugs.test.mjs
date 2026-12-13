/* Reproductions des bugs confirmés par l'audit (PLAN-MAJ-2026-12.md).
 *
 * Chaque knownBug() décrit le comportement ATTENDU : il passe tant
 * que le bug existe et échoue (« bug corrigé ») dès qu'une correction
 * le fait disparaître. Remplacer alors knownBug(...) par test(...) :
 * il devient un test de non-régression. Voir tests/helpers.mjs.
 *
 * Non reproduits ici (DOM ou navigateur nécessaire) : 1.4, 2.1 à 2.3,
 * 2.7 à 2.9 (editor.js), 4.1, 4.3, 4.4, lot 3 (interface).
 */
import assert from 'node:assert/strict';
import { loadSiteScripts, knownBug } from './helpers.mjs';

const { GABCCleaner } = loadSiteScripts('cleaner.js');
const { GABCParams: P } = loadSiteScripts('params-data.js');

const ask = async () => '';
const choose = async (_t, table) => String(table[0][1]);
const clean = (src, a = ask) => GABCCleaner.cleanGabc(src, a, choose);
const after = (text) => text.slice(text.indexOf('%%'));

/* ---------- Lot 1 ---------- */

knownBug('1.1', 'export « Score seul » : seule la racine du SVG perd width/height/style', () => {
  const inner = '<svg width="100" height="50" style="a"><rect class="staffLine" ' +
    'x="0" y="0" width="100" height="1"/><tspan style="font-variant:small-caps">' +
    'A</tspan></svg>';
  const { GABCPreview } = loadSiteScripts('preview.js', {
    XMLSerializer: class { serializeToString(el) { return el.xml; } },
  });
  const svgEl = { xml: inner, viewBox: { baseVal: { x: 0, y: 0, width: 100, height: 50 } } };
  const out = GABCPreview.buildPageSvg(svgEl, 'auto', null);
  assert.match(out, /<rect class="staffLine" x="0" y="0" width="100" height="1"\/>/,
    'lignes de portée sans dimensions');
  assert.match(out, /<tspan style="font-variant:small-caps">/, 'style des tspan perdu');
});

knownBug('1.3', 'cssColor refuse une valeur qui injecte du HTML (XSS)', () => {
  const { GABCPreview } = loadSiteScripts('preview.js');
  const { cssColor } = GABCPreview._internals;
  assert.equal(cssColor('#fff"><img src=x onerror=alert(1)>'), null);
  assert.equal(cssColor('rgb(0,0,0)</style><script>x</script>'), null);
});

/* ---------- Lot 2 : paramètres ---------- */

knownBug('2.6a', 'flattenParams ignore les clés de commentaire « _… »', () => {
  assert.equal(P.flattenParams({ _comment: 'note', staffsize: '16' })._comment, undefined);
});

knownBug('2.6b', 'flattenParams : une clé de premier niveau prime sur une clé groupée', () => {
  const out = P.flattenParams({ staffsize: '17', layout: { staffsize: '16' } });
  assert.equal(out.staffsize, '17');
});

/* ---------- Lot 2 : nettoyeur ---------- */

knownBug('2.10/D1', 'le nettoyeur respecte la casse (ALLELUIA non remplacé)', async () => {
  const src = 'name: x;\noffice-part: Alleluia;\nmode: 1;\n%%\n(c4) AL(d)le(f)lú(gh)ia.(g.) (::)\n';
  assert.match(after(await clean(src)), /lú\(gh\)ia\./);
});

knownBug('2.10/D3', 'ligatures æ/œ non appliquées par défaut (Raphael, Israel, poeta)', async () => {
  const src = 'name: x;\noffice-part: Varia;\nmode: 1;\n%%\n' +
    '(c4) Ra(g)phael(g) Is(g)rael(g) poe(g)ta(g) (::)\n';
  const out = after(await clean(src));
  assert.match(out, /phael\(g\)/, 'Raphael → Raphæl');
  assert.match(out, /rael\(g\)/, 'Israel → Isræl');
  assert.match(out, /poe\(g\)/, 'poeta → pœta');
});

knownBug('2.11', 'mode-differentia déjà renseignée : conservée sans la redemander', async () => {
  const src = 'name: x;\noffice-part: Antiphona;\nmode: 8;\nmode-differentia: G;\n' +
    'annotation: Ant.;\n%%\n(c4) A(g)men.(g) (::)\n';
  const questions = [];
  const out = await clean(src, async (q) => { questions.push(q); return ''; });
  assert.match(out, /mode-differentia:\s*G;/);
  assert.ok(!questions.some((q) => /differentia/i.test(q)), 'question posée');
});

knownBug('2.12', 'annuler une question arrête le nettoyage', async () => {
  const src = '%%\n(c4) A(g)men.(g) (::)\n'; // en-tête vide : questions
  let result;
  let rejected = false;
  try {
    result = await clean(src, async () => null); // null = Annuler / Échap
  } catch {
    rejected = true;
  }
  assert.ok(rejected || result === null, 'le nettoyage continue après Annuler');
});

knownBug('2.13', 'les champs d\'en-tête inconnus sont conservés', async () => {
  const src = 'name: x;\noffice-part: Varia;\nmode: 1;\ntranscriber: Dom X;\n' +
    'occasion: Pascha;\nuser-notes: n;\n%% \n(c4) A(g)men.(g) (::)\n';
  const out = await clean(src);
  for (const field of ['transcriber: Dom X', 'occasion: Pascha', 'user-notes: n']) {
    assert.ok(out.replace(/:\s*/g, ': ').includes(field), `${field} perdu`);
  }
});

knownBug('2.14', 'saut de ligne après chaque barre, pas seulement selon la 1re', async () => {
  const src = 'name: x;\noffice-part: Varia;\nmode: 1;\n%%\n' +
    '(c4) a(g) (;)\nb(g) (;) c(g) (;) d(g) (::)\n';
  const out = after(await clean(src));
  assert.doesNotMatch(out, /\(;\) c/, 'barre (;) suivie d\'une syllabe sur la même ligne');
});
