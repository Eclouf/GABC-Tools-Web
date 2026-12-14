/* Nettoyeur GABC (site/assets/js/cleaner.js + gabc-header.js).
 *
 * 1. Références « golden » du site : figent la sortie ACTUELLE de
 *    cleanGabc (options par défaut) sur tests/fixtures/gabc/. Elles ne
 *    disent pas que la sortie est juste : elles rendent visible tout
 *    changement. Après une correction voulue :
 *    GABC_UPDATE_GOLDEN=1 npm test, puis relire git diff tests/golden/.
 * 2. Comparaison avec le bureau : le fichier complet (en-tête compris)
 *    doit être identique aux références de gabc-tools
 *    (tests/fixtures/desktop-golden/cleaner/, copiées depuis
 *    gabc-tools@d3e3489, tests/golden/cleaner/), ligatures activées
 *    comme au bureau. Différence voulue (décision D2) : le bureau écrit
 *    « \* » (TeX), le site « * » (JS) ; elle est neutralisée.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadSiteScripts, checkGolden, FIXTURES, GOLDEN } from './helpers.mjs';

const { GABCCleaner } = loadSiteScripts('gabc-header.js', 'cleaner.js');
const SRC = join(FIXTURES, 'gabc');
const DESKTOP = join(FIXTURES, 'desktop-golden', 'cleaner');

// Réponses déterministes aux questions du nettoyeur (comme le bureau :
// réponse vide aux questions, premier choix des listes).
const ask = async () => '';
const choose = async (_title, table) => String(table[0][1]);
// L'éditeur (CodeMirror) passe toujours du texte en LF au nettoyeur.
const clean = (text, options) =>
  GABCCleaner.cleanGabc(text.replace(/\r\n/g, '\n'), ask, choose, options);

// « \* » et « * » sont confondus (décision D2).
const norm = (text) => text.replace(/\r\n/g, '\n').replace(/\\\*/g, '*');

// Fichiers qui diffèrent encore du bureau, avec la raison. Le test
// échoue si la différence disparaît, pour tenir la liste à jour.
const KNOWN_DIVERGENCES = {
  'kyriale.gabc': '2.14 corrigé côté site (saut de ligne après chaque ' +
    'barre) : le bureau ajoute une ligne vide après le dernier (::), à reporter',
};

const files = readdirSync(SRC).filter((f) => f.endsWith('.gabc')).sort();

for (const f of files) {
  test(`nettoyeur : référence du site — ${f}`, async () => {
    const out = await clean(readFileSync(join(SRC, f), 'utf8'));
    assert.equal(typeof out, 'string');
    checkGolden(out, join(GOLDEN, 'cleaner', f));
  });

  test(`nettoyeur : identique au bureau — ${f}`, async () => {
    const out = norm(await clean(readFileSync(join(SRC, f), 'utf8'),
                                 { ligatures: true }));
    const desk = norm(readFileSync(join(DESKTOP, f), 'utf8'));
    if (KNOWN_DIVERGENCES[f]) {
      assert.notEqual(out, desk,
        `${f} est maintenant identique au bureau : retirer l'entrée ` +
        `de KNOWN_DIVERGENCES (${KNOWN_DIVERGENCES[f]})`);
    } else {
      assert.equal(out, desk);
    }
  });
}

test('nettoyeur : toutes les références du bureau ont une source', () => {
  for (const f of readdirSync(DESKTOP)) {
    assert.ok(files.includes(f), `source absente pour ${f}`);
  }
});

test('nettoyeur : renvoie null sans séparateur %%', async () => {
  assert.equal(await clean('name: x;\n(c4) a(g)'), null);
});

const HEAD = 'name: x;\noffice-part: Varia;\nmode: 1;\n%%\n';
const body = (text) => text.slice(text.indexOf('%%'));

test('nettoyeur : une règle s\'applique à toutes les occurrences (C1 du bureau)', async () => {
  const out = await clean(HEAD + '(c4) a(f) *(g) b(f) *(g) c(f) *(g) d(f) *(g) (::)\n');
  assert.equal(out.match(/<clear>/g)?.length, 4);
});

test('nettoyeur : la casse est respectée (D1)', async () => {
  const src = 'name: x;\noffice-part: Alleluia;\nmode: 1;\n%%\n(c4) AL(d)le(f)lú(gh)ia.(g.) (::)\n';
  assert.match(body(await clean(src)), /lú\(gh\)ia\./);
});

test('nettoyeur : ligatures æ/œ absentes par défaut (D3)', async () => {
  const out = body(await clean(HEAD + '(c4) Ra(g)phael(g) Is(g)rael(g) poe(g)ta(g) (::)\n'));
  assert.match(out, /phael\(g\)/);
  assert.match(out, /rael\(g\)/);
  assert.match(out, /poe\(g\)/);
});

test('nettoyeur : ligatures æ/œ avec l\'option (D3)', async () => {
  const out = body(await clean(HEAD + '(c4) cae(g)li(g) poe(g)na(g) (::)\n',
                               { ligatures: true }));
  assert.match(out, /cæ\(g\)/);
  assert.match(out, /pœ\(g\)/);
});

test('nettoyeur : mode-differentia renseignée gardée sans question (2.11)', async () => {
  const src = 'name: x;\noffice-part: Antiphona;\nmode: 8;\nmode-differentia: G;\n' +
    'annotation: Ant.;\n%%\n(c4) A(g)men.(g) (::)\n';
  const questions = [];
  const out = await GABCCleaner.cleanGabc(src,
    async (q) => { questions.push(q); return ''; }, choose);
  assert.match(out, /mode-differentia:G;/);
  assert.ok(!questions.some((q) => /differentia/i.test(q)), questions.join(' | '));
});

test('nettoyeur : mode-differentia vide demandée si office-part est présent', async () => {
  const questions = [];
  await GABCCleaner.cleanGabc('name: x;\noffice-part: Varia;\nmode: 1;\n%%\n(c4) a(g) (::)\n',
    async (q) => { questions.push(q); return ''; }, choose);
  assert.deepEqual(questions, ['Date :', 'Livre :', 'Mode-differentia :', 'Commentary :']);
});

test('nettoyeur : annuler une question rejette avec CleanCancelled (2.12)', async () => {
  await assert.rejects(
    GABCCleaner.cleanGabc('%%\n(c4) A(g)men.(g) (::)\n', async () => null, choose),
    (e) => GABCCleaner.isCancel(e));
  await assert.rejects(
    GABCCleaner.cleanGabc('name: x;\n%%\n(c4) a(g) (::)\n', ask, async () => null),
    (e) => GABCCleaner.isCancel(e));
});

test('nettoyeur : champs inconnus et commentaires conservés (2.13)', async () => {
  const src = 'name: x;\noffice-part: Varia;\nmode: 1;\ntranscriber: Dom X;\n' +
    '% note\noccasion: Pascha;\nuser-notes: n;\n%%\n(c4) A(g)men.(g) (::)\n';
  const out = await clean(src);
  for (const line of ['transcriber: Dom X;', '% note', 'occasion: Pascha;', 'user-notes: n;']) {
    assert.ok(out.includes(line + '\n'), `${line} perdu`);
  }
});

test('nettoyeur : saut de ligne après chaque barre, sans doublon (2.14)', async () => {
  const out = body(await clean(HEAD + '(c4) a(g) (;)\nb(g) (;) c(g) (;) d(g) (::)\n'));
  assert.doesNotMatch(out, /\(;\) c/);
  assert.doesNotMatch(out, /\n\n\n/);
  assert.ok(out.endsWith('(::)\n'), 'ligne vide ajoutée en fin de corps');
});

test('nettoyeur : EUOUAE sans note finale laissé tel quel (bureau)', async () => {
  const out = body(await clean(HEAD.replace('Varia', 'Antiphona') +
    '(c4) a(g) <eu>E(g) u(g) o(g) u(g) a(g) e(g)</eu> (::)\n'));
  assert.doesNotMatch(out, /^1/m);
  assert.match(out, /#eu#|E\(/);
});
