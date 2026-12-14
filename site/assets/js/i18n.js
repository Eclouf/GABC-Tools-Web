/* Traduction de l'interface (GABCI18n).
 *
 * Le francais est la langue source : les textes francais du HTML et du
 * JavaScript servent de cles. Une autre langue = un fichier
 * assets/i18n/<code>.js qui appelle GABCI18n.add('<code>', { ... }),
 * plus une ligne dans LANGS ci-dessous. Une cle absente du
 * dictionnaire reste en francais.
 *
 * Chargement : ce script se met dans <head>, avant tout autre. Il fixe
 * la langue (?lang=xx, puis le choix memorise, puis la langue du
 * navigateur, sinon l'anglais) et ecrit la balise <script> du
 * dictionnaire, charge avant la suite de la page. En fin de <body>,
 * AVANT les autres scripts, GABCI18n.apply() traduit la page :
 *   - un element data-i18n="cle" recoit dict[cle] en innerHTML
 *     (paragraphes avec balises : <code>, <b>, liens...) ;
 *   - sinon chaque noeud texte dont le texte (espaces reduits) est une
 *     cle est remplace, ses espaces de bord gardes ;
 *   - les attributs title, placeholder, aria-label, alt et le content
 *     des <meta> description / og:* sont traduits de meme.
 * Dans le JavaScript : GABCI18n.t('Texte {nom}', { nom: x }).
 * Changer de langue memorise le choix et recharge la page. */
(function (root) {
  'use strict';

  var LANGS = [['fr', 'Français'], ['en', 'English']];
  var SOURCE = 'fr';
  var KEY = 'gabc-lang';
  var DICT_VERSION = 1;
  var dicts = {};

  function supported(code) {
    for (var i = 0; i < LANGS.length; i++) if (LANGS[i][0] === code) return code;
    return null;
  }

  function fromTag(tag) {
    return tag ? supported(String(tag).toLowerCase().split(/[-_]/)[0]) : null;
  }

  function detect() {
    var m = /[?&]lang=([a-zA-Z_-]+)/.exec(root.location ? root.location.search : '');
    if (m && fromTag(m[1])) {
      try { root.localStorage.setItem(KEY, fromTag(m[1])); } catch (e) { /* prive */ }
      return fromTag(m[1]);
    }
    try {
      var saved = supported(root.localStorage.getItem(KEY));
      if (saved) return saved;
    } catch (e) { /* stockage indisponible */ }
    var nav = root.navigator || {};
    var list = nav.languages && nav.languages.length ? nav.languages : [nav.language];
    for (var i = 0; i < list.length; i++) {
      var c = fromTag(list[i]);
      if (c) return c;
    }
    return 'en';
  }

  var lang = (typeof document !== 'undefined') ? detect() : SOURCE;

  function fill(s, vars) {
    if (!vars) return s;
    return s.replace(/\{(\w+)\}/g, function (all, k) {
      return Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : all;
    });
  }

  function lookup(key) {
    if (lang === SOURCE) return null;
    var d = dicts[lang];
    return d && Object.prototype.hasOwnProperty.call(d, key) ? d[key] : null;
  }

  function t(key, vars) {
    var s = lookup(key);
    return fill(s == null ? key : s, vars);
  }

  function norm(s) { return s.replace(/\s+/g, ' ').trim(); }

  var ATTRS = ['title', 'placeholder', 'aria-label', 'alt'];
  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, CODE: 1, PRE: 1, svg: 1 };

  function translateNode(node) {
    if (node.nodeType === 3) {
      var raw = node.nodeValue, key = norm(raw);
      if (!key) return;
      var s = lookup(key);
      if (s != null) {
        var lead = /^\s*/.exec(raw)[0], tail = /\s*$/.exec(raw)[0];
        node.nodeValue = lead + s + tail;
      }
      return;
    }
    if (node.nodeType !== 1 || SKIP[node.nodeName] || node.hasAttribute('data-i18n-skip')) return;
    for (var a = 0; a < ATTRS.length; a++) {
      var v = node.getAttribute(ATTRS[a]);
      if (v) {
        var tr = lookup(norm(v));
        if (tr != null) node.setAttribute(ATTRS[a], tr);
      }
    }
    var k = node.getAttribute('data-i18n');
    if (k) {
      var h = lookup(k);
      if (h != null) { node.innerHTML = h; return; }
    }
    for (var c = node.firstChild; c; c = c.nextSibling) translateNode(c);
  }

  function mountSelector(doc) {
    var header = doc.querySelector('.site-header');
    if (!header || header.querySelector('.lang-select')) return;
    var sel = doc.createElement('select');
    sel.className = 'lang-select';
    sel.title = t('Langue de l\'interface');
    sel.setAttribute('aria-label', sel.title);
    LANGS.forEach(function (l) {
      var o = doc.createElement('option');
      o.value = l[0];
      o.textContent = l[0].toUpperCase();
      o.title = l[1];
      if (l[0] === lang) o.selected = true;
      sel.appendChild(o);
    });
    sel.addEventListener('change', function () { setLang(sel.value); });
    header.appendChild(sel);
  }

  function apply(doc) {
    doc = doc || document;
    doc.documentElement.lang = lang;
    if (lang !== SOURCE) {
      translateNode(doc.documentElement);
      var metas = doc.querySelectorAll('meta[name="description"], meta[property^="og:"]');
      for (var i = 0; i < metas.length; i++) {
        var p = metas[i].getAttribute('property');
        if (p === 'og:locale') { metas[i].setAttribute('content', lang === 'en' ? 'en_US' : lang); continue; }
        if (p === 'og:url' || p === 'og:image' || p === 'og:type' || p === 'og:site_name') continue;
        var tr = lookup(norm(metas[i].getAttribute('content') || ''));
        if (tr != null) metas[i].setAttribute('content', tr);
      }
    }
    mountSelector(doc);
  }

  function setLang(code) {
    if (!supported(code) || code === lang) return;
    try { root.localStorage.setItem(KEY, code); } catch (e) { /* prive */ }
    var loc = root.location;
    var search = loc.search.replace(/([?&])lang=[^&]*&?/, '$1').replace(/[?&]$/, '');
    loc.href = loc.pathname + search + loc.hash;
  }

  function add(code, entries) {
    var d = dicts[code] || (dicts[code] = {});
    for (var k in entries) if (Object.prototype.hasOwnProperty.call(entries, k)) d[k] = entries[k];
  }

  // Dictionnaire de la langue choisie, charge avant la suite de la page
  // (document.write pendant l'analyse du <head> : chargement bloquant,
  // donc disponible pour apply() et les scripts du <body>).
  if (lang !== SOURCE && typeof document !== 'undefined' && document.currentScript) {
    var src = document.currentScript.src.replace(/js\/i18n\.js(\?.*)?$/, 'i18n/' + lang + '.js?v=' + DICT_VERSION);
    document.write('<script src="' + src + '"><\/script>');
  }

  root.GABCI18n = {
    t: t, add: add, apply: apply, setLang: setLang,
    lang: lang, source: SOURCE, langs: LANGS,
    _dicts: dicts, _norm: norm
  };
})(typeof window !== 'undefined' ? window : globalThis);
