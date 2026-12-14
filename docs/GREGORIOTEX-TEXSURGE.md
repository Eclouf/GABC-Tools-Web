# Correspondance GregorioTeX ↔ TexSurge

Source : `GregorioRef.pdf` v4.2.0 (référence officielle GregorioTeX).

**Statut** : ✅ en place (agit sur l'aperçu via un paramètre JSON) · 🔶 partiel/équivalent approximatif · ❌ non en place · ➖ sans équivalent ou sans objet

> Le chapitre 3 de la référence (`gre@…`) documente les **macros internes** du moteur TeX — pas des paramètres utilisateur, ils sont exclus.
> Le chapitre 4 documente le **fichier auxiliaire `.gregorioscore`** — format de fichier, pas des paramètres exposés : exclu aussi.
>
> Depuis la synchro `gabc-tools`, les équivalents TexSurge sont câblés
> via les clés JSON (ex-`es-*` pour les paramètres sans équivalent TeX).

---

## 1. Taille générale

| GregorioTeX | TexSurge | Statut |
|---|---|---|
| `\grechangestaffsize{#1}` | `setGlyphScaling()` (JSON `staffsize`) | ✅ |
| `\grechangestafflinethickness{#1}` | `staffLineWeight`/`neumeLineWeight`/`dividerLineWeight` ×(v/20) (JSON `stafflinethickness`) | 🔶 Facteur approximatif |

## 2. Réglages fins (méta-commandes)

| GregorioTeX | TexSurge | Statut |
|---|---|---|
| `\grecreatedim` / `\grechangedim` / `\grescaledim` | — (mécanisme générique ; les distances sont listées §15) | ➖ |
| `\grechangecount` | — (mécanisme générique ; les counts sont listés §14) | ➖ |
| `\greconffactor` / `\greloadspaceconf` | — (fichiers de configuration externes) | ➖ |
| `\grechangenextscorelinedim` | — (dims de la ligne suivante) | ➖ |
| `\gresetledgerlineheuristic` | `ledgerLineHeuristic` (JSON `ledger-heuristic`) | ✅ |
| `\gresetlineheightexpansion` | — (JSON `lineheightexpansion` ignoré par l'aperçu) | ❌ |
| `\greskipheightcomputation` | — | ❌ |

## 3. Portée (staff lines)

| GregorioTeX | TexSurge | Statut |
|---|---|---|
| `\gresetlinecolor{#1}` | `staffLineColor` + `neumeLineColor` (les barres restent noires) (JSON `linecolor`) | ✅ |
| `\gresetlines{#1}` | `staffLineCount` + `score.staffLineCount` (JSON `stafflines`) | ✅ |
| `\gresetlinesbehindalteration` | — | ❌ |
| `\gresetlinesbehindpunctumcavum` | `negativeFillColor` (concept proche : comblement des cavum) | 🔶 |

## 4. Police des glyphes

| GregorioTeX | TexSurge | Statut |
|---|---|---|
| `\gresetgregoriofont[#1]{#2}` | — (polices de glyphes intégrées et fixes : Greciliae/Gregorio/Grana Padano sans équivalent) | ❌ |
| `\gresetgregoriofontscaled{#1}` | — | ❌ |

## 5. Altération des glyphes

| GregorioTeX | TexSurge | Statut |
|---|---|---|
| `\grechangeglyph` / `\greresetglyph` / `\gredefsymbol` / `\gresetglyphstyle` | — (glyphes fixes, pas de substitution) | ❌ |
| `\gresethepisema` | — (rendu des épisémas fixe) | ❌ |
| `\gresetpunctumcavum` | — | ❌ |

## 6. Lettres ornées, symboles, caractères spéciaux

| GregorioTeX | TexSurge | Statut |
|---|---|---|
| `\greornamentation` / `\grealtcross` / `\grecross` / `\greheightstar` / `\greseparator` / `\gresixstar` / `\gresimpledefbarredsymbol` / `\gredefbarredsymbol` | `specialCharMap`, `specials`, `plusProperties`, `asteriskProperties` (non câblés) | ❌ |
| `\gresetspecial` / `\greunsetspecial` / `\gretilde` | `specialCharMap` / `specials` (non câblés) | ❌ |
| `\grechangestyle{#1}{#2}{#3}` | `textStyles.*` — couvert pour lyric, annotation, dropCap, al, firstWord, firstSyllable* ; reste choralSign/translation/titles | 🔶 |

## 7. Éléments de texte

| GregorioTeX | TexSurge | Statut |
|---|---|---|
| `\greannotation` | `textStyles.annotation` — rendu si présent dans la source GABC | ✅ |
| `\grecommentary` | — (pas de commentary dans TexSurge) | ❌ |
| `\greillumination` | — | ❌ |
| `\gresetinitiallines{#1}` | `useDropCap` (JSON `initial`) + `dropCapLines` (JSON `dropcap-lines`) | ✅ |
| `\gresetlyrics` | paroles toujours rendues (`textStyles.lyric`) | ✅ |
| `\gresetmodenumbersystem{#1}` | `modeNumberSystem` (JSON `modenumbersystem`) | ✅ |

## 8. Alignement du texte

| GregorioTeX | TexSurge | Statut |
|---|---|---|
| `\gresetlyriccentering{#1}` | `lyricCentering` (JSON `lyriccentering`) | ✅ |
| `\gresettranslationcentering{#1}` | `translationCentering` (JSON `translation-centering`) | ✅ |
| `\gresetannotationby` / `\gresetannotationvalign` | `textStyles.annotation.separation` (JSON `annotationraise`) — position « by » sans équivalent | 🔶 |
| `\gresetgabcforcecenters` | — | ❌ |
| `\gresetsyllablerewriting` | — | ❌ |

## 9. Comportement en fin de ligne

| GregorioTeX | TexSurge | Statut |
|---|---|---|
| `\greseteolcustos{#1}` | `eolCustos` (JSON `eolcustos`) | ✅ |
| `\gresetbolshifts` | — (décalages de début de ligne) | ❌ |
| `\gresetbreakbeforeeuouae` / `\gresetbreakineuouae` / `\gresetbreakintranslation` | — (règles de césure) | ❌ |
| `\gresetcustosalteration` | — | ❌ |
| `\greseteolshifts` | — | ❌ |
| `\gresetlastline` | `lastline-justify` (JSON) | `ctxt.lastLineJustified` | ✅ |
| `\gresetunbreakablesyllablenotes` | `minSyllablesLastLine` / `minNotesLastLine` (JSON `min-*`) | ✅ |

## 10. Espacement des barres & signes

| GregorioTeX | TexSurge | Statut |
|---|---|---|
| `\gresetbarspacing` | — (espacement des barres ; proche de `neumeSpaceMultipliers`) | ❌ |
| `\gresetshiftaftermora` | — (équivalent JSON : `SPACE_TWEAKS` `*mora*shift`) | ❌ |
| `\greprintsigns` | — | ❌ |
| `\gresetnotes` | — | ❌ |

## 11. Césure

| GregorioTeX | TexSurge | Statut |
|---|---|---|
| `\gresethyphen` / `\gresethyphenprotrusion` | `defaultProtrusionFactor` (non câblé) | ❌ |
| `\greseteolhyphen` | — | ❌ |
| `\gresetemptyfirstsyllablehyphen` | — | ❌ |

## 12. Clef, clivis, accolades, en-têtes, notation ancienne

| GregorioTeX | TexSurge | Statut |
|---|---|---|
| `\gresetclef` | `clefVisibility` (JSON `clef`) | ✅ |
| `\gresetclivisalignment` (+ distance `clivisalignmentmin`) | — (alignement clivis géré en interne) | ❌ |
| `\grebarbracewidth` / `\gresetbracerendering` | `braceHeight` / `BracePoint` (rendu interne) | ❌ |
| `\grebeforeheaders` / `\greafterheaders` | `titles` TexSurge — pilote par l'en-tête GABC (`oc:`/`ao:`/`os:`), pas par paramètre | 🔶 |
| `\gresetheadercapture` | — | ❌ |
| `\gregorioscore` (env.) | `ChantScore` | ✅ inhérent |
| `\gresetnabcfont` | `nabc*` (nabcLines, nabcFonts…) | ➖ |

## 13. Couleurs

| GregorioTeX | TexSurge | Statut |
|---|---|---|
| `grebackgroundcolor` | fond blanc du SVG / `negativeFillColor` | 🔶 |
| `gregoriocolor` | `textColor` (JSON `text-color`) + `textStyles.annotation.color` (`annotation-color`) + `rubricColor` (`rubric-color`) | ✅ |

## 14. Counts (`\grechangecount`)

| GregorioTeX | TexSurge | Statut |
|---|---|---|
| `additionaltopspacethreshold` | constantes internes `aboveThreshold`/`belowThreshold` | ❌ |
| `additionaltopspacealtthreshold` | — (placement aboveLinesText) | ❌ |
| `additionaltopspacenabcthreshold` | — | ❌ |

## 15. Distances (`\grechangedim`) — 56 paramètres

| GregorioTeX | TexSurge | Statut |
|---|---|---|
| `additionallineswidth` | — (largeur des lignes de renfort ; `minLedgerSeparation` non câblé) | ❌ |
| `alterationspace` | `accidentalSpaceMultiplier` (JSON `accidental-space`) | ✅ |
| `beforealterationspace` | — | ❌ |
| `moraadjustment` | — (métriques fixes ; équivalent JSON : `SPACE_TWEAKS`) | ❌ |
| `moraadjustmentbar` | — | ❌ |
| `intersyllablespacestretchhyphen` | `interSyllabicMultiplier` (JSON `intersyllablespacenotes`) | ✅ |
| `interwordspacenotes` | — | ❌ |
| `interwordspacetext` | `interVerbalMultiplier` (JSON `interwordspacetext`) | ✅ |
| `punctuminclinatumanddebilisshift` | `inclinatumLeaning` (JSON `inclinatum-leaning`, concept booléen) | 🔶 |
| `punctuminclinatumbigshift` | — | ❌ |
| `punctuminclinatummaxshift` | — | ❌ |
| `descendingpunctuminclinatumascendingshift` | — | ❌ |
| `ascendingpunctuminclinatumanddebilisshift` | — | ❌ |
| `ascendingpunctuminclinatumbigshift` | — | ❌ |
| `ascendingpunctuminclinatummaxshift` | — | ❌ |
| `ascendingpunctuminclinatumdescendingshift` | — | ❌ |
| `descendinginclinatumtonobarshift` | — | ❌ |
| `descendinginclinatumtonobarbigshift` | — | ❌ |
| `descendinginclinatumtonobarmaxshift` | — | ❌ |
| `ascendinginclinatumtonobarshift` | — | ❌ |
| `ascendinginclinatumtonobarbigshift` | — | ❌ |
| `ascendinginclinatumtonobarmaxshift` | — | ❌ |
| `maximumspacewithoutdash` | `maxExtraSpaceInStaffIntervals` (JSON `maximumspacewithoutdash`) | ✅ |
| `additionalcustoslineswidth` | — (custos gérés par `eolCustos`) | ❌ |
| `minimalspaceatlinebeginning` | — | ❌ |
| `annotationseparation` | `changeDim('annotationseparation')` (défaut moteur, pas de clé JSON dédiée) | ✅ |
| `annotationraise` | `changeDim('annotationraise')` (JSON `annotationraise`) | ✅ |
| `commentaryseparation` | — (pas de commentary) | ❌ |
| `choralsigndownshift` / `choralsignupshift` | `textStyles.choralSign` (non câblé) | ❌ |
| `abovelinestextheight` | `textStyles.al` + `minSpaceAboveStaff` (JSON `space-abovestaff`, `abovelinestext`) | 🔶 |
| `clivisalignmentmin` | — | ❌ |
| `initialraise` | `dropCapPosition`/`dropCapAnchor`/`dropCapLines` (JSON `dropcap-*`) | 🔶 |
| `overslurshift` / `underslurshift` | — | ❌ |
| `overhepisemalowshift` | — (métriques fixes ; = JSON `overhepisemalowshift`) | ❌ |
| `overhepisemahighshift` | — (= JSON `overhepisemahighshift`) | ❌ |
| `underhepisemalowshift` | — (= JSON `underhepisemalowshift`) | ❌ |
| `underhepisemahighshift` | — (= JSON `underhepisemahighshift`) | ❌ |
| `hepisemamiddleshift` | — (= JSON `hepisemamiddleshift`) | ❌ |
| `vepisemalowshift` | — (= JSON `vepisemalowshift`) | ❌ |
| `vepisemahighshift` | — (= JSON `vepisemahighshift`) | ❌ |
| `linepunctummorashift` | — (= JSON `linepunctummorashift`) | ❌ |
| `spacepunctummorashift` | — (= JSON `spacepunctummorashift`) | ❌ |
| `spaceamonepespunctummorashift` | — (= JSON `spaceamonepespunctummorashift`) | ❌ |
| `lineporrectuspunctummorashift` | — (= JSON `lineporrectuspunctummorashift`) | ❌ |
| `spaceporrectuspunctummorashift` | — | ❌ |
| `shortspaceafterlineclef` | — | ❌ |
| `spacearoundclefbars` | — | ❌ |
| `textbartextspace` | — | ❌ |
| `maxbaroffsettextleft` | — | ❌ |
| `maxbaroffsettextright` | — | ❌ |
| `alterationadjustmentbar` | — | ❌ |

## 16. Penalties (`\grechangecount`/`\grechangedim`)

| GregorioTeX | TexSurge | Statut |
|---|---|---|
| `clubpenalty` | — (césure TeX ; proche `finalHyphenDemerits`) | ❌ |
| `widowpenalty` | — | ❌ |
| `emergencystretch` | — | ❌ |
| `endafterbaraltpenalty` | — | ❌ |
| `tolerance` | `condensingTolerance` (JSON `condensing`) | ✅ |
| `pretolerance` | — | ❌ |

---

## Synthèse

| Statut | Nombre |
|---|---|
| ✅ En place | ~22 |
| 🔶 Partiel / équivalent | ~8 |
| ❌ Non en place | ~70 |
| ➖ Sans équivalent / sans objet | 9 |

**Total : ~110 paramètres GregorioTeX utilisateur** (commandes + counts + distances + pénalités + couleurs).

### Lecture

- **~22 paramètres sont désormais câblés** dans l'aperçu — la plupart via les nouvelles clés JSON (`stafflines`, `modenumbersystem`, `lyriccentering`, `clef`, `eolcustos`, `stafflinethickness`…) ou les ex-`es-*` (`ledgerLineHeuristic`, `minSyllablesLastLine`, `condensingTolerance`, couleurs…).
- Les **distances TeX fines restent sans équivalent** : les ~15 décalages d'inclinatum/épiséma, les distances de barres/clefs/textes au 1/100 mm et les métriques de glyphes (`SPACE_TWEAKS`) — TexSurge a des métriques fixes.
- Les 🔶 sont des **équivalents approchés** : conversions de distance→multiplicateur, post-traitement SVG (`chords-visibility`), facteurs (`stafflinethickness`).
