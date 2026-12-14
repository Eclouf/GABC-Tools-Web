/* Recherche de partitions sur GregoBase (https://gregobase.selapa.net).
 *
 * Deux sources, par ordre de preference :
 *   1. fichiers statiques generes au deploiement par
 *      tools/build-gregobase-site.mjs (fonctionne sur GitHub Pages,
 *      sans backend) :
 *        - assets/data/gregobase-index.json : [id,incipit,usage,version,mode]
 *        - assets/gabc/%04d.json.gz          : shards gzip de 200 chants
 *          {"id": "texte .gabc"} — decompresses via DecompressionStream,
 *          ou par inflate() ci-dessous quand le navigateur ne l'a pas
 *   2. proxy /api/gregobase/ de server.mjs (dev local), puis acces
 *      direct en dernier repli :
 *        - csv.php      : export CSV « usage,incipit,id »
 *        - download.php : ?id=N&format=gabc&elem=1
 *
 * API : window.GABCGregobase = { ensureIndex, search, loadGabc }.
 */
(function () {
  'use strict';

  // Traduction (assets/js/i18n.js) ; sans lui (tests Node), texte source.
  function tr(s, v) {
    if (window.GABCI18n) return window.GABCI18n.t(s, v);
    return v ? s.replace(/\{(\w+)\}/g, function (a, k) { return k in v ? v[k] : a; }) : s;
  }

  var GB = 'https://gregobase.selapa.net';
  // Proxy local en priorite ; repli sur l'acces direct (au cas ou le
  // site ouvrirait CORS un jour, ou page hebergee sur le domaine).
  var PROXY = '/api/gregobase';

  var indexPromise = null;
  var metaPromise = null;
  var chants = null; // [{id, usage, incipit}]
  var meta = null;   // Map id -> [version, mode]

  function apiUrl(path) {
    return PROXY + path;
  }

  // Recupere une ressource GregoBase : proxy local d'abord, puis
  // acces direct en repli.
  function fetchGb(path) {
    // Proxy local d'abord ; tout echec (pas de proxy, erreur reseau ou
    // HTTP) tente l'acces direct — au cas ou GregoBase ouvrirait CORS.
    return fetch(apiUrl(path)).then(function (r) {
      if (!r.ok) throw new Error('proxy HTTP ' + r.status);
      return r.text();
    }).catch(function () {
      return fetch(GB + path).then(function (r) {
        if (!r.ok) throw new Error(tr('GregoBase inaccessible (HTTP {status})', { status: r.status }));
        return r.text();
      });
    });
  }

  /* ---------- Index CSV ---------- */

  // Parse le CSV « "usage","incipit",id » (champs quotes, "" = guillemet).
  function parseCsv(text) {
    var rows = [];
    var field = '', row = [], inQ = false, i = 0;
    function endField() { row.push(field); field = ''; }
    function endRow() { endField(); if (row.length > 1 || row[0] !== '') rows.push(row); row = []; }
    while (i < text.length) {
      var ch = text[i];
      if (inQ) {
        if (ch === '"') {
          if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
          inQ = false; i++; continue;
        }
        field += ch; i++; continue;
      }
      if (ch === '"') { inQ = true; i++; continue; }
      if (ch === ',') { endField(); i++; continue; }
      if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        endRow(); i++; continue;
      }
      field += ch; i++;
    }
    endRow();
    return rows;
  }

  function normalize(s) {
    return (s || '').toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ').trim();
  }

  // Charge l'index une seule fois : d'abord le JSON statique genere au
  // deploiement (gitignore, ~1,2 Mo), sinon csv.php via le proxy.
  function ensureIndex() {
    if (chants) return Promise.resolve(chants);
    if (!indexPromise) {
      indexPromise = fetch('assets/data/gregobase-index.json')
        .then(function (r) {
          if (!r.ok) throw new Error(tr('index statique HTTP {status}', { status: r.status }));
          return r.json();
        })
        .then(function (rows) {
          var list = [], mmap = new Map();
          for (var i = 0; i < rows.length; i++) {
            var r = rows[i];
            var id = parseInt(r[0], 10);
            if (!id) continue;
            list.push(prepare({
              id: id,
              incipit: r[1] || '',
              usage: r[2] || '',
              version: r[3] || '',
              mode: r[4] || ''
            }));
          }
          chants = list;
          return list;
        })
        .catch(function () { return ensureIndexRemote(); })
        .catch(function (e) {
          indexPromise = null;
          throw e;
        });
    }
    return indexPromise;
  }

  // Repli : csv.php chez GregoBase via le proxy local.
  function ensureIndexRemote() {
    return fetchGb('/csv.php').then(function (csv) {
      var rows = parseCsv(csv);
      var list = [];
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        var id = parseInt(r[2], 10);
        if (!id) continue;
        list.push({
          id: id,
          usage: (r[0] || '').trim(),
          incipit: (r[1] || '').trim(),
          version: '',
          mode: ''
        });
      }
      // csv.php n'a ni version ni mode : gregobase-meta.json les donne.
      return ensureMeta().then(function (mmap) {
        list.forEach(function (c) {
          var m = mmap.get(c.id);
          if (m) { c.version = m[0] || ''; c.mode = m[1] || ''; }
          prepare(c);
        });
        chants = list;
        return list;
      });
    });
  }

  // Chaines normalisees calculees une fois au chargement de l'index :
  // les recalculer pour ~21 000 chants a chaque frappe prenait ~430 ms.
  function prepare(c) {
    c.nIncipit = normalize(c.incipit);
    c.hay = normalize(c.incipit + ' ' + c.usage);
    return c;
  }

  // Recherche par sous-chaine sur l'incipit et l'usage (accents
  // ignores). Retourne jusqu'a `limit` resultats tries par pertinence.
  function search(query, limit) {
    limit = limit || 50;
    var q = normalize(query);
    if (!q) return Promise.resolve([]);
    var terms = q.split(' ').filter(Boolean);
    var numeric = /^\d+$/.test(q) ? parseInt(q, 10) : null;
    return ensureIndex().then(function (list) {
      return searchList(list, terms, numeric, limit);
    });
  }

  // Filtre et trie l'index (chants prepares par prepare()). Renvoie des
  // copies : l'appelant peut les modifier sans toucher a l'index.
  function searchList(list, terms, numeric, limit) {
    var hits = [];
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      var ok = true;
      for (var t = 0; t < terms.length; t++) {
        if (c.hay.indexOf(terms[t]) < 0 &&
            !(numeric !== null && c.id === numeric)) { ok = false; break; }
      }
      if (ok) hits.push(c);
    }
    // Tri : correspondance en debut d'incipit d'abord, puis alpha.
    var rank = function (c) {
      var k = c.nIncipit.indexOf(terms[0]);
      return k < 0 ? 99 : k;
    };
    hits.sort(function (a, b) {
      var ai = rank(a), bi = rank(b);
      if (ai !== bi) return ai - bi;
      return a.incipit.localeCompare(b.incipit);
    });
    return hits.slice(0, limit).map(function (c) {
      return { id: c.id, incipit: c.incipit, usage: c.usage,
               version: c.version || '', mode: c.mode || '' };
    });
  }

  // Metadonnees [version, mode] par id (assets/data/gregobase-meta.json,
  // genere par tools/build-gregobase-meta.mjs depuis le dump officiel).
  // Seulement pour le repli csv.php : l'index statique a deja ces
  // valeurs, plus recentes (le fichier meta les ecrasait).
  function ensureMeta() {
    if (meta) return Promise.resolve(meta);
    if (!metaPromise) {
      metaPromise = fetch('assets/data/gregobase-meta.json')
        .then(function (r) {
          if (!r.ok) throw new Error('meta HTTP ' + r.status);
          return r.json();
        })
        .then(function (rows) {
          var map = new Map();
          for (var i = 0; i < rows.length; i++) {
            map.set(rows[i][0], [rows[i][1], rows[i][2]]);
          }
          meta = map;
          return map;
        })
        .catch(function () { metaPromise = null; meta = new Map(); return meta; });
    }
    return metaPromise;
  }

  /* ---------- Telechargement .gabc ---------- */

  // Shards compresses : SHARD_SIZE DOIT correspondre a
  // tools/build-gregobase-site.mjs — shard = floor((id-1)/SHARD_SIZE),
  // fichier assets/gabc/%04d.json.gz contenant {"id": "texte .gabc"}.
  var SHARD_SIZE = 200;
  var shardCache = {}; // index -> Promise<{id: texte}>

  /* Decompression gzip en JavaScript (RFC 1951 et 1952), pour les
   * navigateurs sans DecompressionStream (Safari avant 16.4…). Sur
   * GitHub Pages il n'y a pas de proxy : sans elle, ces navigateurs ne
   * pouvaient ouvrir aucune partition. Decodage canonique bit a bit
   * (methode de « puff », zlib) : ~50 Ko par shard, rapide. */
  var LBASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35,
               43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
  var LEXT = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3,
              4, 4, 4, 4, 5, 5, 5, 5, 0];
  var DBASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193,
               257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145,
               8193, 12289, 16385, 24577];
  var DEXT = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8,
              9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  var CLORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

  function huffman(lengths, n) {
    var count = new Uint16Array(16), offs = new Uint16Array(16);
    var symbol = new Uint16Array(n);
    for (var i = 0; i < n; i++) count[lengths[i]]++;
    count[0] = 0;
    for (var len = 1; len < 15; len++) offs[len + 1] = offs[len] + count[len];
    for (var s = 0; s < n; s++) {
      if (lengths[s]) symbol[offs[lengths[s]]++] = s;
    }
    return { count: count, symbol: symbol };
  }

  function inflate(src, pos) {
    var out = new Uint8Array(Math.max(1024, src.length * 6));
    var outLen = 0, bitBuf = 0, bitCnt = 0;

    function need(n) {
      if (outLen + n <= out.length) return;
      var grown = new Uint8Array(Math.max(out.length * 2, outLen + n));
      grown.set(out.subarray(0, outLen));
      out = grown;
    }
    function bits(n) {
      while (bitCnt < n) {
        if (pos >= src.length) throw new Error(tr('gzip tronqué'));
        bitBuf |= src[pos++] << bitCnt;
        bitCnt += 8;
      }
      var v = bitBuf & ((1 << n) - 1);
      bitBuf >>>= n;
      bitCnt -= n;
      return v;
    }
    function decode(h) {
      var code = 0, first = 0, index = 0;
      for (var len = 1; len < 16; len++) {
        code |= bits(1);
        var count = h.count[len];
        if (code - count < first) return h.symbol[index + (code - first)];
        index += count;
        first = (first + count) << 1;
        code <<= 1;
      }
      throw new Error(tr('gzip invalide (code de Huffman)'));
    }
    function codes(lit, dist) {
      for (;;) {
        var sym = decode(lit);
        if (sym < 256) {
          need(1);
          out[outLen++] = sym;
        } else if (sym === 256) {
          return;
        } else {
          sym -= 257;
          if (sym >= 29) throw new Error(tr('gzip invalide (longueur)'));
          var len = LBASE[sym] + bits(LEXT[sym]);
          var ds = decode(dist);
          if (ds >= 30) throw new Error(tr('gzip invalide (distance)'));
          var d = DBASE[ds] + bits(DEXT[ds]);
          if (d > outLen) throw new Error(tr('gzip invalide (distance)'));
          need(len);
          for (var k = 0; k < len; k++, outLen++) out[outLen] = out[outLen - d];
        }
      }
    }

    var fixedLit = null, fixedDist = null;
    var last;
    do {
      last = bits(1);
      var type = bits(2);
      if (type === 0) {
        bitBuf = 0; bitCnt = 0; // alignement sur l'octet
        if (pos + 4 > src.length) throw new Error(tr('gzip tronqué'));
        var n = src[pos] | (src[pos + 1] << 8);
        pos += 4;
        if (pos + n > src.length) throw new Error(tr('gzip tronqué'));
        need(n);
        out.set(src.subarray(pos, pos + n), outLen);
        outLen += n;
        pos += n;
      } else if (type === 1) {
        if (!fixedLit) {
          var l = new Uint8Array(288);
          for (var i = 0; i < 288; i++) l[i] = i < 144 ? 8 : (i < 256 ? 9 : (i < 280 ? 7 : 8));
          fixedLit = huffman(l, 288);
          var dl = new Uint8Array(30);
          dl.fill(5);
          fixedDist = huffman(dl, 30);
        }
        codes(fixedLit, fixedDist);
      } else if (type === 2) {
        var nlen = bits(5) + 257, ndist = bits(5) + 1, ncode = bits(4) + 4;
        var lengths = new Uint8Array(320);
        for (var j = 0; j < ncode; j++) lengths[CLORDER[j]] = bits(3);
        var lencode = huffman(lengths, 19);
        lengths = new Uint8Array(320);
        var idx = 0;
        while (idx < nlen + ndist) {
          var sym = decode(lencode);
          if (sym < 16) {
            lengths[idx++] = sym;
          } else {
            var rep = 0, val = 0;
            if (sym === 16) {
              if (!idx) throw new Error(tr('gzip invalide (répétition)'));
              val = lengths[idx - 1];
              rep = 3 + bits(2);
            } else if (sym === 17) {
              rep = 3 + bits(3);
            } else {
              rep = 11 + bits(7);
            }
            if (idx + rep > nlen + ndist) throw new Error(tr('gzip invalide (longueurs)'));
            while (rep--) lengths[idx++] = val;
          }
        }
        codes(huffman(lengths.subarray(0, nlen), nlen),
              huffman(lengths.subarray(nlen, nlen + ndist), ndist));
      } else {
        throw new Error(tr('gzip invalide (type de bloc)'));
      }
    } while (!last);
    return out.subarray(0, outLen);
  }

  // En-tete gzip (RFC 1952) puis flux deflate ; renvoie les octets.
  function gunzipBytes(bytes) {
    if (bytes[0] !== 0x1f || bytes[1] !== 0x8b || bytes[2] !== 8) {
      throw new Error(tr('pas un fichier gzip'));
    }
    var flags = bytes[3], pos = 10;
    if (flags & 4) pos += 2 + (bytes[pos] | (bytes[pos + 1] << 8)); // FEXTRA
    if (flags & 8) { while (bytes[pos++]) {} }                     // FNAME
    if (flags & 16) { while (bytes[pos++]) {} }                    // FCOMMENT
    if (flags & 2) pos += 2;                                       // FHCRC
    return inflate(bytes, pos);
  }

  function gunzip(buf) {
    if (typeof DecompressionStream === 'undefined') {
      return new Promise(function (resolve) {
        resolve(new TextDecoder('utf-8').decode(gunzipBytes(new Uint8Array(buf))));
      });
    }
    var stream = new Blob([buf]).stream()
      .pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).text();
  }

  function loadShard(i) {
    if (!shardCache[i]) {
      var name = 'assets/gabc/' + ('0000' + i).slice(-4) + '.json.gz';
      shardCache[i] = fetch(name)
        .then(function (r) {
          if (!r.ok) throw new Error('shard HTTP ' + r.status);
          return r.arrayBuffer();
        })
        .then(gunzip)
        .then(JSON.parse)
        .catch(function (e) {
          // Une erreur (reseau coupe…) ne doit pas bloquer ce shard
          // jusqu'au rechargement de la page : on la retire du cache.
          delete shardCache[i];
          throw e;
        });
    }
    return shardCache[i];
  }

  // Retourne le texte du .gabc (en-tetes GregoBase + notation) :
  // shard statique d'abord (site deploye), puis download.php via le
  // proxy en repli (dev local, vieux navigateurs sans DecompressionStream).
  function loadGabc(id) {
    function viaProxy() {
      return fetchGb('/download.php?id=' + encodeURIComponent(id) +
        '&format=gabc&elem=1');
    }
    function check(text) {
      if (!text || text.indexOf('%%') < 0) {
        throw new Error(tr('partition sans notation GABC'));
      }
      return text;
    }
    var shardIndex = Math.floor((id - 1) / SHARD_SIZE);
    return loadShard(shardIndex)
      .then(function (obj) {
        var text = obj[id];
        if (text === undefined) throw new Error(tr('chant absent du shard'));
        return check(text);
      })
      .catch(function () { return viaProxy().then(check); });
  }

  window.GABCGregobase = {
    ensureIndex: ensureIndex,
    search: search,
    loadGabc: loadGabc,
    // Fonctions internes exposees pour tests/ (non utilisees par le site).
    _internals: { parseCsv: parseCsv, normalize: normalize,
                  prepare: prepare, searchList: searchList,
                  gunzipBytes: gunzipBytes, loadShard: loadShard,
                  SHARD_SIZE: SHARD_SIZE }
  };
})();
