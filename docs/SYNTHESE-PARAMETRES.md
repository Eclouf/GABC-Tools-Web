# Synthèse complète : GregorioTeX ↔ Typo.json ↔ ExSurge

Quatre sources réconciliées :
- **GregorioTeX** : commandes/paramètres de `GregorioRef.pdf` v4.2.0 et du `.tex` généré par `composer.py`
- **JSON** : paramètres de `Typo.json` (`default_param` + `space_tweaks`)
- **ExSurge** : propriétés du `ChantContext` / `applyParams` dans `assets/preview.js`

**Statut** (état dans l'aperçu web) : ✅ en place · 🔶 partiel/approximation · ❌ non en place · ➖ sans équivalent

> ⚠ `initial` : le JSON le définit mais **`composer.py` ne le lit jamais** — la lettrine est toujours générée hors psaumes. Il ne contrôle que l'aperçu web (`useDropCap`).

---

## A. Paramètres présents dans les 3 mondes (ou codés en dur)

### Tailles & portée

| GregorioTeX | JSON | ExSurge | Statut |
|---|---|---|---|
| `\grechangestaffsize{staffsize}` | `staffsize` | `setGlyphScaling()` | ✅ |
| `\grechangestafflinethickness{20}` *(fixe)* | — | — | ❌ |
| `\documentclass[fontsize=size]` | `size` | `setFont()` taille de base | ✅ |
| `\gresetlineheightexpansion{variable}` *(fixe)* | — | — | ❌ |
| `\hsize={width}` + `\pagewidth/\pageheight` | `width` | — (largeur du volet) | ❌ |

### Couleurs & lignes

| GregorioTeX | JSON | ExSurge | Statut |
|---|---|---|---|
| `\gresetlinecolor{ancientRed}` | `linecolor` | `staffLineColor` + `neumeLineColor` + `dividerLineColor` | ✅ |
| `\definecolor{ancientRed/gregoriocolor/ancientBlue}` *(fixe)* | `initial-color`, `chords-color` (noms) | `cssColor()` noms→hex | ✅ |

### Polices

| GregorioTeX | JSON | ExSurge | Statut |
|---|---|---|---|
| `\setmainfont` Upright/Italic/Bold/BoldItalic/SmallCaps + `Ligatures` | `mainfont`, `italic`, `bold`, `bolditalic`, `capsfont`, `ligatures` | `setFont()` (font unique) | 🔶 (`mainfont` ✅ ; styles ❌) |
| `\newfontfamily\annotation{…}` + `\grechangestyle{annotation}` fontsize | `annotation`, `annotationsize` | `textStyles.annotation.font` / `.size` | ✅ |
| `\grechangedim{annotationraise}` | `annotationraise` | `textStyles.annotation.separation` | ❌ |
| `\newfontfamily\abovelinestext{…}` + `\grechangestyle{abovelinestext}` | `abovelinestext` | `textStyles.al.font` | ❌ |
| `\grechangedim{abovelinestextraise}` | `abovelinestextraise` | `textStyles.al` (position) | ❌ |
| `\newfontfamily\chords{…}` + `mathfont` | `chords-font` | `textStyles.annotation.font` (concaténé) | 🔶 |
| `\newfontfamily\rubrics{…}` | `rubrics` | `rubricColor` / `specialCharProperties` | ❌ |
| `\newfontfamily\initial{…}` / `\ornatedInitial{…}` | `initial-font`, `ornated-font` | `textStyles.dropCap.font` | ✅ / 🔶 (ornated = fallback) |
| `\newfontfamily\firstWord` / `\firstSyllable` | `capsfont` (+`mainfont`) | `firstWordStyle` / `firstSyllableStyle` | ❌ |
| `\newfontfamily\versicle{Gregorio}` *(fixe)* | — | — | ❌ |

### Lettrines

| GregorioTeX | JSON | ExSurge | Statut |
|---|---|---|---|
| `\gresetinitiallines{1}` (vs `{0}` psaumes) | `initial` ⚠ *(mort côté TeX)* | `useDropCap` | 🔶 divergence PDF/aperçu |
| `\grechangestyle{initial}` color+font+fontsize | `initial-color`, `initial-font`, `initial-size` | `textStyles.dropCap.color` / `.font` / `.size` | ✅ |
| variante ornée (`ornated`→bloc `\ornatedInitial`) | `ornated`, `ornated-font`, `ornated-size` | — (pas de lettrine ornée) | ❌ |
| `\grechangedim{initialraise}` / `{ornated-raise}` | `initial-raise`, `ornated-raise` | `dropCapPosition` / `dropCapAnchor` | ❌ |
| `\grechangedim{beforeinitialshift}` *(fixe 6pt / -0.35mm)* | — | — | ❌ |

### Premières syllabes / dernière ligne

| GregorioTeX | JSON | ExSurge | Statut |
|---|---|---|---|
| `\grechangestyle{firstword}{\firstWord}` | `firstword-smallcaps` | `firstWordStyle` | ❌ |
| `\grechangestyle{firstsyllableinitial}{\MakeUppercase}` | `firstsyllableinitial-capital` | `firstSyllableInitialStyle` | ❌ |
| `\gresetlastline{justified}` / `{ragged}` | `lastline-justify` | `lineBreaking` / `condensingTolerance` | ❌ |

### Accords (abovelinestext)

| GregorioTeX | JSON | ExSurge | Statut |
|---|---|---|---|
| `\grechangestyle{abovelinestext}{\chords…}` + `\gresetabovelinestext{visible/invisible}` | `chords`, `chords-visibility` | — (ExSurge ne rend pas les accords) | ❌ |
| `\fontsize{chords-size}` dans le style | `chords-size` | — | ❌ |
| `\color{chords-color}` dans le style | `chords-color` | `textStyles.annotation.color` (toutes annotations) | 🔶 |

### Caractères spéciaux (codés en dur dans le .tex)

| GregorioTeX | JSON | ExSurge | Statut |
|---|---|---|---|
| `\gresetspecial{v.,r.,a.,+,ps.,tp.,ij.,iij.,flx,dbl,vel,tsp}` | — | `specialCharMap` / `specials` | ❌ |
| `\gresetspecial{<sp>N.</sp>}` (versets psaumes) + `\gresetinitiallines{0}` | — | — | ❌ |
| `\def\GreStar` / `\GreCross` (`\gresixstar`, `\grealtcross`, `\greheightstar`) | — | — (ornements `*`/`+` via `specials`) | ❌ |

### Texte & alignement (fixes dans le .tex)

| GregorioTeX | JSON | ExSurge | Statut |
|---|---|---|---|
| `\gresetlyriccentering{vowel}` *(fixe)* | — | `lyricCentering` (`vowel` par défaut — même valeur) | 🔶 |
| `\gresetmodenumbersystem{arabic}` *(fixe)* | — | `modeNumberSystem` (`roman-majuscule` — **divergence**) | ❌ |
| `\gresetannotationby{bottomline}` *(fixe)* | — | — | ❌ |
| `\grechangedim{spacebeforeeolcustos}{7pt}` *(fixe)* | — | `eolCustos` | ❌ |
| `\gresetlinecolor` voir §couleurs | | | |

### Espacement (distances → JSON → ExSurge)

| GregorioTeX | JSON | ExSurge | Statut |
|---|---|---|---|
| `\grechangedim{baselineskip}` | `baselineskip` | `spaceBetweenSystems` | ❌ |
| `\grechangedim{spacelinestext}` | `spacelinestext` | `minSpaceAboveStaff` / `minSpaceBelowStaff` | ❌ |
| `\grechangedim{spacebeneathtext}` | `spacebeneathtext` | `minSpaceBelowStaff` | ❌ |
| `\grechangedim{maximumspacewithoutdash}` | `maximumspacewithoutdash` | `maxExtraSpaceInStaffIntervals` | ❌ |
| `\grechangedim{interwordspacetext}` | `interwordspacetext` | `interVerbalMultiplier` | ❌ |
| `\grechangedim{intersyllablespacenotes}` | `intersyllablespacenotes` | `interSyllabicMultiplier` | ❌ |
| `\grechangedim{braceshift}` | `braceshift` | `braceHeight` / `BracePoint` | ❌ |
| `\grechangedim{<11 clés space_tweaks>}` | `overhepisema*`, `underhepisema*`, `hepisemamiddle*`, `vepisema*`, `linepunctummora*`, `spacepunctummora*`, `spaceamonepespunctummora*`, `lineporrectuspunctummora*` | — (métriques fixes) | ❌ |

---

## B. Paramètres GregorioTeX sans JSON (ni ExSurge câblé)

| GregorioTeX | JSON | ExSurge | Statut |
|---|---|---|---|
| `\gresetlines{#1}` | — | `staffLineCount` | ❌ |
| `\gresetlinesbehindalteration` / `\gresetlinesbehindpunctumcavum` | — | `negativeFillColor` (concept) | 🔶 / ❌ |
| `\gresetgregoriofont` / `\gresetgregoriofontscaled` | — | — (glyphes fixes) | ❌ |
| `\grechangeglyph` / `\greresetglyph` / `\gredefsymbol` / `\gresetglyphstyle` | — | — | ❌ |
| `\gresethepisema` / `\gresetpunctumcavum` | — | — | ❌ |
| `\greornamentation` / `\grealtcross` / `\grecross` / `\greheightstar` / `\greseparator` / `\gresixstar` / `\gresimpledefbarredsymbol` / `\gredefbarredsymbol` | — | `plusProperties` / `asteriskProperties` / `specials` | ❌ |
| `\gresetspecial` / `\greunsetspecial` / `\gretilde` | — | `specialCharMap` | ❌ |
| `\grecommentary` / `\greillumination` | — | — | ❌ |
| `\gresetinitiallines{#1}` (variante) | — | `dropCapLines` | ❌ |
| `\gresetmodenumbersystem{#1}` (variante) | — | `modeNumberSystem` | ❌ |
| `\gresetlyriccentering{#1}` (variante) | — | `lyricCentering` | ❌ |
| `\gresettranslationcentering` | — | `translationCentering` | ❌ |
| `\gresetannotationby` / `\gresetannotationvalign` (variantes) | — | `textStyles.annotation` | ❌ |
| `\gresetgabcforcecenters` / `\gresetsyllablerewriting` | — | — | ❌ |
| `\greseteolcustos{#1}` | — | `eolCustos` | ❌ |
| `\gresetbolshifts` / `\gresetbreakbeforeeuouae` / `\gresetbreakineuouae` / `\gresetbreakintranslation` / `\gresetcustosalteration` / `\greseteolshifts` / `\gresetlastline` (variantes) / `\gresetunbreakablesyllablenotes` | — | `minSyllablesLastLine` / `minNotesLastLine` | ❌ |
| `\gresetbarspacing` / `\gresetshiftaftermora` | — | `neumeSpaceMultipliers` | ❌ |
| `\greprintsigns` / `\gresetnotes` | — | — | ❌ |
| `\gresethyphen` / `\gresethyphenprotrusion` / `\greseteolhyphen` / `\gresetemptyfirstsyllablehyphen` | — | `defaultProtrusionFactor` | ❌ |
| `\gresetclef` | — | `clefVisibility` | ❌ |
| `\gresetclivisalignment` | — | — (interne) | ❌ |
| `\grebarbracewidth` / `\gresetbracerendering` | — | `braceHeight` | ❌ |
| `\grebeforeheaders` / `\greafterheaders` | — | `titles` (via en-tête GABC) | 🔶 |
| `\gresetheadercapture` | — | — | ❌ |
| `\gresetnabcfont` | — | `nabc*` | ➖ |
| `\grechangestyle` (autres styles) | — | `textStyles.*` (10 styles) | 🔶 |
| `\grecreatedim`/`\grechangedim`/`\grescaledim`/`\grechangecount`/`\greconffactor`/`\greloadspaceconf`/`\grechangenextscorelinedim` (méta-commandes) | — | — | ➖ |
| `\gresetledgerlineheuristic` | — | `ledgerLineHeuristic` | ❌ |
| `\gresetlineheightexpansion` (variante) | — | — | ❌ |
| `\greskipheightcomputation` | — | — | ❌ |
| `\gresetpointandclick` | — | — | ❌ |
| `\gregorioscore` (env.) | — | `ChantScore` | ✅ inhérent |

### Counts

| GregorioTeX | JSON | ExSurge | Statut |
|---|---|---|---|
| `additionaltopspacethreshold` | — | `aboveThreshold`/`belowThreshold` (constantes) | ❌ |
| `additionaltopspacealtthreshold` | — | — | ❌ |
| `additionaltopspacenabcthreshold` | — | — | ❌ |

### Distances sans JSON (extraites du PDF, ~50)

| GregorioTeX | JSON | ExSurge | Statut |
|---|---|---|---|
| `additionallineswidth` | — | — | ❌ |
| `alterationspace` | — | `accidentalSpaceMultiplier` | 🔶 |
| `beforealterationspace` | — | — | ❌ |
| `moraadjustment` / `moraadjustmentbar` | — | — | ❌ |
| `intersyllablespacestretchhyphen` | — | `interSyllabicMultiplier` | 🔶 |
| `interwordspacenotes` | — | — | ❌ |
| `interwordspacetext` | — | `interVerbalMultiplier` | 🔶 |
| `punctuminclinatum*` ×3, `*inclinatumtonobar*` ×6, `*punctuminclinatum*` ×5 (15 décalages) | — | `inclinatumLeaning` (concept) | ❌ |
| `maximumspacewithoutdash` (variante) | — | `maxExtraSpaceInStaffIntervals` | 🔶 |
| `additionalcustoslineswidth` / `minimalspaceatlinebeginning` | — | — | ❌ |
| `annotationseparation` | — | `textStyles.annotation.separation` | 🔶 |
| `commentaryseparation` | — | — | ❌ |
| `choralsigndownshift` / `choralsignupshift` | — | `textStyles.choralSign` | ❌ |
| `abovelinestextheight` | — | `textStyles.al` | 🔶 |
| `clivisalignmentmin` / `overslurshift` / `underslurshift` / `initialraise` (variante) | — | `dropCapPosition`/`dropCapAnchor` | ❌ |
| `spaceporrectuspunctummorashift` | — | — | ❌ |
| `shortspaceafterlineclef` / `spacearoundclefbars` / `textbartextspace` / `maxbaroffsettextleft` / `maxbaroffsettextright` / `alterationadjustmentbar` | — | — | ❌ |

### Pénalités

| GregorioTeX | JSON | ExSurge | Statut |
|---|---|---|---|
| `clubpenalty` / `widowpenalty` / `emergencystretch` / `endafterbaraltpenalty` / `pretolerance` | — | — | ❌ |
| `tolerance` | — | `condensingTolerance` (concept) | ❌ |

### Couleurs (variantes)

| GregorioTeX | JSON | ExSurge | Statut |
|---|---|---|---|
| `grebackgroundcolor` | — | fond SVG blanc / `negativeFillColor` | 🔶 |
| `gregoriocolor` (variante) | — | `textColor` | ❌ |

---

## C. Paramètres ExSurge sans équivalent (ni JSON ni GregorioTeX direct)

| ExSurge | JSON | GregorioTeX | Statut |
|---|---|---|---|
| `textColor` | — | `gregoriocolor` / `\definecolor` | ❌ |
| `negativeFillColor` | — | `grebackgroundcolor` (concept) | 🔶 |
| `autoColor` | — | — | ❌ |
| `clefVisibility` | — | `\gresetclef` | ❌ |
| `defaultLanguage` | — | — | ❌ |
| `lyricTie` / `italicMeansElision` / `repeatVerseNumbers` | — | — | ❌ |
| `firstSyllableStyle` | — | `\grechangestyle{firstsyllable}` | ❌ |
| `translationCentering` | — | `\gresettranslationcentering` | ❌ |
| `defaultProtrusionFactor` | — | `\gresethyphenprotrusion` | ❌ |
| `syllableConnector` | — | — | ❌ |
| `eolCustos` (auto) | — | `\greseteolcustos` | ❌ |
| `finalHyphenDemerits` | — | pénalités TeX | ❌ |
| `inclinatumLeaning` | — | `inclinatum*` distances | ❌ |
| `ledgerLineHeuristic` | — | `\gresetledgerlineheuristic` | ❌ |
| `minLedgerSeparation` | — | `additionallineswidth` (concept) | ❌ |
| `minSpaceAboveStaff` / `minSpaceBelowStaff` | — | `spacelinestext`/`spacebeneathtext` (JSON) | ❌ |
| `spaceBetweenSystems` | `baselineskip` (JSON) | `\grechangedim{baselineskip}` | ❌ |
| `accidentalSpaceMultiplier` | — | `alterationspace` | 🔶 |
| `interVerbalMultiplier` | `interwordspacetext` (JSON) | `\grechangedim{interwordspacetext}` | ❌ |
| `interSyllabicMultiplier` | `intersyllablespacenotes` (JSON) | `\grechangedim{intersyllablespacenotes}` | ❌ |
| `neumeSpaceMultipliers` | — | `\gresetbarspacing` | ❌ |
| `drawGuides` / `drawDebuggingBounds` / `scaleDefs` / `fontLoadTimeout` | — | — | ❌ |
| `specialCharMap` / `specials` | — | `\gresetspecial` | ❌ |
| `textStyles.choralSign` / `translation` / `leftRight` / `supertitle` / `title` / `subtitle` | — | `\grechangestyle` / headers | ❌ |
| `nabc*` | — | `\gresetnabcfont` | ➖ |

---

## Synthèse

| Statut | Lignes |
|---|---|
| ✅ En place (aperçu = PDF) | ~8 |
| 🔶 Partiel / approximation | ~15 |
| ❌ Non en place | ~100 |
| ➖ Sans équivalent | ~10 |

### Points saillants

1. **`initial` est un paramètre JSON mort côté bureau** — `composer.py` ne le lit jamais (la lettrine est toujours émise hors psaumes). Il ne sert qu'à l'aperçu web → divergence PDF/aperçu à connaître.
2. **`modenumbersystem` diverge** : le `.tex` force `arabic`, ExSurge utilise `roman-majuscule` par défaut.
3. **`chords-color`/`chords-font`** : en TeX ils stylent le bloc `abovelinestext` (les accords) ; dans l'aperçu ils sont approximés sur `textStyles.annotation` — les accords eux-mêmes ne sont pas rendus par ExSurge.
4. **Les couleurs JSON sont des noms** (`ancientRed`, `ancientBlue`…) : injectés dans `\color{}` côté TeX, convertis en hex par `cssColor()` côté web — compatible des deux côtés ✅.
5. **La masse des ❌ est structurelle** : les ~56 distances TeX (inclinatum, épiséma, barres) et les pénalités de césure n'ont pas d'équivalent — ExSurge a des métriques de glyphes fixes.
