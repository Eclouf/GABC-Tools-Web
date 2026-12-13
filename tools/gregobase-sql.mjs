/* Lecture du dump SQL de GregoBase (mysqldump), sans dépendance.
 * Utilisé par tools/build-gregobase-site.mjs ; testé par
 * tests/gregobase.test.mjs.
 */

// Extrait la section VALUES d'une table : du premier INSERT au
// CREATE TABLE suivant (mysqldump decoupe les gros INSERT en lots).
export function tableSection(sql, table) {
  const marker = `INSERT INTO \`${table}\``;
  const start = sql.indexOf(marker);
  if (start < 0) return '';
  const end = sql.indexOf('CREATE TABLE', start);
  return sql.slice(start, end > 0 ? end : sql.length);
}

// Parse un tuple SQL « (…) » en valeurs decodees (NULL -> null).
// Gere les chaines '…' avec \' '' \\ \n \r \t et les echappements MySQL.
export function parseTuple(line) {
  const fields = [];
  let i = 1, field = '', inStr = false;
  const n = line.length;
  while (i < n) {
    const ch = line[i];
    if (inStr) {
      if (ch === '\\') {
        const nx = line[i + 1];
        if (nx === 'n') field += '\n';
        else if (nx === 'r') field += '\r';
        else if (nx === 't') field += '\t';
        else if (nx === '0') field += '\0';
        else if (nx === 'Z') field += '\x1a';
        else field += nx;              // \' \\ \" \% \b …
        i += 2; continue;
      }
      if (ch === "'") {
        if (line[i + 1] === "'") { field += "'"; i += 2; continue; }
        inStr = false; i++; continue;
      }
      field += ch; i++; continue;
    }
    if (ch === "'") { inStr = true; i++; continue; }
    if (ch === ',') { fields.push(field.trim()); field = ''; i++; continue; }
    if (ch === ')') { fields.push(field.trim()); return fields; }
    field += ch; i++;
  }
  fields.push(field.trim());
  return fields;
}

export const unquote = (v) => {
  if (v === 'NULL' || v === '') return null;
  if (v.startsWith("'") && v.endsWith("'")) return v.slice(1, -1);
  return v;
};

export function tuples(section) {
  const out = [];
  for (const line of section.split('\n')) {
    const t = line.trim();
    if (t.startsWith('(')) out.push(parseTuple(t));
  }
  return out;
}
