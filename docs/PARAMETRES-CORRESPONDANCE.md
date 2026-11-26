# Correspondance directe : paramètres JSON ↔ ExSurge

Chaque ligne associe un paramètre `Typo.json` à son équivalent ExSurge.

**Statut** : ✅ en place ( agit sur l'aperçu) · 🔶 partiel · ❌ non en place

| Paramètre JSON | Paramètre ExSurge | Statut |
|---|---|---|
| `size` | `setFont()` → `textStyles.*.size` (taille de base) | ✅ |
| `staffsize` | `setGlyphScaling()` | ✅ |
| `annotationsize` | `textStyles.annotation.size` | ✅ |
| `mainfont` | `setFont()` → `textStyles.*.font` (tous styles) | ✅ |
| `annotation` | `textStyles.annotation.font` | ✅ |
| `chords-font` | `textStyles.annotation.font` (concaténé) | 🔶 |
| `linecolor` | `staffLineColor` + `neumeLineColor` + `dividerLineColor` | ✅ |
| `chords-color` | `textStyles.annotation.color` (toutes annotations) | 🔶 |
| `initial` | `useDropCap` (3ᵉ arg. `ChantScore`) | ✅ |
| `initial-font` | `textStyles.dropCap.font` | ✅ |
| `initial-size` | `textStyles.dropCap.size` | ✅ |
| `initial-color` | `textStyles.dropCap.color` | ✅ |
| `ornated-font` | `textStyles.dropCap.font` (fallback) | 🔶 |
| `initial-raise` | `dropCapPosition` / `dropCapAnchor` | ❌ |
| `ornated` | — (spécifique gregoriotex) | ❌ |
| `ornated-size` | — | ❌ |
| `ornated-raise` | — | ❌ |
| `width` | — (largeur volet / format export) | ❌ |
| `ligatures` | — | ❌ |
| `bold` | `fontStyleDictionary['b']` | ❌ |
| `italic` | `fontStyleDictionary['i']` | ❌ |
| `bolditalic` | — | ❌ |
| `capsfont` | `markupSymbolDictionary['%']` → style `sc` | ❌ |
| `rubrics` | `specialCharProperties` (font `'Exsurge Characters'`) | ❌ |
| `abovelinestext` | `textStyles.al.font` | ❌ |
| `abovelinestextraise` | `textStyles.al` (position/relevé) | ❌ |
| `annotationraise` | `textStyles.annotation.separation` / `padding` | ❌ |
| `braceshift` | `braceHeight` / `BracePoint` | ❌ |
| `firstsyllableinitial-capital` | `firstSyllableInitialStyle` | ❌ |
| `firstword-smallcaps` | `firstWordStyle` / style `sc` | ❌ |
| `lastline-justify` | `lineBreaking` / `condensingTolerance` | ❌ |
| `chords` | — (ExSurge ne rend pas les accords) | ❌ |
| `chords-size` | — | ❌ |
| `chords-visibility` | — | ❌ |
| `baselineskip` | `spaceBetweenSystems` | ❌ |
| `spacelinestext` | `minSpaceAboveStaff` / `minSpaceBelowStaff` | ❌ |
| `spacebeneathtext` | `minSpaceBelowStaff` | ❌ |
| `maximumspacewithoutdash` | `maxExtraSpaceInStaffIntervals` | ❌ |
| `interwordspacetext` | `interVerbalMultiplier` | ❌ |
| `intersyllablespacenotes` | `interSyllabicMultiplier` | ❌ |
| `overhepisemahighshift` | — (métriques glyphes fixes) | ❌ |
| `overhepisemalowshift` | — | ❌ |
| `underhepisemalowshift` | — | ❌ |
| `underhepisemahighshift` | — | ❌ |
| `hepisemamiddleshift` | — | ❌ |
| `vepisemalowshift` | — | ❌ |
| `vepisemahighshift` | — | ❌ |
| `linepunctummorashift` | — | ❌ |
| `spacepunctummorashift` | — | ❌ |
| `spaceamonepespunctummorashift` | — | ❌ |
| `lineporrectuspunctummorashift` | — | ❌ |
| — | `textColor` | ❌ |
| — | `rubricColor` | ❌ |
| — | `negativeFillColor` | ❌ |
| — | `autoColor` | ❌ |
| — | `staffLineCount` | ❌ |
| — | `clefVisibility` | ❌ |
| — | `modeNumberSystem` | ❌ |
| — | `defaultLanguage` | ❌ |
| — | `lyricCentering` | ❌ |
| — | `translationCentering` | ❌ |
| — | `lyricTie` | ❌ |
| — | `italicMeansElision` | ❌ |
| — | `repeatVerseNumbers` | ❌ |
| — | `firstSyllableStyle` | ❌ |
| — | `dropCapLines` | ❌ |
| — | `defaultProtrusionFactor` | ❌ |
| — | `syllableConnector` | ❌ |
| — | `eolCustos` | ❌ |
| — | `minSyllablesLastLine` / `minNotesLastLine` | ❌ |
| — | `finalHyphenDemerits` | ❌ |
| — | `inclinatumLeaning` | ❌ |
| — | `ledgerLineHeuristic` | ❌ |
| — | `minLedgerSeparation` | ❌ |
| — | `accidentalSpaceMultiplier` | ❌ |
| — | `neumeSpaceMultipliers` | ❌ |
| — | `drawGuides` / `drawDebuggingBounds` | ❌ |
| — | `scaleDefs` | ❌ |
| — | `fontLoadTimeout` | ❌ |
| — | `specialCharMap` / `specials` | ❌ |
| — | `textStyles.choralSign` | ❌ |
| — | `textStyles.translation` | ❌ |
| — | `textStyles.leftRight` | ❌ |
| — | `textStyles.supertitle` | ❌ |
| — | `textStyles.title` | ❌ |
| — | `textStyles.subtitle` | ❌ |
| — | `nabc*` (nabcLines, nabcFonts, nabcSize, nabcAlignment, nabcVisibility) | ➖ sans objet |

---

## Synthèse

| Statut | Lignes |
|---|---|
| ✅ En place | 12 |
| 🔶 Partiel | 3 |
| ❌ Non en place | 76 |
| ➖ Sans objet | 1 |

**Total : 92 paramètres** — 52 côté `Typo.json`, 40 côté ExSurge.
