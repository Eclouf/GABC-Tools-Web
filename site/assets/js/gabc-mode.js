/* Modes CodeMirror 5 « gabc » et « tex » — port des regles de
 * views/highlighter.py (GabcHighlighter / TexHighlighter).
 * Chaque role de coloration devient une classe CSS tok-* ; les 4
 * themes sont dans gabc-themes.css.
 */
(function () {
  'use strict';

  var GABC_HEADER_KEYS = [
    'name', 'gabc-copyright', 'score-copyright', 'office-part', 'occasion',
    'meter', 'commentary', 'arranger', 'author', 'date', 'manuscript',
    'manuscript-reference', 'manuscript-storage-place', 'book', 'language',
    'transcriber', 'transcription-date', 'mode', 'mode-differentia',
    'user-notes', 'annotation'
  ];

  var LETTERS = 'A-Za-zÀ-ÖØ-öø-ÿ';

  /* Peint des spans {s,e,cls} sur un tableau par caractere ; les
   * applications ulterieures ecrasent les precedentes (meme ordre de
   * priorite que le highlighter Qt). */
  function paint(cells, regex, cls, flags) {
    regex.lastIndex = 0;
    var m;
    while ((m = regex.exec(cells.text)) !== null) {
      for (var i = m.index; i < m.index + m[0].length; i++) {
        cells.cls[i] = cls;
      }
      if (m[0].length === 0) regex.lastIndex++;
    }
  }

  // Comme paint, mais ne colorie que le groupe 2 ; le groupe 1 (prefixe
  // consomme a la place d'un lookbehind) reste tel quel. Apres un
  // groupe 1 vide, on repart juste apres le groupe 2.
  function paintGroup2(cells, regex, cls) {
    regex.lastIndex = 0;
    var m;
    while ((m = regex.exec(cells.text)) !== null) {
      var s = m.index + m[1].length;
      for (var i = s; i < s + m[2].length; i++) cells.cls[i] = cls;
      if (m[0].length === 0) regex.lastIndex++;
    }
  }

  function spansFromCells(cells) {
    var out = [];
    var i = 0;
    while (i < cells.cls.length) {
      var cls = cells.cls[i];
      var j = i + 1;
      while (j < cells.cls.length && cells.cls[j] === cls) j++;
      out.push({ s: i, e: j, cls: cls });
      i = j;
    }
    return out;
  }

  function cellsFor(line) {
    return { text: line, cls: new Array(line.length).fill(null) };
  }

  /* ---------- En-tete GABC ---------- */

  var headerKeyRe = new RegExp(
    '\\b(' + GABC_HEADER_KEYS.join('|') + ')\\s*:', 'g');
  var semicolonRe = /;/g;

  function highlightHeaderLine(line, cells) {
    paint(cells, headerKeyRe, 'tok-header');
    paint(cells, semicolonRe, 'tok-header');
  }

  /* ---------- Partition GABC ---------- */

  var lyricRe = new RegExp('[' + LETTERS + '0-9]+', 'g');
  var tagRe = /<\/?[a-zA-Z][a-zA-Z0-9-]*[^<>\n]*>/g;
  var specialRe = /\\['’`^]|\\\{|\\\}|\*/g;
  // Barre en debut de ligne ou apres « ) » ou un blanc. Pas de
  // lookbehind : Safari ne le connait qu'a partir de 16.4 et
  // l'expression entiere y serait refusee. Le prefixe est capture
  // (groupe 1) et n'est pas colorie (paintGroup2).
  var barreRe = new RegExp(
    '(^|[)\\s])' +
    '(::|&&|;4|:4|,0|,1|,2|,3|,4|,5|,6|;;|;,|;_|,_|;|:|&|,)' +
    '(?=[\\s(' + LETTERS + ']|$)', 'g');
  var parenRe = /\([^()\n]*\)/g;
  var innerDigitRe = /\d+/g;
  var innerAlterRe = /[;:,.~\/\[\]{}()!]/g;
  var innerNoteRe = new RegExp('[' + LETTERS + ']+', 'g');
  var chordRe = /\((c2|c3|c4|f3|f4|cb3|c2@c4)\)/g;
  var annotationRe = /\[(?:cs|alt|ob|oc|ub)[a-z]*[^\]\n]*\]/g;
  var directiveRe = /\bhr(?=\[)|\{[^{}\n]*\}/g;
  var percentRe = /%%/g;

  function highlightScorePart(line, offset, cells) {
    // On travaille sur cells.text (la partie partition de la ligne)
    // pour que les index restent alignes avec cells.cls.
    paint(cells, lyricRe, 'tok-lyric');
    paint(cells, tagRe, 'tok-tag');
    paint(cells, specialRe, 'tok-special');
    paintGroup2(cells, barreRe, 'tok-barre');

    // Groupes (...) : base 'paren', puis detail a l'interieur.
    parenRe.lastIndex = 0;
    var pm;
    var text = cells.text;
    while ((pm = parenRe.exec(text)) !== null) {
      var ps = pm.index, pe = pm.index + pm[0].length;
      for (var i = ps; i < pe; i++) cells.cls[i] = 'tok-paren';
      var inner = text.slice(ps + 1, pe - 1);
      var sub = cellsFor(inner);
      paint(sub, innerDigitRe, 'tok-number');
      paint(sub, innerAlterRe, 'tok-alter');
      paint(sub, innerNoteRe, 'tok-note');
      for (var k = 0; k < inner.length; k++) {
        if (sub.cls[k]) cells.cls[ps + 1 + k] = sub.cls[k];
      }
    }

    paint(cells, chordRe, 'tok-chord');
    paint(cells, annotationRe, 'tok-annotation');
    paint(cells, directiveRe, 'tok-directive');
  }

  /* ---------- Mode GABC ---------- */

  CodeMirror.defineMode('gabc', function () {
    return {
      startState: function () {
        return { inScore: false, spans: [], idx: 0 };
      },
      copyState: function (state) {
        return { inScore: state.inScore, spans: [], idx: 0 };
      },
      token: function (stream, state) {
        if (stream.sol()) {
          var line = stream.string;
          var cells = cellsFor(line);
          var sepIdx = line.indexOf('%%');
          var wasInScore = state.inScore;
          if (sepIdx >= 0) {
            // Avant %% : en-tete ; %% : separateur ; apres : partition.
            var headCells = cellsFor(line.slice(0, sepIdx));
            highlightHeaderLine(line.slice(0, sepIdx), headCells);
            for (var i = 0; i < sepIdx; i++) cells.cls[i] = headCells.cls[i];
            cells.cls[sepIdx] = 'tok-sep';
            cells.cls[sepIdx + 1] = 'tok-sep';
            var scoreCells = cellsFor(line.slice(sepIdx + 2));
            highlightScorePart(line, 0, scoreCells);
            for (var j = 0; j < scoreCells.cls.length; j++) {
              cells.cls[sepIdx + 2 + j] = scoreCells.cls[j];
            }
            state.inScore = true;
          } else if (state.inScore || wasInScore) {
            highlightScorePart(line, 0, cells);
          } else {
            highlightHeaderLine(line, cells);
          }
          // Recolorie d'eventuels '%%' supplementaires en 'sep'.
          percentRe.lastIndex = 0;
          var pm2;
          while ((pm2 = percentRe.exec(line)) !== null) {
            cells.cls[pm2.index] = 'tok-sep';
            cells.cls[pm2.index + 1] = 'tok-sep';
          }
          state.spans = spansFromCells(cells);
          state.idx = 0;
        }

        // Consomme le span courant.
        while (state.idx < state.spans.length &&
               stream.pos >= state.spans[state.idx].e) {
          state.idx++;
        }
        var sp = state.spans[state.idx];
        if (sp && stream.pos >= sp.s && stream.pos < sp.e) {
          stream.pos = Math.min(sp.e, stream.string.length);
          return sp.cls || null;
        }
        stream.skipToEnd();
        return null;
      }
    };
  });

  /* ---------- Mode TeX (pour les .tex) ---------- */

  var texCommentRe = /%[^\n]*/g;
  var texMathDollarRe = /\$[^$\n]+\$/g;
  var texMathParenRe = /\\\([^\n]*?\\\)/g;
  var texMathBracketRe = /\\\[[^\n]*?\\\]/g;
  var texCommandRe = /\\[a-zA-Z@]+|\\[^a-zA-Z@\s]/g;
  var texEnvRe = /\\(?:begin|end)\{([^{}\n]+)\}/g;
  var texNumberRe = /\b\d+(?:\.\d+)?\b/g;
  var texBraceRe = /[{}\[\]]/g;

  CodeMirror.defineMode('tex', function () {
    return {
      startState: function () { return { spans: [], idx: 0 }; },
      copyState: function () { return { spans: [], idx: 0 }; },
      token: function (stream, state) {
        if (stream.sol()) {
          var line = stream.string;
          var cells = cellsFor(line);
          paint(cells, texMathDollarRe, 'tok-math');
          paint(cells, texMathParenRe, 'tok-math');
          paint(cells, texMathBracketRe, 'tok-math');
          paint(cells, texCommandRe, 'tok-command');
          // Nom d'environnement : ecrase la commande.
          texEnvRe.lastIndex = 0;
          var em;
          while ((em = texEnvRe.exec(line)) !== null) {
            var gs = em.index + em[0].indexOf('{') + 1;
            for (var i = gs; i < gs + em[1].length; i++) {
              cells.cls[i] = 'tok-env';
            }
          }
          paint(cells, texNumberRe, 'tok-number');
          paint(cells, texBraceRe, 'tok-brace');
          paint(cells, texCommentRe, 'tok-comment');
          state.spans = spansFromCells(cells);
          state.idx = 0;
        }
        while (state.idx < state.spans.length &&
               stream.pos >= state.spans[state.idx].e) {
          state.idx++;
        }
        var sp = state.spans[state.idx];
        if (sp && stream.pos >= sp.s && stream.pos < sp.e) {
          stream.pos = Math.min(sp.e, stream.string.length);
          return sp.cls || null;
        }
        stream.skipToEnd();
        return null;
      }
    };
  });

  CodeMirror.defineMIME('text/x-gabc', 'gabc');
  CodeMirror.defineMIME('text/x-tex', 'tex');
})();
