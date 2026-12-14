# Correspondance paramètres Typo.json ↔ TexSurge

> Régénéré après la synchronisation avec `gabc-tools` (composer.py +
> preview.html) : l'aperçu TexSurge applique désormais **~75 paramètres
> JSON** (contre ~12 avant), dont les 18 clés propres `es-*`.

Statuts :
- ✅ **Appliqué** — le paramètre JSON agit réellement sur l'aperçu TexSurge (`applyParams`/`renderGabc` dans `assets/js/preview.js`).
- 🔶 **Partiel** — approximation, conversion ou post-traitement.
- ❌ **Non géré** — existe dans `Typo.json` mais sans effet sur l'aperçu (LaTeX uniquement).
- ➖ **Sans équivalent** — TexSurge ne gère pas ce concept.

> **Polices** : les défauts bureau sont les polices TeX (`Change-Regular`,
> `BarcelonaITC-Medium`…) ; le web utilise `EB Garamond` / `IM Fell English`
> (Google Fonts) — `cssFontFamily()` tente d'abord les polices système.

---

## 1. Paramètres JSON → TexSurge

### Taille & portée

| Paramètre JSON | Rôle (TeX) | Équivalent TexSurge | Statut |
|---|---|---|---|
| `size` | Taille du texte (pt) | `setFont()` + `textStyles.lyric.size` forcé | ✅ |
| `staffsize` | Taille de portée | `setGlyphScaling()` | ✅ |
| `stafflinethickness` | Épaisseur des lignes (défaut 20) | `gregorio.staffLineThickness` = v/20 (persistant, derive aussi episema) | ✅ |
| `stafflines` *(hors schéma, lu du JSON)* | Nombre de lignes de portée | `staffLineCount` (aussi sur `score`, prime sur `staff-lines:` du .gabc) | ✅ |
| `annotationsize` | Taille annotations | `textStyles.annotation.size` | ✅ |
| `width` | Largeur de page | — (largeur = volet / format d'export) | ❌ LaTeX seul |

### Couleurs

| Paramètre JSON | Rôle (TeX) | Équivalent TexSurge | Statut |
|---|---|---|---|
| `linecolor` | Couleur des lignes (bool ou nom) | `staffLineColor` + `neumeLineColor` (les barres restent noires) | ✅ |
| `divider-color` | Couleur des barres (nom/css) | `dividerLineColor` (ou `gregorio.changeStyle('dividers')`) | ✅ aperçu seul — pas d'équivalent TeX |
| `chords-color` | Couleur des accords | `textStyles.al.color` (aboveLinesText) | ✅ |
| `initial-color` | Couleur lettrine | `textStyles.dropCap.color` | ✅ |

### Lettrines

| Paramètre JSON | Rôle (TeX) | Équivalent TexSurge | Statut |
|---|---|---|---|
| `initial` | Lettrine initiale | `useDropCap` (3ᵉ arg. de `ChantScore`, `jsBool`) | ✅ |
| `initial-font` | Police lettrine | `textStyles.dropCap.font` | ✅ |
| `initial-size` | Taille lettrine | `textStyles.dropCap.size` | ✅ |
| `ornated` | Lettrine ornée | sélectionne `ornated-font`/`ornated-size` (comme `\ornatedinitial`) | ✅ |
| `ornated-font` | Police ornée | `textStyles.dropCap.font` (si `ornated`) | ✅ |
| `ornated-size` | Taille ornée | `textStyles.dropCap.size` (si `ornated`) | ✅ |
| `initial-raise` | Relevé lettrine | `gregorio.changeDim('initialraise')` | 🔶 Distance sans consommateur JS |
| `ornated-raise` | Relevé ornement | `gregorio.changeDim('initialraise')` (si `ornated`) | 🔶 Distance sans consommateur JS |
| `initialshift` | Décalage avant lettrine | `gregorio.changeDim('beforeinitialshift')` | 🔶 Distance sans consommateur JS |
| `ornatedshift` | Décalage ornement | `gregorio.changeDim('beforeinitialshift')` (si `ornated`) | 🔶 Distance sans consommateur JS |

### Polices & styles de texte

| Paramètre JSON | Rôle (TeX) | Équivalent TexSurge | Statut |
|---|---|---|---|
| `mainfont` | Police des paroles | `setFont()` → `textStyles.lyric` | ✅ |
| `annotation` | Police annotations | `textStyles.annotation.font` | ✅ |
| `chords-font` | Police des accords | `textStyles.al.font` + concaténée à `annotation.font` | 🔶 Double approximation |
| `capsfont` | Police petites capitales | `firstSyllableStyle`/`firstSyllableInitialStyle` font-family | ✅ |
| `rubrics` | Police rubriques | `specialCharProperties['font-family']` | ✅ |
| `abovelinestext` | Police au-dessus de portée | `textStyles.al.font` (si `chords` actif) | ✅ |
| `bold` | Police gras | `fontStyleDictionary.b` (markup `*`) | ✅ |
| `italic` | Police italique | `fontStyleDictionary.i` (markup `_`) | ✅ |
| `bolditalic` | Police gras italique | — | ❌ |
| `ligatures` | Ligatures TeX | — | ➖ Sans équivalent |
| `abovelinestextraise` | Relevé texte au-dessus | `gregorio.changeDim('abovelinestextraise')` (si `chords`) | ✅ |

### Premières syllabes

| Paramètre JSON | Rôle (TeX) | Équivalent TexSurge | Statut |
|---|---|---|---|
| `firstword-smallcaps` | 1er mot en petites capitales | `firstWordStyle` (small-caps + `font-feature-settings`) | ✅ |
| `firstsyllableinitial-capital` | Initiale 1re syllabe | `firstSyllableInitialStyle` (`text-transform: uppercase`) | ✅ |

### Mode, centrage, clef, custos

| Paramètre JSON | Rôle (TeX) | Équivalent TexSurge | Statut |
|---|---|---|---|
| `modenumbersystem` | Numérotation des modes | `modeNumberSystem` | ✅ |
| `lyriccentering` | Centrage des paroles | `lyricCentering` | ✅ |
| `clef` | Visibilité de la clef | `clefVisibility` | ✅ |
| `eolcustos` | Custos de fin de ligne | `eolCustos` | ✅ |
| `annotationby` | Position des annotations | — | ❌ LaTeX seul |
| `spacebeforeeolcustos` | Espace avant custos | `gregorio.changeDim('spacebeforeeolcustos')` | ✅ |
| `versicle` | Police des versets | — | ❌ LaTeX seul |
| `lineheightexpansion` | Expansion hauteur de ligne | — | ❌ LaTeX seul |

### Accords

| Paramètre JSON | Rôle (TeX) | Équivalent TexSurge | Statut |
|---|---|---|---|
| `chords` | Afficher les accords | active le style `textStyles.al` complet | ✅ |
| `chords-size` | Taille des accords | `textStyles.al.size` | ✅ |
| `chords-visibility` | Visibilité des accords | retrait des nœuds `.aboveLinesText` du SVG rendu | 🔶 Post-traitement SVG |

### Espacement

| Paramètre JSON | Rôle (TeX) | Équivalent TexSurge | Statut |
|---|---|---|---|
| `baselineskip` | Interligne (pas total) | `spaceBetweenSystems` — corrigé par mesure réelle après 1er layout | 🔶 Mesure approchée |
| `spacelinestext` | Espace portée→paroles | `minSpaceBelowStaff` — corrigé par mesure (avec `spacebeneathtext`) | 🔶 Mesure approchée |
| `spacebeneathtext` | Espace sous portée | idem (sommé à `spacelinestext`) | 🔶 Mesure approchée |
| `maximumspacewithoutdash` | Espace max sans tiret | `maxExtraSpaceInStaffIntervals` | ✅ |
| `interwordspacetext` | Espace entre mots | `interVerbalMultiplier` | ✅ |
| `intersyllablespacenotes` | Espace inter-syllabes | `interSyllabicMultiplier` | ✅ |
| `annotationraise` | Relèvement annotations | `changeDim('annotationraise')` | ✅ |
| `braceshift` | Décalage accolades | `gregorio.changeDim('braceshift')` | ✅ |
| `lastline-justify` | Dernière ligne justifiée | `ctxt.lastLineJustified` (natif TexSurge) | ✅ |

### Paramètres propres au moteur (sans équivalent GregorioTeX)

| Paramètre JSON | Effet TexSurge | Statut |
|---|---|---|
| `space-abovestaff` | `minSpaceAboveStaff` | ✅ TexSurge seul |
| `accidental-space` | `accidentalSpaceMultiplier` | ✅ TexSurge seul |
| `condensing` | `condensingTolerance` | ✅ TexSurge seul |
| `line-breaking` | `lineBreaking` (`greedy`/`optimal`) | ✅ TexSurge seul |
| `min-syllables-lastline` | `minSyllablesLastLine` | ✅ TexSurge seul |
| `min-notes-lastline` | `minNotesLastLine` | ✅ TexSurge seul |
| `ledger-heuristic` | `ledgerLineHeuristic` | ✅ TexSurge seul |
| `inclinatum-leaning` | `inclinatumLeaning` | ✅ TexSurge seul |
| `dropcap-lines` | `dropCapLines` | ✅ TexSurge seul |
| `dropcap-position` | `dropCapPosition` | ✅ TexSurge seul |
| `dropcap-anchor` | `dropCapAnchor` | ✅ TexSurge seul |
| `text-color` | `textColor` | ✅ TexSurge seul |
| `annotation-color` | `textStyles.annotation.color` | ✅ TexSurge seul |
| `rubric-color` | `setRubricColor()` → `rubricColor` | ✅ TexSurge seul |
| `translation-centering` | `translationCentering` | ✅ TexSurge seul |
| `lyric-tie` | `lyricTie` | ✅ TexSurge seul |
| `italic-elision` | `italicMeansElision` | ✅ TexSurge seul |
| `repeat-verse` | `repeatVerseNumbers` | ✅ TexSurge seul |

### Espacement mélismatique (TeX uniquement)

Les 11 clés `SPACE_TWEAKS` (`overhepisema*`, `underhepisema*`,
`hepisemamiddle*`, `vepisema*`, `*punctummora*`) sont des **distances
GregorioTeX nommées** : `applyParams` les passe à
`gregorio.changeDim` en cm avec le facteur `staffsize/16` (comme
`composer.py`). Les 7 shifts d'épisème/ictus sont consommés par le
layout ; les 4 `*punctummora*` sont enregistrés sans site de
consommation JS :

| Paramètres JSON | Équivalent TexSurge | Statut |
|---|---|---|
| `overhepisemahighshift`, `overhepisemalowshift`, `underhepisemalowshift`, `underhepisemahighshift`, `hepisemamiddleshift`, `vepisemalowshift`, `vepisemahighshift` | `changeDim` (positions épisème/ictus) | ✅ ×7 |
| `linepunctummorashift`, `spacepunctummorashift`, `spaceamonepespunctummorashift`, `lineporrectuspunctummorashift` | `changeDim` (distance enregistrée, non consommée) | 🔶 ×4 |

---

## 2. Paramètres TexSurge sans JSON

Propriétés du `ChantContext` non exposées par `Typo.json` :

| Propriété TexSurge | Statut |
|---|---|
| `textStyles.choralSign` / `translation` / `leftRight` / `supertitle` / `title` / `subtitle` | ❌ Non câblé |
| `firstSyllableStyle` (hors `font-family` via `capsfont`) | 🔶 Partiel |
| `minLedgerSeparation` | ❌ |
| `neumeSpaceMultipliers` | ❌ |
| `defaultProtrusionFactor` | ❌ |
| `finalHyphenDemerits` | ❌ |
| `syllableConnector` | ❌ |
| `defaultLanguage` | ❌ |
| `negativeFillColor` / `autoColor` | ❌ (fixes dans `makeContext`) |
| `drawGuides` / `drawDebuggingBounds` / `scaleDefs` / `fontLoadTimeout` | ❌ (debug) |
| `specialCharMap` / `specials` / `markupSymbolDictionary` | ❌ |
| `fontStyleDictionary` (`b`/`i` câblés via `bold`/`italic`) | 🔶 Partiel |
| `nabc*` (lignes/fonts NABC) | ➖ Sans objet (notation NABC inutilisée) |

---

## 3. Synthèse

| Statut | Paramètres JSON (sur 80 + 11 tweaks + `stafflines`) |
|---|---|
| ✅ Appliqué | ~63 |
| 🔶 Partiel | ~14 |
| ❌ Non géré (TeX seul) | ~15 |
| ➖ Sans équivalent | 1 |

**~75 paramètres JSON influencent désormais l'aperçu** — les ~63 ✅
directement, les 🔶 étant des distances enregistrées mais pas encore
consommées par le layout (relevés de lettrine, kerns de moras). Les
~15 restants sont structurellement TeX-only (polices variantes,
`ligatures`, `width`, `annotationby`, `versicle`,
`lineheightexpansion`).
