<p align="center">
  <img src="assets/img/logo.svg" alt="Logo gabc-tools" width="96">
  <br>
  <strong>gabc-tools — site web</strong>
</p>

Site vitrine et éditeur en ligne pour **gabc-tools**, l'outil de gestion de
fichiers `.gabc` et de création de partitions grégoriennes (Python /
PySide6 / LuaLaTeX côté bureau ; HTML/JS côté web).

## Arborescence

```
├── index.html                  # page de présentation
├── editor.html                 # éditeur de source web
├── docs/                       # documentation technique
│   ├── PARAMETRES.md           # paramètres JSON ↔ ExSurge
│   ├── PARAMETRES-CORRESPONDANCE.md
│   ├── GREGORIOTEX-EXSURGE.md  # référence GregorioTeX ↔ ExSurge
│   └── SYNTHESE-PARAMETRES.md  # synthèse 3 sources
└── assets/
    ├── css/                    # style.css + gabc-themes.css
    ├── js/                     # modules de l'éditeur
    ├── vendor/                 # exsurge.min.js + codemirror/
    ├── img/                    # logos
    └── screenshots/            # captures version bureau
```

## Modules (`assets/js/`)

- `preview.js` — extrait de `preview.html` : `renderGabc`,
  `renderNeumeSvg`, `applyParams`, exports SVG/PNG/JPEG.
- `gabc-mode.js` — coloration syntaxique GABC/TeX (port de
  `views/highlighter.py`).
- `palette-data.js` — table `PALETTE_SECTIONS` et icônes canvas
  (port de `views/source_editor.py`).
- `params-data.js` — schéma `default_param` / `PREVIEW_PARAMS`
  (port de `core/composer.py` et `views/json_params.py`).
- `cleaner.js` — port JS de `core/cleaner.py` (`CleanGABC`).
- `editor.js` — orchestration de l'éditeur (fichiers, aperçu,
  paramètres, export, aide symboles).

Vendor : `assets/vendor/exsurge.min.js` (moteur de rendu SVG des
neumes) et `assets/vendor/codemirror/` (CodeMirror 5, MIT).

## Fonctionnement

100 % statique : aucun backend. L'aperçu du score est rendu côté client
par ExSurge en SVG. Les fichiers s'ouvrent via la File System Access API
(Chrome/Edge) ou `<input type=file>` ; l'enregistrement se fait par
écriture directe (si possible) ou téléchargement. `Typo.json` est lu et
réécrit dans le dossier quand le navigateur le permet.

## Déploiement (GitHub Pages)

Le workflow `.github/workflows/pages.yml` déploie la racine du dépôt :

1. GitHub → **Settings → Pages → Source : GitHub Actions**.
2. Pousser sur `main` : le workflow publie le site automatiquement.

Aucun build n'est nécessaire.
