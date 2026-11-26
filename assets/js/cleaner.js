/* Port JavaScript de core/cleaner.py (CleanGABC.clean_gabc).
 *
 * Meme chaine de transformations : reconstruction de l'en-tete,
 * regex EXCEPTION, sauts de ligne barres/clefs, euidentifier (EULIST),
 * substitutions SPEC. Les input() Python deviennent des callbacks
 * asynchrones fournis par l'appelant :
 *   ask(question) -> Promise<string>
 *   choose(title, [[cle, libelle], ...]) -> Promise<libelle>
 */
(function () {
  'use strict';

  var OFFICE = [[1,"Alleluia"],[2,"Antiphona"],[3,"Canticum"],[4,"Communio"],[5,"Graduale"],[6,"Hymnus"],[7,"Improperia"],[8,"Introitus"],[9,"Kyriale"],[10,"Offertorium"],[11,"Toni Communes"],[12,"Prosa"],[13,"Praefationes"],[14,"Psalmus"],[15,"Responsorium breve"],[16,"Responsorium"],[17,"Rhythmus"],[18,"Sequentia"],[19,"Supplicatio"],[20,"Tropa"],[21,"Tractus"],[22,"Varia"]];
  var ANT = [[0,"Ant."],[1,"1. Ant."],[2,"2. Ant."],[3,"3. Ant."],[4,"4. Ant."],[5,"5. Ant."],[6,"6. Ant."],[7,"7. Ant."],[8,"8. Ant."],[9,"9. Ant."],[10,"Ad Bened."],[11,"Ant. Bened."],[12,"Ad Magnif."],[13,"Ant. Magnif."],[14,"Alia"]];
  var REP = [[0,"Resp."],[1,"1. Resp."],[2,"2. Resp."],[3,"3. Resp."],[4,"4. Resp."],[5,"5. Resp"],[6,"6. Resp."],[7,"7. Resp."],[8,"8. Resp."],[9,"9. Resp."]];
  var ANO = {
    "Alleluia":"Alle.","Canticum":"Cant.","Communio":"Comm.",
    "Graduale":"Grad.","Hymnus":"Hymn.","Improperia":"Impro.",
    "Introitus":"Intr.","Kyriale":"","Offertorium":"Offert.",
    "Toni Communes":"","Prosa":"","Praefationes":"","Psalmus":"",
    "Responsorium breve":"R. br.","Responsorium":"Resp.",
    "Rhythmus":"","Sequentia":"Seq.","Supplicatio":"","Tropa":"",
    "Tractus":"Trac.","Varia":""
  };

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
    ["ae", "æ"], ["oe", "œ"], ["aé", "ǽ"], ["oé", "œ́"],
  ];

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

  function pySub(pattern, repl, str, flags) {
    // re.sub Python -> String.replace JS : toutes les occurrences,
    // IGNORECASE+MULTILINE -> 'gim'.
    return str.replace(new RegExp(pattern, flags || 'gim'), repl);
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

  function search(pattern, str) {
    // Comme re.search + .group(1) : null si pas de match, sinon le
    // groupe 1 — meme s'il est vide ('' compte comme « present »,
    // comme le Match truthy Python).
    var m = new RegExp(pattern).exec(str);
    if (!m) return null;
    return m.length > 1 && m[1] !== undefined ? m[1] : m[0];
  }

  function euidentifier(after, euText, mode, diff) {
    var final = findAll("\\(([^\\(\\)]*)\\)\\s+\\(::\\)", after);
    var euid = (mode + diff + (final.length ? final[final.length - 1][0] : ''))
      .replace(/ /g, '').replace(/\./g, '');
    if (EULIST[euid]) {
      euid = EULIST[euid] + ' (::)';
    }
    return after.split(euText).join(euid);
  }

  /* ---------- Fonction principale ------------------------------- */

  // content : texte .gabc complet. ask/choose : prompts modaux.
  // Retourne Promise<string> (nouveau contenu) ou null si '%%' absent.
  async function cleanGabc(content, ask, choose) {
    var pos = content.indexOf('%%');
    if (pos === -1) return null;
    var before = content.slice(0, pos + 2);
    var after = content.slice(pos + 2);

    var lAnno = findAll("annotation:\\s*(.*?);", before);
    var name = search("name:\\s*(.*?);", before);
    var date = search("date:\\s*(.*?);", before);
    var book = search("book:\\s*(.*?);", before);
    var lang = search("language:\\s*(.*?);", before);
    var offi = search("office-part:\\s*(.*?);", before);
    var mode = search("mode:\\s*(.*?);", before);
    var diff = search("mode-differentia:\\s*(.*?);", before);
    var comm = search("commentary:\\s*(.*?);", before);

    if (name === null) name = await ask('Nom de la partition :');
    if (date === null) date = await ask('Date :');
    if (book === null) book = await ask('Livre :');

    if (lang !== null) {
      lang = lang.replace(/\w\S*/g, function (w) {
        return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
      });
    } else {
      lang = 'Latin';
    }

    if (offi !== null) {
      // office-part present : le Python demande quand meme la
      // mode-differentia.
      diff = await ask('Mode-differentia :');
    } else {
      offi = await choose('Type de partie (office-part)', OFFICE);
      if (offi === 'Antiphona' && diff === null) {
        diff = await ask('Mode-differentia :');
      } else {
        diff = '';
      }
    }

    if (mode === null) mode = await ask('Mode :');
    if (comm === null) comm = await ask('Commentary :');

    var anno1, anno2;
    if (lAnno.length) {
      anno1 = lAnno[0][0];
      if (offi === 'Kyriale') {
        anno1 = '~';
        anno2 = mode + '.';
      }
      if (lAnno.length > 1) {
        anno2 = (lAnno[1][0] !== mode + '. ' + diff)
          ? lAnno[1][0]
          : mode + '. ' + diff;
      } else {
        anno2 = mode + '. ' + diff;
      }
    } else {
      if (offi === 'Antiphona') {
        anno1 = await choose('Type d\'antienne', ANT);
        anno2 = mode + '. ' + diff;
      } else if (offi === 'Responsorium') {
        anno1 = await choose('Type de répons', REP);
        anno2 = mode + '.';
      } else if (Object.prototype.hasOwnProperty.call(ANO, offi)) {
        anno1 = ANO[offi];
        anno2 = diff ? mode + '. ' + diff : mode + '.';
      } else {
        anno1 = '';
        anno2 = '';
      }
    }

    before = 'name: ' + name + ';\n' +
      'date: ' + date + ';\n\n' +
      'book: ' + book + ';\n' +
      'language: ' + lang + ';\n\n' +
      'office-part: ' + offi + ';\n' +
      'annotation:' + anno1 + ';\n' +
      'annotation:' + anno2 + ';\n' +
      'mode:' + mode + ';\n' +
      'mode-differentia:' + diff + ';\n' +
      'commentary: ' + comm + ';\n\n' +
      '%%';

    EXCEPTION.forEach(function (pair) {
      after = pySub(pair[0], pair[1], after);
    });

    ['(;)', '(:)', '(::)', '(,)', '(;3)', '(;4)', '(;6)'].forEach(function (ch) {
      if (after.indexOf(ch) >= 0) {
        var idx = after.indexOf(ch);
        var rest = after.slice(idx + ch.length);
        after = after.split(ch).join(
          rest.startsWith('\n') ? ch : ch + '\n');
      }
    });

    ['(c1)', '(c2)', '(c3)', '(c4)', '(f3)', '(f4)', '(cb3)', '(c2@c4)']
      .forEach(function (ch) {
        if (after.indexOf(ch) >= 0) {
          var idx = after.indexOf(ch);
          var rest = after.slice(idx + ch.length);
          after = after.split(ch).join(
            rest.startsWith('\n') ? ch : ch + '\n\n');
        }
      });

    var eu = /#eu#/.exec(after);
    if (eu) {
      after = euidentifier(after, eu[0], mode, diff);
    }

    SPEC.forEach(function (pair) {
      after = after.split(pair[0]).join(pair[1]);
    });

    return before + after;
  }

  window.GABCCleaner = {
    cleanGabc: cleanGabc,
    OFFICE: OFFICE, ANT: ANT, REP: REP, ANO: ANO, EULIST: EULIST
  };
})();
