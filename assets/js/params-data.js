/* Schema des parametres de partition — port de
 * core/composer.py (TexCodeComposer.default_param / space_tweaks)
 * et de views/source_editor.py (PREVIEW_PARAMS) +
 * views/json_params.py (_PARAM_SECTIONS, FONT_KEYS).
 */
(function () {
  'use strict';

  var DEFAULT_PARAM = {
    "width":                            "4.125in",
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
    "annotationraise":                  "-3pt",
    "braceshift":                       "-1pt",
    "abovelinestext":                   "EB Garamond",
    "abovelinestextraise":              "0pt",
    "firstsyllableinitial-capital":     false,
    "firstword-smallcaps":              true,
    "linecolor":                        true,
    "chords":                           true,
    "chords-font":                      "EB Garamond",
    "chords-size":                      "10.5pt",
    "chords-visibility":                true,
    "chords-color":                     "ancientBlue",
    "staffsize":                        "16",
    "initial":                          true,
    "initial-color":                    "ancientRed",
    "initial-font":                     "IM Fell English",
    "initial-size":                     "42pt",
    "initial-raise":                    "0pt",
    "ornated":                          false,
    "ornated-font":                     "IM Fell English",
    "ornated-size":                     "52pt",
    "ornated-raise":                    "8.5pt",
    "baselineskip":                     "53pt",
    "spacelinestext":                   "3.48471ex",
    "spacebeneathtext":                 "6pt",
    "maximumspacewithoutdash":          "0.5pt",
    "interwordspacetext":               "7pt",
    "intersyllablespacenotes":          "7pt",
    "lastline-justify":                 false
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

  // Parametres affiches dans le panneau d'apercu (meme liste que
  // PREVIEW_PARAMS cote desktop).
  var PREVIEW_PARAMS = [
    ["Taille & portée", [
      ["size",             "Taille du texte (pt)",   "text"],
      ["annotationsize",   "Taille annotations (pt)", "text"],
      ["staffsize",        "Taille de portée",       "int"],
    ]],
    ["Couleurs", [
      ["linecolor",        "Lignes rouges",          "bool"],
      ["chords-color",     "Couleur des accords",    "color"],
      ["initial-color",    "Couleur lettrine",       "color"],
    ]],
    ["Lettrine", [
      ["initial",          "Lettrine initiale",      "bool"],
      ["initial-size",     "Taille lettrine (pt)",   "text"],
      ["initial-font",     "Police lettrine",        "font"],
    ]],
    ["Polices", [
      ["mainfont",         "Police des paroles",     "font"],
      ["annotation",       "Police annotations",     "font"],
      ["chords-font",      "Police des accords",     "font"],
    ]],
  ];

  var PARAM_SECTIONS = [
    ["Mise en page", [
      "width", "staffsize", "baselineskip", "spacelinestext",
      "spacebeneathtext", "maximumspacewithoutdash",
      "interwordspacetext", "intersyllablespacenotes",
      "lastline-justify"
    ]],
    ["Texte & polices", [
      "size", "ligatures", "mainfont", "bold", "italic",
      "bolditalic", "capsfont", "rubrics", "annotation",
      "annotationsize", "annotationraise", "braceshift",
      "abovelinestext", "abovelinestextraise",
      "firstsyllableinitial-capital", "firstword-smallcaps",
      "linecolor"
    ]],
    ["Accords", [
      "chords", "chords-font", "chords-size", "chords-visibility",
      "chords-color"
    ]],
    ["Lettrines", [
      "initial", "initial-color", "initial-font", "initial-size",
      "initial-raise", "ornated", "ornated-font", "ornated-size",
      "ornated-raise"
    ]],
    ["Espacement mélismatique", [
      "overhepisemahighshift", "overhepisemalowshift",
      "underhepisemalowshift", "underhepisemahighshift",
      "hepisemamiddleshift", "vepisemalowshift",
      "vepisemahighshift", "linepunctummorashift",
      "spacepunctummorashift", "spaceamonepespunctummorashift",
      "lineporrectuspunctummorashift"
    ]],
  ];

  var OTHER_SECTION = "Autres paramètres";

  var FONT_KEYS = new Set([
    "mainfont", "bold", "italic", "bolditalic", "capsfont",
    "rubrics", "annotation", "abovelinestext"
  ]);

  var BOOL_STRINGS = new Set(["true", "false", "yes", "no", "1", "0", "on", "off"]);

  /* Palette de couleurs pour les parametres « color » : valeurs
   * nommees compatibles a la fois avec le preview CSS (cssColor)
   * et avec la compilation LaTeX (xcolor) — pas de hex dans Typo.json. */
  var COLOR_PRESETS = [
    ["ancientRed",    "#c82823"],
    ["ancientBlue",   "#1e4178"],
    ["gregoriocolor", "#c82823"],
    ["red",           "#cc0000"],
    ["blue",          "#0000cc"],
    ["green",         "#008000"],
    ["purple",        "#800080"],
    ["orange",        "#ff8800"],
    ["teal",          "#008080"],
    ["brown",         "#8b4513"],
    ["black",         "#111111"],
    ["gray",          "#808080"]
  ];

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

  window.GABCParams = {
    DEFAULT_PARAM: DEFAULT_PARAM,
    SPACE_TWEAKS: SPACE_TWEAKS,
    PREVIEW_PARAMS: PREVIEW_PARAMS,
    PARAM_SECTIONS: PARAM_SECTIONS,
    OTHER_SECTION: OTHER_SECTION,
    FONT_KEYS: FONT_KEYS,
    isBoolValue: isBoolValue,
    isFontKey: isFontKey,
    keySection: keySection,
    COLOR_PRESETS: COLOR_PRESETS
  };
})();
