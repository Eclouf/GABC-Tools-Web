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
│       │   ├── gregobase-meta.json   # index id → version/mode (~21k chants)
│       │   └── gregobase-index.json  # index de recherche (généré, gitignoré)
│       ├── gabc/             # shards .json.gz de ~200 chants (généré, ~5 Mo)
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
    ├── build-gregobase-meta.mjs# régénère gregobase-meta.json (version/mode)
    └── build-gregobase-site.mjs# génère index + shards assets/gabc/*.json.gz
```

## Modules (`site/assets/js/`)

- `preview.js` — `renderGabc`, `applyParams`, exports SVG/PNG/JPEG
  avec pagination multi-pages (`pageTiles`, `buildPagedPageSvg`,
  `rasterizePaged`).
- `editor.js` — orchestration : fichiers, aperçu, paramètres,
  sauvegarde JSON, recherche GregoBase, palette, export.
- `gregobase.js` — recherche GregoBase : d'abord l'index statique
  `assets/data/gregobase-index.json` (~21 000 chants, généré au
  déploiement), sinon le proxy `csv.php` en local ; les métadonnées
  version/mode viennent de `gregobase-meta.json`. Le `.gabc` est lu
  depuis le shard statique `assets/gabc/%04d.json.gz` (gzip, ~200
  chants par fichier — décompressé via `DecompressionStream`,
  contenu identique à `download.php?id=N&format=gabc&elem=1`),
  sinon via le proxy.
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
- **GregoBase** — fonctionne partout : sur GitHub Pages, les données
  statiques générées (`gregobase-index.json` + ~106 shards
  `assets/gabc/*.json.gz`, ~5 Mo) sont servies directement ; en local, `server.mjs` peut aussi
  proxifier `gregobase.selapa.net` (GregoBase n'expose aucun en-tête
  CORS). Le JS essaie le statique d'abord, puis le proxy en repli —
  la recherche fonctionne donc avec ou sans serveur, et avec ou sans
  fichiers générés.

### Données GregoBase (génération)

Le site déployé embarque une copie statique de GregoBase, produite
par `tools/build-gregobase-site.mjs` à partir du dump SQL officiel
(`gregorio-project/GregoBase`, licence CC0) :

```
node tools/build-gregobase-site.mjs <gregobase_online.sql> [txt.php]
```

Elle écrit `site/assets/data/gregobase-index.json` (id, incipit,
usage, version, mode) et `site/assets/gabc/%04d.json.gz` :
~106 shards gzip de 200 chants chacun (~5 Mo au lieu de ~57 Mo en
fichiers unitaires), chacun contenant `{id: texte .gabc}` — sortie
identique à `download.php?…&elem=1`. Ces fichiers sont
**gitignorés** — le workflow Pages les génère à chaque déploiement,
sans alourdir le dépôt.

### Serveur local

```
node server.mjs [port]     # défaut : 8899
```

Sert `site/` (fichiers statiques) **et** proxifie `/api/gregobase/*` vers
`https://gregobase.selapa.net/*` — utile pour tester sans régénérer
les données et pour accéder aux endpoints non couverts par le dump
(`chant`, `tag`, `source`…). Le proxy est restreint à une whitelist
d'endpoints (`csv`, `download`, `chant`, `incipit`, `usage`, `tag`,
`source`, `updates.php`) et le serveur bloque les traversées de
chemin (`..`, liens symboliques) avec `403`.

Sans ce serveur, tout fonctionne quand même (fichiers statiques) ;
sans les fichiers générés non plus, via le proxy.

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
# node tools/build-gregobase-site.mjs dump.sql [txt.php]
#   → index de recherche + shards assets/gabc/*.json.gz (nécessite le dump SQL)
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

Le workflow `.github/workflows/pages.yml` déploie le dossier `site/`
**à la racine du domaine** à chaque push sur `main` :

1. GitHub → **Settings → Pages → Source : GitHub Actions**.
2. Le workflow télécharge le dump SQL officiel de GregoBase
   (`gregorio-project/GregoBase`, CC0) et exécute
   `tools/build-gregobase-site.mjs` → index de recherche + ~106
   shards `.json.gz` de partitions, générés dans `site/` avant l'upload.
3. Pousser sur `main` : le site est publié automatiquement
   (`https://<user>.github.io/GABC-Tools-Web/`).

**La recherche GregoBase fonctionne donc aussi sur GitHub Pages** —
aucun backend requis : les ~21 000 partitions sont servies en fichiers
statiques. Ces fichiers sont gitignorés (~5 Mo compressés) : le
dépôt reste léger et le dump est toujours la version la plus récente.

## Documentation

- `docs/PARAMETRES-DEFAUT.md` — valeurs par défaut de tous les
  paramètres et état effectif au démarrage.
- `docs/PARAMETRES.md` — référence des paramètres JSON et leur
  implémentation TexSurge.
- `docs/PARAMETRES-CORRESPONDANCE.md` — correspondance
  paramètre ↔ commande GregorioTeX.
- `docs/SYNTHESE-PARAMETRES.md` — synthèse des trois sources
  (JSON, TeX, aperçu).
- `docs/GREGORIOTEX-TEXSURGE.md` — référence croisée
  GregorioTeX ↔ TexSurge.
