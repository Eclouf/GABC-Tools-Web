/* GregoBase : CSV et normalisation côté site (site/assets/js/gregobase.js),
 * lecture du dump SQL côté build (tools/gregobase-sql.mjs), et
 * cohérence des shards entre les deux.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { gzipSync, constants as zc } from 'node:zlib';
import { join } from 'node:path';
import { loadSiteScripts, plain, ROOT } from './helpers.mjs';
import { parseTuple, unquote, tuples, tableSection } from '../tools/gregobase-sql.mjs';

const { parseCsv, normalize, prepare, searchList, gunzipBytes, SHARD_SIZE } =
  loadSiteScripts('gregobase.js').GABCGregobase._internals;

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

/* ---------- 5.1 : gzip sans DecompressionStream ---------- */

const same = (out, ref) => Buffer.compare(Buffer.from(out), Buffer.from(ref)) === 0;

test('gunzipBytes : identique à zlib, tous niveaux et types de blocs', () => {
  const text = Buffer.from(readFileSync(join(ROOT, 'tests/fixtures/gabc/in--exsultet_gaudio--solesmes.1.gabc'))
    .toString().repeat(40), 'utf8');
  const rnd = Buffer.alloc(70000);
  for (let i = 0, x = 12345; i < rnd.length; i++) { x = (x * 1103515245 + 12345) >>> 0; rnd[i] = x >>> 24; }
  for (const data of [Buffer.alloc(0), Buffer.from('a'), text, rnd]) {
    for (const level of [0, 1, 6, 9]) {
      assert.ok(same(gunzipBytes(gzipSync(data, { level })), data), `niveau ${level}, ${data.length} octets`);
    }
    // Blocs fixes seulement (strategy FIXED)
    assert.ok(same(gunzipBytes(gzipSync(data, { strategy: zc.Z_FIXED })), data));
  }
});

test('gunzipBytes : nom de fichier dans l\'en-tête gzip (FNAME)', () => {
  const gz = Buffer.from(gzipSync(Buffer.from('Kyrie')));
  const named = Buffer.concat([gz.subarray(0, 3), Buffer.from([gz[3] | 8]), gz.subarray(4, 10),
    Buffer.from('x.json\0'), gz.subarray(10)]);
  assert.equal(Buffer.from(gunzipBytes(named)).toString(), 'Kyrie');
});

test('gunzipBytes : fichier tronqué ou non gzip refusé', () => {
  const gz = gzipSync(Buffer.from('Gloria in excelsis Deo'.repeat(50)));
  assert.throws(() => gunzipBytes(gz.subarray(0, gz.length - 12)), /tronqué|invalide/);
  assert.throws(() => gunzipBytes(Buffer.from('{"1":"x"}')), /gzip/);
});

const shardDir = join(ROOT, 'site/assets/gabc');
test('gunzipBytes : vrais shards GregoBase (si générés localement)', { skip: !existsSync(shardDir) && 'shards non générés' }, () => {
  const files = readdirSync(shardDir).filter((f) => f.endsWith('.json.gz')).slice(0, 5);
  for (const f of files) {
    const gz = readFileSync(join(shardDir, f));
    const obj = JSON.parse(Buffer.from(gunzipBytes(gz)).toString('utf8'));
    assert.ok(Object.keys(obj).length > 0, f);
  }
});

/* ---------- 5.4 : recherche sur l'index préparé ---------- */

const index = [
  { id: 1, incipit: 'Ave María', usage: 'Antiphona', version: 'Solesmes', mode: '1' },
  { id: 2, incipit: 'Salve Regína', usage: 'Antiphona', version: '', mode: '5' },
  { id: 3, incipit: 'Kyrie Orbis factor', usage: 'Kyriale', version: '', mode: '1' },
  { id: 4, incipit: 'Regina caeli', usage: 'Antiphona', version: '', mode: '6' }
].map(prepare);

test('searchList : accents ignorés, début d\'incipit classé d\'abord', () => {
  const hits = plain(searchList(index, ['regina'], null, 10));
  assert.deepEqual(hits.map((h) => h.id), [4, 2]);
  assert.deepEqual(Object.keys(hits[0]).sort(), ['id', 'incipit', 'mode', 'usage', 'version']);
});

test('searchList : plusieurs mots, usage compris, numéro d\'id', () => {
  assert.deepEqual(plain(searchList(index, ['antiphona', 'ave'], null, 10)).map((h) => h.id), [1]);
  assert.deepEqual(plain(searchList(index, ['3'], 3, 10)).map((h) => h.id), [3]);
});

test('searchList : 21 000 chants, une frappe en moins de 150 ms', () => {
  const big = [];
  for (let i = 0; i < 21000; i++) big.push(prepare({ id: i + 1, incipit: 'Alleluia ' + i, usage: 'Alleluia', version: '', mode: '' }));
  // Meilleur temps sur 5 frappes, apres une frappe de chauffe : une
  // mesure unique depend trop de la charge de la machine (CI).
  searchList(big, ['a'], null, 50);
  let best = Infinity;
  for (let k = 0; k < 5; k++) {
    const t0 = performance.now();
    searchList(big, ['a'], null, 50);
    best = Math.min(best, performance.now() - t0);
  }
  assert.ok(best < 150, `${best.toFixed(0)} ms`);
});
