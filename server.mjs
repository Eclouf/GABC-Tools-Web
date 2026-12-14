/* Serveur local gabc-tools : fichiers statiques + proxy GregoBase.
 *
 *   node server.mjs [port]        (defaut : 8899)
 *
 * Routes :
 *   /*            -> fichiers statiques du projet
 *   /api/gregobase/<chemin> -> https://gregobase.selapa.net/<chemin>
 *     (contourne l'absence d'en-tetes CORS du site GregoBase ;
 *      utilise par la recherche de partitions de l'editeur)
 */
import http from 'node:http';
import https from 'node:https';
import { existsSync, statSync, realpathSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// Racine web = site/ ; la racine du depot ne contient que l'outillage.
const root = resolve(fileURLToPath(new URL('./site/', import.meta.url)));
const port = Number(process.argv[2] || process.env.PORT || 8899);
// Ecoute sur la machine seulement : le serveur (et son proxy) n'est
// pas expose au reseau local. HOST=0.0.0.0 pour tester depuis un
// telephone, en connaissance de cause.
const host = process.env.HOST || '127.0.0.1';
const UPSTREAM_TIMEOUT_MS = 20000;
const GB_HOST = 'gregobase.selapa.net';
// Le proxy ne relaie que les pages de consultation utilises par
// l'editeur — pas wp-login.php, ni les scripts d'admin.
const GB_ALLOWED = /^\/(csv|download|chant|incipit|usage|tag|source|updates)\.php$/;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.gabc': 'text/plain; charset=utf-8',
  '.tex': 'text/plain; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
};

function send(res, code, body, type) {
  res.writeHead(code, {
    'Content-Type': type || 'text/plain; charset=utf-8',
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer'
  });
  res.end(body);
}

// Redirection de GregoBase : une URL du site devient l'URL du proxy,
// pour que le navigateur reste sur le serveur local.
export function proxyLocation(location) {
  if (!location) return '';
  try {
    const u = new URL(location, 'https://' + GB_HOST + '/');
    if (u.hostname === GB_HOST) return '/api/gregobase' + u.pathname + u.search;
  } catch (e) { /* valeur illisible : relayee telle quelle */ }
  return location;
}

function proxyGregobase(req, res, pathname) {
  const cleanPath = normalize(pathname).replace(/\\/g, '/').replace(/^\/+/, '/');
  if (!GB_ALLOWED.test(cleanPath)) {
    return send(res, 403, 'Chemin GregoBase non autorise');
  }
  const target = 'https://' + GB_HOST + cleanPath + (req.url.includes('?')
    ? req.url.slice(req.url.indexOf('?')) : '');
  const proxyReq = https.request(target, { method: 'GET',
    headers: { 'User-Agent': 'gabc-tools-local/1.0', 'Accept': '*/*' } },
    (up) => {
      // Pas d'Access-Control-Allow-Origin : l'editeur est servi par ce
      // meme serveur (meme origine), aucune autre page n'a a lire le proxy.
      const headers = {
        'Content-Type': up.headers['content-type'] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff'
      };
      if (up.headers['content-disposition']) {
        headers['Content-Disposition'] = up.headers['content-disposition'];
      }
      const location = proxyLocation(up.headers.location);
      if (location) headers.Location = location;
      res.writeHead(up.statusCode || 502, headers);
      up.pipe(res);
    });
  // GregoBase qui ne repond pas : erreur au bout de 20 s, pas d'attente
  // sans fin.
  proxyReq.setTimeout(UPSTREAM_TIMEOUT_MS, () => {
    proxyReq.destroy(new Error('délai dépassé (' + UPSTREAM_TIMEOUT_MS / 1000 + ' s)'));
  });
  proxyReq.on('error', (e) => {
    if (res.headersSent) res.destroy();
    else send(res, 504, 'Proxy GregoBase impossible : ' + e.message);
  });
  proxyReq.end();
}

const server = http.createServer(async (req, res) => {
  let urlPath;
  try {
    urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  } catch (e) {
    return send(res, 400, 'URL invalide');
  }

  if (urlPath.startsWith('/api/gregobase/')) {
    return proxyGregobase(req, res, urlPath.slice('/api/gregobase'.length) || '/');
  }

  // Fichier statique (index.html par defaut pour /)
  let file = normalize(join(root, urlPath));
  // startsWith(root + sep) : « /../gabc-web-evil » partage le prefixe
  // de root sans etre dedans — il faut le separateur.
  if (file !== root && !file.startsWith(root + sep)) {
    return send(res, 403, 'Interdit');
  }
  if (urlPath.endsWith('/') || urlPath === '/') file = join(file, 'index.html');
  if (!existsSync(file) || !statSync(file).isFile()) {
    // Meme page 404 que GitHub Pages.
    const page = join(root, '404.html');
    if (existsSync(page)) {
      return send(res, 404, await readFile(page), MIME['.html']);
    }
    return send(res, 404, '404 — ' + urlPath);
  }
  // Un lien symbolique dans root pourrait pointer dehors : verifier
  // le chemin reel, pas seulement le chemin demande.
  let real;
  try { real = realpathSync(file); } catch (e) { return send(res, 404, '404'); }
  const realRoot = realpathSync(root);
  if (real !== realRoot && !real.startsWith(realRoot + sep)) {
    return send(res, 403, 'Interdit');
  }
  const type = MIME[extname(file).toLowerCase()] || 'application/octet-stream';
  try {
    const body = await readFile(file);
    res.writeHead(200, {
      'Content-Type': type,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer'
    });
    res.end(body);
  } catch (e) {
    send(res, 500, 'Erreur : ' + e.message);
  }
});

// Demarre seulement si le fichier est lance (node server.mjs), pas
// quand un test l'importe.
const samePath = (a, b) => process.platform === 'win32'
  ? a.toLowerCase() === b.toLowerCase() : a === b;
if (process.argv[1] && samePath(resolve(process.argv[1]), fileURLToPath(import.meta.url))) {
  server.listen(port, host, () => {
    const shown = host === '127.0.0.1' ? 'localhost' : host;
    console.log('gabc-tools → http://' + shown + ':' + port +
      '  (proxy GregoBase : /api/gregobase/…)');
  });
}
