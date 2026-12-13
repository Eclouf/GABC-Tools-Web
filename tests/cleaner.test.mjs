/* Nettoyeur GABC (site/assets/js/cleaner.js).
 *
 * 1. Références « golden » du site : figent la sortie ACTUELLE de
 *    cleanGabc sur tests/fixtures/gabc/. Elles ne disent pas que la
 *    sortie est juste : elles rendent visible tout changement.
 *    Après une correction voulue : GABC_UPDATE_GOLDEN=1 npm test,
 *    puis relire git diff tests/golden/.
 * 2. Comparaison avec le bureau : le corps (après %%) doit être
 *    identique aux références de gabc-tools
 *    (tests/fixtures/desktop-golden/cleaner/, copiées depuis
 *    gabc-tools@d3e3489, tests/golden/cleaner/). L'en-tête n'est pas
 *    comparé : le bureau applique ses modèles d'en-tête.
 *    Différence voulue (décision D2) : le bureau écrit « \* » (TeX),
 *    le site « * » (JS) ; elle est neutralisée avant comparaison.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadSiteScripts, checkGolden, FIXTURES, GOLDEN } from './helpers.mjs';

const { GABCCleaner } = loadSiteScripts('cleaner.js');
const SRC = join(FIXTURES, 'gabc');
const DESKTOP = join(FIXTURES, 'desktop-golden', 'cleaner');

// Réponses déterministes aux questions du nettoyeur (comme le bureau :
// réponse vide aux questions, premier choix des listes).
const ask = async () => '';
const choose = async (_title, table) => String(table[0][1]);
// L'éditeur (CodeMirror) passe toujours du texte en LF au nettoyeur.
const clean = (text) =>
  GABCCleaner.cleanGabc(text.replace(/\r\n/g, '\n'), ask, choose);

// Corps après %% ; « \* » et « * » sont confondus (décision D2).
const body = (text) => text.slice(text.indexOf('%%'))
  .replace(/\r\n/g, '\n').replace(/\\\*/g, '*');

// Corps qui diffèrent encore du bureau : bug à corriger (lot indiqué).
// Le test échoue si la différence disparaît, pour tenir la liste à jour.
const KNOWN_DIVERGENCES = {
  'alleluia.gabc': 'D1 : casse ignorée (drapeau i), lot 2 (2.10)',
};

const files = readdirSync(SRC).filter((f) => f.endsWith('.gabc')).sort();

for (const f of files) {
  test(`nettoyeur : référence du site — ${f}`, async () => {
    const out = await clean(readFileSync(join(SRC, f), 'utf8'));
    assert.equal(typeof out, 'string');
    checkGolden(out, join(GOLDEN, 'cleaner', f));
  });

  test(`nettoyeur : corps identique au bureau — ${f}`, async () => {
    const out = body(await clean(readFileSync(join(SRC, f), 'utf8')));
    const desk = body(readFileSync(join(DESKTOP, f), 'utf8'));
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

test('nettoyeur : une règle s\'applique à toutes les occurrences (C1 du bureau)', async () => {
  const src = 'name: x;\noffice-part: Varia;\nmode: 1;\n%%\n' +
    '(c4) a(f) *(g) b(f) *(g) c(f) *(g) d(f) *(g) (::)\n';
  const out = await clean(src);
  assert.equal(out.match(/<clear>/g)?.length, 4);
});
