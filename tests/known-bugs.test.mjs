/* Reproductions des bugs confirmés par l'audit (PLAN-MAJ-2026-12.md).
 *
 * Chaque knownBug() décrit le comportement ATTENDU : il passe tant
 * que le bug existe et échoue (« bug corrigé ») dès qu'une correction
 * le fait disparaître. Remplacer alors knownBug(...) par test(...) et
 * le déplacer dans le fichier de tests du module : il devient un test
 * de non-régression. Voir tests/helpers.mjs.
 *
 * Corrigés (devenus tests de non-régression) :
 *   lot 1 : 1.1, 1.3 (preview.test.mjs) ;
 *   lot 2 : 2.6 (params.test.mjs), 2.10 D1/D3, 2.11 à 2.14
 *           (cleaner.test.mjs, header.test.mjs).
 *
 * Aucun bug connu reproductible sans navigateur pour l'instant. Restent
 * à vérifier dans un navigateur : 4.1 à 4.4 (export) et le lot 3
 * (interface).
 */
import { test } from 'node:test';

test('registre des bugs connus (vide)', () => {});
