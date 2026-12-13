/* Moteur d'apercu TexSurge — extrait de assets/preview.html (gabc-tools).
 * Le bundle texsurge.min.js expose toujours le namespace global
 * `exsurge` (compatibilite UMD) : les appels ci-dessous restent valides.
 * Rend un .gabc en SVG dans le navigateur et exporte le rendu
 * (SVG / PNG / JPEG) avec choix de format de page.
 * Exporte : renderGabc, renderNeumeSvg, applyParams, listSystemFonts,
 * exportScoreSvg, exportScorePng, exportScoreJpeg, PAGE_FORMATS.
 */
(function () {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';

  /* ---------- Contexte TexSurge (meme reglages que preview.html) ---- */

  function engineAvailable() {
    return typeof exsurge !== 'undefined' &&
      exsurge.ChantContext && exsurge.Gabc && exsurge.ChantScore;
  }

  function engineMissingMessage() {
    return '<div class="hint">Moteur de rendu TexSurge introuvable ' +
      '(texsurge.min.js non charge).</div>';
  }

  function makeContext() {
    var ctxt = new exsurge.ChantContext(exsurge.TextMeasuringStrategy.Canvas);
    ctxt.condenseLineAmount = 1;
    ctxt.lineBreaking = 'optimal';
    ctxt.setGlyphScaling(1 / 16);
    ctxt.textColor = 'currentColor';
    ctxt.staffLineColor = ctxt.neumeLineColor = ctxt.dividerLineColor = 'currentColor';
    ctxt.negativeFillColor = '#fff';
    // Police de secours par defaut : EB Garamond (Google Fonts) —
    // les polices TeX (Change, Clavis Lilia…) n'existent pas sur le web.
    requestGoogleFont(DEFAULT_WEB_FONT);
    ctxt.setFont("'" + DEFAULT_WEB_FONT + "',Garamond,serif",
                 19.2 / 0.9);
    ctxt.spaceBetweenSystems = 0;
    ctxt.minLyricWordSpacing *= 0.7;
    ctxt.accidentalSpaceMultiplier = 1.5;
    return ctxt;
  }

  /* ---------- Compatibilite GABC -> TexSurge (identique a preview.html) */

  function gabcToTexsurge(gabc) {
    return gabc
      .replace(/(<b>[^<]+)<sp>'(?:oe|œ)<\/sp>/g, '$1œ</b>́<b>')
      .replace(/<v>\\([VRAvra])bar<\/v>/g, '$1/.')
      .replace(/<sp>([VRAvra])\/<\/sp>\.?/g, '$1/.')
      .replace(/<b><\/b>/g, '')
      .replace(/<sp>'(?:ae|æ)<\/sp>/g, 'ǽ')
      .replace(/<sp>'(?:oe|œ)<\/sp>/g, 'œ́')
      .replace(/<v>\\greheightstar<\/v>/g, '*')
      .replace(/<\/?sc>/g, '%')
      .replace(/<\/?b>/g, '*')
      .replace(/<\/?i>/g, '_')
      .replace(/(\s)_([^\s*]+)_(\(\))?(\s)/g, "$1^_$2_^$3$4")
      .replace(/(\([cf][1-4]\)|\s)(\d+\.)(\s\S)/g, "$1^$2^$3");
  }

  var NAMED_COLORS = {
    ancientRed: '#c82823',
    ancientBlue: '#1e4178',
    gregoriocolor: '#c82823'
  };

  // Formes de couleur acceptees. La valeur finit dans le <style> du SVG
  // insere par innerHTML : tout le reste est refuse (pas de guillemet,
  // de < > ; { } : un Typo.json piege ne doit pas injecter de HTML).
  var COLOR_FORMS = [
    /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i,
    /^(?:rgb|hsl)a?\([0-9a-z.\s,%\/+\-]*\)$/i,
    /^[a-z]+$/i
  ];

  function cssColor(v) {
    if (v === true) return NAMED_COLORS.ancientRed;
    if (typeof v !== 'string') return null;
    v = v.trim();
    if (!v) return null;
    if (NAMED_COLORS[v]) return NAMED_COLORS[v];
    for (var i = 0; i < COLOR_FORMS.length; i++) {
      if (COLOR_FORMS[i].test(v)) return v;
    }
    return null;
  }

  function ptToPx(v) {
    var m = /^\s*([0-9]*\.?[0-9]+)\s*(pt|px)?\s*$/.exec(String(v));
    if (!m) return null;
    var n = parseFloat(m[1]);
    return m[2] === 'px' ? n : n * 96 / 72; // pt -> px (96 dpi)
  }

  // Booleen JSON : les fichiers peuvent contenir true/false ou les
  // chaines "True"/"False" — une chaine est toujours truthy en JS.
  function jsBool(v) {
    return v === true || v === 1 ||
      (typeof v === 'string' &&
       /^(true|1|yes|on)$/i.test(v.trim()));
  }

  // Convertit une dimension TeX (pt, ex, em, in, cm, mm, pc, bp, dd,
  // cc, sp ou nombre nu = px) en pixels CSS. sizePx = taille de police
  // de base en px (pour ex/em).
  function dimToPx(v, sizePx) {
    var m = /^\s*([-+]?[0-9]*\.?[0-9]+)\s*([a-z]*)\s*$/i.exec(String(v));
    if (!m) return null;
    var n = parseFloat(m[1]);
    switch (m[2].toLowerCase()) {
      case 'pt': return n * 96 / 72;
      case 'pc': return n * 16;
      case 'in': return n * 96;
      case 'cm': return n * 96 / 2.54;
      case 'mm': return n * 96 / 25.4;
      case 'bp': return n * 96 / 72;
      case 'dd': return n * (1238 / 1157) * 96 / 25.4;
      case 'cc': return n * (12 / 1157) * 96 / 25.4;
      case 'sp': return n * (sizePx || 16) / 65536;
      case 'ex': return n * (sizePx || 16) * 0.5;
      case 'em': return n * (sizePx || 16);
      default:  return n; // px ou sans unite
    }
  }

  /* ---------- Polices : noms TeX -> font-family CSS ---------------- */

  var FONT_SUFFIXES = [
    '-SemiBoldItalic', '-RegularItalic', '-BoldItalic', '-SemiBold',
    '-Regular', '-AllCaps', '-MediumItalic', '-Medium', '-Italic',
    '-Bold', '-Light', '-Ext', '-Roman'
  ];

  // Nom de police accepte : lettres (accents compris), chiffres, espace,
  // . _ + -. Le nom finit entre '…' dans le <style> du SVG : un nom
  // contenant ' " < > ; etc. (Typo.json piege) est ignore, et la police
  // par defaut s'applique.
  var FONT_NAME_RE = /^[\p{L}\p{N} ._+\-]+$/u;

  function fontCandidates(texName) {
    if (!texName || typeof texName !== 'string') return [];
    if (!FONT_NAME_RE.test(texName.trim())) return [];
    var base = texName.trim();
    var stripped = true;
    while (stripped) {
      stripped = false;
      for (var i = 0; i < FONT_SUFFIXES.length; i++) {
        var suf = FONT_SUFFIXES[i];
        if (base.length > suf.length &&
            base.slice(-suf.length) === suf) {
          base = base.slice(0, -suf.length);
          stripped = true;
          break;
        }
      }
    }
    var spaced = base.replace(/([a-z])([A-Z])/g, '$1 $2');
    var fams = [];
    [texName, base, spaced].forEach(function (f) {
      f = f.trim();
      if (f && fams.indexOf(f) === -1) fams.push(f);
    });
    return fams;
  }

  // Police de substitution par defaut quand la police TeX demandee
  // n'est pas installee : EB Garamond, hebergee par Google Fonts.
  var DEFAULT_WEB_FONT = 'EB Garamond';

  var __googleFontsRequested = {};
  var __googleFontPending = false;

  function requestGoogleFont(family) {
    if (!family || __googleFontsRequested[family]) return;
    __googleFontsRequested[family] = true;
    __googleFontPending = true;
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = googleFontCssUrl(family);
    document.head.appendChild(link);
  }

  var __fontCanvas = null;
  var __MISSING_FONT = '__gabc_missing_font_zzz__';
  function fontExists(family) {
    try {
      if (!__fontCanvas) {
        __fontCanvas = document.createElement('canvas').getContext('2d');
      }
      var txt = 'mmmmmmmmmmlliWW@#';
      __fontCanvas.font = '48px "' + family + '", monospace';
      var w1 = __fontCanvas.measureText(txt).width;
      __fontCanvas.font = '48px "' + __MISSING_FONT + '", monospace';
      var w2 = __fontCanvas.measureText(txt).width;
      return Math.abs(w1 - w2) > 0.5;
    } catch (e) { return false; }
  }

  /* Liste des polices reellement installees (mesure canvas) parmi une
   * liste de candidates courantes. Resultat utilise pour le selecteur
   * de polices du panneau parametres. */
  var COMMON_FONTS = [
    'serif', 'sans-serif', 'monospace', 'cursive', 'fantasy',
    // --- Polices Windows courantes ---
    'Arial', 'Arial Black', 'Arial Narrow', 'Arial Rounded MT Bold',
    'Bahnschrift', 'Bell MT', 'Bernard MT Condensed', 'Bodoni MT',
    'Book Antiqua', 'Bookman Old Style', 'Bookshelf Symbol 7',
    'Bradley Hand ITC', 'Britannic Bold', 'Brush Script MT',
    'Calibri', 'Calibri Light', 'Cambria', 'Cambria Math',
    'Candara', 'Casual', 'Centaur', 'Century', 'Century Gothic',
    'Chiller', 'Comic Sans MS', 'Consolas', 'Constantia', 'Corbel',
    'Courier New', 'Curlz MT', 'Ebrima', 'Edwardian Script ITC',
    'Elephant', 'Engravers MT', 'Franklin Gothic Book',
    'Franklin Gothic Medium', 'Franklin Gothic Heavy',
    'French Script MT', 'Gabriola', 'Gadugi', 'Garamond',
    'Georgia', 'Giddyup Std', 'Gill Sans MT', 'Gloucester MT Extra Condensed',
    'Goudy Old Style', 'Goudy Stout', 'Haettenschweiler',
    'Harlow Solid Italic', 'Harrington', 'Helvetica', 'High Tower Text',
    'Impact', 'Imprint MT Shadow', 'Informal Roman',
    'Jokerman', 'Juice ITC', 'Kristen ITC', 'Kunstler Script',
    'Leelawadee UI', 'Lucida Bright', 'Lucida Calligraphy',
    'Lucida Console', 'Lucida Fax', 'Lucida Handwriting',
    'Lucida Sans Typewriter', 'Lucida Sans Unicode',
    'Magneto', 'Maiandra GD', 'Malgun Gothic', 'Matura MT Script Capitals',
    'Microsoft Himalaya', 'Microsoft JhengHei', 'Microsoft New Tai Lue',
    'Microsoft PhagsPa', 'Microsoft Sans Serif', 'Microsoft Tai Le',
    'Microsoft Uighur', 'Microsoft YaHei', 'MingLiU', 'Mongolian Baiti',
    'Monotype Corsiva', 'MS Gothic', 'MS Mincho', 'MS PGothic',
    'MS PMincho', 'MS Reference Sans Serif', 'MS Reference Specialty',
    'MS Sans Serif', 'MS Serif', 'MV Boli', 'Myanmar Text',
    'Niagara Engraved', 'Niagara Solid', 'Nirmala UI',
    'Old English Text MT', 'Onyx', 'Palatino Linotype', 'Papyrus',
    'Permanent Marker', 'Playbill', 'PMingLiU', 'Poor Richard',
    'Pristina', 'Rage Italic', 'Rockwell', 'Rockwell Condensed',
    'Rockwell Extra Bold', 'Script MT Bold', 'Segoe Print',
    'Segoe Script', 'Segoe UI', 'Segoe UI Emoji', 'Segoe UI Historic',
    'Segoe UI Symbol', 'Showcard Gothic', 'SimHei', 'SimSun',
    'Sitka Banner', 'Sitka Display', 'Sitka Heading', 'Sitka Small',
    'Sitka Subheading', 'Sitka Text', 'Sylfaen', 'Symbol', 'Tahoma',
    'Tempus Sans ITC', 'Times New Roman', 'Trebuchet MS',
    'Tw Cen MT', 'Verdana', 'Viner Hand ITC', 'Vivaldi', 'Vladimir Script',
    'Webdings', 'Wide Latin', 'Wingdings', 'Wingdings 2', 'Wingdings 3',
    'Yu Gothic', 'Yu Gothic UI',
    // --- Polices macOS courantes ---
    'American Typewriter', 'Andale Mono', 'Apple Chancery',
    'Apple Color Emoji', 'Apple SD Gothic Neo', 'Arial Hebrew',
    'Arial Narrow', 'Arial Rounded MT Bold', 'Arial Unicode MS',
    'Avenir', 'Avenir Next', 'Avenir Next Condensed',
    'Ayuthaya', 'Baghdad', 'Bangla MN', 'Bangla Sangam MN',
    'Baskerville', 'Beirut', 'Big Caslon', 'Bodoni 72', 'Bodoni 72 Oldstyle',
    'Bodoni 72 Smallcaps', 'Bodoni Ornaments', 'Bradley Hand',
    'Brush Script MT', 'Chalkboard', 'Chalkboard SE', 'Chalkduster',
    'Charter', 'Cochin', 'Comic Sans MS', 'Copperplate',
    'Corsiva Hebrew', 'Courier', 'Courier New', 'Damascus',
    'DecoType Naskh', 'Devanagari MT', 'Devanagari Sangam MN',
    'Didot', 'Diwan Kufi', 'Diwan Thuluth', 'Euphemia UCAS',
    'Farah', 'Farisi', 'Futura', 'GB18030 Bitmap', 'Geeza Pro',
    'Geneva', 'Georgia', 'Gill Sans', 'Gurmukhi MN',
    'Gurmukhi Sangam MN', 'Heiti SC', 'Heiti TC', 'Helvetica Neue',
    'Herculanum', 'Hiragino Kaku Gothic ProN', 'Hiragino Mincho ProN',
    'Hoefler Text', 'Impact', 'InaiMathi', 'ITF Devanagari',
    'Kailasa', 'Kefa', 'Khmer MN', 'Khmer Sangam MN', 'Kohinoor Bangla',
    'Kohinoor Devanagari', 'Kohinoor Gujarati', 'Kohinoor Telugu',
    'Lao MN', 'Lao Sangam MN', 'Lucida Grande', 'Luminari',
    'Marker Felt', 'Menlo', 'Monaco', 'Mshtakan', 'Muna', 'Myanmar MN',
    'Myanmar Sangam MN', 'Nadeem', 'New Peninim MT', 'Noteworthy',
    'Noto Nastaliq Urdu', 'Noto Sans', 'Noto Sans Armenian',
    'Noto Sans Bengali', 'Noto Sans Devanagari', 'Noto Sans Georgian',
    'Noto Sans Gujarati', 'Noto Sans Gurmukhi', 'Noto Sans HK',
    'Noto Sans JP', 'Noto Sans KR', 'Noto Sans Khmer', 'Noto Sans Lao',
    'Noto Sans Malayalam', 'Noto Sans Math', 'Noto Sans Myanmar',
    'Noto Sans SC', 'Noto Sans Symbols', 'Noto Sans Symbols2',
    'Noto Sans TC', 'Noto Sans Tamil', 'Noto Sans Tamil Supplemented',
    'Noto Sans Telugu', 'Noto Sans Thai', 'Noto Serif',
    'Noto Serif Armenian', 'Noto Serif Bengali', 'Noto Serif Devanagari',
    'Noto Serif Georgian', 'Noto Serif Gujarati', 'Noto Serif Gurmukhi',
    'Noto Serif HK', 'Noto Serif JP', 'Noto Serif KR', 'Noto Serif Khmer',
    'Noto Serif Lao', 'Noto Serif Malayalam', 'Noto Serif Myanmar',
    'Noto Serif SC', 'Noto Serif TC', 'Noto Serif Tamil',
    'Noto Serif Tamil Slanted', 'Noto Serif Telugu', 'Noto Serif Thai',
    'Optima', 'Oriya MN', 'Oriya Sangam MN', 'Palatino', 'Papyrus',
    'Party LET', 'Phosphate', 'PingFang HK', 'PingFang SC',
    'PingFang TC', 'Plantagenet Cherokee', 'PT Mono', 'PT Sans',
    'PT Sans Caption', 'PT Sans Narrow', 'PT Serif', 'PT Serif Caption',
    'Raanana', 'Rockwell', 'Savoye LET', 'Seravek', 'Shree Devanagari 714',
    'SignPainter', 'Silom', 'Sinhala MN', 'Sinhala Sangam MN',
    'Skia', 'Snell Roundhand', 'Songti SC', 'Songti TC',
    'STFangsong', 'STHeiti', 'STIXGeneral', 'STIXIntegralsD',
    'STIXIntegralsSm', 'STIXIntegralsUp', 'STIXIntegralsUpD',
    'STIXIntegralsUpSm', 'STIXNonUnicode', 'STIXSizeFiveSym',
    'STIXSizeFourSym', 'STIXSizeOneSym', 'STIXSizeThreeSym',
    'STIXSizeTwoSym', 'STIXVariants', 'STKaiti', 'STSong', 'Sukhumvit Set',
    'Superclarendon', 'Symbol', 'Tahoma', 'Tamil MN',
    'Tamil Sangam MN', 'Telugu MN', 'Telugu Sangam MN', 'Thonburi',
    'Times', 'Times New Roman', 'Trattatello', 'Trebuchet MS',
    'Verdana', 'Waseem', 'Webdings', 'Wingdings', 'Wingdings 2',
    'Wingdings 3', 'Zapf Dingbats', 'Zapfino'
  ];

  function listSystemFonts() {
    // Reutilise le meme canal que fontExists : fiable partout, sans
    // permission. On filtre la liste de candidates par mesure reelle.
    return COMMON_FONTS.filter(function (f) {
      if (f === 'serif' || f === 'sans-serif' || f === 'monospace' ||
          f === 'cursive' || f === 'fantasy') return true;
      return fontExists(f);
    });
  }

  // Variante asynchrone : interroge l'API Local Font Access si dispo
  // (Chrome/Edge, avec permission) puis complete par la mesure canvas.
  function listSystemFontsAsync() {
    return new Promise(function (resolve) {
      if (window.queryLocalFonts) {
        window.queryLocalFonts()
          .then(function (fonts) {
            var names = [];
            fonts.forEach(function (f) {
              var fam = f.family || f.fullName || '';
              if (fam && names.indexOf(fam) === -1) names.push(fam);
            });
            resolve(names.length ? names : listSystemFonts());
          })
          .catch(function () { resolve(listSystemFonts()); });
      } else {
        resolve(listSystemFonts());
      }
    });
  }

  function cssFontFamily(texName) {
    var fams = fontCandidates(texName);
    if (!fams.length) {
      requestGoogleFont(DEFAULT_WEB_FONT);
      return "'" + DEFAULT_WEB_FONT + "',Garamond,serif";
    }
    var installed = fams.filter(fontExists);
    if (installed.length) {
      // Polices systeme trouvees : on les utilise telles quelles.
      return installed.map(function (f) {
        return "'" + f + "'";
      }).join(',') + ",Garamond,serif";
    }
    // Aucune police locale : on charge les candidates sur Google Fonts
    // ainsi que la police web par defaut (EB Garamond) en dernier recours.
    fams.forEach(requestGoogleFont);
    requestGoogleFont(DEFAULT_WEB_FONT);
    var stack = fams.slice();
    if (stack.indexOf(DEFAULT_WEB_FONT) < 0) stack.push(DEFAULT_WEB_FONT);
    return stack.map(function (f) {
      return "'" + f + "'";
    }).join(',') + ',Garamond,serif';
  }

  function setStyleFont(ctxt, styleName, texName) {
    var fam = cssFontFamily(texName);
    var style = ctxt.textStyles && ctxt.textStyles[styleName];
    if (fam && style) style.font = fam;
    return fam;
  }

  // Hauteur d'ascension du texte des paroles en px : le kern TeX
  // spacelinestext mesure jusqu'au HAUT de la boite texte, pas a la
  // baseline. On mesure la vraie ascension via canvas quand possible
  // (actualBoundingBoxAscent), sinon ~0.8 x taille.
  function lyricAscentPx(ctxt) {
    var size = (ctxt.textStyles.lyric && ctxt.textStyles.lyric.size) || 16;
    try {
      var cv = document.createElement('canvas').getContext('2d');
      var fam = (ctxt.textStyles.lyric && ctxt.textStyles.lyric.font) ||
        'serif';
      cv.font = size + 'px ' + fam;
      var m = cv.measureText('H');
      if (m && m.actualBoundingBoxAscent > 0) {
        return m.actualBoundingBoxAscent;
      }
    } catch (e) { /* repli ci-dessous */ }
    return size * 0.8;
  }

  /* ---------- Parametres JSON -> contexte TexSurge --------------- */

  function applyParams(ctxt, p) {
    if (!p || typeof p !== 'object') return {};
    // Anciens noms « es-* » des reglages moteur : flattenParams les
    // traduit en noms actuels (no-op si GABCParams n'est pas charge,
    // ex. page d'aide).
    if (window.GABCParams && GABCParams.flattenParams) {
      p = GABCParams.flattenParams(p);
    }
    var used = {};

    // Polices : paroles + annotations + lettrine + chords.
    var lyricFont = cssFontFamily(p['mainfont']) || 'serif';
    var size = ptToPx(p['size']) || 21.33;
    ctxt.setFont(lyricFont, size);
    // setFont applique un facteur 0.9 via defaultSize() : on force la
    // taille exacte des paroles pour correspondre au pt du JSON.
    if (ctxt.textStyles.lyric) ctxt.textStyles.lyric.size = size;
    if (p['mainfont']) used.mainfont = p['mainfont'];
    if (p['size']) used.size = p['size'];

    var annFont = cssFontFamily(p['annotation']);
    if (annFont && ctxt.textStyles.annotation) {
      ctxt.textStyles.annotation.font = annFont;
      used.annotation = p['annotation'];
    }
    // Lettrine : « ornated » choisit la police/taille ornees comme le
    // TeX (\ornatedinitial + ornated-font/ornated-size) ; sinon les
    // cles initial-*. La couleur reste initial-color dans les deux cas.
    var isOrnated = jsBool(p['ornated']);
    var dropFontKey = isOrnated && p['ornated-font']
      ? 'ornated-font' : 'initial-font';
    var dropFont =
      cssFontFamily(p[dropFontKey]) ||
      cssFontFamily(isOrnated ? p['initial-font'] : p['ornated-font']);
    if (dropFont && ctxt.textStyles.dropCap) {
      ctxt.textStyles.dropCap.font = dropFont;
      used[dropFontKey] = p[dropFontKey];
    }
    var chordFont = cssFontFamily(p['chords-font']);
    if (chordFont && ctxt.textStyles.annotation) {
      // TexSurge n'a pas de style « chords » dedie : on applique la
      // police des accords au style annotation (texte au-dessus de la
      // portee), approximation la plus proche.
      ctxt.textStyles.annotation.font = annFont
        ? annFont + ',' + chordFont
        : chordFont;
      used['chords-font'] = p['chords-font'];
    }

    var ann = ptToPx(p['annotationsize']);
    if (ann && ctxt.textStyles.annotation) {
      ctxt.textStyles.annotation.size = ann; used.annotationsize = p['annotationsize'];
    }

    var staff = parseFloat(p['staffsize']);
    if (staff && staff !== 16) {
      ctxt.setGlyphScaling((1 / 16) * (staff / 16)); used.staffsize = p['staffsize'];
    }

    // linecolor : booleen ou nom de couleur. Les chaines "False"/"0"/
    // "no"/"off" sont des booleens (sinon cssColor les prendrait pour
    // un nom de couleur invalide).
    var lcParam = p['linecolor'];
    if (typeof lcParam === 'string') {
      var lcLow = lcParam.trim().toLowerCase();
      if (['false', '0', 'no', 'off', ''].indexOf(lcLow) >= 0) {
        lcParam = false;
      } else if (['true', '1', 'yes', 'on'].indexOf(lcLow) >= 0) {
        lcParam = true;
      }
    }
    if (lcParam) {
      var lc = cssColor(lcParam);
      if (lc) {
        ctxt.staffLineColor = ctxt.neumeLineColor = ctxt.dividerLineColor = lc;
        used.linecolor = lc;
      }
    }

    // divider-color : couleur des barres seule (champ TexSurge
    // ctxt.dividerLineColor — pas d'equivalent GregorioTeX).
    // Apres linecolor pour primer sur la coloration globale.
    var divColor = cssColor(p['divider-color']);
    if (divColor) {
      ctxt.dividerLineColor = divColor;
      used['divider-color'] = divColor;
    }

    var chordColor = cssColor(p['chords-color']);
    // NB : en TeX, chords-color ne colore que le style abovelinestext
    // (les accords) — pas les annotations. On ne touche donc que al
    // (applique plus bas).
    if (chordColor) used['chords-color'] = chordColor;

    var initColor = cssColor(p['initial-color']);
    if (initColor && ctxt.textStyles.dropCap) {
      ctxt.textStyles.dropCap.color = initColor;
      used['initial-color'] = initColor;
    }

    var initSizeKey = isOrnated && p['ornated-size']
      ? 'ornated-size' : 'initial-size';
    var initSize = ptToPx(p[initSizeKey]);
    if (initSize && ctxt.textStyles.dropCap) {
      ctxt.textStyles.dropCap.size = initSize;
      used[initSizeKey] = p[initSizeKey];
    }

    // ---------- Parametres avances (JSON <-> TexSurge) ----------

    // Unité de base TexSurge : staffInterval (espace inter-lignes de
    // portée). Les distances TeX (pt/ex/cm...) sont converties en px
    // puis en multiplicateurs de staffInterval — auto-calibre selon
    // staffsize.
    var si = ctxt.staffInterval || 12;

    function distToStaff(key) {
      var px = dimToPx(p[key], size);
      return px == null ? null : px / si;
    }

    // Distance absolue -> multiplicateur de staffInterval.
    function applyDist(prop, key) {
      var m = distToStaff(key);
      if (m != null && isFinite(m)) {
        ctxt[prop] = m;
        used[key] = p[key];
      }
    }

    // Distance absolue -> multiplicateur de intraNeumeSpacing
    // (= staffInterval / 2).
    function applyNeumeDist(prop, key) {
      var px = dimToPx(p[key], size);
      if (px != null) {
        var m = px / (si / 2);
        if (isFinite(m)) {
          ctxt[prop] = m;
          used[key] = p[key];
        }
      }
    }

    // Espacement vertical (multiplicateurs staffInterval).
    // NB : baselineskip (TeX = pas total entre lignes) et
    // spacelinestext (espace portee->paroles) ne sont PAS convertis
    // statiquement : les unites different. Ils sont corriges par
    // mesure reelle apres le layout (voir renderGabc).
    // minSpaceAboveStaff et spaceBetweenTextTracks n'ont pas
    // d'equivalent direct dans les parametres JSON : defauts TexSurge.
    // (spacelinestext est corrige par mesure dans renderGabc.)
    applyDist('maxExtraSpaceInStaffIntervals', 'maximumspacewithoutdash');

    // Espacements horizontaux (multiplicateurs intraNeumeSpacing).
    applyNeumeDist('interVerbalMultiplier', 'interwordspacetext');
    applyNeumeDist('interSyllabicMultiplier', 'intersyllablespacenotes');

    // NB : annotationraise n'est PAS mis dans
    // textStyles.annotation.separation — ce reglage (en ems) espace
    // les annotations empilees et, des qu'il differe de 0.25, il
    // desactive la distance annotationseparation de GregorioTeX.
    // Le JSON annotationraise passe uniquement par changeDim()
    // (decalage vertical, comme \grechangedim{annotationraise}).

    // Styles « above staff » (= accords/chords dans TexSurge).
    // Comme le TeX : chords=false -> style generique (couleur seule,
    // police/taille par defaut) ; chords=true -> style complet.
    var chordsOn = p['chords'] === undefined ? true : jsBool(p['chords']);
    var alFont = cssFontFamily(p['abovelinestext']);
    var chordFontAl = cssFontFamily(p['chords-font']);
    if (chordsOn && (alFont || chordFontAl) && ctxt.textStyles.al) {
      ctxt.textStyles.al.font = chordFontAl || alFont;
      if (p['abovelinestext']) used['abovelinestext'] = p['abovelinestext'];
      if (p['chords-font']) used['chords-font'] = p['chords-font'];
    }
    var chordSize = chordsOn ? ptToPx(p['chords-size']) : null;
    if (chordSize && ctxt.textStyles.al) {
      ctxt.textStyles.al.size = chordSize;
      used['chords-size'] = p['chords-size'];
    }
    if (chordColor && ctxt.textStyles.al) {
      ctxt.textStyles.al.color = chordColor;
    }

    // Styles de premieres syllabes (equivalents \firstWord /
    // \firstSyllable du TeX).
    if (ctxt.firstWordStyle) {
      ctxt.firstWordStyle = jsBool(p['firstword-smallcaps'])
        ? {'font-variant': 'small-caps',
           'font-variant-caps': 'small-caps',
           'font-feature-settings': '"smcp"'} : {};
      if (p['firstword-smallcaps'] !== undefined) {
        used['firstword-smallcaps'] = p['firstword-smallcaps'];
      }
    }
    if (ctxt.firstSyllableInitialStyle) {
      ctxt.firstSyllableInitialStyle = jsBool(p['firstsyllableinitial-capital'])
        ? {'text-transform': 'uppercase'} : {};
      if (p['firstsyllableinitial-capital'] !== undefined) {
        used['firstsyllableinitial-capital'] = p['firstsyllableinitial-capital'];
      }
    }
    // La police « capsfont » du TeX sert a \firstSyllable : on
    // l'applique aux deux styles TexSurge concernes.
    var capsFont = cssFontFamily(p['capsfont']);
    if (capsFont) {
      if (ctxt.firstSyllableStyle) {
        ctxt.firstSyllableStyle['font-family'] = capsFont;
      }
      if (ctxt.firstSyllableInitialStyle) {
        ctxt.firstSyllableInitialStyle['font-family'] = capsFont;
      }
      used['capsfont'] = p['capsfont'];
    }

    // Mode, centrage, clef, custos, lignes de portee.
    if (p['modenumbersystem']) {
      ctxt.modeNumberSystem = p['modenumbersystem'];
      used['modenumbersystem'] = p['modenumbersystem'];
    }
    if (p['lyriccentering']) {
      ctxt.lyricCentering = p['lyriccentering'];
      used['lyriccentering'] = p['lyriccentering'];
    }
    if (p['clef']) {
      ctxt.clefVisibility = p['clef'];
      used['clef'] = p['clef'];
    }
    if (p['eolcustos']) {
      ctxt.eolCustos = p['eolcustos'];
      used['eolcustos'] = p['eolcustos'];
    }
    var sl = parseInt(p['stafflines'], 10);
    if (sl >= 1 && sl <= 12) {
      ctxt.staffLineCount = sl;
      used['stafflines'] = p['stafflines'];
    }

    // Polices du markup *gras* et _italique_ : le JSON expose
    // bold/italic/bolditalic ( BoldFont/ItalicFont/BoldItalicFont du
    // TeX). TexSurge les applique via fontStyleDictionary (balises b/i
    // du markup gabc) ; bolditalic n'a pas de balisage dedie.
    var boldFont = cssFontFamily(p['bold']);
    var italicFont = cssFontFamily(p['italic']);
    if ((boldFont || italicFont) && ctxt.fontStyleDictionary) {
      if (boldFont) {
        ctxt.fontStyleDictionary.b = {
          'font-weight': 'bold', 'font-family': boldFont
        };
        used['bold'] = p['bold'];
      }
      if (italicFont) {
        ctxt.fontStyleDictionary.i = {
          'font-style': 'italic', 'font-family': italicFont
        };
        used['italic'] = p['italic'];
      }
      if (ctxt.clearTextCache) ctxt.clearTextCache();
    }

    // Epaisseur des lignes : \grechangestafflinethickness — facteur
    // persistant sur staffLineWeight (et neume/divider/episema en
    // deriveront). Le JSON utilise 20 = poids naturel ExSurge, d'ou
    // le rapport stw/20 (comme l'ancien calcul manuel, en plus fidele).
    var stw = parseFloat(p['stafflinethickness']);
    if (stw && stw !== 20 && ctxt.gregorio &&
        'staffLineThickness' in ctxt.gregorio) {
      ctxt.gregorio.staffLineThickness = stw / 20;
      used['stafflinethickness'] = p['stafflinethickness'];
    } else if (stw && stw !== 20 && ctxt.staffLineWeight) {
      // Repli si gregorio est indisponible : poids des 3 lignes.
      var lwf = stw / 20;
      ctxt.staffLineWeight *= lwf;
      ctxt.neumeLineWeight *= lwf;
      ctxt.dividerLineWeight *= lwf;
      used['stafflinethickness'] = p['stafflinethickness'];
    }

    // Police des caracteres speciaux (rubrics cote TeX).
    var rubricsFont = cssFontFamily(p['rubrics']);
    if (rubricsFont && ctxt.specialCharProperties) {
      ctxt.specialCharProperties['font-family'] = rubricsFont;
      used['rubrics'] = p['rubrics'];
    }

    // ---------- Dimensions GregorioTeX nommees (ctxt.gregorio) ----
    // Equivalents des \grechangedim du compositeur TeX : les valeurs
    // JSON sont des longueurs TeX (pt, ex, cm…) ou des nombres, passees
    // telles quelles au registre de distances TexSurge (qui sait les
    // lire). Repli : conversion px -> intervalles de portee.
    if (ctxt.gregorio && ctxt.gregorio.changeDim) {
      function applyTexDim(jsonKey, distName, flag) {
        var raw = p[jsonKey];
        if (raw === undefined || raw === null || raw === '') return;
        var str = String(raw).trim();
        try {
          ctxt.gregorio.changeDim(distName, str,
                                  flag || 'scalable');
          used[jsonKey] = raw;
          return;
        } catch (e) { /* unite inconnue : repli ci-dessous */ }
        var px = dimToPx(raw, size);
        var m = px == null ? null : px / (ctxt.staffInterval || 12);
        if (m != null && isFinite(m)) {
          try {
            ctxt.gregorio.changeDim(distName, m, flag || 'scalable');
            used[jsonKey] = raw;
          } catch (e2) { /* distance non enregistree : ignoree */ }
        }
      }

      // Comme le compositeur : spacebeforeeolcustos et braceshift
      // sont toujours emis ; abovelinestextraise seulement si les
      // accords sont actifs ; les releves/décalages de lettrine
      // dependent de ornated — et comme lui, ornatedshift est
      // emis {fixed} alors qu'initialshift est {scalable}.
      applyTexDim('spacebeforeeolcustos', 'spacebeforeeolcustos');
      applyTexDim('braceshift', 'braceshift');
      applyTexDim('annotationraise', 'annotationraise');
      if (chordsOn) {
        applyTexDim('abovelinestextraise', 'abovelinestextraise');
      }
      applyTexDim(isOrnated ? 'ornated-raise' : 'initial-raise',
                  'initialraise');
      applyTexDim(isOrnated ? 'ornatedshift' : 'initialshift',
                  'beforeinitialshift', isOrnated ? 'fixed' : 'scalable');

      // « Espacement melismatique » : les 11 cles *shift sont des
      // distances GregorioTeX. composer.py les emet en cm avec le
      // facteur staffsize/16 (les tweaks suivent la taille de portee).
      var staffsizeNum = parseFloat(p['staffsize']);
      if (!isFinite(staffsizeNum)) staffsizeNum = 16;
      var tweaks = (window.GABCParams && GABCParams.SPACE_TWEAKS) || {};
      for (var tk in tweaks) {
        if (!Object.prototype.hasOwnProperty.call(tweaks, tk)) continue;
        var tval = parseFloat(p[tk]);
        if (!isFinite(tval)) tval = parseFloat(tweaks[tk]);
        if (!isFinite(tval)) continue;
        try {
          ctxt.gregorio.changeDim(
            tk, (tval * staffsizeNum / 16).toFixed(6) + 'cm',
            'scalable');
          used[tk] = p[tk] !== undefined ? p[tk] : tweaks[tk];
        } catch (e3) { /* distance non enregistree : ignoree */ }
      }
    }

    // ---------- Reglages propres au moteur (ex « es-* ») --------
    // Sans equivalent GregorioTeX : propes a TexSurge, absorbes
    // tels quels. Absents du .tex, conserves dans le JSON.

    function esNum(key, prop) {
      var v = parseFloat(p[key]);
      if (isFinite(v)) {
        ctxt[prop] = v;
        used[key] = p[key];
      }
    }
    function esEnum(key, prop, allowed) {
      var v = p[key];
      if (allowed.indexOf(v) >= 0) {
        ctxt[prop] = v;
        used[key] = v;
      }
    }
    function esBool(key, prop) {
      if (p[key] !== undefined) {
        ctxt[prop] = jsBool(p[key]);
        used[key] = p[key];
      }
    }

    // Espacement et habillage (multiplicateurs de staffInterval
    // ou valeurs natives TexSurge).
    esNum('space-abovestaff', 'minSpaceAboveStaff');
    esNum('accidental-space', 'accidentalSpaceMultiplier');
    esNum('condensing', 'condensingTolerance');
    esNum('min-syllables-lastline', 'minSyllablesLastLine');
    esNum('min-notes-lastline', 'minNotesLastLine');
    esNum('dropcap-lines', 'dropCapLines');
    esEnum('line-breaking', 'lineBreaking', ['greedy', 'optimal']);
    esEnum('dropcap-position', 'dropCapPosition',
      ['firsttop', 'firstbaseline', 'lastbaseline', 'lastbottom']);
    esEnum('dropcap-anchor', 'dropCapAnchor',
      ['top', 'baseline', 'bottom']);
    esEnum('translation-centering', 'translationCentering',
      ['left', 'center']);
    esEnum('lyric-tie', 'lyricTie',
      ['space', 'undertie', 'overtie', 'doubletie']);
    esBool('ledger-heuristic', 'ledgerLineHeuristic');
    esBool('inclinatum-leaning', 'inclinatumLeaning');
    esBool('italic-elision', 'italicMeansElision');
    esBool('repeat-verse', 'repeatVerseNumbers');
    esBool('lastline-justify', 'lastLineJustified');

    // Couleurs : texte general, annotations, rubriques.
    var esTextColor = cssColor(p['text-color']);
    if (esTextColor) {
      ctxt.textColor = esTextColor;
      used['text-color'] = esTextColor;
    }
    var esAnnColor = cssColor(p['annotation-color']);
    if (esAnnColor && ctxt.textStyles.annotation) {
      ctxt.textStyles.annotation.color = esAnnColor;
      used['annotation-color'] = esAnnColor;
    }
    var esRubricColor = cssColor(p['rubric-color']);
    if (esRubricColor && ctxt.setRubricColor) {
      ctxt.setRubricColor(esRubricColor);
      used['rubric-color'] = esRubricColor;
    }

    return used;
  }

  /* ---------- Rendu SVG rogne pour les icones ------------------ */

  function tightenSvg(svg, keepClef, label, compact) {
    var div = document.createElement('div');
    div.setAttribute('style',
      'position:absolute;left:-10000px;top:0;width:500px;height:200px;');
    div.innerHTML = svg;
    document.body.appendChild(div);
    var s = div.querySelector('svg');
    var out = svg;
    try {
      if (s) {
        var drop = '.staffLines,.Titles,.lyric,.annotation,.translation,' +
          '.aboveLinesText,.dropCap,.supertitle,.title,.subtitle,' +
          '.textLeftRight,.choralSign,.verseNum';
        s.querySelectorAll(drop).forEach(function (n) {
          if (n.parentNode) n.parentNode.removeChild(n);
        });
        if (!keepClef) {
          s.querySelectorAll('[class*="Clef"]').forEach(function (n) {
            if (n.parentNode) n.parentNode.removeChild(n);
          });
        }
        if (compact === 'accent' || compact === 'accent2') {
          s.querySelectorAll('.Notations').forEach(function (n) {
            var noteUs = [].slice.call(n.querySelectorAll('use'))
              .filter(function (u) {
                return (u.getAttribute('class') || '')
                  .indexOf('note') >= 0;
              });
            if (!noteUs.length) return;
            var minY = Math.min.apply(null, noteUs.map(function (u) {
              return parseFloat(u.getAttribute('y')) || 0;
            }));
            var lift = (compact === 'accent2') ? 22 : 12;
            n.querySelectorAll('use').forEach(function (u) {
              if ((u.getAttribute('class') || '')
                  .indexOf('note') >= 0) return;
              var y = parseFloat(u.getAttribute('y'));
              if (!isNaN(y) && y < minY - 10) {
                u.setAttribute('y', String(minY - lift));
              }
            });
          });
        }
        if (compact === 'bar') {
          // Icône de barre : ne garder que l'élément de barre
          // (ChantNotationElement *Bar / Virgula / Divisio*) et
          // retirer la note « a » (TextOnly) et le reste de la ligne.
          var barLine = s.querySelector('.chantLine');
          if (barLine) {
            [].slice.call(barLine.children).forEach(function (n) {
              var cls = n.getAttribute('class') || '';
              if (!/Bar|Virgula|Divisio/.test(cls) &&
                  n.parentNode) {
                n.parentNode.removeChild(n);
              }
            });
          }
        }
        if (compact === 'alter') {
          s.querySelectorAll('use').forEach(function (u) {
            var href = u.getAttribute('xlink:href') ||
              u.getAttribute('href') ||
              (u.href && u.href.baseVal) || '';
            if (!/Flat|Natural|Sharp/.test(href)) return;
            var x = parseFloat(u.getAttribute('x'));
            if (!isNaN(x)) u.setAttribute('x', String(x - 7));
          });
        }
        var line = s.querySelector('.chantLine');
        if (line) {
          var bb = line.getBBox();
          var m = /translate\(([^,]+),([^)]+)\)/.exec(
            line.getAttribute('transform') || '');
          var tx = m ? +m[1] : 0, ty = m ? +m[2] : 0;
          var x0 = bb.x + tx - 5, y0 = bb.y + ty - 5;
          var w = bb.width + 10, h = bb.height + 10;
          if (keepClef) {
            var clefEl = s.querySelector('[class*="Clef"]');
            if (clefEl) {
              var cb = clefEl.getBBox();
              x0 = cb.x + tx - 6;
              w = cb.width + cb.height * 0.6;
              y0 = cb.y + ty - 6;
              h = cb.height + 12;
            }
          }
          var side = Math.max(w, h);
          var cx = x0 + w / 2, cy = y0 + h / 2;
          x0 = cx - side / 2; y0 = cy - side / 2; w = h = side;
          s.setAttribute('viewBox',
            x0 + ' ' + y0 + ' ' + w + ' ' + h);
          s.setAttribute('width', String(Math.round(w)));
          s.setAttribute('height', String(Math.round(h)));
          s.setAttribute('class',
            (s.getAttribute('class') || '') + ' PalIcon');
          s.setAttribute('color', '#e6e8ee');
          // Le <style> SVG s'applique a tout le document : on scope
          // la regle a la classe PalIcon pour ne pas recolorer le
          // score de l'apercu (notes noires) avec le gris des icones.
          var st = document.createElementNS(
            'http://www.w3.org/2000/svg', 'style');
          st.textContent =
            '.PalIcon use,.PalIcon path{' +
            'fill:#e6e8ee !important;' +
            'stroke:#e6e8ee !important}';
          var defs = s.querySelector('defs');
          if (defs) defs.appendChild(st); else s.insertBefore(st, s.firstChild);
          if (label) {
            var clefEl2 = s.querySelector('[class*="Clef"]');
            var cb2 = clefEl2 ? clefEl2.getBBox() : null;
            var lx = cb2
              ? cb2.x + tx + cb2.width + 2
              : x0 + w - 6;
            var ly = cb2
              ? cb2.y + ty + cb2.height * 0.32
              : y0 + h * 0.3;
            var tx2 = document.createElementNS(
              'http://www.w3.org/2000/svg', 'text');
            tx2.setAttribute('x', String(lx));
            tx2.setAttribute('y', String(ly));
            tx2.setAttribute('font-size',
              String((cb2 ? cb2.height : h) * 0.42));
            tx2.setAttribute('font-weight', 'bold');
            tx2.setAttribute('fill', '#e6e8ee');
            tx2.setAttribute('text-anchor', 'start');
            tx2.textContent = label;
            s.appendChild(tx2);
          }
          out = s.outerHTML;
        }
      }
    } catch (e) { /* bbox indisponible : on garde le svg brut */ }
    if (div.parentNode) div.parentNode.removeChild(div);
    return out;
  }

  /* ---------- Rendu d'un neume isole (icones palette/aide) ------- */

  function renderNeumeSvg(neume, cb, icon) {
    if (!engineAvailable()) { cb(null); return; }
    var src = 'name:x\n%%\n' + neume + ' a\n';
    try {
      var ctxt = makeContext();
      var mappings = exsurge.Gabc.createMappingsFromSource(
        ctxt, gabcToTexsurge(src));
      var score = new exsurge.ChantScore(ctxt, mappings, false);
      score.performLayoutAsync(ctxt, function () {
        score.layoutChantLines(ctxt, 400, function () {
          try {
            var svg = score.createSvg(ctxt);
            var clef = (icon === 'clef');
            var label = (clef && neume.indexOf('@') < 0)
              ? neume.replace(/[()a-z]/gi, '') : null;
            cb(icon ? tightenSvg(svg, clef, label, icon) : svg);
          } catch (e) { cb(null); }
        });
      });
    } catch (e) { cb(null); }
  }

  /* ---------- Rendu du score complet dans un element hote ------- */

  var __lastParams = null;

  /* Largeur de composition du score dans l'apercu :
   *  - « auto »   : la largeur du panneau (comportement historique) ;
   *  - « fixed »  : la valeur « width » du JSON (ex. "4.125in"),
   *    comme la largeur fixe du PDF compose par GregorioTeX.
   * Persistee en localStorage sous sa propre cle : 'gabc-preview-width'
   * est la largeur du volet en px (editor.js) ; les deux reglages
   * partageaient autrefois cette cle et s'effacaient l'un l'autre. */
  var WIDTH_MODE_KEY = 'gabc-preview-width-mode';
  var __widthMode = 'auto';
  try {
    var storedMode = localStorage.getItem(WIDTH_MODE_KEY);
    if (storedMode === null &&
        localStorage.getItem('gabc-preview-width') === 'fixed') {
      storedMode = 'fixed'; // ancien emplacement du reglage
    }
    __widthMode = (storedMode === 'fixed') ? 'fixed' : 'auto';
  } catch (e) {}
  // Haut et hauteur de chaque systeme dans le repere du SVG. TexSurge
  // place la ligne a bounds.y (origine de la portee) ; notationBounds
  // est relatif a cette origine et couvre neumes, texte et paroles.
  function lineExtents(score) {
    var out = [];
    (score.lines || []).forEach(function (l) {
      var b = l && l.bounds, nb = l && l.notationBounds;
      if (!b || !nb || !(nb.height > 0)) return;
      out.push({ y: b.y + nb.y, h: nb.height });
    });
    return out.length ? out : null;
  }

  function setWidthMode(mode) {
    __widthMode = (mode === 'fixed') ? 'fixed' : 'auto';
    try { localStorage.setItem(WIDTH_MODE_KEY, __widthMode); }
    catch (e) {}
  }
  function widthMode() { return __widthMode; }

  // opts.width : largeur de composition imposee (export hors ecran).
  function renderGabc(src, params, host, done, opts) {
    host = host || document.getElementById('chant');
    opts = opts || {};
    __lastParams = params || null;
    var finished = false;
    function fin() {
      if (!finished) { finished = true; if (done) done(); }
    }
    // Ne pas vider host.innerHTML ici : le layout est asynchrone et le
    // flash blanc a chaque frappe fait clignoter l'apercu. On remplace
    // le contenu seulement quand le nouveau SVG est pret.
    if (!src || src.indexOf('%%') === -1) {
      host.innerHTML = '<div class="hint">En attente d\'un .gabc complet (%%)…</div>';
      fin();
      return;
    }
    if (!engineAvailable()) {
      host.innerHTML = engineMissingMessage();
      fin();
      return;
    }
    // Sequence propre a chaque hote : un rendu d'export hors ecran
    // n'annule pas celui de l'apercu, et inversement.
    var seq = host.__gabcSeq = (host.__gabcSeq || 0) + 1;
    host.__gabcLines = null;
    var usedParams = {};
    try {
      var ctxt = makeContext();
      usedParams = applyParams(ctxt, params);
      var code = gabcToTexsurge(src);
      var mappings = exsurge.Gabc.createMappingsFromSource(ctxt, code);
      // initial=false dans les parametres -> pas de lettrine.
      // jsBool gere les chaines "False" (truthy en JS) ; undefined
      // garde le defaut (lettrine activee).
      var useDropCap = !params || params['initial'] === undefined
        ? true : jsBool(params['initial']);
      var score = new exsurge.ChantScore(ctxt, mappings, useDropCap);
      try {
        exsurge.Gabc.applyHeader(
          score, ctxt, new exsurge.GabcHeader(src), {});
      } catch (e) { /* en-tete absent ou invalide */ }
      // « staff-lines: » de l'en-tete a pu ecraser la valeur : le
      // parametre JSON prime quand il est present (comme le
      // compositeur TeX qui force \gre@setstafflines). Le reglage doit
      // aller sur le SCORE : initializeLayout() reecrit
      // ctxt.staffLineCount depuis score.staffLineCount.
      if (params) {
        var slParam = parseInt(params['stafflines'], 10);
        if (slParam >= 1 && slParam <= 12) {
          ctxt.staffLineCount = slParam;
          score.staffLineCount = slParam;
        }
      }
      // Interligne : baselineskip (TeX) est un pas total entre lignes ;
      // spaceBetweenSystems (TexSurge) est un espace AJOUTE entre
      // systemes. On mesure le pas vertical reel apres un premier
      // layout et on corrige une seule fois.
      var basePx = ptToPx(params && params['size']) || 21.33;
      var targetPitch = params && dimToPx(params['baselineskip'], basePx);
      var pitchCorrected = false;
      // Largeur de composition : panneau (auto) ou « width » du
      // JSON (fixed), converti en px comme les autres dimensions.
      var lineWidth = host.clientWidth || 600;
      if (opts.width > 0) {
        lineWidth = opts.width;
      } else if (__widthMode === 'fixed' && params && params['width']) {
        var fixedW = dimToPx(params['width'], basePx);
        if (fixedW && fixedW > 0) lineWidth = fixedW;
      }
      function finishLayout() {
        try {
        host.innerHTML = score.createSvg(ctxt);
        // Etendue verticale de chaque systeme (coordonnees du SVG) :
        // la pagination coupe entre deux systemes.
        host.__gabcLines = lineExtents(score);
        // chords-visibility=false : equivalent TexSurge de
        // \gresetabovelinestext{invisible} — on retire les textes
        // au-dessus de la portee du SVG rendu.
        if (params && params['chords-visibility'] !== undefined &&
            !jsBool(params['chords-visibility'])) {
          host.querySelectorAll('.aboveLinesText')
            .forEach(function (n) { n.parentNode.removeChild(n); });
          usedParams['chords-visibility'] = params['chords-visibility'];
        }
        // Les styles TexSurge utilisent fill:currentColor : on fixe
        // une couleur sombre sur la racine pour ne pas dépendre de
        // la couleur de texte ambiante (rendu blanc sur blanc sinon).
        var scoreSvg = host.querySelector('svg');
        if (scoreSvg) {
          scoreSvg.setAttribute('color', '#111');
          // En largeur fixe, le SVG garde sa taille naturelle :
          // #chant defile horizontalement s'il depasse le panneau.
          scoreSvg.style.maxWidth =
            (__widthMode === 'fixed') ? 'none' : '';
        }
        fin();
        // Si des polices Google Fonts viennent d'etre demandees,
        // on re-rend une fois qu'elles sont chargees.
        if (__googleFontPending && document.fonts) {
          __googleFontPending = false;
          var rerender = function () {
            if (seq === host.__gabcSeq) renderGabc(src, params, host, null, opts);
          };
          if (document.fonts.addEventListener) {
            document.fonts.addEventListener('loadingdone', rerender,
              { once: true });
          } else if (document.fonts.ready) {
            document.fonts.ready.then(rerender);
          }
        }
        } catch (e) {
          // Erreur de rendu (donnees invalides, bug moteur) : on
          // affiche le message au lieu de laisser le callback async
          // lever une exception hors du try/catch principal.
          try {
            var pre = document.createElement('pre');
            pre.textContent = String(e && e.stack || e);
            host.innerHTML = '';
            host.appendChild(pre);
          } catch (e2) { /* hote detruit */ }
          fin();
        }
      }
      function layoutLines() {
        score.layoutChantLines(ctxt, lineWidth, function () {
          if (seq !== host.__gabcSeq) { fin(); return; }
          if (!pitchCorrected && score.lines && score.lines.length) {
            var si2 = ctxt.staffInterval || 12;
            var changed = false;
            // Interligne : baselineskip (TeX) = pas total ; TexSurge
            // spaceBetweenSystems = espace ajoute entre systemes.
            if (targetPitch && score.lines.length > 1) {
              var ys = score.lines.map(function (l) {
                return l.bounds ? l.bounds.y : 0;
              });
              var sum = 0, cnt = 0;
              for (var i = 1; i < ys.length; i++) {
                if (ys[i] > ys[i - 1]) { sum += ys[i] - ys[i - 1]; cnt++; }
              }
              var avgPitch = cnt ? sum / cnt : 0;
              var newSbs = (ctxt.spaceBetweenSystems || 0) +
                (targetPitch - avgPitch) / si2;
              if (cnt && newSbs >= 0 &&
                  Math.abs(avgPitch - targetPitch) > 0.5) {
                ctxt.spaceBetweenSystems = newSbs;
                usedParams['baselineskip'] = params['baselineskip'];
                changed = true;
              }
            }
            // Espace portee -> paroles : le bas de portee est a
            // y = -staffInterval (position 1) ; lyricLineBaseline est
            // la BASELINE du texte. Comme le kern TeX
            // (spacelinestext + spacebeneathtext + ...), la cible est
            // mesuree jusqu'au HAUT de la boite texte : on retranche
            // l'ascension et on additionne spacebeneathtext.
            var spLt = params && dimToPx(params['spacelinestext'], basePx);
            var spBt = params && dimToPx(params['spacebeneathtext'], basePx);
            var targetGap = (spLt != null || spBt != null)
              ? (spLt || 0) + (spBt || 0) : null;
            if (targetGap) {
              var ascent = lyricAscentPx(ctxt);
              for (var li = 0; li < score.lines.length; li++) {
                var ln = score.lines[li];
                if (ln && ln.lyricLineBaseline > 0) {
                  // baseline - haut du texte = ascension
                  var gap = ln.lyricLineBaseline + si2 - ascent;
                  var newBelow = (ctxt.minSpaceBelowStaff || 0) +
                    (targetGap - gap) / si2;
                  if (newBelow >= 0 &&
                      Math.abs(targetGap - gap) > 0.5) {
                    ctxt.minSpaceBelowStaff = newBelow;
                    if (params['spacelinestext'] !== undefined) {
                      usedParams['spacelinestext'] =
                        params['spacelinestext'];
                    }
                    if (params['spacebeneathtext'] !== undefined) {
                      usedParams['spacebeneathtext'] =
                        params['spacebeneathtext'];
                    }
                    changed = true;
                  }
                  break;
                }
              }
            }
            if (changed) {
              pitchCorrected = true;
              layoutLines();
              return;
            }
          }
          finishLayout();
        });
      }
      score.performLayoutAsync(ctxt, function () {
        if (seq !== host.__gabcSeq) { fin(); return; }
        layoutLines();
      });
    } catch (e) {
      // textContent : la pile peut contenir du contenu utilisateur.
      var pre = document.createElement('pre');
      pre.textContent = String(e && e.stack || e);
      host.innerHTML = '';
      host.appendChild(pre);
      fin();
    }
  }

  /* ---------- Export : formats de page -------------------------- */

  // Dimensions en px a 96 dpi. 'auto' = taille naturelle du score.
  var PAGE_FORMATS = {
    auto:     { label: 'Score seul (taille auto)', w: null,  h: null },
    a4:       { label: 'A4 portrait (taille réelle)',    w: 794,  h: 1123 },
    a4land:   { label: 'A4 paysage (taille réelle)',     w: 1123, h: 794 },
    letter:   { label: 'Letter portrait (taille réelle)',w: 816,  h: 1056 },
    letterland:{ label: 'Letter paysage (taille réelle)',w: 1056, h: 816 }
  };

  function getScoreSvg(host) {
    host = host || document.getElementById('chant');
    return host && host.querySelector('svg');
  }

  // Boite englobante du score en unites SVG (viewBox ou bbox).
  function scoreBox(svgEl) {
    try {
      var vb = svgEl.viewBox && svgEl.viewBox.baseVal;
      if (vb && vb.width > 0 && vb.height > 0) {
        return { x: vb.x, y: vb.y, w: vb.width, h: vb.height };
      }
    } catch (e) { /* pas de viewBox */ }
    try {
      var bb = svgEl.getBBox();
      if (bb && bb.width > 0 && bb.height > 0) {
        return { x: bb.x, y: bb.y, w: bb.width, h: bb.height };
      }
    } catch (e) { /* bbox indisponible */ }
    var w = parseFloat(svgEl.getAttribute('width')) || 600;
    var h = parseFloat(svgEl.getAttribute('height')) || 400;
    return { x: 0, y: 0, w: w, h: h };
  }

  // Produit un document SVG autonome : page de fond blanc (ou
  // transparente si bg=null) avec le score centre et mis a l'echelle.
  function buildPageSvg(svgEl, fmtKey, bg) {
    var fmt = PAGE_FORMATS[fmtKey] || PAGE_FORMATS.auto;
    var box = scoreBox(svgEl);
    var margin = 48;

    if (!fmt.w) {
      // Taille auto : score seul, eventuellement sur fond blanc.
      var vb = box.x + ' ' + box.y + ' ' + box.w + ' ' + box.h;
      var attrs = 'viewBox="' + vb + '" width="' + Math.round(box.w) +
        '" height="' + Math.round(box.h) + '"';
      var inner = new XMLSerializer().serializeToString(svgEl);
      // Retire les dimensions imposees par TexSurge pour laisser le
      // viewBox faire foi : sur la balise <svg> racine SEULEMENT. Les
      // <rect> (portee, barres, episemes) gardent width/height et les
      // <tspan> leur style (petites capitales, couleurs).
      inner = inner.replace(/^<svg\b(?:[^>"']|"[^"]*"|'[^']*')*>/,
        function (tag) {
          return tag.replace(/\s(width|height|style)="[^"]*"/g, '');
        });
      var bgRect = bg
        ? '<rect x="' + box.x + '" y="' + box.y + '" width="' + box.w +
          '" height="' + box.h + '" fill="' + bg + '"/>'
        : '';
      return '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<svg xmlns="' + SVG_NS + '" ' + attrs + '>' + bgRect + inner +
        '</svg>';
    }

    // Format de page fixe : le score est scale pour tenir dans la
    // zone utile (page moins marges) puis centre via x/y du <svg>
    // niche (viewBox conserve le repere d'origine du score).
    var pw = fmt.w, ph = fmt.h;
    var scale = Math.min(
      (pw - 2 * margin) / box.w,
      (ph - 2 * margin) / box.h
    );
    var dw = box.w * scale, dh = box.h * scale;
    var nx = (pw - dw) / 2;
    var ny = (ph - dh) / 2;

    var clone = svgEl.cloneNode(true);
    clone.removeAttribute('width');
    clone.removeAttribute('height');
    clone.removeAttribute('style');
    clone.setAttribute('x', String(nx));
    clone.setAttribute('y', String(ny));
    clone.setAttribute('width', String(dw));
    clone.setAttribute('height', String(dh));
    clone.setAttribute('viewBox',
      box.x + ' ' + box.y + ' ' + box.w + ' ' + box.h);
    clone.setAttribute('preserveAspectRatio', 'xMidYMid meet');

    return '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<svg xmlns="' + SVG_NS + '" width="' + pw + '" height="' + ph +
      '" viewBox="0 0 ' + pw + ' ' + ph + '">' +
      (bg ? '<rect width="' + pw + '" height="' + ph + '" fill="' + bg + '"/>' : '') +
      new XMLSerializer().serializeToString(clone) + '</svg>';
  }

  // Formats fixes : pagination a taille reelle. Le score n'est jamais
  // reduit : s'il depasse la zone utile (page moins marges), il est
  // decoupe en tuiles — une page par tranche, comme en TeX.
  var PAGE_MARGIN = 48;

  function pageTiles(box, fmt) {
    var margin = PAGE_MARGIN;
    var uw = fmt.w - 2 * margin;
    var uh = fmt.h - 2 * margin;
    var cols = Math.max(1, Math.ceil(box.w / uw - 1e-6));
    var rows = Math.max(1, Math.ceil(box.h / uh - 1e-6));
    var pages = [];
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var sx = box.x + c * uw;
        var sy = box.y + r * uh;
        var sw = Math.min(uw, box.x + box.w - sx);
        var sh = Math.min(uh, box.y + box.h - sy);
        if (sw > 0 && sh > 0) pages.push({ sx: sx, sy: sy, sw: sw, sh: sh });
      }
    }
    return pages.length ? pages : null;
  }

  // Pages coupees entre deux systemes (jamais au milieu d'une portee).
  // lines : [{y, h}] (lineExtents). La coupure passe au milieu de
  // l'espace entre deux systemes ; on remplit chaque page tant que la
  // hauteur utile le permet. Sans lignes connues, ou si le score est
  // plus large que la page, on revient au decoupage en tuiles. Un
  // systeme plus haut qu'une page est decoupe en tuiles lui aussi.
  function pageSlices(box, lines, fmt) {
    var margin = PAGE_MARGIN;
    var uw = fmt.w - 2 * margin;
    var uh = fmt.h - 2 * margin;
    if (!lines || !lines.length || box.w > uw + 0.5) return pageTiles(box, fmt);
    var top = box.y, bottom = box.y + box.h;
    var cuts = [top];
    for (var i = 1; i < lines.length; i++) {
      var prevEnd = lines[i - 1].y + lines[i - 1].h;
      var cut = (prevEnd + lines[i].y) / 2;
      cut = Math.min(bottom, Math.max(cuts[cuts.length - 1], cut));
      cuts.push(cut);
    }
    cuts.push(bottom);
    var slices = [];
    var start = cuts[0];
    for (var k = 1; k < cuts.length; k++) {
      if (cuts[k] - start > uh + 1e-6 && cuts[k - 1] > start) {
        slices.push([start, cuts[k - 1]]);
        start = cuts[k - 1];
      }
    }
    if (bottom > start) slices.push([start, bottom]);
    var pages = [];
    slices.forEach(function (sl) {
      var part = { x: box.x, y: sl[0], w: box.w, h: sl[1] - sl[0] };
      if (part.h > uh + 1e-6) {
        pages = pages.concat(pageTiles(part, fmt) || []);
      } else if (part.h > 0) {
        pages.push({ sx: part.x, sy: part.y, sw: part.w, sh: part.h });
      }
    });
    return pages.length ? pages : null;
  }

  // Un document SVG de page affichant la tuile `tile` (coordonnees score)
  // a taille reelle, en haut de la zone utile et centree en largeur.
  function buildPagedPageSvg(svgEl, fmt, tile, bg) {
    var margin = PAGE_MARGIN;
    var uw = fmt.w - 2 * margin;
    var nx = margin + (uw - tile.sw) / 2;
    var ny = margin;

    var clone = svgEl.cloneNode(true);
    clone.removeAttribute('width');
    clone.removeAttribute('height');
    clone.removeAttribute('style');
    clone.setAttribute('x', String(nx));
    clone.setAttribute('y', String(ny));
    clone.setAttribute('width', String(tile.sw));
    clone.setAttribute('height', String(tile.sh));
    clone.setAttribute('viewBox',
      tile.sx + ' ' + tile.sy + ' ' + tile.sw + ' ' + tile.sh);
    clone.setAttribute('preserveAspectRatio', 'xMidYMid meet');

    return '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<svg xmlns="' + SVG_NS + '" width="' + fmt.w + '" height="' + fmt.h +
      '" viewBox="0 0 ' + fmt.w + ' ' + fmt.h + '">' +
      (bg ? '<rect width="' + fmt.w + '" height="' + fmt.h + '" fill="' + bg + '"/>' : '') +
      new XMLSerializer().serializeToString(clone) + '</svg>';
  }

  // Pages SVG pour un format fixe (tableau, 1 element si le score tient
  // sur une page). Retourne null pour 'auto' : une seule page taille
  // naturelle, geree par buildPageSvg().
  function buildPagedSvgs(svgEl, fmtKey, bg, lines) {
    var fmt = PAGE_FORMATS[fmtKey];
    if (!fmt || !fmt.w) return null;
    var tiles = pageSlices(scoreBox(svgEl), lines || null, fmt);
    if (!tiles) return null;
    return tiles.map(function (t) { return buildPagedPageSvg(svgEl, fmt, t, bg); });
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 500);
  }

  function stemFrom(src, fallback) {
    var m = /name\s*:\s*([^;\n]+)/.exec(src || '');
    var name = m ? m[1].trim() : '';
    name = name.replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, '_');
    return (name || fallback || 'partition').replace(/^_+|_+$/g, '') ||
      'partition';
  }

  /* ---------- Export a partir du texte courant ---------------- */

  // Largeur de composition de l'export. Formats de page : la largeur
  // utile de la page (698 px en A4 portrait), ou la largeur du JSON si
  // elle est plus petite (mode « Fixe (JSON) »). Score seul : la largeur
  // du JSON en mode fixe, sinon celle de l'apercu affiche.
  function exportWidth(fmt, params, liveWidth) {
    var basePx = ptToPx(params && params['size']) || 21.33;
    var fixed = (__widthMode === 'fixed' && params && params['width'])
      ? dimToPx(params['width'], basePx) : 0;
    if (fmt.w) {
      var uw = fmt.w - 2 * PAGE_MARGIN;
      return fixed > 0 ? Math.min(fixed, uw) : uw;
    }
    if (fixed > 0) return fixed;
    return liveWidth > 0 ? liveWidth : 680;
  }

  // Rendu hors ecran de `src` (jamais le SVG de l'apercu, qui peut etre
  // en retard sur le texte ou absent si l'apercu est ferme).
  function renderOffscreen(src, params, width) {
    var ready = (document.fonts && document.fonts.ready)
      ? document.fonts.ready : Promise.resolve();
    return ready.then(function () {
      return new Promise(function (resolve, reject) {
        var host = document.createElement('div');
        host.setAttribute('aria-hidden', 'true');
        host.style.cssText = 'position:absolute;left:-100000px;top:0;' +
          'visibility:hidden;color:#111;width:' + Math.ceil(width) + 'px';
        document.body.appendChild(host);
        renderGabc(src, params, host, function () {
          var svg = host.querySelector('svg');
          var lines = host.__gabcLines || null;
          var msg = (host.textContent || '').trim().split('\n')[0];
          host.parentNode.removeChild(host);
          if (!svg) {
            reject(new Error(msg || 'aucun score à exporter.'));
            return;
          }
          resolve({ svg: svg, lines: lines });
        }, { width: width });
      });
    });
  }

  // Limites des canvas : 32 767 px de cote, 16,7 Mpx de surface (iOS
  // Safari ; Chrome accepte plus). Renvoie le facteur (<= 1) a
  // appliquer pour rester dessous.
  var CANVAS_MAX_SIDE = 32767;
  var CANVAS_MAX_AREA = 16777216;
  function canvasFit(w, h) {
    var f = 1;
    if (w * f > CANVAS_MAX_SIDE) f = CANVAS_MAX_SIDE / w;
    if (h * f > CANVAS_MAX_SIDE) f = Math.min(f, CANVAS_MAX_SIDE / h);
    if (w * h * f * f > CANVAS_MAX_AREA) f = Math.min(f, Math.sqrt(CANVAS_MAX_AREA / (w * h)));
    return f;
  }

  /* Polices web dans les images. Un SVG dessine dans un canvas (via
   * <img>) ne voit pas les polices chargees par la page : les paroles
   * prendraient une police de repli. On integre donc les polices Google
   * utilisees (sous-ensembles latin et latin-ext) en data URI. */
  var __fontCssCache = {};

  function googleFontCssUrl(family) {
    return 'https://fonts.googleapis.com/css2?family=' +
      encodeURIComponent(family).replace(/%20/g, '+') +
      ':wght@400;700&display=swap';
  }

  function blobToDataUrl(blob) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(r.result); };
      r.onerror = function () { reject(r.error); };
      r.readAsDataURL(blob);
    });
  }

  // Blocs @font-face a garder : latin et latin-ext (les commentaires
  // « / * latin * / » de Google) ; tous s'il n'y a pas de commentaire.
  function fontFaceBlocks(css) {
    var tagged = [], all = [];
    var re = /(?:\/\*\s*([\w-]+)\s*\*\/\s*)?(@font-face\s*\{[^}]*\})/g, m;
    while ((m = re.exec(css))) {
      all.push(m[2]);
      if (m[1] === 'latin' || m[1] === 'latin-ext') tagged.push(m[2]);
    }
    return tagged.length ? tagged : all;
  }

  function inlineFontFamily(family) {
    if (!__fontCssCache[family]) {
      __fontCssCache[family] = fetch(googleFontCssUrl(family))
        .then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.text();
        })
        .then(function (css) {
          return Promise.all(fontFaceBlocks(css).map(function (block) {
            var m = /url\(([^)]+)\)/.exec(block);
            if (!m) return '';
            var url = m[1].replace(/^['"]|['"]$/g, '');
            return fetch(url)
              .then(function (r) { return r.blob(); })
              .then(blobToDataUrl)
              .then(function (data) {
                return block.replace(m[0], 'url(' + data + ')');
              });
          }));
        })
        .then(function (blocks) { return blocks.join('\n'); })
        .catch(function () {
          delete __fontCssCache[family]; // reessayer au prochain export
          return '';
        });
    }
    return __fontCssCache[family];
  }

  function embedWebFonts(svgText) {
    var families = Object.keys(__googleFontsRequested).filter(function (f) {
      return svgText.indexOf(f) >= 0;
    });
    if (!families.length || !window.fetch) return Promise.resolve(svgText);
    return Promise.all(families.map(inlineFontFamily)).then(function (rules) {
      var css = rules.join('\n').trim();
      if (!css) return svgText;
      return svgText.replace(/<svg\b[^>]*>/, function (tag) {
        return tag + '<defs><style>' + css + '</style></defs>';
      });
    });
  }

  function svgToCanvas(svgText, pxW, pxH, bg) {
    return new Promise(function (resolve, reject) {
      var blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var img = new Image();
      img.onload = function () {
        try {
          var canvas = document.createElement('canvas');
          canvas.width = pxW;
          canvas.height = pxH;
          var ctx = canvas.getContext('2d');
          if (bg) {
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, pxW, pxH);
          }
          ctx.drawImage(img, 0, 0, pxW, pxH);
          URL.revokeObjectURL(url);
          resolve(canvas);
        } catch (e) {
          URL.revokeObjectURL(url);
          reject(e);
        }
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error('rasterisation SVG impossible.'));
      };
      img.src = url;
    });
  }

  // Telecharge plusieurs fichiers en sequence (une par page). Le petit
  // delai evite le blocage des telechargements multiples.
  function downloadAll(blobs, stem, ext) {
    var i = 0;
    function next() {
      if (i >= blobs.length) return Promise.resolve();
      var suffix = blobs.length > 1 ? '-p' + (i + 1) : '';
      downloadBlob(blobs[i++], stem + suffix + '.' + ext);
      return new Promise(function (r) { setTimeout(r, 350); }).then(next);
    }
    return next();
  }

  function canvasToBlob(c, type, quality) {
    return new Promise(function (resolve, reject) {
      c.toBlob(function (b) {
        if (b) resolve(b);
        else reject(new Error('création du ' + type + ' impossible.'));
      }, type, quality);
    });
  }

  // Exporte le texte `src` : kind 'svg', 'png' ou 'jpg'. Formats de
  // page : une page par fichier a taille reelle (nom-p1.png…) ; 'auto' :
  // une seule image. opts : stem (nom de fichier), liveWidth (largeur
  // de l'apercu), scale (images, 2 par defaut), quality (JPEG).
  // Renvoie {pages, reduced} : reduced = image reduite (limite canvas).
  function exportScore(kind, fmtKey, src, params, opts) {
    opts = opts || {};
    var fmt = PAGE_FORMATS[fmtKey] || PAGE_FORMATS.auto;
    var stem = opts.stem || stemFrom(src, 'partition');
    var width = exportWidth(fmt, params, opts.liveWidth);
    return renderOffscreen(src, params, width).then(function (r) {
      var bg = '#ffffff';
      var pages = buildPagedSvgs(r.svg, fmtKey, bg, r.lines) ||
        [buildPageSvg(r.svg, 'auto', bg)];
      if (kind === 'svg') {
        return downloadAll(pages.map(function (t) {
          return new Blob([t], { type: 'image/svg+xml;charset=utf-8' });
        }), stem, 'svg').then(function () {
          return { pages: pages.length, reduced: false };
        });
      }
      var scale = opts.scale || 2;
      var box = scoreBox(r.svg);
      var pw = fmt.w || Math.max(1, box.w);
      var ph = fmt.h || Math.max(1, box.h);
      var f = canvasFit(pw * scale, ph * scale);
      var pxW = Math.max(1, Math.floor(pw * scale * f));
      var pxH = Math.max(1, Math.floor(ph * scale * f));
      var type = kind === 'jpg' ? 'image/jpeg' : 'image/png';
      var quality = kind === 'jpg' ? (opts.quality == null ? 0.92 : opts.quality) : undefined;
      var blobs = [];
      var chain = Promise.resolve();
      pages.forEach(function (text) {
        chain = chain.then(function () {
          return embedWebFonts(text)
            .then(function (t) { return svgToCanvas(t, pxW, pxH, bg); })
            .then(function (c) { return canvasToBlob(c, type, quality); })
            .then(function (b) { blobs.push(b); });
        });
      });
      return chain
        .then(function () { return downloadAll(blobs, stem, kind); })
        .then(function () { return { pages: pages.length, reduced: f < 1 }; });
    });
  }

  /* ---------- API publique --------------------------------------- */

  window.GABCPreview = {
    renderGabc: renderGabc,
    renderNeumeSvg: renderNeumeSvg,
    applyParams: applyParams,
    gabcToTexsurge: gabcToTexsurge,
    listSystemFonts: listSystemFonts,
    listSystemFontsAsync: listSystemFontsAsync,
    fontExists: fontExists,
    PAGE_FORMATS: PAGE_FORMATS,
    getScoreSvg: getScoreSvg,
    buildPageSvg: buildPageSvg,
    buildPagedSvgs: buildPagedSvgs,
    exportScore: exportScore,
    stemFrom: stemFrom,
    makeContext: makeContext,
    setWidthMode: setWidthMode,
    widthMode: widthMode,
    // Fonctions internes exposees pour tests/ (non utilisees par le site).
    _internals: { pageTiles: pageTiles, pageSlices: pageSlices,
                  canvasFit: canvasFit, fontFaceBlocks: fontFaceBlocks,
                  exportWidth: exportWidth, stemFrom: stemFrom,
                  cssColor: cssColor, ptToPx: ptToPx,
                  fontCandidates: fontCandidates }
  };
})();
