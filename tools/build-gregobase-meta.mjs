/* Genere site/assets/data/gregobase-meta.json depuis le dump SQL de
 * GregoBase (gregobase.sql publie chaque nuit sur
 * https://gregobase.selapa.net/downloads/, ex-gregobase_online.sql).
 *
 * Pour chaque chant : [id, version, mode] — utilise par la recherche
 * GregoBase de l'editeur pour afficher la source (Solesmes, Dominicain…).
 *
 * Usage : node tools/build-gregobase-meta.mjs [chemin/vers/gregobase_online.sql]
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sqlPath = process.argv[2] ||
  join(root, '..', 'GregoBase', 'gregobase_online.sql');
const outPath = join(root, 'site', 'assets', 'data', 'gregobase-meta.json');

const sql = readFileSync(sqlPath, 'utf8');
const marker = 'INSERT INTO `gregobase_chants`';
const start = sql.indexOf(marker);
if (start < 0) throw new Error('table gregobase_chants introuvable');
// mysqldump decoupe les gros INSERT en plusieurs lots : la section va
// du premier INSERT au CREATE TABLE suivant (chant_sources).
const end = sql.indexOf('CREATE TABLE', start);
const section = sql.slice(start, end > 0 ? end : sql.length);

// Lit les N premiers champs d'un tuple SQL (chaines '…' avec \' et '' ).
function firstFields(tuple, count) {
  const fields = [];
  let i = 1, field = '', inStr = false;
  while (i < tuple.length && fields.length < count) {
    const ch = tuple[i];
    if (inStr) {
      if (ch === '\\') { field += tuple[i + 1] || ''; i += 2; continue; }
      if (ch === "'") {
        if (tuple[i + 1] === "'") { field += "'"; i += 2; continue; }
        inStr = false; i++; continue;
      }
      field += ch; i++; continue;
    }
    if (ch === "'") { inStr = true; i++; continue; }
    if (ch === ',') { fields.push(field.trim()); field = ''; i++; continue; }
    field += ch; i++;
  }
  fields.push(field.trim());
  return fields;
}

const unq = (v) => (v === 'NULL' ? null : v.replace(/^'|'$/g, ''));
const rows = [];
// Chaque tuple commence en debut de ligne par "(" et le dump met un
// tuple par ligne (les champs texte peuvent contenir des \n ? non :
// le dump échappe les sauts de ligne en \n litteral — verifie).
for (const line of section.split('\n')) {
  const t = line.trim();
  if (!t.startsWith('(')) continue;
  const f = firstFields(t, 7);
  const id = parseInt(f[0], 10);
  if (!id) continue;
  rows.push([id, unq(f[2]) || '', unq(f[6]) || '']);
}

rows.sort((a, b) => a[0] - b[0]);
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(rows));
console.log(rows.length, 'chants ->', outPath,
  '(' + Math.round(JSON.stringify(rows).length / 1024) + ' Ko)');
