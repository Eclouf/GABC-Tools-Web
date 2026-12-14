/* Traductions de l'interface (site/assets/js/i18n.js, site/assets/i18n/).
 *
 * Chaque cle litterale tr('...') des scripts du site et chaque
 * data-i18n="..." des pages doit avoir sa traduction dans chaque
 * dictionnaire, avec les memes {variables}.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { ROOT, JS, loadSiteScripts } from './helpers.mjs';

const SITE = join(ROOT, 'site');
const I18N = join(SITE, 'assets', 'i18n');

export function loadDict(code) {
  const dicts = {};
  const GABCI18n = { add: (c, e) => { dicts[c] = { ...(dicts[c] || {}), ...e }; } };
  const file = join(I18N, code + '.js');
  vm.runInNewContext(readFileSync(file, 'utf8'), { GABCI18n }, { filename: file });
  return dicts[code];
}

const LANGS = readdirSync(I18N).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3));

const sources = [
  ...readdirSync(JS).filter((f) => f.endsWith('.js')).map((f) => join(JS, f)),
  ...readdirSync(SITE).filter((f) => f.endsWith('.html')).map((f) => join(SITE, f)),
];

const STR = /\btr\(\s*('(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*")\s*[,)]/g;

function keysIn(file) {
  const text = readFileSync(file, 'utf8');
  const keys = [];
  for (const m of text.matchAll(STR)) keys.push(vm.runInNewContext(m[1]));
  const attrs = [];
  if (file.endsWith('.html')) {
    for (const m of text.matchAll(/\sdata-i18n="([^"]+)"/g)) attrs.push(m[1]);
  }
  return { keys, attrs };
}

const vars = (s) => [...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

/* Libelles des fichiers de donnees affiches par tr(variable) dans
 * editor.js et aide.html : titres et noms de la palette, titres de
 * sections, libelles des parametres, nom du modele Classique. */
export function dataLabels() {
  const w = loadSiteScripts('palette-data.js', 'params-data.js', 'gabc-header.js');
  const labels = new Set();
  for (const [title, entries] of w.GABCPalette.PALETTE_SECTIONS) {
    labels.add(title);
    for (const e of entries) labels.add(e[2]);
  }
  for (const [title, entries] of w.GABCParams.PREVIEW_PARAMS) {
    labels.add(title);
    for (const e of entries) labels.add(e[1]);
  }
  for (const [title] of w.GABCParams.PARAM_SECTIONS) labels.add(title);
  labels.add(w.GABCParams.OTHER_SECTION);
  // Nom du modele livre (identifiant enregistre, traduit a l'affichage).
  labels.add(w.GABCHeader.CLASSIC_NAME);
  // Questions du modele Classique : libelle tel quel (nettoyeur) et
  // sans le « : » final (formulaire groupe de l'editeur).
  for (const fl of w.GABCHeader.classicTemplate().layout) {
    if (!fl.label) continue;
    labels.add(fl.label);
    labels.add(fl.label.replace(/\s*:\s*$/, ''));
  }
  return [...labels];
}

test('i18n : au moins un dictionnaire, en compris', () => {
  assert.ok(LANGS.includes('en'), LANGS.join(','));
});

for (const code of LANGS) {
  const dict = loadDict(code);

  test(`i18n ${code} : toutes les cles tr('...') sont traduites`, () => {
    const missing = [];
    for (const file of sources) {
      for (const k of keysIn(file).keys) {
        if (!Object.hasOwn(dict, k)) missing.push(`${file.slice(SITE.length + 1)} : ${k}`);
      }
    }
    assert.deepEqual(missing, []);
  });

  test(`i18n ${code} : toutes les cles data-i18n sont traduites`, () => {
    const missing = [];
    for (const file of sources) {
      for (const k of keysIn(file).attrs) {
        if (!Object.hasOwn(dict, k)) missing.push(`${file.slice(SITE.length + 1)} : ${k}`);
      }
    }
    assert.deepEqual(missing, []);
  });

  test(`i18n ${code} : libelles de palette-data.js et params-data.js traduits`, () => {
    const missing = dataLabels().filter((k) => !Object.hasOwn(dict, k));
    assert.deepEqual(missing, []);
  });

  test(`i18n ${code} : memes {variables}, aucune traduction vide`, () => {
    for (const [k, v] of Object.entries(dict)) {
      assert.equal(typeof v, 'string', k);
      assert.ok(v.trim(), `traduction vide : ${k}`);
      if (/\{\w+\}/.test(k)) assert.deepEqual(vars(v), vars(k), k);
    }
  });
}
