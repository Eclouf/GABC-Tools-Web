/* Schema des parametres de partition — port de
 * core/composer.py (TexCodeComposer.default_param / space_tweaks)
 * et de views/source_editor.py (PREVIEW_PARAMS) +
 * views/json_params.py (_PARAM_SECTIONS, FONT_KEYS).
 *
 * Le fichier JSON reste A PLAT (cles -> valeurs) : le compositeur
 * Python lit Typo.json par cle, un format imbrique le casserait.
 * L'organisation logique vit dans PARAM_SECTIONS / PREVIEW_PARAMS
 * et dans l'ordre de DEFAULT_PARAM (utilise pour les exports).
 * Cotes moteur, les reglages propres a TexSurge sont ranges dans
 * les memes sections thematiques que les cles TeX (sans prefixe
 * « es- » ; les anciens noms restent acceptes, voir ES_ALIASES).
 * flattenParams() permet toutefois de relire un JSON « range » par
 * sections (objets imbriques) ou non formate : tout est aplati.
 */
(function () {
  'use strict';

  var DEFAULT_PARAM = {
    // ---------- Mise en page ----------
    "width":                            "4.125in",
    "staffsize":                        "16",
    "baselineskip":                     "53pt",
    "spacelinestext":                   "3.48471ex",
    "spacebeneathtext":                 "6pt",
    "maximumspacewithoutdash":          "0.5pt",
    "interwordspacetext":               "7pt",
    "intersyllablespacenotes":          "7pt",
    "lastline-justify":                 false,
    "line-breaking":                 "optimal",
    "condensing":                    "0.3",
    "min-syllables-lastline":        "0",
    "min-notes-lastline":            "0",

    // ---------- Portee & clef ----------
    "stafflinethickness":               "20",
    "lineheightexpansion":              "variable",
    "clef":                             "visible",
    "eolcustos":                        "auto",
    "spacebeforeeolcustos":             "0pt",
    "ledger-heuristic":              true,

    // ---------- Mode & texte ----------
    "lyriccentering":                   "vowel",
    "modenumbersystem":                 "arabic",
    "annotationby":                     "bottomline",
    "versicle":                         "Gregorio",
    "translation-centering":         "left",
    "lyric-tie":                     "space",
    "repeat-verse":                  true,

    // ---------- Texte & polices ----------
    "size":                             "12pt",
    "ligatures":                        "Common, Rare",
    "mainfont":                         "EB Garamond",
    "bold":                             "EB Garamond",
    "italic":                           "EB Garamond",
    "bolditalic":                       "EB Garamond",
    "capsfont":                         "EB Garamond",
    "rubrics":                          "EB Garamond",
    "annotation":                       "EB Garamond",
    "annotationsize":                   "9.5pt",
    "abovelinestext":                   "EB Garamond",
    "firstsyllableinitial-capital":     false,
    "firstword-smallcaps":              true,
    "italic-elision":                true,

    // ---------- Couleurs ----------
    "linecolor":                        true,
    "divider-color":                    "",
    "chords-color":                     "ancientBlue",
    "initial-color":                    "ancientRed",
    "text-color":                    "currentColor",
    "annotation-color":              "",
    "rubric-color":                  "",

    // ---------- Accords ----------
    "chords":                           true,
    "chords-font":                      "EB Garamond",
    "chords-size":                      "10.5pt",
    "chords-visibility":                true,
    "abovelinestextraise":              "0pt",

    // ---------- Lettrines ----------
    "initial":                          true,
    "initial-font":                     "IM Fell English",
    "initial-size":                     "42pt",
    "initial-raise":                    "0pt",
    "initialshift":                     "6pt",
    "ornated":                          false,
    "ornated-font":                     "IM Fell English",
    "ornated-size":                     "52pt",
    "ornated-raise":                    "8.5pt",
    "ornatedshift":                     "-0.35mm",
    "dropcap-lines":                 "1",
    "dropcap-position":              "lastbaseline",
    "dropcap-anchor":                "baseline",

    // ---------- Espacement ----------
    "annotationraise":                  "-3pt",
    "braceshift":                       "-1pt",
    "space-abovestaff":              "2",
    "accidental-space":              "1.5",

    // Inclinaison des bols : reglage d'espacement melodique,
    // meme famille que les tweaks *shift ci-dessous.
    "inclinatum-leaning":            true
  };

  var SPACE_TWEAKS = {
    "overhepisemahighshift":            "0.10066",
    "overhepisemalowshift":             "0.02287",
    "underhepisemalowshift":            "0.02763",
    "underhepisemahighshift":           "0.10981",
    "hepisemamiddleshift":              "0.07206",
    "vepisemalowshift":                 "-0.01262",
    "vepisemahighshift":                "0.06634",
    "linepunctummorashift":             "-0.06314",
    "spacepunctummorashift":            "-0.02013",
    "spaceamonepespunctummorashift":    "0.00183",
    "lineporrectuspunctummorashift":    "0.04575"
  };

  // Les 11 tweaks font partie des parametres exposables : on les
  // fusionne dans DEFAULT_PARAM pour qu'ils apparaissent dans le
  // panneau, le JSON exporte et effectiveParams() (comme composer.py
  // qui lit score_param.get(key, defaut)).
  Object.keys(SPACE_TWEAKS).forEach(function (k) {
    DEFAULT_PARAM[k] = SPACE_TWEAKS[k];
  });

  // Parametres affiches dans le panneau d'apercu (meme liste que
  // PREVIEW_PARAMS cote desktop). Entree : [cle, libelle, type,
  // choices?, [min,max]?]. Types : "text", "int", "bool", "font",
  // "color" (champ + palette), "colorline" (palette restreinte aux
  // couleurs GregorioTeX + « aucune »), "choice" (liste + saisie
  // libre). Les reglages propres a TexSurge (sans prefixe, ex-
  // « es-* ») sont conserves dans le JSON mais ignores par le
  // compositeur GregorioTeX — ranges dans les sections thematiques.
  var PREVIEW_PARAMS = [
    ["Mise en page", [
      ["width",              "Largeur de page (ex. 4.125in)", "text"],
      ["line-breaking",    "Coupure de lignes", "choice",
       ["optimal", "greedy"]],
      ["condensing",       "Tolérance de condensation", "text"],
      ["min-syllables-lastline", "Min syllabes dern. lig.", "int"],
      ["min-notes-lastline",     "Min notes dern. lig.", "int"],
      ["lastline-justify",    "Justifier la dernière ligne", "bool"],
      ["lineheightexpansion","Expansion interligne", "choice",
       ["variable", "fixed"]],
    ]],
    ["Texte & polices", [
      ["size",               "Taille du texte (pt)",   "text"],
      ["ligatures",          "Ligatures",              "text"],
      ["mainfont",           "Police des paroles",     "font"],
      ["bold",               "Police gras (*…*)",      "font"],
      ["italic",             "Police italique (_…_)",  "font"],
      ["bolditalic",         "Police gras-italique",   "font"],
      ["annotation",         "Police annotations",     "font"],
      ["annotationsize",     "Taille annotations (pt)", "text"],
      ["capsfont",           "Petites capitales",      "font"],
      ["rubrics",            "Police rubriques",       "font"],
      ["lyriccentering",     "Centrage des paroles",   "text"],
      ["modenumbersystem",   "Numérotation des modes", "text"],
      ["annotationby",       "Position annotations",   "text"],
      ["versicle",           "Police des versets",     "font"],
      ["translation-centering", "Centrage traduction", "choice",
       ["left", "center"]],
      ["lyric-tie",        "Lien de parole (~)", "choice",
       ["space", "undertie", "overtie", "doubletie"]],
      ["repeat-verse",     "Répéter n° de verset", "bool"],
      ["italic-elision",   "Italique = élision", "bool"],
      ["firstword-smallcaps","1er mot petites capitales", "bool"],
      ["firstsyllableinitial-capital", "Initiale 1re syllabe", "bool"],
    ]],
    ["Portée & clef", [
      ["staffsize",          "Taille de portée",       "int", null, [8, 48]],
      ["stafflinethickness", "Épaisseur des lignes",    "text"],
      ["stafflines",         "Lignes de portée (vide = auto)", "text"],
      ["clef",               "Visibilité de la clef",  "text"],
      ["eolcustos",          "Custos de fin de ligne", "text"],
      ["ledger-heuristic","Lignes ajoutées auto", "bool"],
    ]],
    ["Lettrine", [
      ["initial",            "Lettrine initiale",      "bool"],
      ["ornated",            "Lettrine ornée",         "bool"],
      ["initial-font",       "Police lettrine",        "font"],
      ["initial-size",       "Taille lettrine (pt)",   "text"],
      ["ornated-font",       "Police lettrine ornée",  "font"],
      ["ornated-size",       "Taille ornée (pt)",      "text"],
      ["initial-raise",      "Relevé lettrine (pt)",   "text"],
      ["ornated-raise",      "Relevé ornement (pt)",   "text"],
      ["initialshift",       "Décalage avant lettrine","text"],
      ["ornatedshift",       "Décalage ornement",      "text"],
      ["dropcap-lines",   "Lettrine sur N lignes", "text"],
      ["dropcap-position","Position lettrine", "choice",
       ["lastbaseline", "firstbaseline", "firsttop", "lastbottom"]],
      ["dropcap-anchor",  "Ancre lettrine", "choice",
       ["baseline", "top", "bottom"]],
    ]],
    ["Couleurs", [
      ["linecolor",          "Couleur des lignes",     "colorline"],
      ["divider-color",      "Couleur des barres",     "color"],
      ["chords-color",       "Couleur des accords",    "color"],
      ["initial-color",      "Couleur lettrine",       "color"],
      ["text-color",      "Couleur du texte", "color"],
      ["annotation-color","Couleur annotations", "color"],
      ["rubric-color",    "Couleur rubriques", "color"],
    ]],
    ["Accords", [
      ["chords",             "Afficher les accords",   "bool"],
      ["chords-visibility",  "Visibilité accords",     "bool"],
      ["chords-font",        "Police des accords",     "font"],
      ["chords-size",        "Taille accords (pt)",    "text"],
      ["abovelinestext",     "Police au-dessus portée","font"],
    ]],
    ["Espacement", [
      ["baselineskip",       "Interligne (pt)",        "text"],
      ["spacelinestext",     "Espace texte-portée",    "text"],
      ["spacebeneathtext",   "Espace sous portée",     "text"],
      ["interwordspacetext", "Espace entre mots (pt)", "text"],
      ["intersyllablespacenotes", "Espace inter-syllabes (pt)", "text"],
      ["maximumspacewithoutdash", "Espace max sans tiret", "text"],
      ["annotationraise",    "Relèvement annotations (pt)", "text"],
      ["spacebeforeeolcustos","Espace avant custos (pt)", "text"],
      ["braceshift",         "Décalage accolades (pt)","text"],
      ["abovelinestextraise","Relevé texte au-dessus (pt)", "text"],
      ["space-abovestaff","Espace au-dessus portée", "text"],
      ["accidental-space","Espacement des altérations", "text"],
    ]],
    ["Espacement mélismatique", [
      ["overhepisemahighshift",   "Ép. sup. haute",     "text"],
      ["overhepisemalowshift",    "Ép. sup. basse",     "text"],
      ["underhepisemalowshift",   "Ép. inf. basse",     "text"],
      ["underhepisemahighshift",  "Ép. inf. haute",     "text"],
      ["hepisemamiddleshift",     "Ép. médiane",        "text"],
      ["vepisemalowshift",        "V. épisème bas",     "text"],
      ["vepisemahighshift",       "V. épisème haut",    "text"],
      ["linepunctummorashift",    "Mora sur ligne",     "text"],
      ["spacepunctummorashift",   "Mora en espace",     "text"],
      ["spaceamonepespunctummorashift", "Mora ames pes", "text"],
      ["lineporrectuspunctummorashift", "Mora porrectus","text"],
      ["inclinatum-leaning",   "Bols penchés", "bool"],
    ]],
  ];

  var PARAM_SECTIONS = [
    ["Mise en page", [
      "width", "staffsize", "baselineskip", "spacelinestext",
      "spacebeneathtext", "maximumspacewithoutdash",
      "interwordspacetext", "intersyllablespacenotes",
      "lastline-justify",
      "line-breaking", "condensing",
      "min-syllables-lastline", "min-notes-lastline"
    ]],
    ["Portée & clef", [
      "stafflines", "stafflinethickness", "lineheightexpansion",
      "clef", "eolcustos", "spacebeforeeolcustos",
      "ledger-heuristic"
    ]],
    ["Mode & texte", [
      "lyriccentering", "modenumbersystem", "annotationby",
      "versicle", "translation-centering", "lyric-tie",
      "repeat-verse"
    ]],
    ["Texte & polices", [
      "size", "ligatures", "mainfont", "bold", "italic",
      "bolditalic", "capsfont", "rubrics", "annotation",
      "annotationsize", "abovelinestext",
      "firstsyllableinitial-capital", "firstword-smallcaps",
      "italic-elision"
    ]],
    ["Couleurs", [
      "linecolor", "divider-color", "chords-color", "initial-color",
      "text-color", "annotation-color", "rubric-color"
    ]],
    ["Accords", [
      "chords", "chords-font", "chords-size", "chords-visibility",
      "abovelinestextraise"
    ]],
    ["Lettrines", [
      "initial", "initial-color", "initial-font", "initial-size",
      "initial-raise", "initialshift",
      "ornated", "ornated-font", "ornated-size", "ornated-raise",
      "ornatedshift",
      "dropcap-lines", "dropcap-position", "dropcap-anchor"
    ]],
    ["Espacement", [
      "annotationraise", "braceshift",
      "space-abovestaff", "accidental-space"
    ]],
    ["Espacement mélismatique", [
      "overhepisemahighshift", "overhepisemalowshift",
      "underhepisemalowshift", "underhepisemahighshift",
      "hepisemamiddleshift", "vepisemalowshift",
      "vepisemahighshift", "linepunctummorashift",
      "spacepunctummorashift", "spaceamonepespunctummorashift",
      "lineporrectuspunctummorashift", "inclinatum-leaning"
    ]],
  ];

  var OTHER_SECTION = "Autres paramètres";

  var FONT_KEYS = new Set([
    "mainfont", "bold", "italic", "bolditalic", "capsfont",
    "rubrics", "annotation", "abovelinestext"
  ]);

  var BOOL_STRINGS = new Set(["true", "false", "yes", "no", "1", "0", "on", "off"]);

  /* Palette de couleurs pour les parametres « color »/« colorline » :
   * memes valeurs que COLOR_PALETTE / LINECOLOR_PALETTE cote desktop.
   * Les noms sont ceux compris par xcolor/GregorioTeX cote PDF et par
   * cssColor() cote apercu. hexa = pastille affichee ; null = « ∅ »
   * (linecolor=false, pas de coloration). */
  var COLOR_PALETTE = [
    ["ancientRed",     "#c82823"],
    ["ancientBlue",    "#1e4178"],
    ["gregoriocolor",  "#c82823"],
    ["black",          "#1a1a1a"],
    ["red",            "#cc2222"],
    ["blue",           "#2050c8"],
    ["green",          "#1a7a3c"],
    ["yellow",         "#d4a017"],
    ["purple",         "#6c3483"],
    ["orange",         "#c8641e"],
    ["gray",           "#566573"]
  ];
  // linecolor cote TeX n'accepte que les 3 couleurs GregorioTeX
  // (autres -> ancientRed) ; « False » = pas de coloration.
  var LINECOLOR_PALETTE = COLOR_PALETTE.slice(0, 3).concat([["False", null]]);
  // Alias historique
  var COLOR_PRESETS = COLOR_PALETTE;

  function isBoolValue(v) {
    return typeof v === 'boolean' ||
      (typeof v === 'string' && BOOL_STRINGS.has(v.trim().toLowerCase()));
  }

  function isFontKey(key) {
    return FONT_KEYS.has(key) || key.endsWith('-font');
  }

  function keySection(key) {
    for (var i = 0; i < PARAM_SECTIONS.length; i++) {
      if (PARAM_SECTIONS[i][1].indexOf(key) >= 0) return PARAM_SECTIONS[i][0];
    }
    return OTHER_SECTION;
  }

  /* ---------- Normalisation des JSON de parametres ----------
   *
   * Le format a plat (cle -> valeur) est le format d'echange avec le
   * compositeur, mais on accepte aussi :
   *  - un JSON « range » par sections (objets imbriques) ;
   *  - un JSON non formate / dans le desordre (l'ordre des cles
   *    n'a pas d'importance, tout est relu par nom) ;
   *  - des cles avec espaces parasites ;
   *  - les anciens noms « es-* » des reglages moteur (renommes
   *    sans prefixe : voir ES_ALIASES).
   * flattenParams() rend toujours une carte plate cle -> valeur.
   */

  /* Anciens noms « es-* » -> noms actuels (sans prefixe). Un JSON
   * existant avec es-line-breaking est donc lu comme line-breaking ;
   * a l'export, seul le nom sans prefixe est ecrit. */
  var ES_ALIASES = {
    'es-space-abovestaff': 'space-abovestaff',
    'es-accidental-space': 'accidental-space',
    'es-condensing': 'condensing',
    'es-min-syllables-lastline': 'min-syllables-lastline',
    'es-min-notes-lastline': 'min-notes-lastline',
    'es-line-breaking': 'line-breaking',
    'es-ledger-heuristic': 'ledger-heuristic',
    'es-inclinatum-leaning': 'inclinatum-leaning',
    'es-dropcap-lines': 'dropcap-lines',
    'es-dropcap-position': 'dropcap-position',
    'es-dropcap-anchor': 'dropcap-anchor',
    'es-text-color': 'text-color',
    'es-annotation-color': 'annotation-color',
    'es-rubric-color': 'rubric-color',
    'es-translation-centering': 'translation-centering',
    'es-lyric-tie': 'lyric-tie',
    'es-repeat-verse': 'repeat-verse',
    'es-italic-elision': 'italic-elision'
  };

  // Aplatit un JSON groupe/« range » par sections et traduit les
  // anciens noms es-* : retourne toujours une carte plate cle -> valeur
  // (port de flattenParams de assets/preview.html, gabc-tools).
  // Les cles de premier niveau priment sur les cles groupees homonymes ;
  // les metadonnees « _… » (comme _comment) ne sont pas des parametres.
  function flattenParams(obj, isRoot) {
    var grouped = {};
    var topLevel = {};
    if (isRoot === undefined) isRoot = true;
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {};
    Object.keys(obj).forEach(function (k) {
      var key = String(k).trim();
      if (!key || key.charAt(0) === '_') return;
      var v = obj[k];
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        var sub = flattenParams(v, false);
        Object.keys(sub).forEach(function (sk) { grouped[sk] = sub[sk]; });
      } else if (isRoot) {
        topLevel[key] = v;
      } else {
        grouped[key] = v;
      }
    });
    var out = grouped;
    Object.keys(topLevel).forEach(function (k) { out[k] = topLevel[k]; });
    // Anciens noms « es-* » : traduits en noms actuels (le nom sans
    // prefixe l'emporte s'il est present).
    Object.keys(ES_ALIASES).forEach(function (old) {
      if (out[old] !== undefined) {
        var nw = ES_ALIASES[old];
        if (out[nw] === undefined) out[nw] = out[old];
        delete out[old];
      }
    });
    return out;
  }

  /* Reordonne une carte de parametres selon PARAM_SECTIONS (puis
   * DEFAULT_PARAM, puis le reste dans l'ordre d'origine) : utile
   * pour produire un JSON lisible, regroupe par theme. */
  function orderedParams(obj) {
    var flat = flattenParams(obj);
    var out = {};
    var seen = {};
    PARAM_SECTIONS.forEach(function (sec) {
      sec[1].forEach(function (k) {
        if (flat[k] !== undefined && !seen[k]) {
          out[k] = flat[k]; seen[k] = 1;
        }
      });
    });
    Object.keys(DEFAULT_PARAM).forEach(function (k) {
      if (flat[k] !== undefined && !seen[k]) {
        out[k] = flat[k]; seen[k] = 1;
      }
    });
    Object.keys(flat).forEach(function (k) {
      if (!seen[k]) out[k] = flat[k];
    });
    return out;
  }

  window.GABCParams = {
    DEFAULT_PARAM: DEFAULT_PARAM,
    SPACE_TWEAKS: SPACE_TWEAKS,
    PREVIEW_PARAMS: PREVIEW_PARAMS,
    PARAM_SECTIONS: PARAM_SECTIONS,
    OTHER_SECTION: OTHER_SECTION,
    FONT_KEYS: FONT_KEYS,
    ES_ALIASES: ES_ALIASES,
    isBoolValue: isBoolValue,
    isFontKey: isFontKey,
    keySection: keySection,
    flattenParams: flattenParams,
    orderedParams: orderedParams,
    COLOR_PRESETS: COLOR_PRESETS,
    COLOR_PALETTE: COLOR_PALETTE,
    LINECOLOR_PALETTE: LINECOLOR_PALETTE
  };
})();
