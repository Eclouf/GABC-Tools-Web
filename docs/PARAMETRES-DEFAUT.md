# Paramètres par défaut et état au démarrage

> Valeurs de `DEFAULT_PARAM` (+ `SPACE_TWEAKS`) dans
> `site/assets/js/params-data.js` — port de `default_param` /
> `space_tweaks` de `core/composer.py` (application bureau).
> **80 clés + 11 réglages d'espacement mélismatique.**

## Paramètres appliqués au démarrage

`effectiveParams()` (`site/assets/js/editor.js`) calcule :

```
DEFAULT_PARAM  ←  paramsCache (Typo.json)  ←  paramOverrides (UI)
```

| Étape | État au démarrage |
|---|---|
| `DEFAULT_PARAM` | Toujours présent — c'est le jeu de défauts ci-dessous |
| `paramsCache` | Vide (`{}`) tant qu'aucun `Typo.json` n'est lu ; rempli par `loadParams()` à l'ouverture d'un `.gabc` (même dossier via File System Access, sinon sélecteur de fichier) |
| `paramOverrides` | Vide (`{}`) ; ne contient que les retouches faites dans le panneau Paramètres **non encore enregistrées** ; vidé après « Enregistrer » (écriture dans `Typo.json`) |

**Donc, au premier lancement sans `Typo.json` : l'aperçu utilise
exactement les défauts du tableau ci-dessous.** Dès qu'un fichier
est ouvert, le `Typo.json` voisin (s'il existe) prime sur les défauts ;
les modifications du panneau priment sur les deux jusqu'à
l'enregistrement.

### Préférences hors partition (localStorage, par navigateur)

Ces réglages ne font **pas** partie de `Typo.json` :

| Clé | Effet | Défaut |
|---|---|---|
| `gabc-editor-theme` | Thème clair/sombre de l'éditeur | thème système / clair |
| `gabc-preview-width` | Mode de largeur de l'aperçu (`auto`…) | `auto` |
| `gabc-draft:<nom>` | Brouillon de la partition ouverte | aucun |

---

## Tableau des défauts par section

### Mise en page

| Paramètre | Défaut |
|---|---|
| `width` | `4.125in` |
| `staffsize` | `16` |
| `baselineskip` | `53pt` |
| `spacelinestext` | `3.48471ex` |
| `spacebeneathtext` | `6pt` |
| `maximumspacewithoutdash` | `0.5pt` |
| `interwordspacetext` | `7pt` |
| `intersyllablespacenotes` | `7pt` |
| `lastline-justify` | non (false) |
| `line-breaking` | `optimal` |
| `condensing` | `0.3` |
| `min-syllables-lastline` | `0` |
| `min-notes-lastline` | `0` |

### Portée & clef

| Paramètre | Défaut |
|---|---|
| `stafflinethickness` | `20` |
| `lineheightexpansion` | `variable` |
| `clef` | `visible` |
| `eolcustos` | `auto` |
| `spacebeforeeolcustos` | `0pt` |
| `ledger-heuristic` | oui (true) |

### Mode & texte

| Paramètre | Défaut |
|---|---|
| `lyriccentering` | `vowel` |
| `modenumbersystem` | `arabic` |
| `annotationby` | `bottomline` |
| `versicle` | `Gregorio` |
| `translation-centering` | `left` |
| `lyric-tie` | `space` |
| `repeat-verse` | oui (true) |

### Texte & polices

| Paramètre | Défaut |
|---|---|
| `size` | `12pt` |
| `ligatures` | `Common, Rare` |
| `mainfont` | `EB Garamond` |
| `bold` | `EB Garamond` |
| `italic` | `EB Garamond` |
| `bolditalic` | `EB Garamond` |
| `capsfont` | `EB Garamond` |
| `rubrics` | `EB Garamond` |
| `annotation` | `EB Garamond` |
| `annotationsize` | `9.5pt` |
| `abovelinestext` | `EB Garamond` |
| `firstsyllableinitial-capital` | non (false) |
| `firstword-smallcaps` | oui (true) |
| `italic-elision` | oui (true) |

### Couleurs

| Paramètre | Défaut |
|---|---|
| `linecolor` | oui (true) |
| `divider-color` | *(vide — automatique)* |
| `chords-color` | `ancientBlue` |
| `initial-color` | `ancientRed` |
| `text-color` | `currentColor` |
| `annotation-color` | *(vide — automatique)* |
| `rubric-color` | *(vide — automatique)* |

### Accords

| Paramètre | Défaut |
|---|---|
| `chords` | oui (true) |
| `chords-font` | `EB Garamond` |
| `chords-size` | `10.5pt` |
| `chords-visibility` | oui (true) |
| `abovelinestextraise` | `0pt` |

### Lettrines

| Paramètre | Défaut |
|---|---|
| `initial` | oui (true) |
| `initial-color` | `ancientRed` |
| `initial-font` | `IM Fell English` |
| `initial-size` | `42pt` |
| `initial-raise` | `0pt` |
| `initialshift` | `6pt` |
| `ornated` | non (false) |
| `ornated-font` | `IM Fell English` |
| `ornated-size` | `52pt` |
| `ornated-raise` | `8.5pt` |
| `ornatedshift` | `-0.35mm` |
| `dropcap-lines` | `1` |
| `dropcap-position` | `lastbaseline` |
| `dropcap-anchor` | `baseline` |

### Espacement

| Paramètre | Défaut |
|---|---|
| `annotationraise` | `-3pt` |
| `braceshift` | `-1pt` |
| `space-abovestaff` | `2` |
| `accidental-space` | `1.5` |

### Espacement mélismatique

| Paramètre | Défaut |
|---|---|
| `overhepisemahighshift` | `0.10066` *(réglage moteur)* |
| `overhepisemalowshift` | `0.02287` *(réglage moteur)* |
| `underhepisemalowshift` | `0.02763` *(réglage moteur)* |
| `underhepisemahighshift` | `0.10981` *(réglage moteur)* |
| `hepisemamiddleshift` | `0.07206` *(réglage moteur)* |
| `vepisemalowshift` | `-0.01262` *(réglage moteur)* |
| `vepisemahighshift` | `0.06634` *(réglage moteur)* |
| `linepunctummorashift` | `-0.06314` *(réglage moteur)* |
| `spacepunctummorashift` | `-0.02013` *(réglage moteur)* |
| `spaceamonepespunctummorashift` | `0.00183` *(réglage moteur)* |
| `lineporrectuspunctummorashift` | `0.04575` *(réglage moteur)* |
| `inclinatum-leaning` | oui (true) |

