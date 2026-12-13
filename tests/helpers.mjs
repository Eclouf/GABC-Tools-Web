/* Outils communs aux tests Node (node --test tests/).
 *
 * Les modules du site (site/assets/js/*.js) sont des IIFE qui
 * s'accrochent à `window` : on les exécute dans un contexte vm avec un
 * `window` vide, sans DOM. Seuls les modules qui ne touchent pas au
 * DOM au chargement peuvent être testés ainsi.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { test } from 'node:test';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const JS = join(ROOT, 'site', 'assets', 'js');
export const FIXTURES = join(ROOT, 'tests', 'fixtures');
export const GOLDEN = join(ROOT, 'tests', 'golden');

/* Charge un ou plusieurs scripts du site dans un même contexte et
 * renvoie son `window`. Un dernier argument objet ajoute des globales
 * au contexte (bouchons de XMLSerializer, etc.). */
export function loadSiteScripts(...names) {
  const globals = typeof names[names.length - 1] === 'object' ? names.pop() : {};
  const window = {};
  const ctx = vm.createContext({ window, console, ...globals });
  for (const name of names) {
    const file = join(JS, name);
    vm.runInContext(readFileSync(file, 'utf8'), ctx, { filename: file });
  }
  return window;
}

/* Copie en objets ordinaires : les objets et tableaux créés dans le
 * contexte vm ont d'autres prototypes, que deepStrictEqual distingue. */
export const plain = (o) => (o === undefined ? o : JSON.parse(JSON.stringify(o)));

/* Compare `actual` à une référence (fins de ligne normalisées).
 * GABC_UPDATE_GOLDEN=1 réécrit la référence au lieu de comparer :
 * relire ensuite le diff (git diff tests/golden/) avant de commiter. */
export function checkGolden(actual, goldenPath) {
  actual = actual.replace(/\r\n/g, '\n');
  if (process.env.GABC_UPDATE_GOLDEN === '1') {
    mkdirSync(dirname(goldenPath), { recursive: true });
    writeFileSync(goldenPath, actual, 'utf8');
    return;
  }
  assert.ok(existsSync(goldenPath),
    `référence absente : ${goldenPath} (lancer avec GABC_UPDATE_GOLDEN=1)`);
  const expected = readFileSync(goldenPath, 'utf8').replace(/\r\n/g, '\n');
  assert.equal(actual, expected,
    `sortie différente de ${goldenPath} ; si le changement est voulu, ` +
    'régénérer avec GABC_UPDATE_GOLDEN=1');
}

/* Bug connu (équivalent de pytest xfail(strict=True)).
 *
 * `fn` décrit le comportement ATTENDU : le test passe tant que `fn`
 * échoue (le bug existe toujours). Quand une correction fait passer
 * `fn`, le test échoue avec « bug corrigé » : remplacer alors
 * knownBug(...) par test(...) pour en faire un test de non-régression. */
export function knownBug(id, title, fn) {
  test(`[bug connu ${id}] ${title}`, async (t) => {
    let fixed = false;
    try {
      await fn();
      fixed = true;
    } catch (e) {
      if (!(e instanceof assert.AssertionError)) throw e;
      t.diagnostic(`toujours présent : ${e.message.split('\n')[0]}`);
    }
    assert.ok(!fixed,
      `bug ${id} corrigé : remplacer knownBug() par test() dans ce fichier`);
  });
}
