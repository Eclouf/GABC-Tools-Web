/* Genere les donnees GregoBase statiques pour le site deploye :
 *
 *   site/assets/data/gregobase-index.json  — index de recherche
 *     [id, incipit, usage, version, mode] par chant
 *   site/assets/gabc/<shard>.json.gz       — shards gzip de ~200
 *     chants : {"id": "texte .gabc", …}, reproduisant
 *     download.php?id=N&format=gabc&elem=1
 *
 * Les shards sont compresses (~3x) et regroupes : ~105 fichiers
 * (~5 Mo) au lieu de ~21 000 .gabc (~57 Mo). Le navigateur les
 * decompresse via DecompressionStream('gzip') — voir gregobase.js.
 * SHARD_SIZE doit rester identique dans gregobase.js.
 *
 * Source : dump SQL public publie chaque nuit par GregoBase
 * (https://gregobase.selapa.net/downloads/gregobase.sql.gz, a
 * decompresser) + include/txt.php du depot gregorio-project/GregoBase
 * (libelles d'usage). L'ancien gregobase_online.sql convient aussi.
 * Ces fichiers sont generes au deploiement (pages.yml) et ne sont
 * PAS commites — voir .gitignore.
 *
 * Usage : node tools/build-gregobase-site.mjs <dump.sql> [txt.php]
 *
 * Garde-fou : le script echoue (code 1) si le dump donne moins de
 * GREGOBASE_MIN_CHANTS chants indexes (15000 par defaut) ou si moins
 * de 95 % des chants indexes ont un .gabc : un dump vide ou tronque
 * ne doit pas etre deploye.
 */
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { tableSection as section, tuples, unquote } from './gregobase-sql.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sqlPath = process.argv[2];
const txtPath = process.argv[3] || join(root, 'tools', '.cache', 'txt.php');
if (!sqlPath) {
  console.error('Usage : node tools/build-gregobase-site.mjs <dump.sql> [txt.php]');
  process.exit(1);
}
const siteAssets = join(root, 'site', 'assets');

// ---------- lecture du dump ----------
const sql = readFileSync(sqlPath, 'utf8');
const tableSection = (table) => section(sql, table);

// ---------- table des sources (pour la ligne « book: ») ----------
const sources = new Map(); // id -> { title, year }
for (const f of tuples(tableSection('gregobase_sources'))) {
  const id = parseInt(f[0], 10);
  if (!id) continue;
  sources.set(id, { title: unquote(f[4]) || '', year: unquote(f[1]) || '' });
}

// ---------- sources par chant ----------
const chantSources = new Map(); // chant_id -> [[sourceId, page], …]
for (const f of tuples(tableSection('gregobase_chant_sources'))) {
  const cid = parseInt(f[0], 10);
  if (!cid) continue;
  if (!chantSources.has(cid)) chantSources.set(cid, []);
  chantSources.get(cid).push([parseInt(f[1], 10), unquote(f[2]) || '']);
}

// ---------- libelles d'usage (include/txt.php) ----------
const usage = {};
try {
  const php = readFileSync(txtPath, 'utf8');
  for (const m of php.matchAll(/\$txt\['usage'\]\['([^']+)'\]\s*=\s*'([^']*)'/g))
    usage[m[1]] = m[2];
} catch { /* txt.php optionnel : repli sur la cle brute */ }

// ---------- chants ----------
// colonnes : id cantusid version incipit initial office-part mode
//            mode_var transcriber commentary headers gabc gabc_verses …
const index = [];
const gabcDir = join(siteAssets, 'gabc');
mkdirSync(gabcDir, { recursive: true });
mkdirSync(join(siteAssets, 'data'), { recursive: true });

// SHARD_SIZE : nombre de chants par shard — DOIT correspondre a
// gregobase.js (shard = floor((id-1)/SHARD_SIZE), fichier %04d.json.gz).
const SHARD_SIZE = 200;
const shardName = (i) => join(gabcDir, String(i).padStart(4, '0') + '.json.gz');

const shards = new Map(); // shardIndex -> {id: gabcText}
const putShard = (id, text) => {
  const si = Math.floor((id - 1) / SHARD_SIZE);
  if (!shards.has(si)) shards.set(si, {});
  shards.get(si)[id] = text;
};

let written = 0, skipped = 0, total = 0;
for (const f of tuples(tableSection('gregobase_chants'))) {
  const id = parseInt(f[0], 10);
  if (!id) continue;
  const incipit = unquote(f[3]) || '';
  const officeKey = unquote(f[5]) || '';
  const usageLabel = usage[officeKey] || officeKey;
  const version = unquote(f[2]) || '';
  const mode = unquote(f[6]) || '';
  total++;

  const gabcRaw = unquote(f[11]);
  if (!gabcRaw) { skipped++; continue; }

  // Reproduit download.php : gabc = JSON (chaine ou paires [type,texte]).
  let gabcText = '', withVerses = false;
  try {
    const content = JSON.parse(gabcRaw);
    if (typeof content === 'string') {
      gabcText = content; withVerses = true;      // elem ignore, suffixe vide
    } else if (Array.isArray(content)) {
      const gabcs = content.filter(e => Array.isArray(e) && e[0] === 'gabc');
      if (gabcs.length) gabcText = gabcs[0][1] || ''; // elem=1
    }
  } catch { skipped++; continue; }
  if (!gabcText) { skipped++; continue; }

  const lines = [`name:${incipit};`];
  if (officeKey) lines.push(`office-part:${usageLabel};`);
  if (mode) lines.push(`mode:${mode};`);

  // book: — memes sources que download.php (ordre du dump, « & » final retire)
  const cps = chantSources.get(id);
  if (cps && cps.length) {
    let book = '';
    for (const [sid, page] of cps) {
      const s = sources.get(sid);
      if (!s) continue;
      book += `${s.title}, ${s.year}, p. ${page} & `;
    }
    if (book) lines.push(`book:${book.slice(0, -3)};`);
  }

  const transcriber = unquote(f[8]);
  const commentary = unquote(f[9]);
  if (transcriber) lines.push(`transcriber:${transcriber};`);
  if (commentary) lines.push(`commentary:${commentary};`);
  lines.push('%%');

  let out = lines.join('\n') + '\n' + gabcText;
  const verses = unquote(f[12]);
  if (withVerses && verses) out += '\n' + verses;

  putShard(id, out);
  // Indexe seulement les chants qui ont un .gabc : les autres
  // apparaissaient dans la recherche sans pouvoir s'ouvrir.
  index.push([id, incipit, usageLabel, version, mode]);
  written++;
}

// ---------- garde-fou : dump vide ou tronque ----------
const MIN_CHANTS = parseInt(process.env.GREGOBASE_MIN_CHANTS || '15000', 10);
if (written < MIN_CHANTS || written < total * 0.95) {
  console.error(`Dump GregoBase anormal : ${total} chants, ${written} avec .gabc ` +
    `(minimum ${MIN_CHANTS}, et 95 % des chants). Rien n'est ecrit.`);
  process.exit(1);
}

index.sort((a, b) => a[0] - b[0]);
const indexPath = join(siteAssets, 'data', 'gregobase-index.json');
writeFileSync(indexPath, JSON.stringify(index));

// Nettoie les anciens fichiers generes (.gabc unitaires ou shards),
// seulement apres le garde-fou : un dump anormal laisse l'existant.
for (const f of readdirSync(gabcDir)) rmSync(join(gabcDir, f));

// Ecrit les shards : JSON {id: texte} puis gzip niveau 9.
let shardBytes = 0;
for (const [si, obj] of shards) {
  const gz = gzipSync(JSON.stringify(obj), { level: 9 });
  writeFileSync(shardName(si), gz);
  shardBytes += gz.length;
}

console.log(`${index.length} chants indexes -> ${indexPath}`);
console.log(`${written} chants en ${shards.size} shards .json.gz -> ${gabcDir} (${skipped} ignores)`);
console.log(`taille shards : ${Math.round(shardBytes / 1048576 * 10) / 10} Mo`);
console.log(`taille index : ${Math.round(JSON.stringify(index).length / 1024)} Ko`);
