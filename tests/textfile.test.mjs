/* Lecture / écriture des sources sans altérer leur format
 * (site/assets/js/textfile.js, port de core/textfile.py). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSiteScripts, plain } from './helpers.mjs';

const { GABCTextFile: T } = loadSiteScripts('textfile.js', { TextDecoder, Uint8Array });
const utf8 = (s) => new Uint8Array(Buffer.from(s, 'utf8'));

test('decode : UTF-8 LF', () => {
  const r = T.decode(utf8('name: Ave;\n%%\n(c4) é(g)\n'));
  assert.equal(r.text, 'name: Ave;\n%%\n(c4) é(g)\n');
  assert.deepEqual(plain(r.format), { encoding: 'utf-8', bom: false, newline: '\n', converted: false });
});

test('decode : BOM et CRLF détectés, texte en LF sans BOM', () => {
  const r = T.decode(utf8('﻿a: b;\r\n%%\r\n(c4)\r\n'));
  assert.equal(r.text, 'a: b;\n%%\n(c4)\n');
  assert.equal(r.format.bom, true);
  assert.equal(r.format.newline, '\r\n');
});

test('decode : Windows-1252 décodé sans « � » et signalé', () => {
  const r = T.decode(new Uint8Array([0x6c, 0xe9, 0x28, 0x67, 0x29])); // « lé(g) » en cp1252
  assert.equal(r.text, 'lé(g)');
  assert.equal(r.format.converted, true);
  assert.equal(r.format.encoding, 'windows-1252');
  assert.equal(r.format.bom, false);
});

test('encode : relu puis réécrit à l\'identique (BOM, CRLF)', () => {
  for (const src of ['a\nb\n', '﻿a\r\nb\r\n', 'é\r\n']) {
    const r = T.decode(utf8(src));
    assert.equal(T.encode(r.text, r.format), src);
  }
});

test('encode : sans format, LF sans BOM', () => {
  assert.equal(T.encode('a\r\nb'), 'a\nb');
});
