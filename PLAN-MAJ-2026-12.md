# GABC-Tools-Web: audit and update plan (December 2026)

- **Date**: 12 December 2026
- **Audited commit**: `1456094` (`main` branch, clean tree). The last commit dates from 5 December 2026.
- **Desktop reference**: `gabc-tools` at `d3e3489`. It includes audit lots 0 to 5, the header templates (steps A to E) and the palette changes.
- **Method**: three parallel reviews, all read-only.
  1. Gap with the desktop app.
  2. Bugs, logic and security.
  3. Interface and mobile.
- **Checks by running the code**:
  - Headless Edge, 4 pages at 390, 768 and 1440 px, then the editor with its panels open.
  - The JS cleaner on the desktop `tests/golden/cleaner` references.
  - The XSS tests and the SVG attribute stripping, in Node.
  - `node tests/smoke.mjs`, which passes.

Certainty: **C** = confirmed, **P** = probable, **V** = to be checked. Size: **S** < ½ day, **M** ≈ 1 to 2 days, **L** > 2 days.

---

## 1. Summary

**What works.**
- Rendering is protected against concurrent calls: serialization, queue and `__renderSeq`.
- GABC lyrics and GregoBase results are escaped.
- Leaving with unsaved changes asks for confirmation (`guardDirty`, `beforeunload`).
- The local server is protected against path traversal.
- Typo.json (flat or grouped) is read the same way by the web and desktop apps.
- The desktop bug C1 (rule applied to the first 2 occurrences only) does not exist on the web side.

**Main risks.**
1. **The default export format ("Score seul", score only) loses part of the drawing**: bars, episemas, neume strokes, small capitals. It is the same bug as the one fixed in desktop lot 5, noted "to port to the web side" in `CORRECTIONS.md`.
2. **Parameters can be lost or overwritten**:
   - after a save, they go back to their old values;
   - changes carry over from one folder to another;
   - the site can write into any JSON file;
   - a malformed Typo.json is replaced by the default values;
   - a draft can apply to a file from another folder.
3. **XSS hole**: a crafted Typo.json runs JavaScript, through a font or color value.
4. **The editor cannot be used on mobile**: with the preview and the palette open, the code area is **0 px** wide at 390 px. On top of that: iOS automatic zoom, `100vh` and touch targets that are too small.
5. **The web app is behind the desktop app**:
   - TexSurge differs: dimensions are rendered about 15% too large;
   - the cleaner lacks the E4 fix, cancelling and header preservation;
   - header templates are missing;
   - the parameter bugs E5 and M2 are still there.

---

## 2. Decisions to take before coding

| # | Question | Context | Recommendation |
|---|---|---|---|
| D1 | Should the cleaner ignore case? | The web uses `'gim'` and the desktop moved to `MULTILINE` only. Effect: `ALLELUIA` is handled differently ([cleaner.js:101-105](site/assets/js/cleaner.js#L101-L105)). | Do as the desktop (`'gm'`), and check against the references. |
| D2 | `*(;)` or `\*(;)`? | Python writes `\*` (reference `in--exsultet…:17`) and JS writes `*` ([cleaner.js:32](site/assets/js/cleaner.js#L32)). | Decide in GABC, then align **both** repositories. |
| D3 | Ligatures `ae→æ` / `oe→œ` | They apply everywhere: "Raphael" becomes "Raphæl" and "poeta" becomes "pœta" ([cleaner.js:58](site/assets/js/cleaner.js#L58)). | Make them optional or limit them to a word list, **on both sides**. |
| D4 | Mobile layout of the editor | A single breakpoint (900 px), and the `.mobile-open` class is not used. | Below 900 px, a Code / Preview / Symbols tab bar, with one panel visible at a time. |
| D5 | Header templates on the web | It is the largest feature to port (≈ 620 lines of pure Python logic). | Port the core first (header parsing + Classic template), the interface later. |
| D6 | Offline mode (PWA) | Handy for a writing tool, but adds maintenance (cache versions). | Do it last, if wanted. |

### Decisions taken (13 December 2026)

| # | Decision |
|---|---|
| D1 | **Yes**: do as the desktop, with the `'gm'` flags (case is no longer ignored). |
| D2 | **Keep as is**: `\*` in Python and `*` in JS. The difference is intended, because TeX and JS do not work the same way. The comparison tests take it into account. |
| D3 | **Make optional**: an option turns on the `ae→æ` / `oe→œ` ligatures, off by default. |
| D4 | **Yes**: a real mobile layout. Constraint: **everything must be readable** on a phone, otherwise the tool is unusable. |
| D5 | **Core first** (header parsing + Classic template). The template interface comes later. |
| D6 | **Later.** |

---

## 3. Plan by lots

Each lot is one commit, or one PR, and is tested on its own. The order follows the desktop one: first a safety net of tests, then the serious bugs, then the rest.

### Lot 0: safety net (tests and CI), about 1 day

> **Done on 13/12/2026** (branch `lot0-tests`). `npm test` runs 52 Node tests and the smoke test.
> - **Cleaner references**: `tests/golden/cleaner/`.
> - **Comparison with the desktop**: `tests/fixtures/desktop-golden/`. Only alleluia still differs, because of D1.
> - **11 known bugs reproduced** (`tests/known-bugs.test.mjs`): 1.1, 1.3, 2.6 (×2), 2.10 (D1, D3), 2.11, 2.12, 2.13 and 2.14.
> - **CI**: `tests.yml`, called by `pages.yml` before deployment, with Node 24.
> - **GregoBase build**: safeguard on the number of chants; the SQL parser moved to `tools/gregobase-sql.mjs`. The regenerated index is byte-for-byte identical.

| Task | Where | Size |
|---|---|---|
| Run the desktop `tests/golden/cleaner` references on `cleaner.js`, with fixtures copied into `tests/fixtures/cleaner/` | `tests/` | S |
| Add Node unit tests for `flattenParams`/`orderedParams`, `pageTiles` and the GregoBase CSV/SQL parser | `tests/` | M |
| In `pages.yml`: run the tests before deployment, pin the Node version, and fail the build if the number of chants is abnormal (empty dump) | [.github/workflows/pages.yml](.github/workflows/pages.yml), [tools/build-gregobase-site.mjs](tools/build-gregobase-site.mjs) | S |
| Remove the unused `garbageOk` variable from `smoke.mjs` | [tests/smoke.mjs](tests/smoke.mjs) | S |

### Lot 1: critical bugs and quick catch-up with the desktop, about 1 day

> **Done on 13/12/2026** (branch `lot0-tests`). All 6 items are fixed.
> - 1.1 and 1.3 moved from `known-bugs.test.mjs` to regression tests in `preview.test.mjs`.
> - Checked in headless Edge, with no JavaScript errors:
>   - the "Score seul" export keeps every dimension of the `<rect>` elements;
>   - a crafted font or color no longer runs;
>   - the `gabc-preview-width` (px) and `gabc-preview-width-mode` keys are separate.
> - 1.4 (parameters after saving) is not covered by an automated test, because it needs the DOM and the File System Access API. To be checked by hand in Chrome or Edge.

| # | Task | Where | Cert. | Size |
|---|---|---|---|---|
| 1.1 | **"Score seul" export**: remove `width`/`height`/`style` from the root element **only**, as the paged path already does (see `buildAutoSvg` on the desktop, `preview.html:1121`) | [preview.js:1210](site/assets/js/preview.js#L1210) | C | S |
| 1.2 | **Update TexSurge**: copy `gabc-tools/src/gabc_tools/assets/texsurge.min.js`, identical to the `TexSurge/dist` build of 6/12 (fix 33606bf). The desktop converts TeX lengths with the exsurge staff interval (308,352 sp), the web with the GregorioTeX one (267,750 sp): about 15% too large | `site/assets/vendor/texsurge.min.js` | C | S |
| 1.3 | **XSS**: only accept simple font names (`/^[\w \-]+$/`) and strict colors (hex, rgb, known names). Replace the `innerHTML` of `e.stack` with `textContent` | [preview.js:72](site/assets/js/preview.js#L72), [preview.js:313-335](site/assets/js/preview.js#L313-L335), [preview.js:1070](site/assets/js/preview.js#L1070) | C | S |
| 1.4 | **Parameters go back to their old values after a save**: run `Object.assign(state.paramsCache, data)` before clearing `paramOverrides`, then refresh the preview | [editor.js:533-556](site/assets/js/editor.js#L533-L556) | C | S |
| 1.5 | **localStorage key `gabc-preview-width` used for two settings**: rename one of them (for example `gabc-preview-pane-px`) | [editor.js:238](site/assets/js/editor.js#L238), [editor.js:262](site/assets/js/editor.js#L262), [preview.js:951-958](site/assets/js/preview.js#L951-L958) | C | S |
| 1.6 | **Broken LICENSE link** (404 on Pages): point to the file on GitHub | [index.html:227](site/index.html#L227) | C | S |

### Lot 2: data integrity (parameters, drafts, cleaner, encoding), about 3 days

> **Done on 13/12/2026** (branch `lot0-tests`). `npm test` runs 80 tests and the smoke test.
> - New modules:
>   - `gabc-header.js` ports `gabc_header.py` and `header_templates.py`: header parsing, Classic template, rules. It is the base for lot 6.
>   - `textfile.js` ports `textfile.py`.
> - The cleaner now produces the same complete file as the desktop, header included, for 5 of the 6 reference files. Only `kyriale.gabc` differs, because of fix 2.14 (see section 4).
> - 2.4: numbers written as strings (`"17"`) follow the convention of the desktop schema. This was not a defect. Only the checkbox detection was fixed: it now follows the schema.
> - "Ouvrir…" (Open) on a file outside the current folder now leaves that folder, so parameters are not written in the wrong place.
> - Checked in headless Edge: the editor loads with no JavaScript errors, the æ/œ option works and cancelling leaves the text unchanged.
> - To check by hand in Chrome or Edge, as these items need the File System Access API:
>   - saving Typo.json and the `.bak` copy (2.1, 2.2, 2.5);
>   - changing folder with unsaved parameters (2.3);
>   - drafts (2.8, 2.9);
>   - rewriting a CRLF, BOM or Windows-1252 file (2.15).

**Parameters / Typo.json**

| # | Task | Where | Cert. | Size |
|---|---|---|---|---|
| 2.1 | **Stop writing into any `.json` file**: only write into a `*Typo*.json` file, otherwise create `Typo.json`, as the desktop does (fix M2 in `params.py:271-280`) | [editor.js:458-459](site/assets/js/editor.js#L458-L459), [editor.js:500-503](site/assets/js/editor.js#L500-L503) | C | S |
| 2.2 | **Unreadable JSON**: refuse to write and show a message, instead of writing `DEFAULT_PARAM` over it. Optionally create a `.bak` copy (desktop fix E5) | [editor.js:539-549](site/assets/js/editor.js#L539-L549) | C | S |
| 2.3 | **Reset the state when the context changes**: clear `paramOverrides`, `dirHandle` and `dirFiles` in `loadParams`, on JSON import, in `openFileHandle` and in `openFileObject`. Ask for confirmation if changed parameters were not saved | [editor.js:474](site/assets/js/editor.js#L474), [editor.js:1305](site/assets/js/editor.js#L1305) | C | M |
| 2.4 | **Types**: infer a field's type from the schema, not from its value. Fixes numbers written as strings (`"17"`) and `0`/`1` values turned into checkboxes (`min-syllables-lastline`, `dropcap-lines`…) | [editor.js:636](site/assets/js/editor.js#L636) (`isBoolValue`) | C | S |
| 2.5 | **Only write the changed keys** into a new Typo.json. Otherwise the default web fonts (EB Garamond…) are written into the file and the desktop PDF build may fail (fontspec) | [editor.js:548](site/assets/js/editor.js#L548), [params-data.js:52-86](site/assets/js/params-data.js#L52-L86) | V | S |
| 2.6 | **`flattenParams`**: ignore `_…` keys (such as `_comment`) and give priority to top-level keys. Port the version from the desktop `preview.html:81-100` | [params-data.js:388-412](site/assets/js/params-data.js#L388-L412) | C | S |
| 2.7 | `beforeunload` must also take changed, unsaved parameters into account | [editor.js:1789](site/assets/js/editor.js#L1789) | C | S |

**Drafts**

| # | Task | Where | Cert. | Size |
|---|---|---|---|---|
| 2.8 | **Draft key = folder + name**, not the name alone. "Ignorer" (Ignore) deletes the draft. Purge old drafts and report quota errors | [editor.js:108](site/assets/js/editor.js#L108), [editor.js:832](site/assets/js/editor.js#L832) | C | S |
| 2.9 | Compare draft and disk after converting `\r\n` to `\n`, so a CRLF file does not look like a draft | [editor.js:129](site/assets/js/editor.js#L129) | C | S |

**Cleaner**

| # | Task | Where | Cert. | Size |
|---|---|---|---|---|
| 2.10 | D1: switch to `'gm'`. D3: add an option for the ligatures (off by default), shown in the interface and remembered. D2: no change | [cleaner.js](site/assets/js/cleaner.js) | C | S |
| 2.11 | **E4 `mode-differentia`**: keep the existing value and only ask for it when it is empty (`_rule_differentia` on the desktop) | [cleaner.js:168-179](site/assets/js/cleaner.js#L168-L179) | C | S |
| 2.12 | **Cancelling**: `ask()` returns `null` and the cleaning stops without `setValue` (equivalent of `CleanCancelled` on the desktop) | [editor.js:801-810](site/assets/js/editor.js#L801-L810), [editor.js:1221](site/assets/js/editor.js#L1221) | C | S |
| 2.13 | **Keep unknown headers**: `transcriber`, `occasion`, `user-notes`, `%` comments and the 2nd annotation. Port `gabc_header.py` (`parse_header`, `split_gabc`) and the Classic template. It is also the base for lot 6 | [cleaner.js:214-224](site/assets/js/cleaner.js#L214-L224) | C | M |
| 2.14 | Line breaks after `(;)`: do not rely on the first occurrence. The defect also exists on the desktop: fix both | [cleaner.js:230-247](site/assets/js/cleaner.js#L230-L247) | C | S |

**Encoding**

| # | Task | Where | Cert. | Size |
|---|---|---|---|---|
| 2.15 | Port `core/textfile.py`: `TextDecoder('utf-8', {fatal:true})`, `windows-1252` fallback with a warning, BOM and CRLF kept on write. About 8,400 GregoBase chants use CRLF | file reading and writing in `editor.js` | C | S |

### Lot 3: mobile and interface, about 3 to 4 days

> **Done on 13/12/2026** (branch `lot0-tests`). All 21 items are handled.
> - Below 900 px, the Code / Preview / Symbols tabs show one panel at a time. The palette opens as a drawer under the editor, so the text stays visible while inserting. Below 600 px, the "⋯" menu holds Folder, Clean, æ/œ, Style and JSON.
> - Three choices made along the way:
>   - 3.10: "Ouvrir…" on a `.json` file asks for confirmation before importing the parameters. The JSON dialog also has an "Import a file…" button.
>   - 3.8: in Chrome and Edge, "Enregistrer" (Save) on a file outside a folder (new, GregoBase) now opens the save dialog instead of downloading. Later saves go to the same file.
>   - 3.5: on touch screens, the color swatches are also 44 px and wrap under their field.
> - The home page follows the structure asked for in 3.20: what the site does, no PDF, a browser table and a screenshot of the editor (`assets/img/editeur.png`). The PDF pipeline diagram moved to the desktop section.
> - Checked in headless Edge, at 390 px (simulated touch) and 1440 px, on the 4 pages, with no JavaScript errors:
>   - no horizontal scrolling, a single `<h1>` per page and a correct `aria-current`;
>   - no touch target under 44 px in the editor, and no font under 16 px in the fields;
>   - Escape closes the dialog and gives the focus back to the original button;
>   - the preview handle can be moved with the keyboard;
>   - the GregoBase search exposes the combobox pattern.
> - To check by hand:
>   - on a real iPhone and a real Android phone: the virtual keyboard (`visualViewport`), zoom on focus and the hidden "Dossier…" (Folder) button;
>   - in Firefox: limited mode, "Télécharger" (Download) and the `webkitdirectory` fallback with subfolders;
>   - in Chrome or Edge: Ctrl+S and Ctrl+O.

**Layout (checked on screenshots)**

| # | Task | Where | Cert. | Size |
|---|---|---|---|---|
| 3.1 | **Panels on mobile (D4)**: replace the inline `style.display` with classes. Below 900 px, a Code / Preview / Symbols tab bar shows one panel at a time, finally using `.mobile-open` | [editor.js:205](site/assets/js/editor.js#L205), [editor.js:1777-1782](site/assets/js/editor.js#L1777-L1782), [style.css:466-475](site/assets/css/style.css#L466-L475) | C | M |
| 3.2 | **Compact toolbar** below 600 px: "⋯" menu for Clean, Style, JSON and Folder. Closable beta banner (remembered). Header subtitle hidden | [editor.html:13-56](site/editor.html#L13-L56), [style.css:156-171](site/assets/css/style.css#L156-L171) | C | M |
| 3.3 | `height: 100dvh` (with `100vh` as fallback), and `visualViewport` to adapt to the virtual keyboard | [style.css:131](site/assets/css/style.css#L131) | P | S |
| 3.4 | **iOS automatic zoom**: under `@media (pointer: coarse)`, set `input`, `select`, `textarea` and `.CodeMirror` to 16 px | [style.css:75](site/assets/css/style.css#L75), [style.css:175](site/assets/css/style.css#L175), [style.css:237](site/assets/css/style.css#L237), [style.css:300](site/assets/css/style.css#L300) | C | S |
| 3.5 | **Touch targets** of at least 44 px: 33 elements measured below that (`nav-prev`/`next` 30×26, ✕ 23×23, swatches 18×18…) | `style.css` | C | S |
| 3.6 | Resize handle: switch to Pointer Events (`setPointerCapture`, `touch-action: none`) and make it keyboard accessible (`role="separator"`) | [editor.js:242](site/assets/js/editor.js#L242) | C | S |
| 3.7 | GregoBase results: width `min(92vw, 420px)` below 600 px. Palette as a 44 px grid in a drawer | [style.css:179](site/assets/css/style.css#L179) | C | S |

**Interface logic and user feedback**

| # | Task | Where | Cert. | Size |
|---|---|---|---|---|
| 3.8 | **Browsers without File System Access** (iOS, Firefox, Safari): hide "Dossier…" when it cannot work, rename "Enregistrer" to "Télécharger", and show "Mode limité" (limited mode) | [editor.js:1293](site/assets/js/editor.js#L1293), [editor.js:1340-1360](site/assets/js/editor.js#L1340-L1360), [editor.js:1688-1700](site/assets/js/editor.js#L1688-L1700) | C | S |
| 3.9 | File fallback: allow `.json`, handle `webkitdirectory` subfolders, and call `click()` before any `await` (otherwise the browser blocks the picker) | [editor.js:1324-1380](site/assets/js/editor.js#L1324-L1380) | C | S |
| 3.10 | A single entry point for JSON (no silent import through "Ouvrir…"). Show the active Typo.json in the status bar | [editor.js:1293-1315](site/assets/js/editor.js#L1293-L1315) | C | S |
| 3.11 | Disable `nav-files` when no folder is open | [editor.js:1433-1439](site/assets/js/editor.js#L1433-L1439) | C | S |
| 3.12 | **Ctrl/Cmd+S** and **Ctrl/Cmd+O** shortcuts (CodeMirror `extraKeys` and a global `keydown`) | `editor.js` | C | S |
| 3.13 | Temporary messages (toasts) and `aria-live="polite"` on `#status-msg`. Do not show "Enregistré" (Saved) when it is a download | [style.css:310](site/assets/css/style.css#L310) | C | S |
| 3.14 | Empty state: open the preview by default above 1200 px, with an example and a short "Open / Search / Type" message | `editor.js` | C | S |
| 3.15 | Remember in localStorage whether the palette and the preview are open, and the export format | `editor.js` | C | S |

**Accessibility and consistency**

| # | Task | Where | Cert. | Size |
|---|---|---|---|---|
| 3.16 | Dialogs: use `<dialog>` with `showModal()`, to get Escape, the focus trap and focus return to the original button. Limit `pre-wrap` to `#prompt-body` (large gaps in the help) | [editor.html:107-138](site/editor.html#L107-L138), [style.css:123](site/assets/css/style.css#L123) | C | M |
| 3.17 | A clearly visible `:focus-visible`. `aria-label` on ✕, `<`, `>`, the swatches and the palette. ARIA combobox pattern for the GregoBase search | [style.css:81](site/assets/css/style.css#L81), [editor.html:21-83](site/editor.html#L21-L83) | C | S/M |
| 3.18 | A real `<h1>` on the editor, help and FAQ pages. Contrast of `#chant .hint` (#999 on white, i.e. 2.8:1). Visible scrollbars under `(hover: none)` | [style.css:18-36](site/assets/css/style.css#L18-L36) | C | S |
| 3.19 | **Shared header** for the 4 pages, with `aria-current`. Home page navigation visible on load (today it only appears after scrolling 120 px) | [index.html:13](site/index.html#L13), [style.css:430](site/assets/css/style.css#L430) | C | M |
| 3.20 | Home page: first present what the site does (no PDF on the web side), state browser support (`queryLocalFonts` only works in Chrome/Edge) and add a screenshot of the web editor | [index.html](site/index.html) | C | S |
| 3.21 | Missing accents ("Parametres importes", "Enregistrement annule", "Ecraser") and the "a a m" typo | [editor.js:489](site/assets/js/editor.js#L489), [editor.js:1310](site/assets/js/editor.js#L1310), [editor.js:1644](site/assets/js/editor.js#L1644), [editor.js:1655](site/assets/js/editor.js#L1655), [editor.html:64](site/editor.html#L64) | C | S |

### Lot 4: export and rendering, about 3 days

> **Done on 13/12/2026** (branch `lot0-tests`). `npm test` runs 90 tests and the smoke test.
> - 4.1: the export renders the current text off screen (`exportScore`), even when the preview is closed. Each host has its own render sequence: an export no longer cancels the preview, and the preview no longer cancels an export.
> - 4.2: page formats are laid out at the usable width (698 px in A4 portrait), or at the JSON width if it is smaller in "Fixe" (fixed) mode. Pages break in the middle of the space between two systems (`pageSlices`) and the score is aligned to the top of the page. **To port to the desktop** (section 4).
> - 4.3: the Google fonts in use (latin and latin-ext subsets) are embedded as data URIs in the SVG before conversion to PNG/JPEG. Offline, the export goes on with the fallback font.
> - 4.4: the image is scaled down automatically beyond 32,767 px per side or 16.7 Mpx of area, and the final message says so.
> - 4.5: file names come from `name:`, otherwise from the file name, plus `-p1`, `-p2`… for several pages.
> - Checked in headless Edge, preview closed, on an Exsultet repeated 8 times, with no JavaScript errors:
>   - the A4 SVG and PNG give 2 pages each, broken between two staves;
>   - the lyrics are in EB Garamond in the PNG;
>   - the "Score seul" PNG and JPEG each give one file;
>   - the preview still works after the export.

| # | Task | Where | Cert. | Size |
|---|---|---|---|---|
| 4.1 | **The export must use the current text**: off-screen rendering from `cm.getValue()`. Today the export reuses the displayed SVG, which can be the previous file's if the preview is closed or during the 400 ms delay | [editor.js:186](site/assets/js/editor.js#L186), `doExport` | C | M |
| 4.2 | **A4/Letter pagination**: lay out again at the usable page width (698 px in A4 portrait) and break between two systems (`score.lines[i].bounds`), not every 1027 px. The desktop has the same limit: port the fix there afterwards | [preview.js:1254](site/assets/js/preview.js#L1254) (`pageTiles`) | C | L |
| 4.3 | Embedded fonts (`@font-face` as data URIs) in the SVG exported to PNG/JPEG, so the default font applies | [preview.js:1382](site/assets/js/preview.js#L1382) | P | M |
| 4.4 | Canvas size limit: scale down automatically (32,767 px, 16.7 Mpx on iOS), or suggest the A4 format | [preview.js:1376](site/assets/js/preview.js#L1376) | P | S |
| 4.5 | Exported file names: use `currentStem()`, which exists but is never called, instead of "score" | [editor.js:1734-1745](site/assets/js/editor.js#L1734-L1745) | C | S |

### Lot 5: GregoBase, about 1.5 days

> **Done on 13/12/2026** (branch `lot0-tests`). `npm test` runs 97 tests and the smoke test.
> - 5.1: instead of fflate, a gzip decompressor written in `gregobase.js` (~150 lines, no dependency). It is tested against zlib on every level and block type, and on the real shards. It is only used when `DecompressionStream` is missing.
> - 5.2: a failed shard promise is removed from the cache.
> - 5.3: only chants that have a `.gabc` are indexed. The safeguard now compares the chants written with the total in the dump.
> - 5.4: normalized strings are computed once when the index loads. Typing "a" now takes 65 ms, against 430 ms before. `gregobase-meta.json` is only used for the `csv.php` fallback: it can no longer overwrite the static index data.
> - 5.5: the "Insérer au curseur" (insert at cursor) checkbox is at the bottom of the results; Shift+Enter and Shift+click do the same. As on the desktop, only the body is inserted when the document already has a `%%`.
> - Checked in headless Edge, with `DecompressionStream` removed, with no JavaScript errors:
>   - a score opens without going through the proxy;
>   - after a first network error, the shard loads again;
>   - inserting at the cursor leaves a single `%%` and a single `name:`;
>   - Enter still opens the score as a new document.

| # | Task | Where | Cert. | Size |
|---|---|---|---|---|
| 5.1 | Gzip decompression in JavaScript (fflate, ≈ 8 KB) when `DecompressionStream` is missing, instead of the `/api/gregobase` proxy, which does not exist on Pages | [gregobase.js](site/assets/js/gregobase.js) | C | S |
| 5.2 | `shardCache`: remove a rejected promise from the cache, otherwise a single network error blocks the shard | [gregobase.js:226](site/assets/js/gregobase.js#L226) | C | S |
| 5.3 | Do not index the 26 chants without GABC (`index.push` comes before the check) | [tools/build-gregobase-site.mjs](tools/build-gregobase-site.mjs) | C | S |
| 5.4 | Performance: precompute the normalized strings (today 430 ms per keystroke for "a"). Stop loading `gregobase-meta.json` when the static index is available: it is older and overwrites the data | [gregobase.js](site/assets/js/gregobase.js) | C | S |
| 5.5 | *(Optional)* "Insert the body at the cursor", as on the desktop (commit 9f31338) | [editor.js:1580-1596](site/assets/js/editor.js#L1580-L1596) | C | S |

### Lot 6: header templates (port of the desktop feature), about 4 to 5 days

> **Done on 14/12/2026** (branch `lot0-tests`). `npm test` runs 109 tests and the smoke test.
> - 6.1: the core was ported in lot 2. Added: line-by-line editing (`withValue`, `withField`, `without`) and JSON export of the templates.
> - 6.2: `saveStore` copies the previous value into `gabc-header-templates.bak` and refuses to overwrite unreadable templates without confirmation. The sample JSON in `docs/en-tetes.md` reads back identically.
> - 6.3: `resolveWithForm`, as on the desktop. A second form only appears for questions that depend on an answer. The site does not clean a whole folder at once, so the template was asked at the first "Nettoyer" (Clean) in a folder, then kept for all its files until the folder changed (replaced after lot 7, see below).
> - 6.4: "Nouveau" (New) and the blank page start from the default template.
> - 6.5: the header panel is a dialog ("En-tête…"), also readable on mobile. The "Modèles…" (Templates) dialog follows the Headers tab of the desktop Settings: list, fields, office-part, preview, import and export. Fields become cards on small screens.
> - 6.6: `<clear>` button added.

Start after 2.13. Desktop references: `docs/en-tetes.md`, `core/header_templates.py`, `core/gabc_header.py`, `views/header_form.py` and `views/settings_dialog.py`.

| # | Task | Size |
|---|---|---|
| 6.1 | Port `header_templates.py` to JavaScript (fields to keep, ask, force or compute, variables `{fichier}`, `{date}`, `{annee}`, `{clé}`, at most 2 annotations) and the template choice (forced, by `office-part`, otherwise the default) | M |
| 6.2 | Store the templates in localStorage (`gabc-header-templates`, same version 1 JSON as the desktop). File import and export to exchange with the desktop | S |
| 6.3 | Grouped form (one dialog for all missing values), with a single choice per folder | M |
| 6.4 | "Nouveau" from the default template, instead of the fixed `NEW_GABC_TEMPLATE` ([editor.js:15](site/assets/js/editor.js#L15)) | S |
| 6.5 | Header panel in the editor, and a template settings page | L |
| 6.6 | `<clear>` button in the palette, after `<v>` (commit d3e3489) ([palette-data.js:117-128](site/assets/js/palette-data.js#L117-L128)) | S |

### Lot 7: finishing touches, server, documentation, about 1.5 days

> **Done on 14/12/2026** (branch `lot0-tests`), except 7.5. `npm test` runs 116 tests and the smoke test.
> - 7.1: `server.mjs` listens on `127.0.0.1` (`HOST` variable to change it), gives up on GregoBase after 20 s, rewrites GregoBase `Location` headers to the proxy, no longer sends `Access-Control-Allow-Origin: *` and serves `404.html`.
> - 7.2: the "fixed format" branch of `buildPageSvg` is removed (page formats go through `buildPagedSvgs`). `rasterize`, `state.paramsLoaded` and `dirFilesJson` no longer existed. The three copies of the icon rules are replaced by `GABCPalette.iconJob`.
> - 7.3: lookbehind replaced by a captured group. A test compares the bar highlighting with the old expression on every sample score.
> - 7.4: `meta description` on the editor, Open Graph, `theme-color`, PNG favicon and `apple-touch-icon` (180 px, no transparency) on every page, `404.html` page (correct links at any depth on GitHub Pages).
> - 7.5: postponed (decision D6).
> - 7.6: README corrected (security, server, shard size, modules). The unused `screenshots/` folder is removed. `gregobase-meta.json` stays versioned: it is used by the `csv.php` fallback of the local server.

| # | Task | Where | Size |
|---|---|---|---|
| 7.1 | `server.mjs`: listen on `127.0.0.1` only (today on every interface, with an `ACAO: *` proxy), add a timeout towards the upstream and pass the `Location` header on | [server.mjs](server.mjs) | S |
| 7.2 | Remove dead code: fixed-format `buildPageSvg`, `rasterize` with `fmt.w`, `state.paramsLoaded`, `dirFilesJson`. Merge the three copies of `helpJobFor`/`iconJobFor` (`editor.js` and `aide.html`) | `editor.js`, `preview.js`, `aide.html` | S |
| 7.3 | `gabc-mode.js:67`: remove the lookbehind, which breaks highlighting on Safari < 16.4 | [gabc-mode.js:67](site/assets/js/gabc-mode.js#L67) | S |
| 7.4 | SEO and sharing: `meta description` on every page, Open Graph, `theme-color`, PNG favicon and `apple-touch-icon`, `404.html` page | `site/*.html` | S |
| 7.5 | *(Depending on D6)* PWA: manifest and a service worker that caches the interface (TexSurge, CodeMirror, GregoBase index) | `site/` | M |
| 7.6 | README: fix the Security section (`innerHTML` and network listening), the shard size (≈ 5.2 MB), the unused screenshots (`screenshots/`, 245 KB) and the `gregobase-meta.json` versioned twice | [README.md](README.md) | S |

### After lot 7: simplification and visual touch-ups

> **Done on 14/12/2026**, at the user's request, before going live.
> - Folder handling is removed: no "Dossier…" button, no `<` list `>` navigation, no `Typo.json` read or written next to the scores. It stays a desktop feature. This replaces the folder part of 2.3, 2.8 (draft key: the name alone), 3.9 and 3.11, as well as the "single choice per folder" of 6.3.
> - Preview settings are stored in the browser (`gabc-preview-params`) as soon as they change. "JSON…" edits them, imports or exports a `Typo.json`, or resets them to the defaults.
> - "Nettoyer" uses the template chosen in "En-tête…" (automatic by default).
> - The æ/œ ligature option moves to the Parameters panel ("Nettoyage" section). It is a browser setting, not saved in `Typo.json`.
> - Division bars stay black by default: `linecolor` now only colors the staff lines and neume lines, and `divider-color` is the only setting that colors the bars.
> - The colored edge stripes are replaced: tinted messages with ✓ or ⚠, a tinted "Ce que le site ne fait pas" (what the site does not do) box, active page link with a background only, a shadow on the palette drawer, pressed buttons (Preview, Symbols, Parameters) with a subtle tint.
> - The editor header is laid out like the other pages (links on the right).
> - Palette: new "Espacement" (spacing) section where the `f g`, `f/g` and `f//g` buttons insert only the separator at the cursor, whatever the notes. Grouping button names are corrected, and the punctum mora icon is no longer stretched.
> - GregoBase data: `gregobase_online.sql` left the GregoBase repository on 12/12/2026, which broke the deployment (404). `pages.yml` now downloads the public dump that GregoBase writes every night (`https://gregobase.selapa.net/downloads/gregobase.sql.gz`, chants under copyright left out). Built locally from it: 20,843 chants in 106 shards (4.9 MB).

---

## 4. Items to port to the desktop afterwards

The web audit found defects that also exist in `gabc-tools`:
- line breaks after `(;)` decided from the first occurrence (2.14). Fixed on the web side. On the desktop, `kyriale.gabc` also keeps an empty line after the last `(::)`;
- export pagination that cuts through a staff (4.2). Fixed on the web side: layout at the usable width, then breaks between two systems (`pageSlices` in `preview.js`);
- decisions D2 (`\*`) and D3 (ligatures), to apply the same way on both sides;
- `tools/build-gregobase-meta.mjs`, which only exists on the web side;
- the palette (14/12/2026, web side): new "Espacement" section where the `f g`, `f/g` and `f//g` buttons insert only the separator at the cursor, whatever the notes (instead of the fixed groups `f gh`, `f/gh`, `f//gh` named "liaison"). The Grouping section names are also clarified, and the punctum mora icon is no longer stretched.

The removal of `gregobase_online.sql` from the GregoBase repository does not affect the desktop app, which does not use it.

## 5. Overall estimate

| Lot | Duration | Main gain |
|---|---|---|
| 0 Tests and CI | ~1 day | Avoid regressions |
| 1 Critical | ~1 day | Correct exports, XSS closed, rendering identical to the desktop |
| 2 Integrity | ~3 days | No more lost parameters or scores |
| 3 Mobile and interface | ~3-4 days | Editor usable on phones and tablets |
| 4 Export | ~3 days | Clean A4 pages, faithful fonts |
| 5 GregoBase | ~1.5 days | Reliable in every browser, smooth search |
| 6 Header templates | ~4-5 days | Same feature as on the desktop |
| 7 Finishing touches | ~1.5 days | Local security, SEO, offline |

**Total: about 18 to 20 days.** Lots 0 and 1 (≈ 2 days) already fix the most visible defects.
