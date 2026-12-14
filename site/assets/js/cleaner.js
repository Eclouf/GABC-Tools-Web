/* Port JavaScript de core/cleaner.py (CleanGABC.clean_gabc).
 *
 * Meme chaine de transformations que le bureau :
 *   1. en-tete reconstruit par un modele d'en-tete (gabc-header.js) :
 *      modele choisi selon l'office-part, sinon modele par defaut
 *      (Classique). Les champs inconnus et les commentaires sont
 *      conserves, une mode-differentia deja renseignee est gardee ;
 *   2. corps : regex EXCEPTION, sauts de ligne apres barres et clefs,
 *      EUOUAE (EULIST), substitutions SPEC.
 *
 * Les input() Python deviennent des callbacks asynchrones :
 *   ask(question)                       -> Promise<string | null>
 *   choose(titre, [[cle, libelle], ...]) -> Promise<libelle | null>
 * null (Annuler, Echap) arrete le nettoyage : cleanGabc rejette avec
 * une erreur CleanCancelled et le texte n'est pas modifie.
 *
 * Options : { ligatures: bool (ae -> æ, oe -> œ ; faux par defaut),
 *             fileName: nom du fichier (variable {fichier}),
 *             store: modeles (sinon GABCHeader.loadStore()),
 *             template: nom du modele impose,
 *             form(questions, contexte, nomModele) -> Promise<{id:
 *               reponse} | null> : valeurs manquantes demandees
 *               ensemble (sinon ask/choose une par une),
 *             onNotes(notes, nomModele) : remarques (annotation en
 *               trop retiree...) }.
 *
 * Differences voulues avec le bureau : « * » (JS) au lieu de « \* »
 * (TeX) devant une barre (decision D2) ; ligatures facultatives (D3) ;
 * un saut de ligne est ajoute apres CHAQUE barre ou clef qui n'en a
 * pas, et non selon la seule premiere occurrence.
 */
(function () {
  'use strict';

  // Traduction (assets/js/i18n.js) ; sans lui (tests Node), texte source.
  function tr(s, v) {
    if (window.GABCI18n) return window.GABCI18n.t(s, v);
    return v ? s.replace(/\{(\w+)\}/g, function (a, k) { return k in v ? v[k] : a; }) : s;
  }

  var H = window.GABCHeader;

  // [regex source, remplacement] — ordre = ordre d'application.
  // Les remplacements utilisent la syntaxe JS ($1) ; les \n sont des
  // sauts de ligne reels, comme dans le re.sub Python d'origine.
  var EXCEPTION = [
    ["<v>gre(height)?star</v>", "*"],
    // "*\\1" Python -> "*$1" JS (« * » puis groupe 1)
    ["(\\([,;:]\\))\\s?\\*", "*$1"],
    ["\\*([^(])", "*()$1"],
    ["(\\(::\\))\\s?(\\n)", "$1$2"],
    ["^(\\d+)\\.\\s*", "<sp>$1.</sp>\n"],
    ["(\\(\\w*\\d+\\))\\s*(\\d+)\\.\\s*", "$1\n<sp>$2.</sp>\n"],
    ["^(\\d+)\\s*", "<sp>$1</sp> "],
    ["\\n(<sp>[\\d\\.tpvra]+\\.</sp>)\\s*", "\n$1\n"],
    ["\\[([ou])h:[hl]\\]", ""],
    ["([aA]l.+?le.+?l)[uú](.+?)\\{?[ij]a\\}?", "$1ú$2{ja}"],
    ["\\)\\s*\\*\\s*\\(", ")<clear>*("],
    ["</?eu>[Euoae].+\\([a-z\\d\\[\\]].+\\)*\\s*\\(::\\)", "#eu#"],
  ];

  var SPEC = [
    ["<sp>ae</sp>", "æ"], ["<sp>oe</sp>", "œ"],
    ["<sp>'ae</sp>", "ǽ"], ["<sp>'oe</sp>", "œ́"],
    ["<sp>tsp</sp>", ""],
    ["<sp>V/</sp>.", "<sp>v.</sp>"],
    ["<sp>V/</sp>", "<sp>v.</sp>"],
    ["<i>T.P.</i>", "<sp>tp.</sp>"],
    ["<i>T. P.</i>", "<sp>tp.</sp>"],
    ["&flx", "<sp>flx</sp>"], ["&dbl", "<sp>dbl</sp>"],
    ["&vel", "<sp>vel</sp>"], ["&v/", "<sp>v.</sp>/"],
    ["&r/", "<sp>r.</sp>/"], ["&a/", "<sp>a.</sp>/"],
    ["&ps", "<sp>ps.</sp>"], ["&tp", "<sp>tp.</sp>"],
    ["&ij", "<sp>ij.</sp>"], ["&iij", "<sp>iij.</sp>"],
  ];

  // Ligatures appliquees seulement si l'option est active (decision
  // D3) : sinon « Raphael », « Israel », « poeta » seraient alteres.
  // Le bureau les applique toujours.
  var LIGATURES = [["ae", "æ"], ["oe", "œ"], ["aé", "ǽ"], ["oé", "œ́"]];

  var EULIST = {
    "1Dd": "E(h) u(h) <i>o(g) u</i>(f) <b>a</b>(gh) e.(gvFED.)",
    "1D2d": "E(h) u(h) <i>o(g) u</i>(f) <b>a</b>(gf) e.(d.)",
    "1fd": "E(h) u(h) <i>o(g) u</i>(f) <b>a</b>(gh) e.(gf.)",
    "1gd": "E(h) u(h) <i>o(g) u</i>(f) <b>a</b>(gh) e.(g.)",
    "1g2d": "E(h) u(h) <i>o(g) u</i>(f) <b>a</b>(g) e.(ghg.)",
    "1g3d": "E(h) u(h) <i>o(g) u</i>(f) <b>a</b>(g) e.(g.)",
    "1ad": "E(h) u(h) <i>o(g) u</i>(f) <b>a</b>(g) e.(h.)",
    "1a2d": "E(h) u(h) <i>o(g) u</i>(f) <b>a</b>(g) e.(gh..)",
    "1a3d": "E(h) u(h) <i>o(g) u</i>(f) <b>a</b>(gh) e.(gh..)",
    "2f": "E(h) u(h) o(h) <i>u</i>(g) <b>a</b>(e) e.(f.)",
    "2h": "E(j) u(j) o(j) <i>u</i>(i) <b>a</b>(g) e.(h.)",
    "3be": "E(j) u(j) o(j) <i>u</i>(h) <b>a</b>(j) e.(i)",
    "3ae": "E(j) u(j) o(j) <i>u</i>(h) <b>a</b>(j) e.(ih..)",
    "3a2e": "E(j) u(j) <i>o(ji) u</i>(hi) <b>a</b>(h) e.(gh..)",
    "3ge": "E(j) u(j) <i>o(ji) u</i>(i) <b>a</b>(h) e(g.)",
    "3g2e": "E(j) <i>u(h) o(j) u</i>(i) <b>a</b>(h) e.(g.)",
    "4ge": "E(h) u(h) o(h) u(h) <b>a</b>(h) e.(g.)",
    "4Ee": "E(h) <i>u(g) o(h) u</i>(ih) <b>a</b>(gf) e.(e.)",
    "4cf": "E(i) u(i) o(i) u(i) <b>a</b>(i) e.(h.)",
    "4Af": "E(i) <i>u(h) o(i) u</i>(j) <b>a</b>(h) e.(f.)",
    "4A*f": "E(i) <i>u(h) o(i) u</i>(j) <b>a</b>(h) e.(fg..)",
    "4dc": "E(i) <i>u(h) o(i) u</i>(j) <b>a</b>(h) e.(i.)",
    "5ad": "E(h) u(h) <i>o</i>(i) u(g) <b>a</b>(h) e.(f.)",
    "6Ff": "E(h) u(h) <i>o(f) u</i>(gh) <b>a</b>(g) e.(f.)",
    "6Cf": "E(h) u(h) <i>o(f) u</i>(gh) <b>a</b>(g) e.(f.)",
    "7ae": "E(i) u(i) <b>o</b>(j) u(i) <b>a</b>(h) e.(gf..)",
    "7be": "E(i) u(i) <b>o</b>(j) u(i) <b>a</b>(h) e.(g.)",
    "7ce": "E(i) u(i) <b>o</b>(j) u(i) <b>a</b>(h) e.(gh..)",
    "7c2e": "E(i) u(i) <b>o</b>(j) u(i) <b>a</b>(h) e.(ih..)",
    "7de": "E(i) u(i) <b>o</b>(j) u(i) <b>a</b>(h) e.(gi..)",
    "8Gg": "E(j) u(j) <i>o(i) u</i>(j) <b>a</b>(h) e.(g.)",
    "8Ge": "E(h) u(h) <i>o(g) u</i>(h) <b>a</b>(f) e.(e.)",
    "8G*g": "E(j) u(j) <i>o(i) u</i>(j) <b>a</b>(h) e.(gh..)",
    "8G*e": "E(h) u(h) <i>o(g) u</i>(h) <b>a</b>(f) e.(ef..)",
    "8cg": "E(j) u(j) <i>o(h) u</i>(j) <b>a</b>(k) e.(j.)",
    "8ce": "E(h) u(h) <i>o(f) u</i>(h) <b>a</b>(i) e.(h.)",
    "0d": "E(g) u(g) o(g) <i>u</i>(d) <b>a</b>(f) e.(ed..)",
  };

  function pySub(pattern, repl, str) {
    // re.sub(..., flags=re.MULTILINE) Python -> 'gm' : toutes les
    // occurrences, casse respectee (comme le bureau, decision D1).
    return str.replace(new RegExp(pattern, 'gm'), repl);
  }

  function findAll(pattern, str) {
    var re = new RegExp(pattern, 'g');
    var out = [], m;
    while ((m = re.exec(str)) !== null) {
      out.push(m.slice(1));
      if (m[0] === '') re.lastIndex++;
    }
    return out;
  }

  function euidentifier(after, euText, mode, diff) {
    var final = findAll("\\(([^\\(\\)]*)\\)\\s+\\(::\\)", after);
    // Pas de note finale avant (::) : EUOUAE laisse tel quel (bureau).
    if (!final.length) return after;
    var euid = (mode + diff + final[final.length - 1][0])
      .replace(/ /g, '').replace(/\./g, '');
    if (EULIST[euid]) euid = EULIST[euid] + ' (::)';
    return after.split(euText).join(euid);
  }

  // Ajoute `sep` apres chaque occurrence de `token` qui n'est pas deja
  // suivie d'un saut de ligne.
  function breakAfter(text, token, sep) {
    var parts = text.split(token);
    for (var i = 0; i < parts.length - 1; i++) {
      if (parts[i + 1].charAt(0) !== '\n') parts[i] += token + sep;
      else parts[i] += token;
    }
    return parts.join('');
  }

  function CleanCancelled() {
    var e = new Error(tr('Nettoyage annulé'));
    e.name = 'CleanCancelled';
    return e;
  }

  /* Regles du corps (normalize_body du bureau). */
  function normalizeBody(after, mode, diff, options) {
    EXCEPTION.forEach(function (pair) {
      after = pySub(pair[0], pair[1], after);
    });
    ['(;)', '(:)', '(::)', '(,)', '(;3)', '(;4)', '(;6)'].forEach(function (ch) {
      after = breakAfter(after, ch, '\n');
    });
    ['(c1)', '(c2)', '(c3)', '(c4)', '(f3)', '(f4)', '(cb3)', '(c2@c4)']
      .forEach(function (ch) { after = breakAfter(after, ch, '\n\n'); });

    var eu = /#eu#/.exec(after);
    if (eu) after = euidentifier(after, eu[0], mode, diff);

    var spec = (options && options.ligatures) ? SPEC.concat(LIGATURES) : SPEC;
    spec.forEach(function (pair) {
      after = after.split(pair[0]).join(pair[1]);
    });
    return after;
  }

  /* ---------- Fonction principale ------------------------------- */

  // Retourne Promise<string> (nouveau contenu), ou null si '%%' absent.
  // Rejette avec CleanCancelled si une question est annulee.
  async function cleanGabc(content, ask, choose, options) {
    options = options || {};
    var parts = H.splitGabc(content);
    if (!parts) return null;
    var header = H.parseHeader(parts[0]);
    var after = parts[1].slice(2);

    var store = options.store || H.loadStore();
    var tpl = store.select(header, options.template);

    // Questions du modele -> dialogues de l'editeur.
    async function askField(key, label, choices) {
      var answer;
      if (choices) {
        var table = Object.keys(choices)
          .sort(function (a, b) { return a - b; })
          .map(function (k) { return [Number(k), choices[k]]; });
        answer = await choose(label, table);
        if (answer === null || answer === undefined || answer === '') {
          throw CleanCancelled();
        }
      } else {
        answer = await ask(label);
        if (answer === null || answer === undefined) throw CleanCancelled();
      }
      return String(answer);
    }

    var context = H.defaultContext(options.fileName);
    var result;
    if (options.form) {
      // Formulaire groupe : toutes les valeurs manquantes d'un coup.
      try {
        result = await H.resolveWithForm(tpl, header, function (questions, ctx) {
          return options.form(questions, ctx, tpl.name);
        }, context);
      } catch (e) {
        if (H.isCancel(e)) throw CleanCancelled();
        throw e;
      }
    } else {
      result = await H.applyTemplate(tpl, header, askField, context);
    }
    if (options.onNotes && result.notes.length) options.onNotes(result.notes, tpl.name);
    var mode = result.value('mode');
    var diff = result.value('mode-differentia');
    after = normalizeBody(after, mode, diff, options);
    return result.text + '%%' + after;
  }

  window.GABCCleaner = {
    cleanGabc: cleanGabc,
    normalizeBody: normalizeBody,
    isCancel: function (e) { return !!e && e.name === 'CleanCancelled'; },
    EULIST: EULIST
  };
})();
