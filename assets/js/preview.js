/* Moteur d'apercu ExSurge — extrait de assets/preview.html (gabc-tools).
 * Rend un .gabc en SVG dans le navigateur et exporte le rendu
 * (SVG / PNG / JPEG) avec choix de format de page.
 * Exporte : renderGabc, renderNeumeSvg, applyParams, listSystemFonts,
 * exportScoreSvg, exportScorePng, exportScoreJpeg, PAGE_FORMATS.
 */
(function () {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';

  /* ---------- Contexte exsurge (meme reglages que preview.html) ---- */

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

  /* ---------- Compatibilite GABC -> exsurge (identique a preview.html) */

  function gabcToExsurge(gabc) {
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

  function cssColor(v) {
    if (v === true) return NAMED_COLORS.ancientRed;
    if (typeof v !== 'string' || !v) return null;
    return NAMED_COLORS[v] || (/^(#|rgb|hsl|[a-zA-Z]+$)/.test(v) ? v : null);
  }

  function ptToPx(v) {
    var m = /^\s*([0-9]*\.?[0-9]+)\s*(pt|px)?\s*$/.exec(String(v));
    if (!m) return null;
    var n = parseFloat(m[1]);
    return m[2] === 'px' ? n : n * 96 / 72; // pt -> px (96 dpi)
  }

  /* ---------- Polices : noms TeX -> font-family CSS ---------------- */

  var FONT_SUFFIXES = [
    '-SemiBoldItalic', '-RegularItalic', '-BoldItalic', '-SemiBold',
    '-Regular', '-AllCaps', '-MediumItalic', '-Medium', '-Italic',
    '-Bold', '-Light', '-Ext', '-Roman'
  ];

  function fontCandidates(texName) {
    if (!texName || typeof texName !== 'string') return [];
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
    link.href = 'https://fonts.googleapis.com/css2?family=' +
      encodeURIComponent(family).replace(/%20/g, '+') +
      ':wght@400;700&display=swap';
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

  /* ---------- Parametres JSON -> contexte exsurge --------------- */

  function applyParams(ctxt, p) {
    if (!p || typeof p !== 'object') return {};
    var used = {};

    var lyricFont = cssFontFamily(p['mainfont']) || 'serif';
    var size = ptToPx(p['size']) || 21.33;
    ctxt.setFont(lyricFont, size);
    if (p['mainfont']) used.mainfont = p['mainfont'];
    if (p['size']) used.size = p['size'];

    var annFont = cssFontFamily(p['annotation']);
    if (annFont && ctxt.textStyles.annotation) {
      ctxt.textStyles.annotation.font = annFont;
      used.annotation = p['annotation'];
    }
    var dropFont =
      cssFontFamily(p['initial-font']) || cssFontFamily(p['ornated-font']);
    if (dropFont && ctxt.textStyles.dropCap) {
      ctxt.textStyles.dropCap.font = dropFont;
      used['initial-font'] = p['initial-font'] || p['ornated-font'];
    }
    var chordFont = cssFontFamily(p['chords-font']);
    if (chordFont && ctxt.textStyles.annotation) {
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

    if (p['linecolor']) {
      var lc = cssColor(p['linecolor']);
      if (lc) {
        ctxt.staffLineColor = ctxt.neumeLineColor = ctxt.dividerLineColor = lc;
        used.linecolor = lc;
      }
    }

    var chordColor = cssColor(p['chords-color']);
    if (chordColor && ctxt.textStyles.annotation) {
      ctxt.textStyles.annotation.color = chordColor;
      used['chords-color'] = chordColor;
    }

    var initColor = cssColor(p['initial-color']);
    if (initColor && ctxt.textStyles.dropCap) {
      ctxt.textStyles.dropCap.color = initColor;
      used['initial-color'] = initColor;
    }

    var initSize = ptToPx(p['initial-size']);
    if (initSize && ctxt.textStyles.dropCap) {
      ctxt.textStyles.dropCap.size = initSize;
      used['initial-size'] = p['initial-size'];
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
    var src = 'name:x\n%%\n' + neume + ' a\n';
    try {
      var ctxt = makeContext();
      var mappings = exsurge.Gabc.createMappingsFromSource(
        ctxt, gabcToExsurge(src));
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

  var __renderSeq = 0;
  var __lastParams = null;

  function renderGabc(src, params, host, done) {
    host = host || document.getElementById('chant');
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
    var seq = ++__renderSeq;
    var usedParams = {};
    try {
      var ctxt = makeContext();
      usedParams = applyParams(ctxt, params);
      var code = gabcToExsurge(src);
      var mappings = exsurge.Gabc.createMappingsFromSource(ctxt, code);
      var useDropCap = !params || params['initial'] !== false;
      var score = new exsurge.ChantScore(ctxt, mappings, useDropCap);
      try {
        exsurge.Gabc.applyHeader(
          score, ctxt, new exsurge.GabcHeader(src), {});
      } catch (e) { /* en-tete absent ou invalide */ }
      score.performLayoutAsync(ctxt, function () {
        if (seq !== __renderSeq) { fin(); return; }
        score.layoutChantLines(ctxt, host.clientWidth || 600, function () {
          if (seq !== __renderSeq) { fin(); return; }
          host.innerHTML = score.createSvg(ctxt);
          // Les styles exsurge utilisent fill:currentColor : on fixe
          // une couleur sombre sur la racine pour ne pas dépendre de
          // la couleur de texte ambiante (rendu blanc sur blanc sinon).
          var scoreSvg = host.querySelector('svg');
          if (scoreSvg) scoreSvg.setAttribute('color', '#111');
          fin();
          if (__googleFontPending && document.fonts) {
            __googleFontPending = false;
            var rerender = function () {
              if (seq === __renderSeq) renderGabc(src, params, host);
            };
            if (document.fonts.addEventListener) {
              document.fonts.addEventListener('loadingdone', rerender,
                { once: true });
            } else if (document.fonts.ready) {
              document.fonts.ready.then(rerender);
            }
          }
        });
      });
    } catch (e) {
      host.innerHTML = '<pre>' + String(e && e.stack || e) + '</pre>';
      fin();
    }
  }

  /* ---------- Export : formats de page -------------------------- */

  // Dimensions en px a 96 dpi. 'auto' = taille naturelle du score.
  var PAGE_FORMATS = {
    auto:     { label: 'Score seul (taille auto)', w: null,  h: null },
    a4:       { label: 'A4 portrait',             w: 794,  h: 1123 },
    a4land:   { label: 'A4 paysage',              w: 1123, h: 794 },
    letter:   { label: 'Letter portrait',         w: 816,  h: 1056 },
    letterland:{ label: 'Letter paysage',         w: 1056, h: 816 }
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
      // Retire les dimensions imposees par exsurge pour laisser le
      // viewBox faire foi.
      inner = inner.replace(/\s(width|height|style)="[^"]*"/g, '');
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

  // Exporte le SVG du score. bg : '#fff' pour un fond, null = transparent.
  function exportScoreSvg(fmtKey, src, host) {
    var svgEl = getScoreSvg(host);
    if (!svgEl) return Promise.reject(new Error('Aucun score rendu.'));
    var svgText = buildPageSvg(svgEl, fmtKey || 'auto', '#ffffff');
    var blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    downloadBlob(blob, stemFrom(src, 'score') + '.svg');
    return Promise.resolve();
  }

  // Rasterise le SVG (page formatee ou auto) dans un canvas.
  function rasterize(fmtKey, scale, bg) {
    var svgEl = getScoreSvg();
    if (!svgEl) return Promise.reject(new Error('Aucun score rendu.'));
    var fmt = PAGE_FORMATS[fmtKey] || PAGE_FORMATS.auto;
    var box = scoreBox(svgEl);
    var w, h, svgText;
    if (fmt.w) {
      w = fmt.w; h = fmt.h;
      svgText = buildPageSvg(svgEl, fmtKey, bg || null);
      // buildPageSvg produit deja le bon viewBox : on dessine a la
      // taille page * scale.
      return svgToCanvas(svgText, w * scale, h * scale, bg);
    }
    w = Math.max(1, Math.round(box.w * scale));
    h = Math.max(1, Math.round(box.h * scale));
    var autoText = buildPageSvg(svgEl, 'auto', bg || null);
    return svgToCanvas(autoText, w, h, bg);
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
        reject(new Error('Rasterisation SVG impossible (polices ?).'));
      };
      img.src = url;
    });
  }

  function canvasToBlob(c, type, quality) {
    return new Promise(function (resolve, reject) {
      c.toBlob(function (b) {
        if (b) resolve(b);
        else reject(new Error('Création du ' + type + ' impossible.'));
      }, type, quality);
    });
  }

  function exportScorePng(fmtKey, src, scale) {
    scale = scale || 2;
    return rasterize(fmtKey || 'auto', scale, '#ffffff')
      .then(function (c) { return canvasToBlob(c, 'image/png'); })
      .then(function (b) { downloadBlob(b, stemFrom(src, 'score') + '.png'); });
  }

  function exportScoreJpeg(fmtKey, src, scale, quality) {
    scale = scale || 2;
    quality = quality == null ? 0.92 : quality;
    return rasterize(fmtKey || 'auto', scale, '#ffffff')
      .then(function (c) { return canvasToBlob(c, 'image/jpeg', quality); })
      .then(function (b) { downloadBlob(b, stemFrom(src, 'score') + '.jpg'); });
  }

  /* ---------- API publique --------------------------------------- */

  window.GABCPreview = {
    renderGabc: renderGabc,
    renderNeumeSvg: renderNeumeSvg,
    applyParams: applyParams,
    gabcToExsurge: gabcToExsurge,
    listSystemFonts: listSystemFonts,
    listSystemFontsAsync: listSystemFontsAsync,
    fontExists: fontExists,
    PAGE_FORMATS: PAGE_FORMATS,
    getScoreSvg: getScoreSvg,
    buildPageSvg: buildPageSvg,
    rasterize: rasterize,
    exportScoreSvg: exportScoreSvg,
    exportScorePng: exportScorePng,
    exportScoreJpeg: exportScoreJpeg,
    makeContext: makeContext
  };
})();
