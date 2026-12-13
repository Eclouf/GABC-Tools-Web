/* GregoBase : CSV et normalisation côté site (site/assets/js/gregobase.js),
 * lecture du dump SQL côté build (tools/gregobase-sql.mjs), et
 * cohérence des shards entre les deux.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadSiteScripts, plain, ROOT } from './helpers.mjs';
import { parseTuple, unquote, tuples, tableSection } from '../tools/gregobase-sql.mjs';

const { parseCsv, normalize, SHARD_SIZE } = loadSiteScripts('gregobase.js')
  .GABCGregobase._internals;

/* ---------- CSV (csv.php) ---------- */

test('parseCsv : champs entre guillemets, "" et virgules internes', () => {
  const rows = parseCsv('"Antiphona","Ave, Maria ""gratia""",12\n');
  assert.deepEqual(plain(rows), [['Antiphona', 'Ave, Maria "gratia"', '12']]);
});

test('parseCsv : fins de ligne CRLF et lignes vides ignorées', () => {
  const rows = parseCsv('"a","b",1\r\n\r\n"c","d",2\r\n');
  assert.deepEqual(plain(rows), [['a', 'b', '1'], ['c', 'd', '2']]);
});

test('parseCsv : saut de ligne dans un champ entre guillemets', () => {
  assert.deepEqual(plain(parseCsv('"x","l1\nl2",3')), [['x', 'l1\nl2', '3']]);
});

test('normalize : casse, accents et ponctuation', () => {
  assert.equal(normalize('Allelúia, ÆGYPTUS!'), 'alleluia gyptus');
  assert.equal(normalize('  Kýrie  eléison '), 'kyrie eleison');
  assert.equal(normalize(null), '');
});

/* ---------- dump SQL ---------- */

test('parseTuple : nombres, NULL et chaînes', () => {
  assert.deepEqual(parseTuple("(12,'Ave',NULL,'')"), ['12', 'Ave', 'NULL', '']);
});

test('parseTuple : échappements MySQL', () => {
  const [a, b, c] = parseTuple("('l\\'a','x''y','1\\n2\\t3\\\\')");
  assert.equal(a, "l'a");
  assert.equal(b, "x'y");
  assert.equal(c, '1\n2\t3\\');
});

test('parseTuple : virgules et parenthèses dans une chaîne', () => {
  assert.deepEqual(parseTuple("(1,'a(b),c',2),"), ['1', 'a(b),c', '2']);
});

test('unquote : NULL et chaîne vide → null', () => {
  assert.equal(unquote('NULL'), null);
  assert.equal(unquote(''), null);
  assert.equal(unquote("'x'"), 'x');
  assert.equal(unquote('7'), '7');
});

test('tableSection + tuples : une table découpée en plusieurs INSERT', () => {
  const sql = [
    'CREATE TABLE `a` (id int);',
    'INSERT INTO `a` VALUES',
    "(1,'un'),",
    "(2,'deux');",
    'INSERT INTO `a` VALUES',
    "(3,'trois');",
    'CREATE TABLE `b` (id int);',
    'INSERT INTO `b` VALUES',
    "(9,'autre');",
  ].join('\n');
  const rows = tuples(tableSection(sql, 'a'));
  assert.deepEqual(rows.map((r) => r[1]), ['un', 'deux', 'trois']);
  assert.equal(tableSection(sql, 'absente'), '');
});

/* ---------- cohérence site / build ---------- */

test('SHARD_SIZE identique dans gregobase.js et le script de build', () => {
  const build = readFileSync(join(ROOT, 'tools', 'build-gregobase-site.mjs'), 'utf8');
  const m = /const SHARD_SIZE = (\d+);/.exec(build);
  assert.ok(m, 'SHARD_SIZE introuvable dans build-gregobase-site.mjs');
  assert.equal(Number(m[1]), SHARD_SIZE);
});
