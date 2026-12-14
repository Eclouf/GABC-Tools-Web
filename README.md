<p align="center">
  <img src="site/assets/img/logo.svg" alt="gabc-tools logo" width="96">
  <br>
  <strong>gabc-tools — website</strong>
</p>

A **100% in-browser** Gregorian chant score editor: write GABC, preview
the score as SVG thanks to
[TexSurge](https://github.com/Eclouf/TexSurge), tune the layout via a
JSON parameters panel, and export to SVG, PNG or JPEG — including
**real-size A4/Letter pages** for long scores.

This repository is the showcase website of **gabc-tools**, the `.gabc`
file manager and score creation tool (Python / PySide6 / LuaLaTeX on
desktop; HTML/JS on the web).

## Features

- **Source editor** — CodeMirror 5 with GABC/TeX syntax highlighting
  (port of `views/highlighter.py`), symbol palette (neumes, bars,
  episema, custodes, mora…) with icons rendered in each button,
  insertion modes (raw, syllable, complex group, pair).
- **Live preview** — SVG rendering by TexSurge, adjustable size,
  editable base styles.
- **GregoBase search** — ~21,000 indexed scores (incipit, office
  part, mode, **source/edition**: Solesmes, Dominican, Cistercian…);
  pick one → the `.gabc` downloads and opens directly in the editor.
- **JSON parameters (`Typo.json`)** — full panel generated from the
  `params-data.js` schema (layout, colors, glyphs, lyrics…), kept in the
  browser (localStorage), with import/export of a `Typo.json`, including `lastline-justify`,
  `divider-color`, etc. Some parameters are **preview only** (no
  GregorioTeX equivalent — see `docs/`).
- **Export** — SVG, PNG or JPEG. `auto` format (natural size) or
  **real-size A4, landscape A4, Letter, landscape Letter**: an
  oversized score is split into **several pages**
  (`score-p1.png`, `score-p2.png`…) instead of being shrunk.
- **Tools** — GABC cleanup (`CleanGABC`), contextual symbol help, FAQ,
  targeted JSON save (`showSaveFilePicker` when available → no more
  `Typo (1).json`, `Typo (2).json`…).

## Pages

| File | Role |
|---|---|
| `site/index.html` | Landing page |
| `site/editor.html` | Full editor (source + preview + parameters) |
| `site/aide.html` | GABC symbol reference |
| `site/faq.html` | Frequently asked questions |

## Layout

```
├── site/                       # ← website (deployed root)
│   ├── index.html              # landing page
│   ├── editor.html             # web source editor
│   ├── aide.html               # symbol reference
│   ├── faq.html                # FAQ
│   ├── 404.html                # « page not found » (GitHub Pages and server.mjs)
│   └── assets/
│       ├── css/                # style.css + gabc-themes.css
│       ├── js/                 # editor modules
│       ├── i18n/               # interface dictionaries (en.js…)
│       ├── data/
│       │   ├── gregobase-meta.json   # id → version/mode, versioned; only for the
│       │   │                         #   local csv.php fallback (the index has them)
│       │   └── gregobase-index.json  # search index (generated, gitignored)
│       ├── gabc/               # ~200-score .json.gz shards (generated, ~5.2 MB)
│       ├── vendor/             # texsurge.min.js + codemirror/
│       └── img/                # logos, icons, editor screenshot
├── server.mjs                  # local server + GregoBase proxy
├── .gitignore
├── docs/                       # technical documentation
│   ├── PARAMETRES-DEFAUT.md    # default parameter values & startup state
│   ├── PARAMETRES.md           # JSON parameters ↔ TexSurge
│   ├── PARAMETRES-CORRESPONDANCE.md
│   ├── GREGORIOTEX-TEXSURGE.md # GregorioTeX ↔ TexSurge reference
│   └── SYNTHESE-PARAMETRES.md  # three-source synthesis
├── package.json                # npm test / npm start (no dependencies)
├── tests/
│   ├── *.test.mjs              # unit tests (node --test): cleaner, params,
│   │                           #   preview, GregoBase, i18n, known bugs
│   ├── helpers.mjs             # loads site scripts in a vm, golden files
│   ├── smoke.mjs               # Node smoke test (SVG rendering)
│   ├── golden/cleaner/         # reference outputs of the web cleaner
│   └── fixtures/               # test samples; gabc/ and desktop-golden/
│                               #   are copied from gabc-tools
└── tools/
    ├── build-gregobase-meta.mjs  # regenerates gregobase-meta.json (version/mode)
    ├── build-gregobase-site.mjs  # generates index + assets/gabc/*.json.gz shards
    └── gregobase-sql.mjs         # SQL dump parser (used by the build)
```

## Modules (`site/assets/js/`)

- `preview.js` — `renderGabc`, `applyParams`, SVG/PNG/JPEG export
  (`exportScore`): A4/Letter pages composed at the page width and cut
  between systems (`pageSlices`), score alone (`buildPageSvg`), canvas
  size limits (`canvasFit`), web fonts embedded for PNG/JPEG.
- `gabc-mode.js` — CodeMirror modes for GABC and TeX (no regex
  lookbehind, for Safari before 16.4).
- `editor.js` — orchestration: files, preview, parameters, JSON save,
  GregoBase search, palette, export.
- `gregobase.js` — GregoBase search: first the static index
  `assets/data/gregobase-index.json` (~21,000 scores, generated at
  deploy time), then the `csv.php` proxy locally (version/mode metadata
  then comes from `gregobase-meta.json`). The `.gabc` is read from the
  static shard `assets/gabc/%04d.json.gz` (gzip, ~200 scores per file —
  decompressed via `DecompressionStream`, or a built-in JS inflate on browsers without it; content identical to
  `download.php?id=N&format=gabc&elem=1`), or via the proxy.
- `palette-data.js` — `PALETTE_SECTIONS`, canvas icons and `iconJob`
  (icon rules shared by the palette, the help window and `aide.html`).
- `params-data.js` — `default_param` schema, `PREVIEW_PARAMS`,
  `PARAM_SECTIONS`.
- `cleaner.js` — JS port of `core/cleaner.py` (`CleanGABC`). The
  æ/œ ligatures are optional (Parameters panel, "Nettoyage" section,
  off by default; a browser setting, not saved in `Typo.json`).
- `gabc-header.js` — port of `core/gabc_header.py` and
  `core/header_templates.py`: header parsing (unknown fields kept),
  line-by-line edits, Classique template, rules (language,
  mode-differentia, annotation), grouped form (`resolveWithForm`),
  user templates in `localStorage` (`saveStore` / `loadStore`).
- `i18n.js` — interface languages (`GABCI18n`). Loaded first in
  `<head>`; picks the language (`?lang=xx`, then the saved choice, then
  the browser language, otherwise English), loads the dictionary, and
  `GABCI18n.apply()` translates the page before the other scripts run.
  Adds the FR / EN selector to the page header.
- `textfile.js` — port of `core/textfile.py`: UTF-8, falling back to
  Windows-1252; BOM and CRLF are kept on save.

Vendor: `site/assets/vendor/texsurge.min.js` (neume SVG rendering
engine, ex-ExSurge) and `site/assets/vendor/codemirror/` (CodeMirror 5,
MIT).

## Languages

French is the source language: the French texts of the pages and
scripts are the keys of the dictionaries in `site/assets/i18n/`
(`en.js` for English). In HTML, plain texts and the `title`,
`placeholder`, `aria-label` and `alt` attributes are matched as is;
an element with inline markup carries `data-i18n="id"` and its English
HTML is stored under that id. In scripts, user-visible strings go
through `tr('Texte {nom}', { nom: x })`. A missing key stays in French.

To add a language: copy `en.js` to `<code>.js`, translate the values
(keep the `{placeholders}`), and add `[code, name]` to `LANGS` in
`i18n.js`. `npm test` checks that every `tr('…')` key, every
`data-i18n` id and every palette/parameter label has a translation in
each dictionary.

## How it works

Nearly static: **no application backend**. The score is rendered
client-side by TexSurge into SVG; parameters are applied to the render
context (`ChantContext`) before pagination.

- **Files** — opened via the File System Access API
  (Chrome/Edge: direct rewriting of the opened file) or
  `<input type=file>`; otherwise saved via download.
- **Preview settings** — stored in the browser (`gabc-preview-params`);
  the JSON… dialog imports a `Typo.json` (replacing them) or exports
  one (`showSaveFilePicker` or download). No folder is read or written:
  folder handling stays a desktop feature.
- **GregoBase** — works everywhere: on GitHub Pages, the generated
  static data (`gregobase-index.json` + ~106 `assets/gabc/*.json.gz`
  shards, ~5.2 MB) is served directly; locally, `server.mjs` can also
  proxy `gregobase.selapa.net` (GregoBase sends no CORS headers). The
  JS tries static first, then the proxy as a fallback — search works
  with or without a server, and with or without generated files.
- **Header templates** — same feature as the desktop app
  (`docs/en-tetes.md` in gabc-tools). **En-tête…** shows the document's
  header fields (an edit rewrites only that line; Ctrl+Z undoes it) and
  applies a template; **Modèles…** creates, edits, imports and exports
  templates. They are stored in the browser (`localStorage` key
  `gabc-header-templates`, previous value kept as
  `gabc-header-templates.bak`) in the desktop's `header-templates.json`
  format, version 1: a template exported from either side can be
  imported into the other. Missing values are asked in one form;
  **Nettoyer** uses the template chosen in **En-tête…** (automatic by
  default, from the office-part). **Nouveau**
  starts from the default template.

### GregoBase data (generation)

The deployed site embeds a static copy of GregoBase, produced by
`tools/build-gregobase-site.mjs` from the public SQL dump that
GregoBase writes every night (CC0 license; chants under copyright are
left out), plus `include/txt.php` from `gregorio-project/GregoBase`:

```
curl -fsSL https://gregobase.selapa.net/downloads/gregobase.sql.gz | gunzip > tools/.cache/gregobase.sql
node tools/build-gregobase-site.mjs tools/.cache/gregobase.sql [txt.php]
```

`gregobase_online.sql` left the GregoBase repository on 2026-12-12.

It writes `site/assets/data/gregobase-index.json` (id, incipit,
usage, version, mode) and `site/assets/gabc/%04d.json.gz`:
~106 gzip shards of 200 scores each (~5.2 MB instead of ~57 MB as
individual files), each containing `{id: .gabc text}` — output
identical to `download.php?…&elem=1`. These files are
**gitignored** — the Pages workflow generates them at every deploy,
without bloating the repository.

### Local server

```
node server.mjs [port]     # default: 8899
```

Serves `site/` (static files) **and** proxies `/api/gregobase/*` to
`https://gregobase.selapa.net/*` — useful for testing without
regenerating the data and for endpoints not covered by the dump
(`chant`, `tag`, `source`…). The proxy is restricted to a whitelist
of endpoints (`csv`, `download`, `chant`, `incipit`, `usage`, `tag`,
`source`, `updates.php`) and the server blocks path traversal
(`..`, symlinks) with `403`. It listens on `127.0.0.1` (environment
variable `HOST` to change it), stops waiting for GregoBase after 20 s,
rewrites GregoBase redirects (`Location`) to the proxy, and answers
unknown paths with `site/404.html`.

Without this server, everything still works (static files); without
the generated files either, via the proxy.

## Browsers

- **Recommended: Chrome / Edge** — full File System Access API
  (`showSaveFilePicker`, direct rewriting). Ctrl/Cmd+S saves,
  Ctrl/Cmd+O opens.
- **Firefox / Safari** — "limited mode" (shown in the status bar):
  files are opened through `<input type=file>` and saved by download,
  so the Save button reads "Télécharger". Display issues have been
  observed in Firefox (palette icons, canvas export).
- **Phones and tablets** — below 900 px the editor shows one panel at
  a time (Code / Aperçu / Symboles tabs); below 600 px the secondary
  actions move to the "⋯" menu.
- After each asset update (`?v=N` in the HTML files), press
  **Ctrl+F5** to clear the cache.

## Development

```
node server.mjs            # dev server on :8899 (or npm start)
npm test                   # unit tests (node --test) + smoke test
node tools/build-gregobase-meta.mjs   # regenerates the version index
# node tools/build-gregobase-site.mjs dump.sql [txt.php]
#   → search index + assets/gabc/*.json.gz shards (needs the SQL dump)
```

Tests need Node 22 or later and no dependencies. CI runs them on every
branch and pull request, and before each GitHub Pages deployment
(`.github/workflows/tests.yml`, called by `pages.yml`).

- **Golden files** (`tests/golden/`) freeze the current output of the
  cleaner. After an intended change, regenerate them with
  `GABC_UPDATE_GOLDEN=1 npm test` (PowerShell:
  `$env:GABC_UPDATE_GOLDEN=1; npm test`) and review `git diff tests/golden/`.
- **Desktop comparison**: the whole file produced by the web cleaner
  (header included, ligatures on) must match the desktop references
  (`tests/fixtures/desktop-golden/`, copied from gabc-tools). `\*`
  (desktop) and `*` (web) are treated as equal. Intended differences
  are listed in `KNOWN_DIVERGENCES` (`tests/cleaner.test.mjs`).
- **Known bugs** (`tests/known-bugs.test.mjs`) describe the expected
  behaviour and pass while the bug exists. When a fix makes one fail
  with "bug … corrigé", turn `knownBug()` into `test()`.
- The GregoBase build fails if the dump yields fewer than
  `GREGOBASE_MIN_CHANTS` chants (15000 by default) or if more than 5 %
  of them have no `.gabc`.

Versioned assets (`?v=N`) must be bumped on every change to
`site/assets/js/*.js`, `site/assets/css/*.css` and
`site/assets/vendor/texsurge.min.js` — remember to update
`site/editor.html` **and** `site/aide.html`.

The TexSurge engine lives in a separate repository; after modifying
it (`npm run build`), copy `dist/texsurge.min.js` to
`site/assets/vendor/` and regenerate the snapshots (`vitest run -u`).

## Security

- No secrets in the repository, no `eval`.
- `innerHTML` is only given fixed strings, the SVG built by TexSurge
  (lyrics and annotations are escaped when the SVG is generated) and
  the font list (escaped first). Text from files, GregoBase, `Typo.json`
  or header templates is inserted with `textContent` and DOM nodes.
- Your data stays in the browser: files are read and written locally;
  drafts, header templates and display preferences are kept in
  `localStorage`.
- The local server listens on `127.0.0.1` only (set `HOST=0.0.0.0` to
  test from another device on purpose). Its GregoBase proxy sends no
  CORS header (the editor is same-origin), only relays whitelisted
  read-only pages, and gives up after 20 s. In production, GitHub Pages
  serves the static site over HTTPS; there is no proxy.

## Deployment (GitHub Pages)

The `.github/workflows/pages.yml` workflow deploys the `site/`
folder **at the domain root** on every push to `main`:

1. GitHub → **Settings → Pages → Source: GitHub Actions**.
2. The workflow downloads the official GregoBase SQL dump
   (`gregorio-project/GregoBase`, CC0) and runs
   `tools/build-gregobase-site.mjs` → search index + ~106 `.json.gz`
   score shards, generated into `site/` before upload.
3. Push to `main`: the site is published automatically
   (`https://<user>.github.io/GABC-Tools-Web/`).

**GregoBase search therefore also works on GitHub Pages** — no
backend required: the ~21,000 scores are served as static files.
These files are gitignored (~5.2 MB compressed): the repository stays
light and the dump is always the most recent version.

## Documentation

- `docs/PARAMETRES-DEFAUT.md` — default values of every parameter
  and effective state at startup.
- `docs/PARAMETRES.md` — JSON parameters reference and their
  TexSurge implementation.
- `docs/PARAMETRES-CORRESPONDANCE.md` — parameter ↔ GregorioTeX
  command correspondence.
- `docs/SYNTHESE-PARAMETRES.md` — synthesis of the three sources
  (JSON, TeX, preview).
- `docs/GREGORIOTEX-TEXSURGE.md` — cross-reference
  GregorioTeX ↔ TexSurge.
