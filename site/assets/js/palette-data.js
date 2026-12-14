/* Palette de symboles GABC — port de PALETTE_SECTIONS et des aides
 * de views/source_editor.py. Chaque entree : [icone, chaine inseree,
 * info-bulle, mode]. Modes : note | raw | complex | pair | upper | sep
 * (sep : separateur entre deux notes, quel que soit le neume).
 */
(function () {
  'use strict';

  var TEXT_COLOR = '#e6e8ee';

  var PALETTE_SECTIONS = [
    ["Clefs", [
      ["c1", "c1", "Clef ut 1ʳᵉ ligne", "note"],
      ["c2", "c2", "Clef ut 2ᵉ ligne", "note"],
      ["c3", "c3", "Clef ut 3ᵉ ligne", "note"],
      ["c4", "c4", "Clef ut 4ᵉ ligne", "note"],
      ["f3", "f3", "Clef fa 3ᵉ ligne", "note"],
      ["f4", "f4", "Clef fa 4ᵉ ligne", "note"],
      ["cb3", "cb3", "Clef fa aigu 3ᵉ ligne", "note"],
      ["cb4", "cb4", "Clef fa aigu 4ᵉ ligne", "note"],
      ["c2@c4", "c2@c4", "Clef double ut/fa", "note"],
    ]],
    ["Symboles de neume", [
      ["g~", "~", "Liquescent deminutus ~", "raw"],
      ["gs", "s", "Stropha s", "raw"], ["gs<", "s<", "Stropha + liquescent", "raw"],
      ["gV", "V", "Virga reversa V", "raw"], ["gv", "v", "Virga v", "raw"],
      ["gw", "w", "Quilisma w", "raw"],
      ["go", "o", "Oriscus o", "raw"], ["go~", "o~", "Oriscus liquescent", "raw"],
      ["gO", "O", "Oriscus scapus O", "raw"],
      ["go0", "o0", "Oriscus descendant o0", "raw"],
      ["go1", "o1", "Oriscus montant o1", "raw"],
      ["gO0", "O0", "Oriscus scapus descendant", "raw"],
      ["gO1", "O1", "Oriscus scapus montant", "raw"],
      ["g=", "=", "Linea =", "raw"],
      ["gR", "R", "Punctum entouré de lignes R", "raw"],
      ["gr", "r", "Note creuse (cavum) r", "raw"],
      ["g<r", "<r", "Liquescent augmenté + cavum", "raw"],
      ["gr0", "r0", "Cavum entouré de lignes r0", "raw"],
      ["G0", "0", "Inclinatum penché à gauche (note en majuscule)", "upper"],
      ["G1", "1", "Inclinatum penché à droite (note en majuscule)", "upper"],
    ]],
    ["Neumes composés", [
      ["eg", "eg", "e + g — saisissez les notes dans le champ", "complex"],
      ["@ge", "@ge", "@ge", "complex"],
      ["ge", "ge", "g + e", "complex"],
      ["eg~", "eg~", "eg liquescent", "complex"],
      ["ge~", "ge~", "ge liquescent", "complex"],
      ["-eg", "-eg", "-eg", "complex"],
      ["ewg", "ewg", "ewg", "complex"],
      ["eqg", "eqg", "eqg", "complex"],
      ["goe", "goe", "goe", "complex"],
      ["goe~", "goe~", "goe liquescent", "complex"],
      ["gvv", "gvv", "gvv", "complex"],
      ["gsss", "gsss", "gsss", "complex"],
      ["geg", "geg", "geg", "complex"],
      ["egeg", "egeg", "egeg", "complex"],
    ]],
    ["Groupement", [
      ["fgh", "fgh", "Scandicus fgh (notes liées)", "note"],
      ["fg!h", "fg!h", "Pes + punctum, coupés sans espace (fg!h)", "note"],
      ["fghv", "fghv", "Scandicus, dernière note en virga (fghv)", "note"],
      ["fg!hv", "fg!hv", "Pes + virga, coupés sans espace (fg!hv)", "note"],
    ]],
    ["Espacement", [
      ["f g", " ", "Petit espace entre glyphes (espace)", "sep"],
      ["f/g", "/", "Coupure neumatique /", "sep"],
      ["f//g", "//", "Grand espace //", "sep"],
    ]],
    ["Barres", [
      ["`", "`", "Virgule", "raw"],
      ["^", "^", "Divisio minimis (huitième)", "raw"],
      [",", ",", "Divisio minima (quart)", "raw"],
      [",0", ",0", "Divisio minima (au-dessus de la portée)", "raw"],
      [";", ";", "Divisio minor (demi)", "raw"],
      [":", ":", "Divisio maior (pleine)", "raw"],
      [":?", ":?", "Divisio maior pointillée", "raw"],
      ["::", "::", "Divisio finalis", "raw"],
      [";1", ";1", "Barre dominicaine 1", "raw"],
      [";2", ";2", "Barre dominicaine 2", "raw"],
      [";3", ";3", "Barre dominicaine 3", "raw"],
      [";4", ";4", "Barre dominicaine 4", "raw"],
      [";5", ";5", "Barre dominicaine 5", "raw"],
      [";6", ";6", "Barre dominicaine 6", "raw"],
      [";7", ";7", "Barre dominicaine 7", "raw"],
      [";8", ";8", "Barre dominicaine 8", "raw"],
      [":'", ":'", "Barre pleine + épiséma", "raw"],
      [",_", ",_", "Barre + accolade", "raw"],
    ]],
    ["Altérations & accents", [
      ["gx", "gx", "Bémol", "complex"], ["gy", "gy", "Naturel", "complex"],
      ["g#", "g#", "Dièse", "complex"],
      ["gx?", "gx?", "Bémol parenthésé", "complex"],
      ["gy?", "gy?", "Naturel parenthésé", "complex"],
      ["g#?", "g#?", "Dièse parenthésé", "complex"],
      ["gX", "gX", "Bémol souple (Dominicain)", "complex"],
      ["g##", "g##", "Dièse souple (Dominicain)", "complex"],
      ["gr1", "gr1", "Accent au-dessus", "complex"],
      ["gr2", "gr2", "Accent grave au-dessus", "complex"],
      ["gr3", "gr3", "Cercle au-dessus", "complex"],
      ["gr4", "gr4", "Demi-cercle inférieur", "complex"],
      ["gr5", "gr5", "Demi-cercle supérieur", "complex"],
      ["gr6", "gr6", "Musica ficta bémol", "complex"],
      ["gr7", "gr7", "Musica ficta naturel", "complex"],
      ["gr8", "gr8", "Musica ficta dièse", "complex"],
    ]],
    ["Rythme", [
      ["g.", ".", "Punctum mora .", "raw"],
      ["g..", "..", "Double punctum mora ..", "raw"],
      ["g'", "'", "Ictus / épiséma vertical '", "raw"],
      ["g'0", "'0", "Ictus forcé en dessous", "raw"],
      ["g'1", "'1", "Ictus forcé au-dessus", "raw"],
      ["g_", "_", "Épiséma horizontal _", "raw"],
      ["g_0", "_0", "Épiséma en dessous", "raw"],
      ["g_1", "_1", "Épiséma au-dessus", "raw"],
      ["g_2", "_2", "Pas de pont avec l'épiséma suivant", "raw"],
      ["g_3", "_3", "Petit épiséma aligné à gauche", "raw"],
      ["g_4", "_4", "Petit épiséma centré", "raw"],
      ["g_5", "_5", "Petit épiséma aligné à droite", "raw"],
    ]],
    ["Texte", [
      ["<sp>", "<sp>¦</sp>", "Espace insécable <sp>", "pair"],
      ["<b>", "<b>¦</b>", "Gras <b>", "pair"],
      ["<i>", "<i>¦</i>", "Italique <i>", "pair"],
      ["<ul>", "<ul>¦</ul>", "Souligné <ul>", "pair"],
      ["<sc>", "<sc>¦</sc>", "Petites capitales <sc>", "pair"],
      ["<tt>", "<tt>¦</tt>", "Machine à écrire <tt>", "pair"],
      ["<c>", "<c>¦</c>", "Couleur <c>", "pair"],
      ["<v>", "<v>¦</v>", "Symbole <v>", "pair"],
      ["<clear>", "<clear>", "Balise <clear>", "raw"],
      ["[cs:]", "[cs:¦]", "Annotation cs", "pair"],
      ["[alt:]", "[alt:¦]", "Annotation alt", "pair"],
    ]],
    ["Divers", [
      ["{e}", "{e}", "Directive {e}", "raw"],
      ["g+", "+", "g +", "raw"],
      ["e[cs:]", "e[cs:¦]", "Note + annotation cs", "pair"],
    ]],
  ];

  /* ---------- Helpers notes / neumes (port source_editor.py) ----- */

  var NOTE_LETTERS = new Set('abcdefghijklm');
  var NOTE_INPUT_LETTERS = new Set('abcdefghijklmABCDEFGHIJKLM');
  var NEUME_CONNECTORS = new Set('@~-wqovs');

  function escapeRe(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function neumeSlotPattern(template) {
    return template.split('').map(function (c) {
      return NOTE_LETTERS.has(c) ? '[A-Ma-m]' : escapeRe(c);
    }).join('');
  }

  function fillNeumeSlots(template, letters) {
    var it = 0;
    var out = '';
    for (var i = 0; i < template.length; i++) {
      var ch = template[i];
      out += NOTE_LETTERS.has(ch) ? (letters[it++] || ch) : ch;
    }
    return out;
  }

  /* ---------- Icones statiques (port _bar_icon / _note_dots_icon) */

  // Contour du punctum (unites de police : 100 de large, ~123 de haut).
  var PUNCTUM_PATH = 'M0-60.906c33.333 0 50 9.635 50 28.906v94.53' +
    'C39.062 51.595 22.396 46.126 0 46.126s-39.063 5.47-50 16.406' +
    'V-32c0-19.27 16.667-28.906 50-28.906z';

  function barIconDataUrl(text) {
    var cv = document.createElement('canvas');
    cv.width = 30; cv.height = 30;
    var ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, 30, 30);
    ctx.strokeStyle = TEXT_COLOR;
    ctx.fillStyle = TEXT_COLOR;
    var cx = 15;
    var top = 5, bot = 25, mid = (top + bot) / 2;

    function vbar(x, h, cy, width, dash) {
      cy = cy == null ? mid : cy;
      width = width || 1.6;
      ctx.save();
      if (dash) ctx.setLineDash(dash);
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x, cy - h / 2);
      ctx.lineTo(x, cy + h / 2);
      ctx.stroke();
      ctx.restore();
    }
    function hline(x0, x1, y, width) {
      ctx.lineWidth = width || 1.5;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x1, y);
      ctx.stroke();
    }

    var base = text;
    if (base.indexOf('::') === 0) {
      vbar(cx - 3, bot - top, null, 1.6);
      vbar(cx + 3, bot - top, null, 1.6);
      base = '';
    } else if (base.indexOf(':?') === 0) {
      vbar(cx, bot - top, null, 1.8, [2, 2]);
      base = '';
    } else if (base.indexOf(":'") === 0) {
      vbar(cx, (bot - top) * 0.68, top + (bot - top) * 0.38, 1.8);
      vbar(cx, 5.0, bot - 4.0, 1.2);
      base = '';
    } else if (base.indexOf(':') === 0) {
      vbar(cx, bot - top, null, 1.8);
      base = base.slice(1);
    } else if (base[0] === ';' && base.length > 1 && /\d/.test(base[1])) {
      var n = parseInt(base[1], 10);
      var cy = top + 2 + (n - 1) * (bot - top - 4) / 7;
      vbar(cx, 6.0, cy, 1.8);
      base = base.slice(2);
    } else if (base[0] === ';') {
      vbar(cx, (bot - top) * 0.62, null, 1.7);
      base = base.slice(1);
    } else if (base.indexOf(',0') === 0) {
      vbar(cx, (bot - top) * 0.38, top - 4, 1.6);
      hline(cx - 4, cx + 4, top - 6, 1.2);
      base = base.slice(2);
    } else if (base[0] === ',') {
      vbar(cx, (bot - top) * 0.38, null, 1.6);
      base = base.slice(1);
    } else if (base[0] === '^') {
      vbar(cx, (bot - top) * 0.24, null, 1.5);
      base = base.slice(1);
    } else if (base[0] === '`') {
      ctx.font = 'italic bold 17px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(',', cx, 16);
      base = base.slice(1);
    }

    if (base.indexOf("'") >= 0) {
      vbar(cx + 5, 9.0, bot - 5, 1.4);
    }
    if (base.indexOf('_') >= 0) {
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, top + 4.5, 6, Math.PI, 0);
      ctx.stroke();
    }
    return cv.toDataURL('image/png');
  }

  // Punctum mora : punctum + 1 ou 2 points. Dessine directement (Path2D) :
  // l'ancienne image SVG sans largeur ni hauteur etait lue en 300 x 150
  // puis etiree, d'ou un punctum allonge. Le rappel est garde pour les
  // appelants (editeur, aide).
  function noteDotsIconDataUrlAsync(ndots, cb) {
    var cv = document.createElement('canvas');
    cv.width = 46; cv.height = 46;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = TEXT_COLOR;
    try {
      // 11 px de large, comme les punctums des autres icones.
      var k = 0.11;
      ctx.save();
      ctx.translate(17, 23);
      ctx.scale(k, k);
      ctx.fill(new Path2D(PUNCTUM_PATH));
      ctx.restore();
    } catch (e) { cb(null); return; }
    var xs = ndots === 1 ? [27] : [26, 32];
    xs.forEach(function (x) {
      ctx.beginPath();
      ctx.arc(x, 21.5, 1.7, 0, Math.PI * 2);
      ctx.fill();
    });
    cb(cv.toDataURL('image/png'));
  }

  /* Rendu de l'icone d'une entree de la palette (port de
   * neume_icon_job / _help_content de source_editor.py). Commun a la
   * palette, a la fenetre d'aide de l'editeur et a aide.html.
   * Renvoie {code, name, s, k, staticKind} :
   *   s, k        : extrait GABC rendu par TexSurge, et son type de
   *                 recadrage (true, 'clef', 'accent', 'accent2', 'alter') ;
   *   staticKind  : 'dots1' / 'dots2' (points de mora), 'bar:<code>'
   *                 (icone de barre dessinee), sinon null ;
   *   code        : texte a afficher (le snippet sans le curseur ¦). */
  function iconJob(sectionTitle, entry) {
    var iconText = entry[0], snippet = entry[1], mode = entry[3];
    var code = (mode === 'complex' || mode === 'sep') ? iconText : snippet.replace('¦', '');
    var s = null, k = null, staticKind = null;
    if (mode === 'sep') {
      s = '(' + iconText + ')';
      k = true;
    } else if (mode === 'note' || mode === 'complex') {
      s = '(' + iconText + ')';
      if (sectionTitle === 'Clefs') k = 'clef';
      else if (sectionTitle === 'Altérations & accents' &&
               iconText.indexOf('gr') === 0 &&
               /^\d+$/.test(iconText.slice(2))) {
        k = parseInt(iconText.slice(2), 10) >= 6 ? 'accent2' : 'accent';
      } else if (sectionTitle === 'Altérations & accents' &&
                 iconText.length > 1 &&
                 'xy#X'.indexOf(iconText[1]) >= 0 &&
                 !iconText.endsWith('?')) {
        k = 'alter';
      } else {
        k = true;
      }
    } else if (sectionTitle === 'Rythme' &&
               (iconText === 'g.' || iconText === 'g..')) {
      staticKind = 'dots' + (iconText === 'g.' ? '1' : '2');
    } else if ((mode === 'raw' || mode === 'upper') && iconText !== snippet) {
      s = '(' + iconText + ')';
      k = true;
    } else if (sectionTitle === 'Barres') {
      // Barres : icone dediee (traits de hauteurs variables), comme
      // _bar_icon cote bureau — TexSurge ne les isole pas proprement.
      staticKind = 'bar:' + iconText;
    }
    return { code: code, name: entry[2], s: s, k: k, staticKind: staticKind };
  }

  window.GABCPalette = {
    PALETTE_SECTIONS: PALETTE_SECTIONS,
    iconJob: iconJob,
    NOTE_LETTERS: NOTE_LETTERS,
    NOTE_INPUT_LETTERS: NOTE_INPUT_LETTERS,
    NEUME_CONNECTORS: NEUME_CONNECTORS,
    neumeSlotPattern: neumeSlotPattern,
    fillNeumeSlots: fillNeumeSlots,
    barIconDataUrl: barIconDataUrl,
    noteDotsIconDataUrlAsync: noteDotsIconDataUrlAsync
  };
})();
