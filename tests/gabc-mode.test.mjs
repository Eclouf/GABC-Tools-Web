/* Coloration GABC (site/assets/js/gabc-mode.js).
 *
 * 7.3 du plan : plus de lookbehind (?<=...), refusé par Safari avant
 * 16.4. Les barres doivent être coloriées exactement comme avec
 * l'ancienne expression, que Node sait encore exécuter.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { loadSiteScripts, JS, FIXTURES } from './helpers.mjs';

const modes = {};
const CodeMirror = {
  defineMode: (name, factory) => { modes[name] = factory(); },
  defineMIME: () => {},
};
loadSiteScripts('gabc-mode.js', { CodeMirror });

// Jetons d'une ligne : tableau classe-par-caractère.
function classesOf(mode, state, line) {
  const out = new Array(line.length).fill(null);
  const stream = {
    string: line, pos: 0,
    sol() { return this.pos === 0; },
    skipToEnd() { this.pos = this.string.length; },
  };
  let guard = 0;
  while (stream.pos < line.length && guard++ < 10000) {
    const start = stream.pos;
    const cls = mode.token(stream, state);
    for (let i = start; i < stream.pos; i++) out[i] = cls;
    if (stream.pos === start) stream.pos++;
  }
  return out;
}

const LETTERS = 'A-Za-zÀ-ÖØ-öø-ÿ';
const OLD_BARRE = new RegExp(
  '(?:^|(?<=[)\\s]))' +
  '(?:::|&&|;4|:4|,0|,1|,2|,3|,4|,5|,6|;;|;,|;_|,_|;|:|&|,)' +
  '(?=[\\s(' + LETTERS + ']|$)', 'g');

// Positions coloriées en barre par l'ancienne expression, avant que
// les groupes (...) et la suite ne repassent par-dessus.
function oldBarres(line) {
  const set = new Set();
  OLD_BARRE.lastIndex = 0;
  let m;
  while ((m = OLD_BARRE.exec(line)) !== null) {
    for (let i = m.index; i < m.index + m[0].length; i++) set.add(i);
    if (!m[0].length) OLD_BARRE.lastIndex++;
  }
  return set;
}

test('gabc-mode.js : aucun lookbehind (Safari < 16.4)', () => {
  const src = readFileSync(join(JS, 'gabc-mode.js'), 'utf8');
  assert.equal(/\(\?<[=!]/.test(src), false);
});

test('barres : mêmes positions qu\'avec l\'ancienne expression', () => {
  const lines = [
    ': Ky(f)ri(gh)e : ; :: , ;; &&',
    '(c4) A(g) ; B(h) :: ,0 ;4 :4 ,_ ;_ ;,',
    ') ; ) : x;y a:b (::) ;(',
    '; début de ligne',
    'fin de ligne ::',
  ];
  // Plus toutes les lignes de partition des exemples.
  for (const f of readdirSync(join(FIXTURES, 'gabc'))) {
    const text = readFileSync(join(FIXTURES, 'gabc', f), 'utf8').replace(/\r\n/g, '\n');
    const i = text.indexOf('%%');
    if (i >= 0) lines.push(...text.slice(i + 2).split('\n').filter(Boolean));
  }
  let checked = 0;
  for (const line of lines) {
    const state = modes.gabc.startState();
    state.inScore = true;
    const cls = classesOf(modes.gabc, state, line);
    const expected = oldBarres(line);
    for (let i = 0; i < line.length; i++) {
      // Seules les positions qu'aucune règle suivante ne recouvre sont
      // comparables : on compare donc « barre » contre « barre ».
      if (cls[i] === 'tok-barre') {
        assert.ok(expected.has(i), `barre en trop en ${i} : ${JSON.stringify(line)}`);
      } else if (expected.has(i) && line[i] !== ')' && !/\s/.test(line[i])) {
        assert.ok(cls[i] !== null && cls[i] !== 'tok-lyric',
          `barre manquante en ${i} : ${JSON.stringify(line)}`);
      }
      if (cls[i] === 'tok-barre') checked++;
    }
  }
  assert.ok(checked > 20, `trop peu de barres vérifiées (${checked})`);
});

test('barres : préfixe « ) » ou blanc non colorié', () => {
  const state = modes.gabc.startState();
  state.inScore = true;
  const line = 'A(g) ; B(h)';
  const cls = classesOf(modes.gabc, state, line);
  assert.equal(cls[line.indexOf(';')], 'tok-barre');
  assert.notEqual(cls[line.indexOf(';') - 1], 'tok-barre');
});
