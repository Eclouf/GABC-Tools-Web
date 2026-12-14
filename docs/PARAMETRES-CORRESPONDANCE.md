# Correspondance JSON ↔ TexSurge (une ligne par paramètre)

Statut : ✅ en place · 🔶 partiel · ❌ non en place · ➖ sans objet

> 80 clés `default_param` + 11 `SPACE_TWEAKS` + `stafflines` (clé
> lue du JSON hors schéma). Les 18 clés sans équivalent GregorioTeX (ex-`es-*`) sont propres à
> TexSurge : le compositeur GregorioTeX les ignore.

| Paramètre JSON | Paramètre TexSurge | Statut |
|---|---|---|
| `width` | — | ❌ LaTeX seul |
| `size` | `setFont()` + `textStyles.lyric.size` | ✅ |
| `ligatures` | — | ➖ |
| `mainfont` | `setFont()` → `textStyles.lyric` | ✅ |
| `bold` | `fontStyleDictionary.b` (`*gras*`) | ✅ |
| `italic` | `fontStyleDictionary.i` (`_italique_`) | ✅ |
| `bolditalic` | — | ❌ |
| `capsfont` | `firstSyllableStyle` / `firstSyllableInitialStyle` font-family | ✅ |
| `rubrics` | `specialCharProperties['font-family']` | ✅ |
| `annotation` | `textStyles.annotation.font` | ✅ |
| `annotationsize` | `textStyles.annotation.size` | ✅ |
| `annotationraise` | `changeDim('annotationraise')` | ✅ |
| `braceshift` | `gregorio.changeDim('braceshift')` | ✅ |
| `abovelinestext` | `textStyles.al.font` | ✅ |
| `abovelinestextraise` | `gregorio.changeDim('abovelinestextraise')` (si `chords`) | ✅ |
| `firstsyllableinitial-capital` | `firstSyllableInitialStyle` | ✅ |
| `firstword-smallcaps` | `firstWordStyle` | ✅ |
| `linecolor` | `staffLineColor` + `neumeLineColor` (les barres restent noires) | ✅ |
| `divider-color` | `dividerLineColor` (seul réglage qui colore les barres) | ✅ aperçu seul |
| `chords` | active `textStyles.al` | ✅ |
| `chords-font` | `textStyles.al.font` (+ `annotation.font` concaténé) | 🔶 |
| `chords-size` | `textStyles.al.size` | ✅ |
| `chords-visibility` | retrait `.aboveLinesText` du SVG | 🔶 |
| `chords-color` | `textStyles.al.color` | ✅ |
| `staffsize` | `setGlyphScaling()` | ✅ |
| `stafflinethickness` | `gregorio.staffLineThickness` = v/20 (persistant) | ✅ |
| `stafflines` *(hors schéma)* | `staffLineCount` (+ `score.staffLineCount`) | ✅ |
| `lineheightexpansion` | — | ❌ LaTeX seul |
| `lyriccentering` | `lyricCentering` | ✅ |
| `modenumbersystem` | `modeNumberSystem` | ✅ |
| `annotationby` | — | ❌ LaTeX seul |
| `spacebeforeeolcustos` | `gregorio.changeDim('spacebeforeeolcustos')` | ✅ |
| `eolcustos` | `eolCustos` | ✅ |
| `clef` | `clefVisibility` | ✅ |
| `versicle` | — | ❌ LaTeX seul |
| `initial` | `useDropCap` | ✅ |
| `initial-color` | `textStyles.dropCap.color` | ✅ |
| `initial-font` | `textStyles.dropCap.font` | ✅ |
| `initial-size` | `textStyles.dropCap.size` | ✅ |
| `initial-raise` | `gregorio.changeDim('initialraise')` | 🔶 distance sans consommateur JS |
| `initialshift` | `gregorio.changeDim('beforeinitialshift')` | 🔶 distance sans consommateur JS |
| `ornated` | sélectionne `ornated-font`/`ornated-size` | ✅ |
| `ornated-font` | `textStyles.dropCap.font` (si ornated) | ✅ |
| `ornated-size` | `textStyles.dropCap.size` (si ornated) | ✅ |
| `ornated-raise` | `gregorio.changeDim('initialraise')` (si `ornated`) | 🔶 distance sans consommateur JS |
| `ornatedshift` | `gregorio.changeDim('beforeinitialshift')` (si `ornated`) | 🔶 distance sans consommateur JS |
| `baselineskip` | `spaceBetweenSystems` (mesure réelle) | 🔶 |
| `spacelinestext` | `minSpaceBelowStaff` (mesure réelle) | 🔶 |
| `spacebeneathtext` | `minSpaceBelowStaff` (mesure réelle) | 🔶 |
| `maximumspacewithoutdash` | `maxExtraSpaceInStaffIntervals` | ✅ |
| `interwordspacetext` | `interVerbalMultiplier` | ✅ |
| `intersyllablespacenotes` | `interSyllabicMultiplier` | ✅ |
| `lastline-justify` | `ctxt.lastLineJustified` | ✅ |
| `space-abovestaff` | `minSpaceAboveStaff` | ✅ |
| `accidental-space` | `accidentalSpaceMultiplier` | ✅ |
| `line-breaking` | `lineBreaking` | ✅ |
| `condensing` | `condensingTolerance` | ✅ |
| `min-syllables-lastline` | `minSyllablesLastLine` | ✅ |
| `min-notes-lastline` | `minNotesLastLine` | ✅ |
| `ledger-heuristic` | `ledgerLineHeuristic` | ✅ |
| `inclinatum-leaning` | `inclinatumLeaning` | ✅ |
| `dropcap-lines` | `dropCapLines` | ✅ |
| `dropcap-position` | `dropCapPosition` | ✅ |
| `dropcap-anchor` | `dropCapAnchor` | ✅ |
| `text-color` | `textColor` | ✅ |
| `annotation-color` | `textStyles.annotation.color` | ✅ |
| `rubric-color` | `setRubricColor()` → `rubricColor` | ✅ |
| `translation-centering` | `translationCentering` | ✅ |
| `lyric-tie` | `lyricTie` | ✅ |
| `italic-elision` | `italicMeansElision` | ✅ |
| `repeat-verse` | `repeatVerseNumbers` | ✅ |
| `overhepisemahighshift` | `gregorio.changeDim` (×staffsize/16, cm) | ✅ |
| `overhepisemalowshift` | `gregorio.changeDim` (×staffsize/16, cm) | ✅ |
| `underhepisemalowshift` | `gregorio.changeDim` (×staffsize/16, cm) | ✅ |
| `underhepisemahighshift` | `gregorio.changeDim` (×staffsize/16, cm) | ✅ |
| `hepisemamiddleshift` | `gregorio.changeDim` (×staffsize/16, cm) | ✅ |
| `vepisemalowshift` | `gregorio.changeDim` (×staffsize/16, cm) | ✅ |
| `vepisemahighshift` | `gregorio.changeDim` (×staffsize/16, cm) | ✅ |
| `linepunctummorashift` | `gregorio.changeDim` | 🔶 distance sans consommateur JS |
| `spacepunctummorashift` | `gregorio.changeDim` | 🔶 distance sans consommateur JS |
| `spaceamonepespunctummorashift` | `gregorio.changeDim` | 🔶 distance sans consommateur JS |
| `lineporrectuspunctummorashift` | `gregorio.changeDim` | 🔶 distance sans consommateur JS |

## Paramètres TexSurge sans JSON

| Paramètre JSON | Paramètre TexSurge | Statut |
|---|---|---|
| — | `textStyles.choralSign` | ❌ |
| — | `textStyles.translation` | ❌ |
| — | `textStyles.leftRight` | ❌ |
| — | `textStyles.supertitle` / `title` / `subtitle` | ❌ |
| — | `firstSyllableStyle` (hors font-family) | 🔶 |
| — | `minLedgerSeparation` | ❌ |
| — | `neumeSpaceMultipliers` | ❌ |
| — | `defaultProtrusionFactor` | ❌ |
| — | `finalHyphenDemerits` | ❌ |
| — | `syllableConnector` | ❌ |
| — | `defaultLanguage` | ❌ |
| — | `negativeFillColor` / `autoColor` | ❌ |
| — | `drawGuides` / `drawDebuggingBounds` / `scaleDefs` / `fontLoadTimeout` | ❌ |
| — | `specialCharMap` / `specials` / `markupSymbolDictionary` | ❌ |
| — | `fontStyleDictionary` (`b`/`i` via `bold`/`italic`) | 🔶 |
| — | `nabc*` | ➖ |

---

## Synthèse

| Statut | Lignes |
|---|---|
| ✅ En place | ~66 |
| 🔶 Partiel | ~15 |
| ❌ Non en place | ~14 |
| ➖ Sans objet | 2 |
