# Synthèse complète : GregorioTeX ↔ Typo.json ↔ TexSurge

Quatre sources réconciliées :
- **GregorioTeX** : commandes/paramètres de `GregorioRef.pdf` v4.2.0 et du `.tex` généré par `composer.py`
- **JSON** : paramètres de `Typo.json` (`default_param` + `space_tweaks`, 80 clés + `stafflines`)
- **TexSurge** : propriétés du `ChantContext` / `applyParams`+`renderGabc` dans `assets/js/preview.js`

**Statut** (état dans l'aperçu web) : ✅ en place · 🔶 partiel/approximation · ❌ non en place · ➖ sans équivalent

> 🔄 **Synchronisé avec `gabc-tools`** : `composer.py` paramètre
désormais les valeurs autrefois fixes (`stafflinethickness`,
`lyriccentering`, `modenumbersystem`, `annotationby`,
`spacebeforeeolcustos`, `eolcustos`, `clef`, `initialshift`,
`ornatedshift`, `versicle`), honore `initial=false`
(`\gresetinitiallines{0}`) et `stafflines` (macro
`\gre@setstafflines`). L'aperçu applique ~75 paramètres JSON.

---

## A. Paramètres présents dans les 3 mondes (ou codés en dur)

### Tailles & portée

| GregorioTeX | JSON | TexSurge | Statut |
|---|---|---|---|
| `\grechangestaffsize{staffsize}` | `staffsize` | `setGlyphScaling()` | ✅ |
| `\grechangestafflinethickness{stafflinethickness}` | `stafflinethickness` | `gregorio.staffLineThickness` = v/20 (persistant) | ✅ |
| `\gre@setstafflines` forcé (JSON) | `stafflines` *(hors schéma)* | `staffLineCount` + `score.staffLineCount` | ✅ |
| `\documentclass[fontsize=size]` | `size` | `setFont()` + `textStyles.lyric.size` | ✅ |
| `\gresetlineheightexpansion{lineheightexpansion}` | `lineheightexpansion` | — | ❌ |
| `\hsize={width}` + `\pagewidth/\pageheight` | `width` | — (largeur du volet) | ❌ |

### Couleurs & lignes

| GregorioTeX | JSON | TexSurge | Statut |
|---|---|---|---|
| `\gresetlinecolor{…}` (bool→ancientRed ou nom parmi ancientRed/ancientBlue/gregoriocolor) | `linecolor` | `staffLineColor` + `neumeLineColor` (les barres restent noires) | ✅ |
| — *(pas de commande TeX)* | `divider-color` | `dividerLineColor` (seul réglage qui colore les barres) | ✅ aperçu seul |
| `\definecolor{ancientRed/gregoriocolor/ancientBlue}` *(fixe)* | `initial-color`, `chords-color`, `*-color` (text/annotation/rubric) (noms) | `cssColor()` noms→hex | ✅ |

### Polices

| GregorioTeX | JSON | TexSurge | Statut |
|---|---|---|---|
| `\setmainfont` Upright/Italic/Bold/BoldItalic/SmallCaps + `Ligatures` | `mainfont`, `italic`, `bold`, `bolditalic`, `capsfont`, `ligatures` | `setFont()` + `fontStyleDictionary.b`/`i` (`bold`/`italic`) + `firstSyllableStyle` (`capsfont`) | 🔶 (`mainfont`/`capsfont`/`bold`/`italic` ✅ ; `bolditalic`/`ligatures` ❌) |
| `\newfontfamily\annotation` + `\grechangestyle{annotation}` fontsize | `annotation`, `annotationsize` | `textStyles.annotation.font` / `.size` | ✅ |
| `\grechangedim{annotationraise}` | `annotationraise` | `changeDim('annotationraise')` (distance native) | ✅ |
| `\newfontfamily\abovelinestext` + `\grechangestyle{abovelinestext}` | `abovelinestext`, `chords-font`, `chords-size`, `chords-color` | `textStyles.al.font` / `.size` / `.color` | ✅ |
| `\grechangedim{abovelinestextraise}` | `abovelinestextraise` | `gregorio.changeDim('abovelinestextraise')` (si chords) | ✅ |
| `\newfontfamily\chords` + `mathfont` | `chords-font` | `textStyles.al.font` (+ `annotation.font` concaténé) | 🔶 |
| `\newfontfamily\rubrics` | `rubrics` | `specialCharProperties['font-family']` | ✅ |
| `\newfontfamily\initial` / `\ornatedInitial` | `initial-font`, `ornated-font` | `textStyles.dropCap.font` (choix par `ornated`) | ✅ |
| `\newfontfamily\firstWord` / `\firstSyllable` | `capsfont` (+`mainfont`) | `firstWordStyle` / `firstSyllableStyle` / `firstSyllableInitialStyle` | ✅ |
| `\newfontfamily\versicle{versicle}` | `versicle` | — | ❌ |

### Lettrines

| GregorioTeX | JSON | TexSurge | Statut |
|---|---|---|---|
| `\gresetinitiallines{1}` / `{0}` si `initial=false` | `initial` | `useDropCap` | ✅ |
| `\grechangestyle{initial}` color+font+fontsize | `initial-color`, `initial-font`, `initial-size` | `textStyles.dropCap.color` / `.font` / `.size` | ✅ |
| variante ornée (`ornated`→bloc `\ornatedInitial`) | `ornated`, `ornated-font`, `ornated-size` | `textStyles.dropCap` (mêmes propriétés, police/taille ornées) | ✅ |
| `\grechangedim{initialraise}` / `{ornated-raise}` | `initial-raise`, `ornated-raise` | `gregorio.changeDim('initialraise')` + `dropcap-*` | 🔶 (distance sans consommateur JS) |
| `\grechangedim{beforeinitialshift}{initialshift}` / `{ornatedshift}` | `initialshift`, `ornatedshift` | `gregorio.changeDim('beforeinitialshift')` | 🔶 (distance sans consommateur JS) |

### Premières syllabes / dernière ligne

| GregorioTeX | JSON | TexSurge | Statut |
|---|---|---|---|
| `\grechangestyle{firstword}{\firstWord}` | `firstword-smallcaps` | `firstWordStyle` (small-caps) | ✅ |
| `\grechangestyle{firstsyllableinitial}{\MakeUppercase}` | `firstsyllableinitial-capital` | `firstSyllableInitialStyle` (uppercase) | ✅ |
| `\gresetlastline{justified}` / `{ragged}` | `lastline-justify` | `lastLineJustified` | ✅ |

### Accords (abovelinestext)

| GregorioTeX | JSON | TexSurge | Statut |
|---|---|---|---|
| `\grechangestyle{abovelinestext}{\chords…}` + `\gresetabovelinestext{visible/invisible}` | `chords`, `chords-visibility` | `textStyles.al` + retrait `.aboveLinesText` du SVG | 🔶 |
| `\fontsize{chords-size}` dans le style | `chords-size` | `textStyles.al.size` | ✅ |
| `\color{chords-color}` dans le style | `chords-color` | `textStyles.al.color` | ✅ |

### Caractères spéciaux (codés en dur dans le .tex)

| GregorioTeX | JSON | TexSurge | Statut |
|---|---|---|---|
| `\gresetspecial{v.,r.,a.,+,ps.,tp.,ij.,iij.,flx,dbl,vel,tsp}` | — | `specialCharMap` / `specials` (non câblés) | ❌ |
| `\gresetspecial{<sp>N.</sp>}` (versets psaumes) + `\gresetinitiallines{0}` | — | — | ❌ |
| `\def\GreStar` / `\GreCross` (`\gresixstar`, `\grealtcross`, `\greheightstar`) | — | — (ornements `*`/`+` via `specials`) | ❌ |

### Texte & alignement

| GregorioTeX | JSON | TexSurge | Statut |
|---|---|---|---|
| `\gresetlyriccentering{lyriccentering}` | `lyriccentering` | `lyricCentering` | ✅ |
| `\gresetmodenumbersystem{modenumbersystem}` | `modenumbersystem` | `modeNumberSystem` | ✅ |
| `\gresetannotationby{annotationby}` | `annotationby` | — | ❌ |
| `\grechangedim{spacebeforeeolcustos}{spacebeforeeolcustos}` | `spacebeforeeolcustos` | `gregorio.changeDim('spacebeforeeolcustos')` | ✅ |
| `\greseteolcustos{eolcustos}` (si ≠ auto) | `eolcustos` | `eolCustos` | ✅ |
| `\gresetclef{clef}` (si ≠ visible) | `clef` | `clefVisibility` | ✅ |

### Espacement (distances → JSON → TexSurge)

| GregorioTeX | JSON | TexSurge | Statut |
|---|---|---|---|
| `\grechangedim{baselineskip}` | `baselineskip` | `spaceBetweenSystems` (mesure réelle du pas) | 🔶 |
| `\grechangedim{spacelinestext}` + `{spacebeneathtext}` | `spacelinestext`, `spacebeneathtext` | `minSpaceBelowStaff` (mesure réelle + ascension) | 🔶 |
| `\grechangedim{maximumspacewithoutdash}` | `maximumspacewithoutdash` | `maxExtraSpaceInStaffIntervals` | ✅ |
| `\grechangedim{interwordspacetext}` | `interwordspacetext` | `interVerbalMultiplier` | ✅ |
| `\grechangedim{intersyllablespacenotes}` | `intersyllablespacenotes` | `interSyllabicMultiplier` | ✅ |
| `\grechangedim{braceshift}` | `braceshift` | `gregorio.changeDim('braceshift')` | ✅ |
| `\grechangedim{<11 clés space_tweaks>}` | `overhepisema*`, `underhepisema*`, `hepisemamiddle*`, `vepisema*`, `linepunctummora*`, `spacepunctummora*`, `spaceamonepespunctummora*`, `lineporrectuspunctummora*` | `gregorio.changeDim` (×staffsize/16 cm) — 7 consommées, 4 sans site JS | 🔶 |

### Paramètres propres au moteur — JSON sans GregorioTeX

| JSON | TexSurge | Statut |
|---|---|---|
| `space-abovestaff` | `minSpaceAboveStaff` | ✅ |
| `accidental-space` | `accidentalSpaceMultiplier` | ✅ |
| `line-breaking` | `lineBreaking` | ✅ |
| `condensing` | `condensingTolerance` | ✅ |
| `min-syllables-lastline` / `min-notes-lastline` | `minSyllablesLastLine` / `minNotesLastLine` | ✅ |
| `ledger-heuristic` | `ledgerLineHeuristic` | ✅ |
| `inclinatum-leaning` | `inclinatumLeaning` | ✅ |
| `dropcap-lines` / `-position` / `-anchor` | `dropCapLines` / `dropCapPosition` / `dropCapAnchor` | ✅ |
| `text-color` / `annotation-color` / `rubric-color` | `textColor` / `annotation.color` / `rubricColor` | ✅ |
| `translation-centering` | `translationCentering` | ✅ |
| `lyric-tie` | `lyricTie` | ✅ |
| `italic-elision` / `repeat-verse` | `italicMeansElision` / `repeatVerseNumbers` | ✅ |

---

## B. Paramètres GregorioTeX sans JSON

| GregorioTeX | JSON | TexSurge | Statut |
|---|---|---|---|
| `\gresetlinesbehindalteration` / `\gresetlinesbehindpunctumcavum` | — | `negativeFillColor` (concept) | 🔶 / ❌ |
| `\gresetgregoriofont` / `\gresetgregoriofontscaled` | — | — (glyphes fixes) | ❌ |
| `\grechangeglyph` / `\greresetglyph` / `\gredefsymbol` / `\gresetglyphstyle` | — | — | ❌ |
| `\gresethepisema` / `\gresetpunctumcavum` | — | — | ❌ |
| `\greornamentation` / `\grealtcross` / `\grecross` / `\greheightstar` / `\greseparator` / `\gresixstar` / `\gresimpledefbarredsymbol` / `\gredefbarredsymbol` | — | `plusProperties` / `asteriskProperties` / `specials` | ❌ |
| `\gresetspecial` / `\greunsetspecial` / `\gretilde` | — | `specialCharMap` | ❌ |
| `\grecommentary` / `\greillumination` | — | — | ❌ |
| `\gresetgabcforcecenters` / `\gresetsyllablerewriting` | — | — | ❌ |
| `\gresetbolshifts` / `\gresetbreakbeforeeuouae` / `\gresetbreakineuouae` / `\gresetbreakintranslation` / `\gresetcustosalteration` / `\greseteolshifts` | — | — | ❌ |
| `\gresetbarspacing` / `\gresetshiftaftermora` | — | `neumeSpaceMultipliers` | ❌ |
| `\greprintsigns` / `\gresetnotes` | — | — | ❌ |
| `\gresethyphen` / `\gresethyphenprotrusion` / `\greseteolhyphen` / `\gresetemptyfirstsyllablehyphen` | — | `defaultProtrusionFactor` | ❌ |
| `\gresetclivisalignment` | — | — (interne) | ❌ |
| `\grebarbracewidth` / `\gresetbracerendering` | `braceshift` (JSON) | `gregorio.changeDim('braceshift')` ; `braceHeight` sans JSON | 🔶 |
| `\grebeforeheaders` / `\greafterheaders` | — | `titles` (via en-tête GABC) | 🔶 |
| `\gresetheadercapture` | — | — | ❌ |
| `\gresetnabcfont` | — | `nabc*` | ➖ |
| `\grechangestyle` (autres styles) | — | `textStyles.*` (10 styles) | 🔶 |
| `\grecreatedim`/`\grechangedim`/`\grescaledim`/`\grechangecount`/`\greconffactor`/`\greloadspaceconf`/`\grechangenextscorelinedim` (méta-commandes) | — | — | ➖ |
| `\greskipheightcomputation` | — | — | ❌ |
| `\gresetpointandclick` | — | — | ❌ |
| `\gregorioscore` (env.) | — | `ChantScore` | ✅ inhérent |

### Counts

| GregorioTeX | JSON | TexSurge | Statut |
|---|---|---|---|
| `additionaltopspacethreshold` | — | `aboveThreshold`/`belowThreshold` (constantes) | ❌ |
| `additionaltopspacealtthreshold` | — | — | ❌ |
| `additionaltopspacenabcthreshold` | — | — | ❌ |

### Distances sans JSON (extraites du PDF, ~50)

| GregorioTeX | JSON | TexSurge | Statut |
|---|---|---|---|
| `additionallineswidth` | — | — | ❌ |
| `alterationspace` | `accidental-space` | `accidentalSpaceMultiplier` | ✅ |
| `beforealterationspace` | — | — | ❌ |
| `moraadjustment` / `moraadjustmentbar` | — | — | ❌ |
| `intersyllablespacestretchhyphen` | `intersyllablespacenotes` | `interSyllabicMultiplier` | ✅ |
| `interwordspacenotes` | — | — | ❌ |
| `interwordspacetext` | `interwordspacetext` | `interVerbalMultiplier` | ✅ |
| `punctuminclinatum*` ×3, `*inclinatumtonobar*` ×6, `*punctuminclinatum*` ×5 (15 décalages) | `inclinatum-leaning` (booléen) | `inclinatumLeaning` | 🔶 |
| `maximumspacewithoutdash` | `maximumspacewithoutdash` | `maxExtraSpaceInStaffIntervals` | ✅ |
| `additionalcustoslineswidth` / `minimalspaceatlinebeginning` | — | — | ❌ |
| `annotationseparation` / `annotationraise` | `annotationraise` | `changeDim('annotationraise')` ; `annotationseparation` = défaut moteur | ✅ |
| `commentaryseparation` | — | — | ❌ |
| `choralsigndownshift` / `choralsignupshift` | — | `textStyles.choralSign` (non câblé) | ❌ |
| `abovelinestextheight` | `abovelinestext`, `space-abovestaff` | `textStyles.al` + `minSpaceAboveStaff` | 🔶 |
| `clivisalignmentmin` / `overslurshift` / `underslurshift` | — | — | ❌ |
| `initialraise` | `dropcap-position`/`-anchor`/`-lines` | `dropCapPosition`/`dropCapAnchor`/`dropCapLines` | 🔶 |
| `spaceporrectuspunctummorashift` | — | — | ❌ |
| `shortspaceafterlineclef` / `spacearoundclefbars` / `textbartextspace` / `maxbaroffsettextleft` / `maxbaroffsettextright` / `alterationadjustmentbar` | — | — | ❌ |

### Pénalités

| GregorioTeX | JSON | TexSurge | Statut |
|---|---|---|---|
| `clubpenalty` / `widowpenalty` / `emergencystretch` / `endafterbaraltpenalty` / `pretolerance` | — | — | ❌ |
| `tolerance` | `condensing` | `condensingTolerance` | ✅ |

### Couleurs (variantes)

| GregorioTeX | JSON | TexSurge | Statut |
|---|---|---|---|
| `grebackgroundcolor` | — | fond SVG blanc / `negativeFillColor` | 🔶 |
| `gregoriocolor` | `text-color`, `annotation-color`, `rubric-color` | `textColor` / `annotation.color` / `rubricColor` | ✅ |

---

## C. Paramètres TexSurge sans équivalent (ni JSON ni GregorioTeX direct)

| TexSurge | JSON | GregorioTeX | Statut |
|---|---|---|---|
| `negativeFillColor` / `autoColor` | — | `grebackgroundcolor` (concept) | 🔶 / ❌ |
| `defaultLanguage` | — | — | ❌ |
| `syllableConnector` | — | — | ❌ |
| `finalHyphenDemerits` | — | pénalités TeX | ❌ |
| `minLedgerSeparation` | — | `additionallineswidth` (concept) | ❌ |
| `neumeSpaceMultipliers` | — | `\gresetbarspacing` | ❌ |
| `drawGuides` / `drawDebuggingBounds` / `scaleDefs` / `fontLoadTimeout` | — | — | ❌ |
| `specialCharMap` / `specials` | — | `\gresetspecial` | ❌ |
| `textStyles.choralSign` / `translation` / `leftRight` / `supertitle` / `title` / `subtitle` | — | `\grechangestyle` / headers | ❌ |
| `firstSyllableStyle` (hors font-family) | `capsfont` (partiel) | `\grechangestyle{firstsyllable}` | 🔶 |
| `nabc*` | — | `\gresetnabcfont` | ➖ |

---

## Synthèse

| Statut | Lignes |
|---|---|
| ✅ En place (aperçu ≈ PDF) | ~55 |
| 🔶 Partiel / approximation | ~20 |
| ❌ Non en place | ~75 |
| ➖ Sans équivalent | ~10 |

### Points saillants

1. **`initial` fonctionne désormais des deux côtés** : `composer.py` émet `\gresetinitiallines{0}` quand `initial=false` (comme pour les psaumes), et l'aperçu honore `useDropCap` via `jsBool`. Fini la divergence.
2. **`modenumbersystem`/`lyriccentering`/`annotationby`/`eolcustos`/`clef`/`versicle`/`initialshift`/`ornatedshift`/`lineheightexpansion`/`spacebeforeeolcustos`/`stafflinethickness` ne sont plus codés en dur** dans le `.tex` — chaque valeur JSON devient une commande GregorioTeX.
3. **`stafflines`** : GregorioTeX n'a pas de commande préambule — `composer.py` redéfinit `\gre@setstafflines` ; l'aperçu règle `staffLineCount` sur le score (prime sur `staff-lines:` du .gabc).
4. **`chords-*`** : en TeX ils stylent `abovelinestext` ; dans l'aperçu ils remplissent `textStyles.al` (le vrai style aboveLinesText) et `chords-visibility=false` retire les textes du SVG — bien plus proche qu'avant.
5. **Les `es-*` comblent le trou TexSurge** : 18 paramètres propres au moteur (lettrine, césure, couleurs, centrage traduction, liaisons de parole) sans équivalent TeX — conservés dans le JSON, ignorés par le compositeur.
6. **La masse des ❌ reste structurelle** : les ~15 décalages d'inclinatum/épiséma, les distances de barres/clefs/textes au 1/100 mm, les pénalités de césure et les métriques de glyphes (`SPACE_TWEAKS`) n'ont pas d'équivalent TexSurge.
