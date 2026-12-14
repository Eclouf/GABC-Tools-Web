/* Paramètres Typo.json (site/assets/js/params-data.js) :
 * aplatissement des JSON groupés (format du bureau), alias es-*,
 * ordre d'écriture, et lecture croisée avec gabc-tools.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadSiteScripts, plain, FIXTURES } from './helpers.mjs';

const { GABCParams: P } = loadSiteScripts('params-data.js');
const readJson = (name) => JSON.parse(readFileSync(join(FIXTURES, name), 'utf8'));

test('flattenParams : aplatit les sections imbriquées', () => {
  const out = plain(P.flattenParams({
    layout: { staffsize: '16', width: '4in' },
    colors: { deep: { 'rubric-color': '#c82823' } },
    mainfont: 'X',
  }));
  assert.deepEqual(out, {
    staffsize: '16', width: '4in', 'rubric-color': '#c82823', mainfont: 'X',
  });
});

test('flattenParams : garde les clés inconnues et les tableaux', () => {
  const out = P.flattenParams({ 'cle-inconnue': 3, liste: [1, 2] });
  assert.equal(out['cle-inconnue'], 3);
  assert.deepEqual(plain(out.liste), [1, 2]);
});

test('flattenParams : entrée invalide → objet vide', () => {
  for (const v of [null, undefined, 3, 'x', [1, 2]]) {
    assert.deepEqual(plain(P.flattenParams(v)), {});
  }
});

test('flattenParams : traduit les anciens noms es-*', () => {
  const out = P.flattenParams({ 'es-rubric-color': '#111' });
  assert.equal(out['rubric-color'], '#111');
  assert.equal(out['es-rubric-color'], undefined);
});

test('flattenParams : le nom actuel l\'emporte sur l\'alias es-*', () => {
  const out = P.flattenParams({ 'es-rubric-color': '#111', 'rubric-color': '#222' });
  assert.equal(out['rubric-color'], '#222');
});

test('flattenParams : ignore les métadonnées « _… » comme _comment (2.6)', () => {
  const out = P.flattenParams({ _comment: 'note', layout: { _x: 1, staffsize: '16' } });
  assert.deepEqual(plain(out), { staffsize: '16' });
});

test('flattenParams : une clé de premier niveau prime sur une clé groupée (2.6)', () => {
  assert.equal(P.flattenParams({ staffsize: '17', layout: { staffsize: '16' } }).staffsize, '17');
  assert.equal(P.flattenParams({ layout: { staffsize: '16' }, staffsize: '17' }).staffsize, '17');
});

test('orderedParams : suit PARAM_SECTIONS, puis DEFAULT_PARAM, puis le reste', () => {
  const order = [];
  P.PARAM_SECTIONS.forEach((s) => s[1].forEach((k) => {
    if (!order.includes(k)) order.push(k); // une clé peut être dans 2 sections
  }));
  const keys = Object.keys(P.orderedParams({ zzz: 1, ...P.DEFAULT_PARAM }));
  const known = keys.filter((k) => order.includes(k));
  assert.deepEqual(plain(known), order.filter((k) => known.includes(k)));
  assert.equal(keys[keys.length - 1], 'zzz');
});

test('orderedParams : ne perd aucune clé et est idempotent', () => {
  const src = { ...P.DEFAULT_PARAM, autre: 'x' };
  const once = P.orderedParams(src);
  assert.deepEqual(plain(Object.keys(once).sort()), Object.keys(src).sort());
  assert.deepEqual(plain(P.orderedParams(once)), plain(once));
});

test('Typo.json du site (fixture) : relu sans perte', () => {
  const t = readJson('test-Typo.json');
  assert.deepEqual(plain(P.flattenParams(t)), plain(P.flattenParams(P.orderedParams(t))));
});

test('Typo.json groupé du bureau : toutes les valeurs sont relues', () => {
  const desk = readJson('desktop-Typo.json');
  const flat = P.flattenParams(desk);
  for (const [section, values] of Object.entries(desk)) {
    if (section.startsWith('_') || typeof values !== 'object') continue;
    for (const [k, v] of Object.entries(values)) {
      assert.deepEqual(plain(flat[k]), plain(v), `${section}.${k}`);
    }
  }
});

test('Typo.json du bureau : ses clés sont connues du schéma du site', () => {
  const flat = P.flattenParams(readJson('desktop-Typo.json'));
  const unknown = Object.keys(flat)
    .filter((k) => !k.startsWith('_') && !(k in P.DEFAULT_PARAM));
  assert.deepEqual(plain(unknown), [], 'clés du bureau absentes de DEFAULT_PARAM');
});
