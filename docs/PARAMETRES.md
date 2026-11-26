# Correspondance paramètres Typo.json ↔ ExSurge

Statuts :
- ✅ **Appliqué** — le paramètre JSON agit réellement sur l'aperçu ExSurge (`applyParams` dans `assets/preview.js`).
- 🔶 **Partiel** — approximation ou branche secondaire seulement.
- ❌ **Non géré** — existe dans `Typo.json` mais sans effet sur l'aperçu (LaTeX uniquement, ou équivalent ExSurge non câblé).
- ➖ **Sans équivalent** — ExSurge ne gère pas ce concept.

---

## 1. Paramètres JSON → ExSurge

### Taille & portée

| Paramètre JSON | Rôle (TeX) | Équivalent ExSurge | Statut |
|---|---|---|---|
| `size` | Taille du texte (pt) | `ctxt.setFont()` → taille de base de tous les `textStyles` | ✅ |
| `staffsize` | Taille de portée | `ctxt.setGlyphScaling()` | ✅ |
| `annotationsize` | Taille annotations | `textStyles.annotation.size` | ✅ |
| `width` | Largeur de page | — (largeur = volet d'aperçu / format d'export) | ❌ LaTeX seul |

### Couleurs

| Paramètre JSON | Rôle (TeX) | Équivalent ExSurge | Statut |
|---|---|---|---|
| `linecolor` | Lignes rouges de la portée | `staffLineColor` + `neumeLineColor` + `dividerLineColor` | ✅ |
| `chords-color` | Couleur des accords | `textStyles.annotation.color` (toutes les annotations, pas seulement les accords) | 🔶 Partiel |
| `initial-color` | Couleur lettrine | `textStyles.dropCap.color` | ✅ |

### Lettrines

| Paramètre JSON | Rôle (TeX) | Équivalent ExSurge | Statut |
|---|---|---|---|
| `initial` | Lettrine initiale | `useDropCap` (3ᵉ arg. de `ChantScore`) | ✅ |
| `initial-font` | Police lettrine | `textStyles.dropCap.font` | ✅ |
| `initial-size` | Taille lettrine | `textStyles.dropCap.size` | ✅ |
| `initial-raise` | Relevé lettrine | `dropCapPosition` / `dropCapAnchor` (non câblés) | ❌ |
| `ornated` | Lettrine ornée | — (spécifique TeX) | ❌ |
| `ornated-font` | Police ornée | `textStyles.dropCap.font` (fallback si `initial-font` absent) | 🔶 Partiel |
| `ornated-size` | Taille ornée | — | ❌ |
| `ornated-raise` | Relevé ornement | — | ❌ |

### Polices & styles de texte

| Paramètre JSON | Rôle (TeX) | Équivalent ExSurge | Statut |
|---|---|---|---|
| `mainfont` | Police des paroles | `ctxt.setFont()` → tous les `textStyles` | ✅ |
| `annotation` | Police annotations | `textStyles.annotation.font` | ✅ |
| `chords-font` | Police des accords | concaténée à `textStyles.annotation.font` | 🔶 Partiel |
| `bold` | Police gras | `fontStyleDictionary['b']` (markup `*`) — non câblé | ❌ |
| `italic` | Police italique | `fontStyleDictionary['i']` (markup `_`) — non câblé | ❌ |
| `bolditalic` | Police gras italique | — | ❌ |
| `capsfont` | Police petites capitales | `markupSymbolDictionary['%']`→`sc` — non câblé | ❌ |
| `rubrics` | Police rubriques | `rubricColor` / style `rubric` — non câblé | ❌ |
| `abovelinestext` | Police texte au-dessus de portée | `textStyles.al` (aboveLinesText) — non câblé | ❌ |
| `abovelinestextraise` | Relevé texte au-dessus | `textStyles.al` position — non câblé | ❌ |
| `ligatures` | Ligatures TeX | — | ➖ Sans équivalent |

### Divers mise en page

| Paramètre JSON | Rôle (TeX) | Équivalent ExSurge | Statut |
|---|---|---|---|
| `annotationraise` | Relevé annotations | `textStyles.annotation.separation` / `padding` | ❌ |
| `braceshift` | Décalage accolades | `braceHeight` / `BracePoint` | ❌ |
| `firstsyllableinitial-capital` | Capitale 1ʳᵉ syllabe | `firstSyllableInitialStyle` — non câblé | ❌ |
| `firstword-smallcaps` | Petites capitales 1ᵉʳ mot | `firstWordStyle` / style `sc` — non câblé | ❌ |
| `lastline-justify` | Justifier dernière ligne | `lineBreaking` / `condensingTolerance` | ❌ |

### Accords

| Paramètre JSON | Rôle (TeX) | Équivalent ExSurge | Statut |
|---|---|---|---|
| `chords` | Afficher les accords | — (ExSurge ne rend pas les accords TeX) | ❌ |
| `chords-size` | Taille accords | — | ❌ |
| `chords-visibility` | Visibilité accords | — | ❌ |

### Espacement

| Paramètre JSON | Rôle (TeX) | Équivalent ExSurge | Statut |
|---|---|---|---|
| `baselineskip` | Interligne portées | `spaceBetweenSystems` | ❌ |
| `spacelinestext` | Espace ligne/texte | `minSpaceAboveStaff` / `minSpaceBelowStaff` | ❌ |
| `spacebeneathtext` | Espace sous texte | `minSpaceBelowStaff` | ❌ |
| `maximumspacewithoutdash` | Esp. max sans tiret | `maxExtraSpaceInStaffIntervals` | ❌ |
| `interwordspacetext` | Espace inter-mots | `interVerbalMultiplier` | ❌ |
| `intersyllablespacenotes` | Espace inter-syllabes | `interSyllabicMultiplier` (défaut 2,5) | ❌ |

### `SPACE_TWEAKS` (hauteurs de notes, spécifiques TeX)

| Paramètre JSON | Équivalent ExSurge | Statut |
|---|---|---|
| `overhepisemahighshift` | — (métriques de glyphes fixes) | ❌ |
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

---

## 2. Paramètres ExSurge sans équivalent JSON (non exposés)

| Paramètre ExSurge | Rôle | Statut |
|---|---|---|
| `textColor` | Couleur de base du texte | Non câblé (fixé `#111` sur le SVG) |
| `rubricColor` | Couleur des rubriques (`*` `+`…) | Non câblé (défaut `#d00`) |
| `negativeFillColor` | Remplissage des notes "négatives" | Non câblé (défaut `#fff`) |
| `autoColor` | Coloration automatique | Non câblé (activé) |
| `staffLineCount` | Nombre de lignes de portée | Non câblé (défaut 4) |
| `clefVisibility` | Affichage des clefs | Non câblé (`visible`) |
| `modeNumberSystem` | Système de numérotation (`roman-majuscule`…) | Non câblé |
| `defaultLanguage` | Langue du texte (`o.latin`…) | Non câblé |
| `lyricCentering` | Centrage des paroles (`vowel`…) | Non câblé |
| `translationCentering` | Centrage des traductions | Non câblé (`left`) |
| `lyricTie` | Liaison des paroles | Non câblé (`space`) |
| `italicMeansElision` | Italique = élision | Non câblé (`true`) |
| `repeatVerseNumbers` | Répéter n° de versets | Non câblé (`true`) |
| `firstWordStyle` / `firstSyllableStyle` / `firstSyllableInitialStyle` | Styles 1ᵉʳ mot / syllabe | Non câblés |
| `dropCapLines` / `dropCapPosition` / `dropCapAnchor` | Géométrie lettrine | Non câblés |
| `defaultProtrusionFactor` | Dépassement du texte | Non câblé (1) |
| `syllableConnector` | Connecteur de syllabes (`-`) | Non câblé |
| `lineBreaking` | Algorithme de coupure (`greedy`…) | Non câblé |
| `eolCustos` | Custos en fin de ligne (`auto`) | Non câblé |
| `condensingTolerance` | Tolérance de condensation | Non câblé (0,3) |
| `minSyllablesLastLine` / `minNotesLastLine` | Minimums dernière ligne | Non câblés (0) |
| `finalHyphenDemerits` | Pénalité tirets finaux | Non câblé (0) |
| `inclinatumLeaning` | Inclinaison des inclinatorum | Non câblé (`true`) |
| `ledgerLineHeuristic` | Lignes de renfort auto | Non câblé (`true`) |
| `minLedgerSeparation` | Séparation lignes de renfort | Non câblé (0) |
| `minSpaceAboveStaff` / `minSpaceBelowStaff` | Marges haut/bas portée | Non câblés (2 / 1) |
| `spaceBetweenSystems` | Espace entre systèmes | Non câblé (1,5) |
| `maxExtraSpaceInStaffIntervals` | Espace max interne portée | Non câblé (0,5) |
| `interSyllabicMultiplier` | Multiplicateur inter-syllabes | Non câblé (2,5) |
| `accidentalSpaceMultiplier` | Multiplicateur altérations | Non câblé (2) |
| `interVerbalMultiplier` | Multiplicateur inter-mots | Non câblé (1) |
| `neumeSpaceMultipliers` | Multiplicateurs par type de neume | Non câblé |
| `drawGuides` / `drawDebuggingBounds` | Guides / boîtes de debug | Non câblés (`false`/`true`) |
| `scaleDefs` | Mise à l'échelle des defs | Non câblé (`true`) |
| `fontLoadTimeout` | Timeout chargement polices | Non câblé (3000 ms) |
| `specialCharMap` / `specials` | Traduction caractères spéciaux | Non câblé |
| `nabc*` (`nabcLines`, `nabcFonts`, `nabcSize`, `nabcAlignment`, `nabcVisibility`) | Notation NABC | Sans objet (non utilisé) |

### `textStyles` — 10 styles, chacun avec `font`, `size`, `color`, `prefix`, `padding`, `separation`

| Style ExSurge | Contenu | Câblé via JSON |
|---|---|---|
| `lyric` | Paroles | `mainfont`, `size` ✅ |
| `annotation` | Annotations `[::]` | `annotation`, `annotationsize`, `chords-font` (≈), `chords-color` (≈) ✅/🔶 |
| `dropCap` | Lettrine | `initial-font`, `initial-size`, `initial-color`, `ornated-font` (≈) ✅/🔶 |
| `al` (aboveLinesText) | Texte au-dessus de portée | — ❌ |
| `choralSign` | Signes de chœur | — ❌ |
| `translation` | Traductions | — ❌ |
| `leftRight` (textLeftRight) | Texte gauche/droite | — ❌ |
| `supertitle` | Sur-titre | — ❌ |
| `title` | Titre | — ❌ |
| `subtitle` | Sous-titre | — ❌ |

---

## 3. Synthèse

| Statut | Nombre (JSON) |
|---|---|
| ✅ Appliqué à l'aperçu | 12 (`size`, `staffsize`, `annotationsize`, `linecolor`, `chords-color`🔶, `initial-color`, `initial`, `initial-font`, `initial-size`, `mainfont`, `annotation`, `chords-font`🔶, `ornated-font`🔶) |
| ❌ Sans effet sur l'aperçu | ~40 (LaTeX uniquement ou équivalent non câblé) |

> **Note** : les écarts sont en partie inhérents — `Typo.json` est un format **gregoriotex/LaTeX**, ExSurge est un moteur de rendu SVG avec son propre modèle. Les `SPACE_TWEAKS` et la plupart des espacements fins n'ont pas d'équivalent : ExSurge utilise ses propres métriques de glyphes.
