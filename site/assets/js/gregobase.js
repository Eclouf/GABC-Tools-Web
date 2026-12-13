/* Recherche de partitions sur GregoBase (https://gregobase.selapa.net).
 *
 * Deux sources, par ordre de preference :
 *   1. fichiers statiques generes au deploiement par
 *      tools/build-gregobase-site.mjs (fonctionne sur GitHub Pages,
 *      sans backend) :
 *        - assets/data/gregobase-index.json : [id,incipit,usage,version,mode]
 *        - assets/gabc/%04d.json.gz          : shards gzip de 200 chants
 *          {"id": "texte .gabc"} — decompresses via DecompressionStream
 *   2. proxy /api/gregobase/ de server.mjs (dev local), puis acces
 *      direct en dernier repli :
 *        - csv.php      : export CSV « usage,incipit,id »
 *        - download.php : ?id=N&format=gabc&elem=1
 *
 * API : window.GABCGregobase = { ensureIndex, search, loadGabc }.
 */
(function () {
  'use strict';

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
        if (!r.ok) throw new Error('GregoBase inaccessible (HTTP ' + r.status + ')');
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
          if (!r.ok) throw new Error('index statique HTTP ' + r.status);
          return r.json();
        })
        .then(function (rows) {
          var list = [], mmap = new Map();
          for (var i = 0; i < rows.length; i++) {
            var r = rows[i];
            var id = parseInt(r[0], 10);
            if (!id) continue;
            list.push({
              id: id,
              incipit: r[1] || '',
              usage: r[2] || '',
              version: r[3] || '',
              mode: r[4] || ''
            });
            mmap.set(id, [r[3] || '', r[4] || '']);
          }
          chants = list;
          meta = mmap; // desamorce ensureMeta()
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
          incipit: (r[1] || '').trim()
        });
      }
      chants = list;
      return list;
    });
  }

  // Recherche par sous-chaine sur l'incipit et l'usage (accents
  // ignores). Retourne jusqu'a `limit` resultats tries par pertinence.
  function search(query, limit) {
    limit = limit || 50;
    var q = normalize(query);
    if (!q) return Promise.resolve([]);
    var terms = q.split(' ').filter(Boolean);
    var numeric = /^\d+$/.test(q) ? parseInt(q, 10) : null;
    return Promise.all([ensureIndex(), ensureMeta()]).then(function (res) {
      var list = res[0], mmap = res[1];
      var hits = [];
      for (var i = 0; i < list.length; i++) {
        var c = list[i];
        var hay = normalize(c.incipit + ' ' + c.usage);
        var ok = true;
        for (var t = 0; t < terms.length; t++) {
          if (hay.indexOf(terms[t]) < 0 &&
              !(numeric !== null && c.id === numeric)) { ok = false; break; }
        }
        if (ok) hits.push(c);
      }
      // Tri : correspondance en debut d'incipit d'abord, puis alpha.
      hits.sort(function (a, b) {
        var ai = normalize(a.incipit).indexOf(terms[0]);
        var bi = normalize(b.incipit).indexOf(terms[0]);
        ai = ai < 0 ? 99 : ai; bi = bi < 0 ? 99 : bi;
        if (ai !== bi) return ai - bi;
        return a.incipit.localeCompare(b.incipit);
      });
      hits = hits.slice(0, limit);
      hits.forEach(function (h) {
        var m = mmap && mmap.get(h.id);
        if (m) { h.version = m[0] || ''; h.mode = m[1] || ''; }
      });
      return hits;
    });
  }

  // Metadonnees [version, mode] par id (assets/data/gregobase-meta.json,
  // genere par tools/build-gregobase-meta.mjs depuis le dump officiel).
  // Statique : fonctionne aussi sans proxy (GitHub Pages incluse).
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

  function gunzip(buf) {
    if (typeof DecompressionStream === 'undefined') {
      return Promise.reject(new Error('DecompressionStream absent'));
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
        .then(JSON.parse);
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
        throw new Error('partition sans notation GABC');
      }
      return text;
    }
    var shardIndex = Math.floor((id - 1) / SHARD_SIZE);
    return loadShard(shardIndex)
      .then(function (obj) {
        var text = obj[id];
        if (text === undefined) throw new Error('chant absent du shard');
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
                  SHARD_SIZE: SHARD_SIZE }
  };
})();
