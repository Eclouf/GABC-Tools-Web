<p align="center">
  <img src="site/assets/img/logo.svg" alt="Logo gabc-tools" width="96">
  <br>
  <strong>gabc-tools — site web</strong>
</p>

Éditeur de partitions grégoriennes **100 % dans le navigateur** :
écrivez du GABC, prévisualisez le score en SVG grâce à
[TexSurge](https://github.com/msergent/TexSurge), ajustez la mise en
page via un panneau de paramètres JSON, et exportez en SVG, PNG ou
JPEG — y compris en **pages A4/Letter à taille réelle** pour les
partitions longues.

Ce dépôt est le site vitrine web de **gabc-tools**, l'outil de gestion
de fichiers `.gabc` et de création de partitions (Python / PySide6 /
LuaLaTeX côté bureau ; HTML/JS côté web).

## Fonctionnalités

- **Éditeur de source** — CodeMirror 5 avec coloration syntaxique GABC/TeX
  (port de `views/highlighter.py`), palette de symboles (neumes, barres,
  épisses, custodes, mora…) avec aperçu dessiné dans chaque bouton,
  modes d'insertion (brut, parole, groupe complexe, paire).
- **Aperçu temps réel** — rendu SVG par TexSurge, taille réglable,
  styles de base modifiables.
- **Recherche GregoBase** — ~21 000 partitions indexées (incipit,
  office-part, mode, **source/édition** : Solesmes, Dominicain,
  Cistercien…) ; sélection → téléchargement du `.gabc` et ouverture
  directe dans l'éditeur.
- **Paramètres JSON (`Typo.json`)** — panneau complet généré depuis le
  schéma `params-data.js` (mise en page, couleurs, glyphes, lignes de
  paroles…), lecture/écriture dans le dossier de travail, et
  `lastline-justify`, `divider-color`, etc. Certains paramètres sont
  **aperçu seul** (pas d'équivalent GregorioTeX — voir `docs/`).
- **Export** — SVG, PNG ou JPEG. Formats `auto` (taille naturelle) ou
  **A4, A4 paysage, Letter, Letter paysage à taille réelle** : une
  partition trop grande est découpée en **plusieurs pages**
  (`partition-p1.png`, `partition-p2.png`…) au lieu d'être réduite.
- **Outils** — nettoyage GABC (`CleanGABC`), aide contextuelle des
  symboles, FAQ, sauvegarde JSON ciblée (`showSaveFilePicker` quand
  disponible → plus de `Typo (1).json`, `Typo (2).json`…).

## Pages

| Fichier | Rôle |
|---|---|
| `site/index.html` | Page de présentation |
| `site/editor.html` | Éditeur complet (source + aperçu + paramètres) |
| `site/aide.html` | Aide et référence des symboles GABC |
| `site/faq.html` | Foire aux questions |

## Arborescence

```
├── site/                       # ← site web (racine déployée)
│   ├── index.html              # page de présentation
│   ├── editor.html             # éditeur de source web
│   ├── aide.html               # aide symboles
│   ├── faq.html                # FAQ
│   └── assets/
│       ├── css/                # style.css + gabc-themes.css
│       ├── js/                 # modules de l'éditeur
│       ├── data/
│       │   └── gregobase-meta.json  # index id → version/mode (~21k chants)
│       ├── vendor/             # texsurge.min.js + codemirror/
│       ├── img/                # logos
│       └── screenshots/        # captures version bureau
├── server.mjs                  # serveur local + proxy GregoBase
├── .gitignore
├── docs/                       # documentation technique
│   ├── PARAMETRES.md           # paramètres JSON ↔ TexSurge
│   ├── PARAMETRES-CORRESPONDANCE.md
│   ├── GREGORIOTEX-TEXSURGE.md  # référence GregorioTeX ↔ TexSurge
│   └── SYNTHESE-PARAMETRES.md  # synthèse 3 sources
├── tests/
│   ├── smoke.mjs               # test de fumée Node (rendu SVG)
│   └── fixtures/               # exemples de test (test-exemple.gabc, test-Typo.json)
└── tools/
    └── build-gregobase-meta.mjs# régénère site/assets/data/gregobase-meta.json
```

## Modules (`site/assets/js/`)

- `preview.js` — `renderGabc`, `applyParams`, exports SVG/PNG/JPEG
  avec pagination multi-pages (`pageTiles`, `buildPagedPageSvg`,
  `rasterizePaged`).
- `editor.js` — orchestration : fichiers, aperçu, paramètres,
  sauvegarde JSON, recherche GregoBase, palette, export.
- `gregobase.js` — recherche dans l'index GregoBase
  (`csv.php` + `gregobase-meta.json`), récupération du `.gabc` via
  `download.php?id=N&format=gabc&elem=1`.
- `gabc-mode.js` — coloration syntaxique GABC/TeX.
- `palette-data.js` — `PALETTE_SECTIONS` et icônes canvas.
- `params-data.js` — schéma `default_param`, `PREVIEW_PARAMS`,
  `PARAM_SECTIONS`.
- `cleaner.js` — port JS de `core/cleaner.py` (`CleanGABC`).

Vendor : `site/assets/vendor/texsurge.min.js` (moteur de rendu SVG des
neumes, ex-ExSurge) et `site/assets/vendor/codemirror/` (CodeMirror 5, MIT).

## Fonctionnement

Quasi statique : **aucun backend applicatif**. Le score est rendu côté
client par TexSurge en SVG ; les paramètres sont appliqués au contexte
de rendu (`ChantContext`) avant la pagination.

- **Fichiers** — ouverture via la File System Access API
  (Chrome/Edge : dossier entier, réécriture directe) ou
  `<input type=file>` ; sinon enregistrement par téléchargement.
- **`Typo.json`** — lu depuis le dossier quand le navigateur le permet ;
  sinon `showSaveFilePicker` mémorise l'emplacement choisi et les
  enregistrements suivants écrasent le même fichier.
- **GregoBase** — nécessite le proxy de `server.mjs` (voir ci-dessous) ;
  l'index (`csv.php`, ~800 Ko) est téléchargé une fois puis mis en
  cache, les métadonnées (version/mode) viennent du JSON statique
  `site/assets/data/gregobase-meta.json` (fonctionne même sans proxy).

### Serveur local

```
node server.mjs [port]     # défaut : 8899
```

Sert `site/` (fichiers statiques) **et** proxifie `/api/gregobase/*` vers
`https://gregobase.selapa.net/*` — nécessaire car GregoBase n'expose
aucun en-tête CORS. Le proxy est restreint à une whitelist
d'endpoints (`csv`, `download`, `chant`, `incipit`, `usage`, `tag`,
`source`, `updates.php`) et le serveur bloque les traversées de
chemin (`..`, liens symboliques) avec `403`.

Sans ce serveur, tout fonctionne **sauf** la recherche GregoBase
(erreur CORS explicite — notamment sur GitHub Pages, où le site
reste pleinement utilisable sinon).

## Navigateurs

- **Recommandé : Chrome / Edge** — File System Access API complète
  (dossier, `showSaveFilePicker`, réécriture directe).
- **Firefox** — l'éditeur fonctionne, mais des soucis d'affichage ont
  été observés (icônes de la palette, export canvas). Préférez un
  autre navigateur pour un usage intensif.
- Après chaque mise à jour des assets (`?v=N` dans les HTML), faites
  **Ctrl+F5** pour vider le cache.

## Développement

```
node server.mjs            # serveur de dev sur :8899
node tests/smoke.mjs       # test de fumée : rendu SVG via TexSurge
node tools/build-gregobase-meta.mjs   # régénère l'index des versions
```

Les assets versionnés (`?v=N`) doivent être bumpés à chaque
modification de `site/assets/js/*.js`, `site/assets/css/*.css` et
`site/assets/vendor/texsurge.min.js` — penser à mettre à jour `site/editor.html`
**et** `site/aide.html`.

Le moteur TexSurge vit dans un dépôt séparé ; après l'avoir modifié
(`npm run build`), copier `dist/texsurge.min.js` vers
`site/assets/vendor/` et régénérer les snapshots (`vitest run -u`).

## Sécurité

Audit réalisé : pas de secrets dans le dépôt ; les paroles GABC sont
échappées dans le SVG ; pas d'`eval`/`innerHTML` sur données
utilisateur ; le serveur local est en HTTP localhost uniquement
(le HTTPS est assuré par GitHub Pages en production).

## Déploiement (GitHub Pages)

Le site vit dans `site/` : avec **Settings → Pages → Source :
GitHub Actions** ou « Deploy from a branch », les pages sont alors
servies sous `/<site>/…` (ex. `/GABC-Tools-Web/site/editor.html`).

Pour servir `site/` **à la racine** du domaine Pages, ajouter un
workflow `.github/workflows/pages.yml` qui déploie le dossier
`site/` (upload-pages-artifact avec `path: site`).

Aucun build n'est nécessaire. **Limite** : pas de proxy possible en
statique pur → la recherche GregoBase y est indisponible (le reste
de l'éditeur fonctionne normalement).

## Documentation

- `docs/PARAMETRES.md` — référence des paramètres JSON et leur
  implémentation TexSurge.
- `docs/PARAMETRES-CORRESPONDANCE.md` — correspondance
  paramètre ↔ commande GregorioTeX.
- `docs/SYNTHESE-PARAMETRES.md` — synthèse des trois sources
  (JSON, TeX, aperçu).
- `docs/GREGORIOTEX-TEXSURGE.md` — référence croisée
  GregorioTeX ↔ TexSurge.
