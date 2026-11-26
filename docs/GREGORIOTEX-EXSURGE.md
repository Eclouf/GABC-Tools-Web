# Correspondance GregorioTeX ↔ ExSurge

Source : `GregorioRef.pdf` v4.2.0 (référence officielle GregorioTeX).

**Statut** : ✅ en place (agit sur l'aperçu) · 🔶 partiel/équivalent approximatif · ❌ non en place · ➖ sans équivalent ou sans objet

> Le chapitre 3 de la référence (`gre@…`) documente les **macros internes** du moteur TeX — pas des paramètres utilisateur, ils sont exclus.
> Le chapitre 4 documente le **fichier auxiliaire `.gregorioscore`** (polices, flags, boîtes, distances internes) — format de fichier, pas des paramètres exposés : exclu aussi.

---

## 1. Taille générale

| GregorioTeX | ExSurge | Statut |
|---|---|---|
| `\grechangestaffsize{#1}` | `setGlyphScaling()` (via JSON `staffsize`) | ✅ |
| `\grechangestafflinethickness{#1}` | — (épaisseur de filet non réglable ; `staffLineCount` = nb de lignes, pas l'épaisseur) | ❌ |

## 2. Réglages fins (méta-commandes)

| GregorioTeX | ExSurge | Statut |
|---|---|---|
| `\grecreatedim` / `\grechangedim` / `\grescaledim` | — (mécanisme générique ; les distances sont listées §8) | ➖ |
| `\grechangecount` | — (mécanisme générique ; les counts sont listés §7) | ➖ |
| `\greconffactor` / `\greloadspaceconf` | — (fichiers de configuration externes) | ➖ |
| `\grechangenextscorelinedim` | — (dims de la ligne suivante) | ➖ |
| `\gresetledgerlineheuristic` | `ledgerLineHeuristic` | ❌ |
| `\gresetlineheightexpansion` | — | ❌ |
| `\greskipheightcomputation` | — | ❌ |

## 3. Portée (staff lines)

| GregorioTeX | ExSurge | Statut |
|---|---|---|
| `\gresetlinecolor{#1}` | `staffLineColor` + `neumeLineColor` + `dividerLineColor` (via JSON `linecolor`) | ✅ |
| `\gresetlines{#1}` | `staffLineCount` (défaut 4) | ❌ |
| `\gresetlinesbehindalteration` | — | ❌ |
| `\gresetlinesbehindpunctumcavum` | `negativeFillColor` (concept proche : comblement des cavum) | 🔶 |

## 4. Police des glyphes

| GregorioTeX | ExSurge | Statut |
|---|---|---|
| `\gresetgregoriofont[#1]{#2}` | — (polices de glyphes intégrées et fixes : Greciliae/Gregorio/Grana Padano sans équivalent) | ❌ |
| `\gresetgregoriofontscaled{#1}` | — | ❌ |

## 5. Altération des glyphes

| GregorioTeX | ExSurge | Statut |
|---|---|---|
| `\grechangeglyph` / `\greresetglyph` / `\gredefsymbol` / `\gresetglyphstyle` | — (glyphes fixes, pas de substitution) | ❌ |
| `\gresethepisema` | — (rendu des épisémas fixe) | ❌ |
| `\gresetpunctumcavum` | — | ❌ |

## 6. Lettres ornées, symboles, caractères spéciaux

| GregorioTeX | ExSurge | Statut |
|---|---|---|
| `\greornamentation` / `\grealtcross` / `\grecross` / `\greheightstar` / `\greseparator` / `\gresixstar` / `\gresimpledefbarredsymbol` / `\gredefbarredsymbol` | `specialCharMap`, `specials`, `plusProperties`, `asteriskProperties` | ❌ |
| `\gresetspecial` / `\greunsetspecial` / `\gretilde` | `specialCharMap` / `specials` | ❌ |
| `\grechangestyle{#1}{#2}{#3}` | `textStyles.*` (font/size/color par style) — partiellement via JSON (`mainfont`, `size`, `annotation`, `initial-*`) | 🔶 |

## 7. Éléments de texte

| GregorioTeX | ExSurge | Statut |
|---|---|---|
| `\greannotation` | `textStyles.annotation` — rendu si présent dans la source GABC | ✅ |
| `\grecommentary` | — (pas de commentary dans ExSurge) | ❌ |
| `\greillumination` | — | ❌ |
| `\gresetinitiallines{#1}` | `dropCapLines` | ❌ |
| `\gresetlyrics` | paroles toujours rendues (`textStyles.lyric`) | ✅ |
| `\gresetmodenumbersystem{#1}` | `modeNumberSystem` (`roman-majuscule`…) | ❌ |

## 8. Alignement du texte

| GregorioTeX | ExSurge | Statut |
|---|---|---|
| `\gresetlyriccentering{#1}` | `lyricCentering` (`vowel`…) | ❌ |
| `\gresettranslationcentering{#1}` | `translationCentering` | ❌ |
| `\gresetannotationby` / `\gresetannotationvalign` | `textStyles.annotation` (position) | ❌ |
| `\gresetgabcforcecenters` | — | ❌ |
| `\gresetsyllablerewriting` | — | ❌ |

## 9. Comportement en fin de ligne

| GregorioTeX | ExSurge | Statut |
|---|---|---|
| `\greseteolcustos{#1}` | `eolCustos` (`auto`) | ❌ |
| `\gresetbolshifts` | — (décalages de début de ligne) | ❌ |
| `\gresetbreakbeforeeuouae` / `\gresetbreakineuouae` / `\gresetbreakintranslation` | — (règles de césure) | ❌ |
| `\gresetcustosalteration` | — | ❌ |
| `\greseteolshifts` | — | ❌ |
| `\gresetlastline` | — | ❌ |
| `\gresetunbreakablesyllablenotes` | `minSyllablesLastLine` / `minNotesLastLine` | 🔶 |

## 10. Espacement des barres & signes

| GregorioTeX | ExSurge | Statut |
|---|---|---|
| `\gresetbarspacing` | — (espacement des barres ; proche de `neumeSpaceMultipliers`) | ❌ |
| `\gresetshiftaftermora` | — (équivalent JSON : `SPACE_TWEAKS` `*mora*shift`) | ❌ |
| `\greprintsigns` | — | ❌ |
| `\gresetnotes` | — | ❌ |

## 11. Césure

| GregorioTeX | ExSurge | Statut |
|---|---|---|
| `\gresethyphen` / `\gresethyphenprotrusion` | `defaultProtrusionFactor` | ❌ |
| `\greseteolhyphen` | — | ❌ |
| `\gresetemptyfirstsyllablehyphen` | — | ❌ |

## 12. Clef, clivis, accolades, en-têtes, notation ancienne

| GregorioTeX | ExSurge | Statut |
|---|---|---|
| `\gresetclef` | `clefVisibility` | ❌ |
| `\gresetclivisalignment` (+ distance `clivisalignmentmin`) | — (alignement clivis géré en interne) | ❌ |
| `\grebarbracewidth` / `\gresetbracerendering` | `braceHeight` / `BracePoint` (rendu interne) | ❌ |
| `\grebeforeheaders` / `\greafterheaders` | `titles` ExSurge — pilote par l'en-tête GABC (`oc:`/`ao:`/`os:`), pas par paramètre | 🔶 |
| `\gresetheadercapture` | — | ❌ |
| `\gregorioscore` (env.) | — (conteneur de score) | ➖ |
| `\gresetnabcfont` | `nabc*` (nabcLines, nabcFonts…) | ➖ |

## 13. Couleurs

| GregorioTeX | ExSurge | Statut |
|---|---|---|
| `grebackgroundcolor` | fond blanc du SVG / `negativeFillColor` | 🔶 |
| `gregoriocolor` | `textColor` / couleur des `<c>` (markup) | ❌ |

## 14. Counts (`\grechangecount`)

| GregorioTeX | ExSurge | Statut |
|---|---|---|
| `additionaltopspacethreshold` | constantes internes `aboveThreshold`/`belowThreshold` | ❌ |
| `additionaltopspacealtthreshold` | — (placement aboveLinesText) | ❌ |
| `additionaltopspacenabcthreshold` | — | ❌ |

## 15. Distances (`\grechangedim`) — 56 paramètres

| GregorioTeX | ExSurge | Statut |
|---|---|---|
| `additionallineswidth` | — (largeur des lignes de renfort ; `ledgerLineHeuristic` sans largeur réglable) | ❌ |
| `alterationspace` | `accidentalSpaceMultiplier` | 🔶 |
| `beforealterationspace` | — | ❌ |
| `moraadjustment` | — (métriques fixes ; équivalent JSON : `SPACE_TWEAKS`) | ❌ |
| `moraadjustmentbar` | — | ❌ |
| `intersyllablespacestretchhyphen` | `interSyllabicMultiplier` | 🔶 |
| `interwordspacenotes` | — | ❌ |
| `interwordspacetext` | `interVerbalMultiplier` | 🔶 |
| `punctuminclinatumanddebilisshift` | `inclinatumLeaning` (concept) | ❌ |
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
| `maximumspacewithoutdash` | `maxExtraSpaceInStaffIntervals` | 🔶 |
| `additionalcustoslineswidth` | — (custos gérés par `eolCustos`) | ❌ |
| `minimalspaceatlinebeginning` | — | ❌ |
| `annotationseparation` | `textStyles.annotation.separation` | 🔶 |
| `annotationraise` | `textStyles.annotation` (raise) — proche JSON `annotationraise` | 🔶 |
| `commentaryseparation` | — (pas de commentary) | ❌ |
| `choralsigndownshift` / `choralsignupshift` | `textStyles.choralSign` | ❌ |
| `abovelinestextheight` | `textStyles.al` (aboveLinesText) | 🔶 |
| `clivisalignmentmin` | — | ❌ |
| `initialraise` | `dropCapPosition` / `dropCapAnchor` — proche JSON `initial-raise` | ❌ |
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

| GregorioTeX | ExSurge | Statut |
|---|---|---|
| `clubpenalty` | — (césure TeX ; proche `finalHyphenDemerits`) | ❌ |
| `widowpenalty` | — | ❌ |
| `emergencystretch` | — | ❌ |
| `endafterbaraltpenalty` | — | ❌ |
| `tolerance` | `condensingTolerance` (concept) | ❌ |
| `pretolerance` | — | ❌ |

---

## Synthèse

| Statut | Nombre |
|---|---|
| ✅ En place | 4 (`grechangestaffsize`, `gresetlinecolor`, `greannotation`, `gresetlyrics`) |
| 🔶 Partiel / équivalent | 12 |
| ❌ Non en place | ~85 |
| ➖ Sans équivalent / sans objet | 9 |

**Total : ~110 paramètres GregorioTeX utilisateur** (commandes + counts + distances + pénalités + couleurs).

### Lecture

- Les **seuls vraiment câblés** sont la taille de portée et la couleur des lignes — le reste de l'ajustement fin TeX (distances au 1/100 mm, pénalités de césure, 15 décalages d'inclinatum/épiséma) n'a **aucun équivalent** dans ExSurge : ses métriques de glyphes sont fixes.
- Les 🔶 sont des **équivalents approchés** existants dans `ChantContext` (`interSyllabicMultiplier`, `textStyles.annotation.separation`, `dropCapPosition`…) — exposables via des clés JSON personnalisées si souhaité.
