/* Serveur local (server.mjs), 7.1 du plan : redirections GregoBase
 * renvoyees vers le proxy. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { proxyLocation } from '../server.mjs';

test('proxyLocation : une URL GregoBase devient une URL du proxy', () => {
  assert.equal(proxyLocation('https://gregobase.selapa.net/chant.php?id=12'),
    '/api/gregobase/chant.php?id=12');
  assert.equal(proxyLocation('/download.php?id=3&format=gabc'),
    '/api/gregobase/download.php?id=3&format=gabc');
  assert.equal(proxyLocation('chant.php?id=5'), '/api/gregobase/chant.php?id=5');
});

test('proxyLocation : autre site relayé tel quel, absent → vide', () => {
  assert.equal(proxyLocation('https://example.org/x'), 'https://example.org/x');
  assert.equal(proxyLocation(undefined), '');
  assert.equal(proxyLocation(''), '');
});
