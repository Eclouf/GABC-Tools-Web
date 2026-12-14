/* Éditeur web gabc-tools — orchestration UI.
 * Reproduit SourceEditorDialog : palette symboles, editeur CodeMirror
 * colore, apercu TexSurge en direct, panneau parametres (JSON Typo),
 * nettoyage GABC, aide symboles, import/export de fichiers.
 */
(function () {
  'use strict';

  // Traduction (assets/js/i18n.js) ; sans lui (tests Node), texte source.
  function tr(s, v) {
    if (window.GABCI18n) return window.GABCI18n.t(s, v);
    return v ? s.replace(/\{(\w+)\}/g, function (a, k) { return k in v ? v[k] : a; }) : s;
  }

  var P = window.GABCParams;
  var Pal = window.GABCPalette;
  var Prev = window.GABCPreview;
  var Cleaner = window.GABCCleaner;
  var GB = window.GABCGregobase;
  var TF = window.GABCTextFile;

  var NEW_GABC_TEMPLATE = "name: ;\ndate: ;\n\nbook: ;\nlanguage: Latin;\n\noffice-part: ;\nannotation:;\nannotation:;\nmode:;\nmode-differentia:;\ncommentary: ;\n\n%%\n";

  var THEMES = {
    'gabc-classic': 'Classique',
    'gabc-vscodedark': 'VS Code Dark+',
    'gabc-monokai': 'Monokai',
    'gabc-solarized': 'Solarized Dark'
  };
  var DEFAULT_THEME = 'gabc-classic';

  /* ================= Etat ================= */

  var state = {
    fileName: null,          // nom affiche / sert au draft
    fileHandle: null,        // FileSystemFileHandle (écriture possible)
    params: {},              // reglages de l'apercu (memorises dans le navigateur)
    paramsComment: null,     // _comment du Typo.json importe, garde a l'export
    fileFormat: null,        // format lu (BOM, CRLF, encodage) : textfile.js
    dirty: false,
    suppressChange: false
  };

  /* ================= Elements ================= */

  var $ = function (id) { return document.getElementById(id); };
  var editorHost = $('editor-host');
  var chantHost = $('chant');
  var paletteEl = $('palette');
  var previewPane = $('preview-pane');
  var paramsPane = $('params-pane');
  var statusMsg = $('status-msg');
  var statusFile = $('status-file');
  var statusMod = $('status-mod');

  /* ================= CodeMirror ================= */

  var cm = CodeMirror(editorHost, {
    value: NEW_GABC_TEMPLATE,
    mode: 'gabc',
    theme: DEFAULT_THEME,
    lineWrapping: true,
    lineNumbers: false,
    indentUnit: 2,
    viewportMargin: 20
  });

  function setModeFor(name) {
    var suffix = (name || '').toLowerCase().split('.').pop();
    cm.setOption('mode', suffix === 'tex' ? 'tex' : 'gabc');
  }

  function setTheme(themeKey) {
    cm.setOption('theme', themeKey);
    try { localStorage.setItem('gabc-editor-theme', themeKey); } catch (e) {}
  }

  var savedTheme = null;
  try { savedTheme = localStorage.getItem('gabc-editor-theme'); } catch (e) {}
  if (savedTheme && THEMES[savedTheme]) {
    $('style-select').value = savedTheme;
    setTheme(savedTheme);
  }
  $('style-select').addEventListener('change', function () {
    setTheme(this.value);
  });

  /* ================= Statut / dirty ================= */

  // kind ('ok', 'error', 'info') : le message s'affiche aussi en toast
  // (la barre de statut est peu visible, surtout sur mobile). La barre
  // a aria-live : le toast est masque aux lecteurs d'ecran (pas de
  // double annonce).
  var toastHost = $('toast-host');
  function toast(msg, kind) {
    if (!toastHost) return;
    var t = document.createElement('div');
    t.className = 'toast ' + (kind || '');
    t.textContent = msg;
    toastHost.appendChild(t);
    while (toastHost.children.length > 3) toastHost.removeChild(toastHost.firstChild);
    setTimeout(function () {
      t.classList.add('out');
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 350);
    }, kind === 'error' ? 6000 : 3500);
  }

  function setStatus(msg, kind) {
    statusMsg.textContent = msg;
    statusMsg.title = msg;
    if (kind) toast(msg, kind);
  }

  // Sans File System Access ni fichier ouvert en ecriture, « Enregistrer »
  // telecharge : le bouton le dit.
  function saveDownloads() {
    return !state.fileHandle && !window.showSaveFilePicker;
  }

  function refreshStatus() {
    statusFile.textContent = state.fileName ? state.fileName : 'nouveau.gabc';
    statusMod.textContent = state.dirty ? tr('● modifié') : '';
    $('btn-clean').disabled =
      !cm.getValue().includes('%%') ||
      ((state.fileName || '').toLowerCase().endsWith('.tex'));
    var dl = saveDownloads();
    var save = $('btn-save');
    save.textContent = dl ? tr('Télécharger') : tr('Enregistrer');
    save.title = dl
      ? tr('Télécharger le fichier : ce navigateur ne peut pas écrire sur le disque (Ctrl+S)')
      : tr('Enregistrer le fichier (Ctrl+S)');
  }

  // Reglages de l'apercu, affiches dans la barre de statut.
  function refreshParamsStatus() {
    var el = $('status-params');
    if (!el) return;
    var custom = Object.keys(state.params).length > 0;
    el.textContent = custom ? tr('Paramètres : personnalisés') : tr('Paramètres : par défaut');
    el.title = custom
      ? tr('Réglages de l\'aperçu mémorisés dans ce navigateur (« JSON… » pour exporter un Typo.json)')
      : tr('Valeurs par défaut du site');
  }

  cm.on('change', function () {
    if (state.suppressChange) return;
    state.dirty = true;
    refreshStatus();
    schedulePreview();
    saveDraft();
  });
  cm.on('cursorActivity', function () { updateNeumeInput(); });

  /* ================= Brouillon localStorage ================= */

  // Cle : nom de fichier. Un index (cle -> date) permet de purger
  // les vieux brouillons : le stockage du navigateur est limite.
  var DRAFT_PREFIX = 'gabc-draft:';
  var DRAFT_INDEX = 'gabc-draft-index';
  var DRAFT_MAX = 30;                       // brouillons gardes au plus
  var DRAFT_MAX_AGE = 30 * 24 * 3600 * 1000; // 30 jours
  var draftTimer = null;

  function draftKey(name) {
    return DRAFT_PREFIX + (name || state.fileName || 'nouveau.gabc');
  }

  function readDraftIndex() {
    try { return JSON.parse(localStorage.getItem(DRAFT_INDEX)) || {}; }
    catch (e) { return {}; }
  }

  function writeDraftIndex(index) {
    // Purge : plus vieux que DRAFT_MAX_AGE, et au-dela de DRAFT_MAX.
    var now = Date.now();
    var keys = Object.keys(index).sort(function (a, b) { return index[b] - index[a]; });
    keys.forEach(function (k, i) {
      if (i >= DRAFT_MAX || now - index[k] > DRAFT_MAX_AGE) {
        try { localStorage.removeItem(k); } catch (e) {}
        delete index[k];
      }
    });
    try { localStorage.setItem(DRAFT_INDEX, JSON.stringify(index)); } catch (e) {}
  }

  function saveDraft() {
    clearTimeout(draftTimer);
    var key = draftKey();
    draftTimer = setTimeout(function () {
      // Fichier change entre-temps : ce texte n'est plus celui de `key`.
      if (draftKey() !== key) return;
      try {
        localStorage.setItem(key, cm.getValue());
      } catch (e) {
        setStatus(tr('Brouillon non sauvegardé : stockage du navigateur plein.'));
        return;
      }
      var index = readDraftIndex();
      index[key] = Date.now();
      writeDraftIndex(index);
    }, 600);
  }
  function loadDraft(name) {
    try { return localStorage.getItem(draftKey(name)); } catch (e) { return null; }
  }
  function clearDraft(name) {
    var key = draftKey(name);
    try { localStorage.removeItem(key); } catch (e) {}
    var index = readDraftIndex();
    if (index[key]) { delete index[key]; writeDraftIndex(index); }
  }

  // Proposition de restaurer un brouillon local plus recent que le
  // contenu disque. Retourne true si le brouillon a ete restaure.
  async function proposeDraft(name, diskText) {
    var draft = loadDraft(name);
    var lf = function (s) { return String(s).replace(/\r\n?/g, '\n'); };
    if (draft == null) return false;
    if (lf(draft) === lf(diskText)) { clearDraft(name); return false; }
    var r = await showModal({
      title: tr('Brouillon local'),
      body: tr('Une version non enregistrée de « {name} » existe dans ce navigateur. La restaurer ?',
        { name: name }),
      buttons: [
        { label: tr('Fichier disque'), cls: '', value: 'disk' },
        { label: tr('Brouillon'), cls: 'primary', value: 'draft' }
      ]
    });
    if (r === 'disk') clearDraft(name); // choix explicite : brouillon oublie
    if (r !== 'draft') return false;
    state.suppressChange = true;
    cm.setValue(draft);
    state.suppressChange = false;
    state.dirty = true;
    refreshStatus();
    schedulePreview();
    return true;
  }

  /* ================= Apercu TexSurge ================= */

  var liveTimer = null;
  var previewOpen = false;

  function effectiveParams() {
    // flattenParams : un JSON « range » par sections (objets
    // imbriques) ou non formate est aplati en cles plates — les
    // anciennes cles et les nouvelles cohabitent sans perte.
    var values = P.flattenParams(Object.assign({}, P.DEFAULT_PARAM, state.params));
    // Normalise les booleens saisis en chaines (meme regle que le
    // compositeur Python) pour que l'apercu les interprete bien.
    //Uniquement pour les cles dont le defaut est booleen : les
    // chaines "0"/"1" des parametres numeriques (reglages moteur, stafflines…)
    // ne doivent PAS etre converties, sinon esNum/parseFloat les
    // ignoreraient. Les cles inconnues du schema gardent leur type.
    Object.keys(values).forEach(function (k) {
      var v = values[k];
      var isBoolKey = P.DEFAULT_PARAM[k] !== undefined &&
        typeof P.DEFAULT_PARAM[k] === 'boolean';
      if (isBoolKey && typeof v === 'string' && P.isBoolValue(v) &&
          (v.trim().toLowerCase() === 'true' || v.trim().toLowerCase() === 'false' ||
           v.trim() === '1' || v.trim() === '0' ||
           ['yes','no','on','off'].indexOf(v.trim().toLowerCase()) >= 0)) {
        values[k] = ['true','1','yes','on'].indexOf(v.trim().toLowerCase()) >= 0;
      }
    });
    return values;
  }

  function schedulePreview() {
    clearTimeout(liveTimer);
    liveTimer = setTimeout(pushPreview, 400);
  }

  // Exemple court insere depuis l'etat vide de l'apercu.
  var EXAMPLE_BODY = '(c4) Ky(f)ri(gh)e(h) e(h)lé(gf)i(g)son.(f) (::)\n';

  // Partition sans notes (nouveau fichier) : au lieu d'un apercu vide,
  // dire comment commencer.
  function showEmptyState() {
    chantHost.innerHTML = '';
    var box = document.createElement('div');
    box.className = 'hint empty-state';
    var p1 = document.createElement('p');
    var strong = document.createElement('strong');
    strong.textContent = tr('Aucune note pour l\'instant.');
    p1.appendChild(strong);
    var p2 = document.createElement('p');
    p2.innerHTML = tr('<b>Ouvrez</b> un fichier (Ouvrir…), <b>cherchez</b> une partition dans GregoBase, ou <b>tapez</b> du GABC après <code>%%</code> : le score s\'affiche ici.');
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn small';
    b.textContent = tr('Insérer un exemple');
    b.addEventListener('click', function () {
      var doc = cm.getDoc();
      var end = doc.posFromIndex(doc.getValue().length);
      var sep = /\n$/.test(doc.getValue()) ? '' : '\n';
      doc.replaceRange(sep + EXAMPLE_BODY, end);
    });
    box.appendChild(p1);
    box.appendChild(p2);
    box.appendChild(b);
    chantHost.appendChild(box);
  }

  function hasNoNotes(src) {
    var i = src.indexOf('%%');
    return i >= 0 && !src.slice(i + 2).trim();
  }

  function pushPreview() {
    if (!previewOpen) return;
    var src = cm.getValue();
    if (hasNoNotes(src)) { showEmptyState(); return; }
    // Un seul rendu a la fois : sur les partitions longues, chaque
    // layout TexSurge est couteux — on garde seulement la derniere
    // version demandee dans la file.
    if (state._pvBusy) { state._pvQueued = true; return; }
    state._pvBusy = true;
    state._pvQueued = false;
    Prev.renderGabc(src, effectiveParams(), chantHost,
      function () {
        state._pvBusy = false;
        if (state._pvQueued) {
          state._pvQueued = false;
          pushPreview();
        }
      });
  }

  /* ================= Disposition des panneaux ================= */

  // Ordinateur : palette et apercu s'ouvrent independamment, et leur
  // etat est memorise. Sous 900 px : un seul panneau a la fois, choisi
  // par les onglets Code / Apercu / Symboles ; la palette s'ouvre en
  // tiroir sous l'editeur pour garder le texte visible. Les panneaux
  // sont montres par des classes de <body> (pal-open, pv-open).
  var mqMobile = window.matchMedia('(max-width: 900px)');
  var layout = { palette: false, preview: false, view: 'code' };

  function readUi(key, dflt) {
    try {
      var v = localStorage.getItem(key);
      return v == null ? dflt : v;
    } catch (e) { return dflt; }
  }
  function writeUi(key, v) {
    try { localStorage.setItem(key, v); } catch (e) {}
  }

  function ensurePreviewObserver() {
    // Re-render au redimensionnement. On observe le panneau (pas
    // #chant) : sa largeur ne depend pas de la scrollbar verticale
    // du score, ce qui evite une boucle de re-renders (clignotement).
    if (state._ro || !window.ResizeObserver) return;
    state._lastPreviewW = 0;
    state._ro = new ResizeObserver(function () {
      var w = previewPane.clientWidth;
      if (w && Math.abs(w - state._lastPreviewW) > 2) {
        state._lastPreviewW = w;
        schedulePreview();
      }
    });
    state._ro.observe(previewPane);
  }

  function applyLayout() {
    var mobile = mqMobile.matches;
    var body = document.body;
    var palOpen = mobile ? layout.view === 'symbols' : layout.palette;
    var pvOpen = mobile ? layout.view === 'preview' : layout.preview;
    body.classList.toggle('is-mobile', mobile);
    body.classList.toggle('pal-open', palOpen);
    body.classList.toggle('pv-open', pvOpen);
    body.dataset.view = mobile ? layout.view : 'code';
    var bp = $('btn-preview'), bs = $('btn-symbols');
    bp.classList.toggle('active', pvOpen);
    bp.setAttribute('aria-pressed', String(pvOpen));
    bs.classList.toggle('active', palOpen);
    bs.setAttribute('aria-pressed', String(palOpen));
    Array.prototype.forEach.call(document.querySelectorAll('#ed-tabs [role=tab]'),
      function (t) {
        var sel = t.dataset.view === layout.view;
        t.setAttribute('aria-selected', String(sel));
        t.tabIndex = sel ? 0 : -1;
      });
    var wasOpen = previewOpen;
    previewOpen = pvOpen;
    if (pvOpen) {
      ensurePreviewObserver();
      if (!wasOpen) pushPreview();
    }
    // La taille de l'editeur a change.
    requestAnimationFrame(function () { cm.refresh(); });
  }

  function togglePreview(open) {
    if (mqMobile.matches) {
      layout.view = open ? 'preview' : 'code';
    } else {
      layout.preview = open;
      writeUi('gabc-ui-preview', open ? '1' : '0');
    }
    applyLayout();
  }

  function togglePalette(open) {
    if (mqMobile.matches) {
      layout.view = open ? 'symbols' : 'code';
    } else {
      layout.palette = open;
      writeUi('gabc-ui-palette', open ? '1' : '0');
    }
    applyLayout();
  }

  $('btn-preview').addEventListener('click', function () {
    togglePreview(!layout.preview);
  });
  $('btn-symbols').addEventListener('click', function () {
    togglePalette(!layout.palette);
  });
  $('btn-preview-close').addEventListener('click', function () {
    togglePreview(false);
  });

  (function initTabs() {
    var tabs = Array.prototype.slice.call(document.querySelectorAll('#ed-tabs [role=tab]'));
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () {
        layout.view = t.dataset.view;
        applyLayout();
      });
      // Fleches gauche/droite entre onglets (motif ARIA tablist).
      t.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowRight' ? 1 : (e.key === 'ArrowLeft' ? -1 : 0);
        if (!d) return;
        e.preventDefault();
        var next = tabs[(i + d + tabs.length) % tabs.length];
        layout.view = next.dataset.view;
        applyLayout();
        next.focus();
      });
    });
  })();

  /* Redimensionnement manuel du volet apercu (poignee a gauche) :
   * souris, doigt ou stylet (Pointer Events), et clavier. */
  (function initPreviewResizer() {
    var rz = $('preview-resizer');
    if (!rz) return;
    var MIN = 220, MAX = 900;

    function setWidth(w, save) {
      w = Math.round(Math.min(MAX, Math.max(MIN, w)));
      previewPane.style.width = w + 'px';
      rz.setAttribute('aria-valuenow', String(w));
      if (save) {
        writeUi('gabc-preview-width', String(w));
        schedulePreview();
      }
    }

    var saved = parseInt(readUi('gabc-preview-width', ''), 10);
    if (saved >= 200 && saved <= 1200) setWidth(saved, false);
    else rz.setAttribute('aria-valuenow', '380');

    rz.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      e.preventDefault();
      var startX = e.clientX;
      var startW = previewPane.getBoundingClientRect().width;
      rz.setPointerCapture(e.pointerId);
      rz.classList.add('drag');
      document.body.style.userSelect = 'none';
      function mv(ev) { setWidth(startW + (startX - ev.clientX), false); }
      function up() {
        rz.removeEventListener('pointermove', mv);
        rz.removeEventListener('pointerup', up);
        rz.removeEventListener('pointercancel', up);
        rz.classList.remove('drag');
        document.body.style.userSelect = '';
        setWidth(previewPane.getBoundingClientRect().width, true);
      }
      rz.addEventListener('pointermove', mv);
      rz.addEventListener('pointerup', up);
      rz.addEventListener('pointercancel', up);
    });

    // La poignee est a gauche du volet : la fleche gauche l'elargit.
    rz.addEventListener('keydown', function (e) {
      var w = previewPane.getBoundingClientRect().width;
      var step = e.shiftKey ? 60 : 20;
      if (e.key === 'ArrowLeft') setWidth(w + step, true);
      else if (e.key === 'ArrowRight') setWidth(w - step, true);
      else if (e.key === 'Home') setWidth(MAX, true);
      else if (e.key === 'End') setWidth(MIN, true);
      else return;
      e.preventDefault();
    });
  })();

  /* ================= Parametres (panneau + JSON) ================= */

  var paramWidgets = {}; // key -> {el, kind}
  var fontDatalistBuilt = false;

  function buildParamsPane() {
    var pane = paramsPane;
    pane.innerHTML = '';
    paramWidgets = {};

    // Rubrique « Nettoyage » : preference du navigateur, pas un
    // parametre de Typo.json (decision D3 : ligatures desactivees par
    // defaut).
    var hClean = document.createElement('h5');
    hClean.textContent = tr('Nettoyage');
    pane.appendChild(hClean);
    var rowLig = document.createElement('div');
    rowLig.className = 'param-row';
    var labLig = document.createElement('label');
    labLig.textContent = tr('Ligatures æ / œ');
    labLig.title = tr('Au nettoyage, remplacer ae par æ et oe par œ. Désactivé : Raphael, Israel, poeta restent intacts.');
    labLig.htmlFor = 'opt-ligatures';
    var cbLig = document.createElement('input');
    cbLig.type = 'checkbox';
    cbLig.id = 'opt-ligatures';
    cbLig.checked = ligaturesOn();
    cbLig.addEventListener('change', function () {
      writeUi('gabc-clean-ligatures', cbLig.checked ? '1' : '0');
    });
    rowLig.appendChild(labLig);
    rowLig.appendChild(cbLig);
    pane.appendChild(rowLig);
    var noteLig = document.createElement('p');
    noteLig.className = 'param-note';
    noteLig.textContent = tr('Réglage du navigateur, pas enregistré dans Typo.json.');
    pane.appendChild(noteLig);

    P.PREVIEW_PARAMS.forEach(function (sec) {
      var title = sec[0], entries = sec[1];
      var h = document.createElement('h5');
      h.textContent = tr(title);
      pane.appendChild(h);
      entries.forEach(function (entry) {
        var key = entry[0], label = entry[1], kind = entry[2];
        var choices = entry[3] || null;
        var range = entry[4] || null;
        var row = document.createElement('div');
        row.className = 'param-row';
        var lab = document.createElement('label');
        lab.textContent = tr(label);
        lab.title = key;
        row.appendChild(lab);

        var w;
        if (kind === 'bool') {
          w = document.createElement('input');
          w.type = 'checkbox';
        } else if (kind === 'font') {
          w = document.createElement('input');
          w.type = 'text';
          w.setAttribute('list', 'sys-fonts');
        } else if (kind === 'choice') {
          // Combo editable : saisie libre + suggestions (comme le
          // QComboBox editable du bureau).
          w = document.createElement('input');
          w.type = 'text';
          var dlId = 'choice-' + key.replace(/[^a-z0-9]+/gi, '-');
          var dl = document.createElement('datalist');
          dl.id = dlId;
          (choices || []).forEach(function (c) {
            var o = document.createElement('option');
            o.value = c;
            dl.appendChild(o);
          });
          document.body.appendChild(dl);
          w.setAttribute('list', dlId);
        } else if (kind === 'color' || kind === 'colorline') {
          w = document.createElement('input');
          w.type = 'text';
        } else if (kind === 'int') {
          w = document.createElement('input');
          w.type = 'number';
          // Defaut (0,999) comme le QSpinBox bureau sans plage
          // explicite ; « staffsize » passe [8,48].
          w.min = range ? range[0] : 0;
          w.max = range ? range[1] : 999;
        } else {
          w = document.createElement('input');
          w.type = 'text';
        }
        // Libelle associe au champ (lecteurs d'ecran, clic sur le libelle).
        w.id = 'param-' + key.replace(/[^a-z0-9]+/gi, '-');
        lab.htmlFor = w.id;
        w.addEventListener('input', function () { onParamChanged(key, w, kind); });
        w.addEventListener('change', function () { onParamChanged(key, w, kind); });
        row.appendChild(w);
        var sw = null;
        if (kind === 'color' || kind === 'colorline') {
          // Palette de tons nommes (compatables CSS et LaTeX/xcolor) ;
          // « colorline » est restreint aux couleurs GregorioTeX + ∅.
          var palette = kind === 'colorline'
            ? P.LINECOLOR_PALETTE : P.COLOR_PALETTE;
          sw = document.createElement('span');
          sw.className = 'param-swatches';
          palette.forEach(function (preset) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'swatch';
            if (preset[1]) {
              b.style.background = preset[1];
            } else {
              b.textContent = '∅';
              b.classList.add('swatch-none');
            }
            b.title = preset[0];
            b.setAttribute('aria-label', tr('{label} : {color}', { label: tr(label), color: preset[0] }));
            b.dataset.name = preset[0];
            b.addEventListener('click', function () {
              w.value = preset[0];
              onParamChanged(key, w, kind);
              syncSwatch(w);
            });
            sw.appendChild(b);
          });
          row.appendChild(sw);
        }
        pane.appendChild(row);
        paramWidgets[key] = { el: w, kind: kind, sw: sw };
      });
    });
    // Datalist des polices systeme (detectees + saisie libre).
    var dl = document.createElement('datalist');
    dl.id = 'sys-fonts';
    document.body.appendChild(dl);
    state.fontDatalist = dl;
    Prev.listSystemFontsAsync().then(function (fonts) {
      // Complete avec les valeurs deja connues (noms TeX conserves).
      var all = fonts.slice();
      Object.keys(paramWidgets).forEach(function (k) {
        if (paramWidgets[k].kind === 'font') {
          var v = effectiveParams()[k];
          if (v && all.indexOf(v) < 0) all.push(v);
        }
      });
      dl.innerHTML = all.map(function (f) {
        return '<option value="' +
          String(f).replace(/&/g, '&amp;').replace(/"/g, '&quot;')
            .replace(/</g, '&lt;') + '">';
      }).join('');
    });
  }

  function widgetValue(key) {
    var w = paramWidgets[key];
    if (!w) return undefined;
    if (w.kind === 'bool') return w.el.checked;
    if (w.kind === 'int') return String(w.el.value);
    return w.el.value;
  }

  function setWidgetValue(key, value) {
    var w = paramWidgets[key];
    if (!w) return;
    // linecolor accepte des booleens : on les affiche comme des noms
    // de couleur parlants (True -> ancientRed, False -> « False »).
    if (w.kind === 'colorline' && value !== undefined && value !== null) {
      var low = String(value).trim().toLowerCase();
      if (value === true || ['true','1','yes','on'].indexOf(low) >= 0) {
        value = 'ancientRed';
      } else if (value === false ||
                 ['false','0','no','off',''].indexOf(low) >= 0) {
        value = 'False';
      }
    }
    w.el.value = value == null ? '' : String(value);
    if (w.kind === 'bool') w.el.checked = !!value;
  }

  function syncSwatch(w) {
    if (!w.sw) return;
    var v = (w.el.value || '').toLowerCase();
    w.sw.querySelectorAll('.swatch').forEach(function (b) {
      b.classList.toggle('active',
        (b.dataset.name || '').toLowerCase() === v);
    });
  }

  function reloadParamWidgets() {
    var values = effectiveParams();
    Object.keys(paramWidgets).forEach(function (k) {
      setWidgetValue(k, values[k]);
      syncSwatch(paramWidgets[k]);
    });
    refreshParamsStatus();
  }

  function onParamChanged(key, el, kind) {
    var v;
    if (kind === 'bool') v = el.checked;
    else if (kind === 'int') v = String(el.value);
    else v = el.value;
    state.params[key] = v;
    storeParams();
    syncSwatch(paramWidgets[key]);
    refreshParamsStatus();
    schedulePreview();
  }

  $('btn-params').addEventListener('click', function () {
    var open = paramsPane.classList.toggle('open');
    this.classList.toggle('active', open);
    this.setAttribute('aria-expanded', String(open));
    // Petit ecran : les parametres sont sous le score, on y descend.
    if (open && mqMobile.matches) paramsPane.scrollIntoView({ block: 'start', behavior: 'smooth' });
  });

  /* ---------- Reglages memorises dans le navigateur ------------- */

  // Les reglages de l'apercu sont gardes dans le navigateur (aucun
  // Typo.json lu ni ecrit a cote des partitions) ; « JSON… » importe
  // ou exporte un Typo.json pour la version bureau.
  var PARAMS_KEY = 'gabc-preview-params';

  function loadStoredParams() {
    var data = {}, comment = null;
    try {
      var raw = JSON.parse(localStorage.getItem(PARAMS_KEY) || 'null');
      if (raw && raw.data && typeof raw.data === 'object' && !Array.isArray(raw.data)) {
        data = P.flattenParams(raw.data);
        if (typeof raw.comment === 'string') comment = raw.comment;
      }
    } catch (e) {}
    state.params = data;
    state.paramsComment = comment;
  }

  function storeParams() {
    try {
      if (Object.keys(state.params).length || state.paramsComment) {
        localStorage.setItem(PARAMS_KEY, JSON.stringify(
          { data: state.params, comment: state.paramsComment }));
      } else {
        localStorage.removeItem(PARAMS_KEY);
      }
    } catch (e) {
      setStatus(tr('Réglages non mémorisés : stockage du navigateur indisponible.'));
    }
  }

  // Remplace tous les reglages (import, dialogue JSON, valeurs par defaut).
  function commitParams(data, comment) {
    state.params = data;
    state.paramsComment = comment || null;
    storeParams();
    reloadParamWidgets();
    schedulePreview();
  }

  // JSON exporte : carte plate ordonnee, _comment d'origine en tete.
  function serializeParams(data, comment) {
    var ordered = P.orderedParams(data);
    var out = comment ? Object.assign({ _comment: comment }, ordered) : ordered;
    return JSON.stringify(out, null, 4) + '\n';
  }

  // Seuls les reglages choisis sont exportes : les valeurs par defaut
  // du site (polices web…) ne doivent pas s'imposer au bureau.
  async function exportParamsJson() {
    var text = serializeParams(state.params, state.paramsComment);
    if (window.showSaveFilePicker) {
      var h;
      try {
        h = await showSaveFilePicker({
          suggestedName: 'Typo.json',
          types: [{ description: tr('Paramètres JSON'),
                    accept: { 'application/json': ['.json'] } }]
        });
      } catch (e) {
        if (e.name !== 'AbortError') setStatus(tr('Export impossible : {error}', { error: e.message }), 'error');
        return;
      }
      try {
        var w = await h.createWritable();
        await w.write(text);
        await w.close();
      } catch (e) {
        setStatus(tr('Impossible d\'écrire {file} : {error}', { file: h.name, error: e.message }), 'error');
        return;
      }
      setStatus(tr('Paramètres exportés dans {file}', { file: h.name }), 'ok');
      return;
    }
    var blob = new Blob([text], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'Typo.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);
    }, 400);
    setStatus(tr('Typo.json téléchargé.'), 'ok');
  }

  /* ---------- Editeur JSON complet (port JsonParamsDialog) ------ */

  function openJsonDialog() {
    var values = P.flattenParams(Object.assign({}, P.DEFAULT_PARAM, state.params));
    var order = [];
    var seen = {};
    P.PARAM_SECTIONS.forEach(function (sec) {
      sec[1].forEach(function (k) {
        if (values[k] !== undefined && !seen[k]) { order.push(k); seen[k] = 1; }
      });
    });
    Object.keys(values).forEach(function (k) {
      if (!seen[k]) { order.push(k); seen[k] = 1; }
    });

    var body = document.createElement('div');
    body.style.maxHeight = '60vh';
    body.style.overflow = 'auto';
    var currentSection = null;
    var fields = {};
    order.forEach(function (key) {
      var section = P.keySection(key);
      if (section !== currentSection) {
        currentSection = section;
        var h = document.createElement('h5');
        h.textContent = tr(section);
        h.style.cssText = 'margin:12px 0 4px;font-size:12px;color:var(--accent)';
        body.appendChild(h);
      }
      var row = document.createElement('div');
      row.className = 'param-row';
      var lab = document.createElement('label');
      lab.textContent = key;
      row.appendChild(lab);
      var w;
      var v = values[key];
      // linecolor : booleen (lignes rouges) OU nom de couleur
      // (ancientRed/ancientBlue/gregoriocolor) — champ texte,
      // comme dans JsonParamsDialog cote bureau.
      var linecolorText = null;
      if (key === 'linecolor') {
        var lv = (v === true ||
          (typeof v === 'string' &&
           ['true','1','yes','on'].indexOf(v.trim().toLowerCase()) >= 0))
          ? 'ancientRed'
          : ((v === false || v === undefined || v === null ||
              (typeof v === 'string' &&
               ['false','0','no','off',''].indexOf(v.trim().toLowerCase()) >= 0))
             ? 'False' : String(v));
        linecolorText = lv;
        v = lv;
      }
      // Booleen d'apres le schema (valeur par defaut), pas d'apres la
      // valeur lue : « 0 »/« 1 » de min-syllables-lastline,
      // dropcap-lines… restent des nombres (bureau, json_params.py).
      var isBool = (key in P.DEFAULT_PARAM)
        ? typeof P.DEFAULT_PARAM[key] === 'boolean'
        : typeof v === 'boolean';
      if (linecolorText !== null) {
        w = document.createElement('input');
        w.type = 'text';
        w.value = linecolorText;
      } else if (isBool) {
        w = document.createElement('input');
        w.type = 'checkbox';
        w.checked = v === true ||
          (typeof v === 'string' && ['true','1','yes','on'].indexOf(v.trim().toLowerCase()) >= 0);
      } else if (P.isFontKey(key)) {
        w = document.createElement('input');
        w.type = 'text';
        w.setAttribute('list', 'sys-fonts');
        w.value = v == null ? '' : String(v);
      } else {
        w = document.createElement('input');
        w.type = 'text';
        w.value = v == null ? '' : String(v);
      }
      row.appendChild(w);
      body.appendChild(row);
      fields[key] = {
        el: w,
        kind: linecolorText !== null ? 'text'
          : (isBool ? 'bool' : (P.isFontKey(key) ? 'font' : 'text'))
      };
    });

    showModal({
      title: tr('Paramètres de l\'aperçu (JSON)'),
      bodyEl: body,
      buttons: [
        { label: tr('Annuler'), cls: '', value: 'cancel' },
        { label: tr('Valeurs par défaut'), cls: '', value: 'reset' },
        { label: tr('Importer un Typo.json…'), cls: '', value: 'import' },
        { label: tr('Exporter Typo.json'), cls: '', value: 'export' },
        { label: tr('Enregistrer'), cls: 'primary', value: 'save' }
      ]
    }).then(async function (btn) {
      if (!btn || btn === 'cancel') return;
      if (btn === 'import') { importJsonFromPicker(); return; }
      if (btn === 'reset') {
        commitParams({}, null);
        setStatus(tr('Paramètres remis aux valeurs par défaut.'), 'ok');
        return;
      }
      var result = {};
      Object.keys(fields).forEach(function (k) {
        var f = fields[k];
        if (f.kind === 'bool') result[k] = f.el.checked;
        else result[k] = f.el.value;
      });
      // On garde les cles deja reglees et celles qui different des
      // valeurs par defaut du site : pas les polices web par defaut,
      // qui feraient echouer la compilation PDF du bureau a l'export.
      var data = {};
      Object.keys(result).forEach(function (k) {
        var dflt = P.DEFAULT_PARAM[k];
        if (k in state.params || dflt === undefined ||
            String(result[k]) !== String(dflt)) {
          data[k] = result[k];
        }
      });
      commitParams(data, state.paramsComment);
      if (btn === 'export') await exportParamsJson();
      else setStatus(tr('Paramètres enregistrés dans ce navigateur.'), 'ok');
    });
  }

  // Import d'un JSON de parametres depuis le dialogue JSON.
  async function importJsonFromPicker() {
    if (!window.showOpenFilePicker) {
      pickWithInput('.json', function (f) { importParamsJson(f); });
      return;
    }
    var h;
    try {
      h = (await showOpenFilePicker({
        multiple: false,
        types: [{ description: tr('Paramètres JSON'),
                  accept: { 'application/json': ['.json'] } }]
      }))[0];
    } catch (e) {
      if (e.name !== 'AbortError') setStatus(tr('Import impossible : {error}', { error: e.message }), 'error');
      return;
    }
    await importParamsJson(await h.getFile());
  }

  $('btn-json').addEventListener('click', openJsonDialog);

  /* ================= Modales generiques ================= */

  // Les modales sont des <dialog> ouverts par showModal() : Echap,
  // reste de la page inerte (le focus ne peut pas en sortir), puis
  // retour du focus a l'element qui avait le focus avant l'ouverture.
  function openDialog(dlg) {
    if (dlg.open) return;
    dlg._opener = document.activeElement;
    if (typeof dlg.showModal === 'function') dlg.showModal();
    else dlg.setAttribute('open', '');
  }

  function closeDialog(dlg) {
    if (dlg.open) {
      if (typeof dlg.close === 'function') dlg.close();
      else dlg.removeAttribute('open');
    }
    var opener = dlg._opener;
    dlg._opener = null;
    if (opener && opener.focus && document.contains(opener)) {
      try { opener.focus(); } catch (e) {}
    }
  }

  // Clic sur le fond (hors de la boite) : ferme. Le bouton doit etre
  // presse ET relache sur le fond, sinon une selection de texte
  // commencee dans un champ fermerait la modale.
  function onBackdropClick(dlg, close) {
    var downOnBackdrop = false;
    dlg.addEventListener('pointerdown', function (e) {
      downOnBackdrop = e.target === dlg;
    });
    dlg.addEventListener('click', function (e) {
      if (e.target === dlg && downOnBackdrop) close();
      downOnBackdrop = false;
    });
  }

  function anyDialogOpen() {
    return !!document.querySelector('dialog[open]');
  }

  var modalOverlay = $('prompt-modal');
  var modalTitle = $('prompt-title');
  var modalBody = $('prompt-body');
  var modalInputZone = $('prompt-input-zone');
  var modalOk = $('prompt-ok');
  var modalCancel = $('prompt-cancel');
  var modalFinish = null;

  // Echap et clic sur le fond valent « Annuler » (null).
  modalOverlay.addEventListener('cancel', function (e) {
    e.preventDefault();
    if (modalFinish) modalFinish(null);
  });
  onBackdropClick(modalOverlay, function () { if (modalFinish) modalFinish(null); });

  // modale simple : body (texte ou noeud), zone de saisie optionnelle,
  // boutons personnalises [{label, cls, value}]
  function showModal(opts) {
    // Une modale encore ouverte est annulee (sa promesse rend null).
    if (modalFinish) modalFinish(null);
    return new Promise(function (resolve) {
      modalTitle.textContent = opts.title || '';
      modalBody.innerHTML = '';
      if (opts.bodyEl) modalBody.appendChild(opts.bodyEl);
      else if (opts.body) modalBody.textContent = opts.body;

      modalInputZone.innerHTML = '';
      modalOk.hidden = true;
      modalCancel.hidden = true;
      var actions = modalOverlay.querySelector('.modal-actions');
      // Retire les boutons custom precedents.
      Array.prototype.slice.call(actions.children).forEach(function (b) {
        if (b.id !== 'prompt-ok' && b.id !== 'prompt-cancel') b.remove();
      });

      var done = false;
      var finish = function (value) {
        if (done) return;
        done = true;
        modalFinish = null;
        closeDialog(modalOverlay);
        resolve(value);
      };
      modalFinish = finish;
      var focusEl = null;

      if (opts.input === 'text') {
        var inp = document.createElement('input');
        inp.type = 'text';
        inp.id = 'prompt-text-input';
        inp.setAttribute('aria-labelledby', 'prompt-body');
        inp.value = opts.initial || '';
        modalInputZone.appendChild(inp);
        var submit = function () { finish(inp.value); };
        inp.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') { e.preventDefault(); submit(); }
        });
        modalOk.textContent = 'OK';
        modalOk.hidden = false;
        modalOk.onclick = submit;
        modalCancel.hidden = false;
        modalCancel.onclick = function () { finish(null); };
        focusEl = inp;
      } else if (opts.input === 'select') {
        var sel = document.createElement('select');
        sel.id = 'prompt-select-input';
        sel.setAttribute('aria-labelledby', 'prompt-title');
        opts.options.forEach(function (o) {
          var opt = document.createElement('option');
          opt.value = o[0];
          opt.textContent = o[1];
          sel.appendChild(opt);
        });
        modalInputZone.appendChild(sel);
        var submitSel = function () { finish(sel.value); };
        modalOk.textContent = 'OK';
        modalOk.hidden = false;
        modalOk.onclick = submitSel;
        modalCancel.hidden = false;
        modalCancel.onclick = function () { finish(null); };
        focusEl = sel;
      } else {
        var made = [];
        (opts.buttons || [{ label: 'OK', cls: 'primary', value: 'ok' }])
          .forEach(function (b) {
            var btn = document.createElement('button');
            btn.className = 'btn ' + (b.cls || '');
            btn.textContent = b.label;
            btn.onclick = function () { finish(b.value); };
            actions.appendChild(btn);
            made.push(btn);
            if (b.cls === 'primary' || !focusEl) focusEl = btn;
          });
        // opts.onOpen(boutons) : etat initial des boutons (OK grise...).
        if (opts.onOpen) opts.onOpen(made);
        if (opts.focus) focusEl = opts.focus;
      }

      openDialog(modalOverlay);
      if (focusEl) {
        focusEl.focus();
        if (focusEl.select && opts.input === 'text') focusEl.select();
      }
    });
  }

  // Prompts utilises par le nettoyage GABC (remplace input() / stdin).
  // null (Annuler, clic hors de la boite) arrete le nettoyage : le
  // texte n'est pas modifie (CleanCancelled du bureau).
  var GABCDialogs = {
    ask: function (question) {
      return showModal({
        title: tr('Nettoyage GABC'),
        body: question,
        input: 'text'
      });
    },
    choose: function (title, table) {
      // table : [[cle, libelle], ...] -> renvoie le libelle choisi.
      var options = table.map(function (o) { return [String(o[1]), String(o[1])]; });
      return showModal({
        title: title,
        input: 'select',
        options: options
      });
    }
  };

  /* ---------- Confirmation « modifications non enregistrees » ---- */

  function confirmDiscard() {
    return showModal({
      title: tr('Modifications non enregistrées'),
      body: tr('Le fichier actuel a été modifié. Enregistrer ?'),
      buttons: [
        { label: tr('Annuler'), cls: '', value: 'cancel' },
        { label: tr('Ignorer'), cls: 'danger', value: 'discard' },
        { label: tr('Enregistrer'), cls: 'primary', value: 'save' }
      ]
    });
  }

  async function guardDirty() {
    if (!state.dirty) return true;
    var r = await confirmDiscard();
    if (r === 'save') { return await saveCurrent(); }
    if (r === 'discard') {
      // « Ignorer » : le brouillon local ne doit pas etre repropose.
      clearTimeout(draftTimer);
      clearDraft();
      state.dirty = false;
      return true;
    }
    return false;
  }

  /* ================= Palette symboles ================= */

  var palButtons = {};   // key -> button
  var palJobs = {};      // key -> {s, k}
  var palStatic = {};    // key -> dataURL ou 'text'

  // Regles d'icone communes (palette-data.js : Pal.iconJob).
  function iconJobFor(sectionTitle, entry) {
    var job = Pal.iconJob(sectionTitle, entry);
    if (job.s) return { s: job.s, k: job.k };
    if (job.staticKind === 'dots1' || job.staticKind === 'dots2') {
      return { staticDots: job.staticKind === 'dots1' ? 1 : 2 };
    }
    if (job.staticKind) return { staticBar: job.staticKind.slice(4) };
    return null;
  }

  function buildPalette() {
    var host = $('pal-sections');
    host.innerHTML = '';
    palButtons = {}; palJobs = {}; palStatic = {};

    Pal.PALETTE_SECTIONS.forEach(function (sec, si) {
      var title = sec[0], entries = sec[1];
      var h = document.createElement('button');
      h.type = 'button';
      h.className = 'pal-section-btn';
      h.textContent = '▾ ' + tr(title);
      h.setAttribute('aria-expanded', 'true');
      var grid = document.createElement('div');
      grid.className = 'pal-grid';
      grid.id = 'pal-grid-' + si;
      grid.setAttribute('role', 'group');
      grid.setAttribute('aria-label', tr(title));
      h.setAttribute('aria-controls', grid.id);

      entries.forEach(function (entry, ei) {
        var iconText = entry[0], snippet = entry[1], tip = entry[2], mode = entry[3];
        var key = si + 'x' + ei;
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pal-btn';
        btn.title = tr(tip);
        // Le bouton n'a souvent qu'une icone : nom lisible + code.
        btn.setAttribute('aria-label', tr(tip) + ' (' + iconText + ')');
        // Icone texte par defaut.
        var span = document.createElement('span');
        span.className = 'pal-text';
        span.textContent = iconText;
        btn.appendChild(span);
        btn.addEventListener('click', function () {
          insertSnippet(snippet, mode);
        });
        grid.appendChild(btn);
        palButtons[key] = btn;

        var job = iconJobFor(title, entry);
        if (job && job.s) {
          palJobs[key] = job;
        } else if (job && job.staticBar) {
          btn.innerHTML = '';
          var img = document.createElement('img');
          img.src = Pal.barIconDataUrl(job.staticBar);
          img.alt = iconText;
          btn.appendChild(img);
        } else if (job && job.staticDots) {
          btn.innerHTML = '';
          var img2 = document.createElement('img');
          img2.alt = iconText;
          Pal.noteDotsIconDataUrlAsync(job.staticDots, function (url) {
            if (url) img2.src = url;
          });
          btn.appendChild(img2);
        }
      });

      h.addEventListener('click', function () {
        var closed = grid.classList.toggle('closed');
        h.textContent = (closed ? '▸ ' : '▾ ') + tr(title);
        h.setAttribute('aria-expanded', String(!closed));
      });
      host.appendChild(h);
      host.appendChild(grid);
    });

    // Rendu des icones TexSurge une fois la page d'apercu prete.
    requestPaletteIcons();
  }

  var iconsRequested = false;
  function requestPaletteIcons() {
    if (iconsRequested || !Object.keys(palJobs).length) return;
    iconsRequested = true;
    var jobs = {};
    Object.keys(palJobs).forEach(function (k) { jobs[k] = palJobs[k]; });
    var pending = Object.keys(jobs).length;
    var results = {};
    Object.keys(jobs).forEach(function (key) {
      Prev.renderNeumeSvg(jobs[key].s, function (svg) {
        results[key] = svg || '';
        if (--pending === 0) applyPaletteIcons(results);
      }, jobs[key].k);
    });
  }

  function applyPaletteIcons(svgs) {
    Object.keys(svgs).forEach(function (key) {
      var btn = palButtons[key];
      var svg = svgs[key];
      if (!btn || !svg) return;
      btn.innerHTML = svg;
      var el = btn.querySelector('svg');
      if (el) {
        el.setAttribute('width', '34');
        el.setAttribute('height', '34');
        el.style.maxWidth = '100%';
        el.style.maxHeight = '100%';
      }
    });
  }

  /* ---------- Champ « notes » + insertion ---------- */

  var neumeInput = $('neume-input');

  function insideParens(text, pos) {
    return text.lastIndexOf('(', pos - 1) > text.lastIndexOf(')', pos - 1);
  }

  function updateNeumeInput() {
    var notes = '';
    var text = cm.getValue();
    var pos = cm.indexFromPos(cm.getCursor());
    if (insideParens(text, pos)) {
      var i = pos;
      while (i > 0 &&
             (Pal.NOTE_INPUT_LETTERS.has(text[i - 1]) ||
              Pal.NEUME_CONNECTORS.has(text[i - 1]))) {
        i--;
      }
      var run = text.slice(i, pos);
      notes = run.split('').filter(function (c) {
        return Pal.NOTE_INPUT_LETTERS.has(c);
      }).join('');
    }
    if (neumeInput.value !== notes) neumeInput.value = notes;
  }

  function insertSnippet(snippet, mode) {
    var doc = cm.getDoc();
    var text = doc.getValue();
    var pos = cm.indexFromPos(cm.getCursor());

    if (mode === 'complex') {
      var field = neumeInput.value;
      var letters = field.split('').filter(function (c) {
        return /[a-mA-M]/.test(c);
      });
      var nslots = 0;
      for (var i = 0; i < snippet.length; i++) {
        if (Pal.NOTE_LETTERS.has(snippet[i])) nslots++;
      }
      var filled = Pal.fillNeumeSlots(snippet, letters);
      var leftover = letters.slice(nslots).join('');
      if (insideParens(text, pos)) {
        var i2 = pos;
        while (i2 > 0 &&
               (Pal.NOTE_INPUT_LETTERS.has(text[i2 - 1]) ||
                Pal.NEUME_CONNECTORS.has(text[i2 - 1]))) {
          i2--;
        }
        var run = text.slice(i2, pos);
        var runNotes = run.split('').filter(function (c) {
          return Pal.NOTE_INPUT_LETTERS.has(c);
        });
        var same = run &&
          runNotes.map(function (c) { return c.toLowerCase(); })
            .join('') === letters.map(function (c) { return c.toLowerCase(); }).join('');
        if (same) {
          doc.replaceRange(filled + leftover, doc.posFromIndex(i2),
                           doc.posFromIndex(pos));
          cm.setCursor(doc.posFromIndex(i2 + filled.length + leftover.length));
          cm.focus();
          updateNeumeInput();
          return;
        }
        if (!letters.length) {
          var re = new RegExp(Pal.neumeSlotPattern(snippet) + '$');
          if (re.test(text.slice(0, pos))) {
            cm.focus();
            return;
          }
        }
      }
      snippet = filled;
    }

    // Separateur (espace, /, //) au curseur, entre deux notes de
    // n'importe quel neume. Il remplace le separateur deja present
    // (passer de « f/g » a « f//g »). Juste apres « ) », il va a la
    // fin du groupe precedent, ou les notes suivantes seront tapees.
    if (mode === 'sep') {
      var SEP = ' /!';
      if (!insideParens(text, pos)) {
        if (pos > 0 && text[pos - 1] === ')') {
          pos--;
        } else {
          setStatus(tr('Espacement : placez le curseur entre deux notes, dans les parenthèses.'), 'info');
          cm.focus();
          return;
        }
      }
      var from = pos, to = pos;
      while (from > 0 && SEP.indexOf(text[from - 1]) >= 0) from--;
      while (to < text.length && SEP.indexOf(text[to]) >= 0) to++;
      doc.replaceRange(snippet, doc.posFromIndex(from), doc.posFromIndex(to));
      cm.setCursor(doc.posFromIndex(from + snippet.length));
      cm.focus();
      updateNeumeInput();
      return;
    }

    if (mode === 'upper') {
      if (text.slice(0, pos).endsWith(snippet)) { cm.focus(); return; }
      if (pos > 0 && /[a-z]/.test(text[pos - 1]) &&
          Pal.NOTE_LETTERS.has(text[pos - 1].toLowerCase())) {
        doc.replaceRange(text[pos - 1].toUpperCase() + snippet,
                         doc.posFromIndex(pos - 1), doc.posFromIndex(pos));
      } else {
        doc.replaceRange(snippet, doc.posFromIndex(pos));
      }
      cm.setCursor(doc.posFromIndex(pos + snippet.length));
      cm.focus();
      updateNeumeInput();
      return;
    }

    if ((mode === 'note' || mode === 'complex') && !insideParens(text, pos)) {
      snippet = '(' + snippet + ')';
    }

    if (mode !== 'pair' && text.slice(0, pos).endsWith(snippet)) {
      cm.focus();
      return;
    }

    var caret = pos + snippet.length;
    if (snippet.indexOf('¦') >= 0) {
      var parts = snippet.split('¦');
      var before = parts[0], after = parts.slice(1).join('¦');
      doc.replaceRange(before + after, doc.posFromIndex(pos));
      caret = pos + before.length;
    } else {
      doc.replaceRange(snippet, doc.posFromIndex(pos));
    }
    cm.setCursor(doc.posFromIndex(caret));
    cm.focus();
    updateNeumeInput();
  }

  /* ================= Aide symboles ================= */

  // Rendu et code affiche d'une entree (palette-data.js : Pal.iconJob).
  function helpJobFor(si, ei, entry, sectionTitle) {
    var job = Pal.iconJob(sectionTitle, entry);
    job.key = si + 'x' + ei;
    return job;
  }

  function openHelp() {
    var grid = $('help-grid');
    grid.innerHTML = '';
    openDialog($('help-modal'));

    Pal.PALETTE_SECTIONS.forEach(function (sec, si) {
      var title = sec[0], entries = sec[1];
      var h = document.createElement('div');
      h.className = 'help-section';
      var h4 = document.createElement('h4');
      h4.textContent = tr(title);
      h.appendChild(h4);
      var itemsDiv = document.createElement('div');
      itemsDiv.className = 'help-grid';
      // On ajoute les items dans la section (sous-grille interne)
      // : pour rester simple, items a plat dans la grille globale.
      grid.appendChild(h);

      entries.forEach(function (entry, ei) {
        var info = helpJobFor(si, ei, entry, title);
        var item = document.createElement('div');
        item.className = 'help-item';
        var iconBox = document.createElement('div');
        iconBox.className = 'help-icon';
        var txt = document.createElement('span');
        txt.className = 'pal-text';
        txt.textContent = entry[0];
        iconBox.appendChild(txt);
        item.appendChild(iconBox);
        var texts = document.createElement('div');
        var nameEl = document.createElement('div');
        nameEl.className = 'help-name';
        nameEl.textContent = tr(entry[2]);
        var codeEl = document.createElement('div');
        codeEl.className = 'help-code';
        codeEl.textContent = info.code;
        texts.appendChild(nameEl);
        texts.appendChild(codeEl);
        item.appendChild(texts);
        itemsDiv.appendChild(item);

        // Icone : statique immediat, TexSurge en async.
        if (info.staticKind === 'dots1' || info.staticKind === 'dots2') {
          var nd = info.staticKind === 'dots1' ? 1 : 2;
          Pal.noteDotsIconDataUrlAsync(nd, function (url) {
            if (url) {
              iconBox.innerHTML = '';
              var im = document.createElement('img');
              im.src = url; im.alt = entry[0];
              iconBox.appendChild(im);
            }
          });
        } else if (info.staticKind && info.staticKind.indexOf('bar:') === 0) {
          iconBox.innerHTML = '';
          var im2 = document.createElement('img');
          im2.src = Pal.barIconDataUrl(info.staticKind.slice(4));
          im2.alt = entry[0];
          iconBox.appendChild(im2);
        } else if (info.s) {
          Prev.renderNeumeSvg(info.s, function (svg) {
            if (svg) {
              iconBox.innerHTML = svg;
              var el = iconBox.querySelector('svg');
              if (el) {
                el.setAttribute('width', '64');
                el.setAttribute('height', '64');
                el.style.maxWidth = '100%';
                el.style.maxHeight = '100%';
              }
            }
          }, info.k);
        }
      });
      grid.appendChild(itemsDiv);
    });
  }

  $('btn-help').addEventListener('click', openHelp);
  $('help-close').addEventListener('click', function () {
    closeDialog($('help-modal'));
  });
  $('help-modal').addEventListener('cancel', function (e) {
    e.preventDefault();
    closeDialog($('help-modal'));
  });
  onBackdropClick($('help-modal'), function () { closeDialog($('help-modal')); });

  /* ================= Nettoyage GABC ================= */

  $('btn-clean').addEventListener('click', async function () {
    var content = cm.getValue();
    if (!content.includes('%%')) {
      showModal({
        title: tr('Nettoyage GABC'),
        body: tr('Le contenu ne contient pas de séparateur \'%%\' ; ce n\'est pas un .gabc complet.'),
        buttons: [{ label: 'OK', cls: 'primary', value: 'ok' }]
      });
      return;
    }
    // Modele choisi dans « En-tête… », sinon automatique.
    var tplName = templateForClean();
    setStatus(tr('Nettoyage en cours…'));
    var notes = [];
    try {
      var result = await Cleaner.cleanGabc(content, GABCDialogs.ask,
        GABCDialogs.choose, {
          ligatures: ligaturesOn(),
          fileName: headerFileName(),
          store: headerStore(),
          template: tplName || undefined,
          form: askHeaderForm,
          onNotes: function (n) { notes = n; }
        });
      if (result == null) {
        setStatus(tr('Nettoyage impossible.'));
        return;
      }
      if (cm.getValue() !== content) {
        // Texte modifie pendant les questions : ne pas l'ecraser.
        setStatus(tr('Nettoyage abandonné : le texte a changé pendant les questions.'), 'error');
        return;
      }
      state.suppressChange = true;
      cm.setValue(result);
      state.suppressChange = false;
      state.dirty = true;
      refreshStatus();
      schedulePreview();
      saveDraft();
      setStatus(tr('GABC nettoyé.'), 'ok');
      showHeaderNotes(notes);
    } catch (e) {
      if (Cleaner.isCancel(e)) {
        setStatus(tr('Nettoyage annulé : texte inchangé.'), 'info');
      } else {
        setStatus(tr('Nettoyage impossible : {error}', { error: e.message }), 'error');
      }
    }
  });

  // Option « ligatures æ/œ » du nettoyage (decision D3 : desactivee
  // par defaut, memorisee dans le navigateur). Case dans le panneau
  // Parametres, rubrique « Nettoyage ».
  function ligaturesOn() {
    return readUi('gabc-clean-ligatures', '0') === '1';
  }

  /* ================= En-tete et modeles d'en-tete ================= */

  // Port de views/header_form.py et de l'onglet En-tetes de
  // views/settings_dialog.py (gabc-tools). Les modeles sont dans le
  // navigateur (localStorage, meme JSON que header-templates.json).

  var H = window.GABCHeader;
  var AUTO_LABEL = tr('Automatique (selon l\'office-part)');
  var SEPARATOR_TEXT = tr('— ligne vide —');
  var BEHAVIOR_LABELS = [['keep', tr('Conserver')], ['ask', tr('Demander')],
                         ['force', tr('Forcer')], ['compute', tr('Calculer')]];
  var CHOICE_LABELS = [['', '—'], ['office', tr('Offices')],
                       ['ant', tr('Types d\'antienne')], ['rep', tr('Types de répons')]];
  // En-tete d'exemple de l'apercu : champs du modele Classique et
  // champs hors modele, pour montrer ce qui est conserve.
  var SAMPLE_HEADER = 'name: Puer natus est;\noffice-part: Introitus;\nmode: 7;\n' +
    'occasion: In Nativitate Domini;\n% commentaire de transcription\n';

  // Modele impose ('' = automatique selon l'office-part), choisi dans
  // le panneau « En-tête… » ; il vaut jusqu'a la fermeture de la page.
  state.headerTemplate = '';

  var storeWarned = false;
  function headerStore() {
    var store = H.loadStore();
    if (store.loadError && !storeWarned) {
      storeWarned = true;
      toast(tr('Modèles d\'en-tête illisibles ({error}) : modèle Classique utilisé.',
            { error: store.loadError }), 'error');
    }
    return store;
  }

  // Texte d'un nouveau fichier : en-tete du modele par defaut, valeurs
  // par defaut remplies, sans question.
  async function newGabcText() {
    try {
      var tpl = headerStore().defaultTemplate();
      return (await H.newHeader(tpl, H.defaultContext(''))) + '%%\n';
    } catch (e) {
      return NEW_GABC_TEMPLATE;
    }
  }

  // Nom pour la variable {fichier} : vide pour un document nouveau,
  // pas encore enregistre (comme au bureau).
  function headerFileName() {
    return state.fileName === 'nouveau.gabc' && !state.fileHandle ? '' : state.fileName;
  }

  // Nom affiche d'un modele : le modele Classique d'origine est traduit,
  // les modeles de l'utilisateur gardent leur nom (valeur enregistree).
  function tplLabel(n) {
    return n === H.CLASSIC_NAME ? tr('Classique') : n;
  }

  function makeEl(tag, cls, text) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }

  function fillSelect(sel, items, current) {
    sel.innerHTML = '';
    items.forEach(function (it) { sel.appendChild(new Option(it[1], it[0])); });
    if (current != null) sel.value = current;
    if (sel.selectedIndex < 0) sel.selectedIndex = 0;
  }

  // Liste des cles connues pour les champs de saisie (datalist).
  (function () {
    var dl = $('hdr-keys');
    H.KNOWN_KEYS.forEach(function (k) { dl.appendChild(new Option(k)); });
  })();

  /* ---------- Formulaire des valeurs manquantes ---------- */

  // Toutes les questions d'un tour dans une seule modale. Renvoie
  // {id: reponse} ou null (Annuler).
  function askHeaderForm(questions, context, tplName) {
    var box = makeEl('div', 'hdr-form');
    var parts = [];
    if (tplName) parts.push(tr('Modèle « {name} »', { name: tplLabel(tplName) }));
    if (context && context.fichier) parts.push(tr('fichier {file}', { file: context.fichier }));
    box.appendChild(makeEl('p', '', parts.length
      ? tr('{context} : complétez les valeurs absentes de l\'en-tête.', { context: parts.join(' — ') })
      : tr('Complétez les valeurs absentes de l\'en-tête.')));
    var widgets = [];
    var okBtn = null;
    var update = function () {
      if (!okBtn) return;
      okBtn.disabled = widgets.some(function (w) {
        return w.el.tagName === 'SELECT' && !w.el.value;
      });
    };
    questions.forEach(function (q, i) {
      var row = makeEl('div', 'hdr-q');
      var id = 'hdrq-' + i;
      var label = makeEl('label');
      label.htmlFor = id;
      var text = tr(String(q.label || '')).replace(/\s*:\s*$/, '');
      label.appendChild(makeEl('span', '', text && text !== q.key ? text : q.key));
      if (text && text !== q.key) label.appendChild(makeEl('code', 'hdr-key', q.key));
      var w;
      if (q.choices.length) {
        w = document.createElement('select');
        w.appendChild(new Option(tr('— choisir —'), ''));
        q.choices.forEach(function (c) { w.appendChild(new Option(c, c)); });
        w.addEventListener('change', update);
      } else {
        w = document.createElement('input');
        w.type = 'text';
        w.autocomplete = 'off';
        w.spellcheck = false;
        w.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' && okBtn && !okBtn.disabled) { e.preventDefault(); okBtn.click(); }
        });
      }
      w.id = id;
      row.appendChild(label);
      row.appendChild(w);
      box.appendChild(row);
      widgets.push({ q: q, el: w });
    });
    box.appendChild(makeEl('p', 'modal-note', tr('Les champs texte peuvent rester vides.')));
    return showModal({
      title: tr('En-tête : valeurs manquantes'),
      bodyEl: box,
      buttons: [
        { label: tr('Annuler'), cls: '', value: null },
        { label: 'OK', cls: 'primary', value: 'ok' }
      ],
      onOpen: function (btns) { okBtn = btns[1]; update(); },
      focus: widgets.length ? widgets[0].el : null
    }).then(function (v) {
      if (v !== 'ok') return null;
      var out = {};
      widgets.forEach(function (w) { out[w.q.id] = w.el.value; });
      return out;
    });
  }

  function showHeaderNotes(notes) {
    if (!notes || !notes.length) return;
    showModal({ title: tr('En-tête'), body: notes.join('\n') });
  }

  /* ---------- Modele pour le nettoyage ---------- */

  // Modele choisi dans « En-tête… » ('' = automatique). Un modele
  // supprime entre-temps redevient « automatique ».
  function templateForClean() {
    if (state.headerTemplate && !headerStore().get(state.headerTemplate)) {
      state.headerTemplate = '';
    }
    return state.headerTemplate;
  }

  /* ---------- Panneau En-tete ---------- */

  var hdrModal = $('header-modal');
  var hdrFields = $('hdr-fields');
  var hdrMessage = $('hdr-message');
  var hdrHeader = null;      // Header affiche (null : pas de « %% »)

  function fillTemplateSelect() {
    var store = headerStore();
    if (state.headerTemplate && !store.get(state.headerTemplate)) state.headerTemplate = '';
    fillSelect($('hdr-template'), [['', AUTO_LABEL]].concat(store.names().map(function (n) {
      return [n, tplLabel(n) + (n === store.default ? ' ★' : '')];
    })), state.headerTemplate);
  }

  // Remplace tout ce qui precede « %% » en une seule modification
  // (Ctrl+Z l'annule d'un coup). Origine sans « + » : CodeMirror ne
  // fusionne pas deux modifications successives de l'en-tete.
  function replaceHeaderText(text) {
    var content = cm.getValue();
    var pos = content.indexOf('%%');
    if (pos < 0 || content.slice(0, pos) === text) return;
    cm.replaceRange(text, cm.posFromIndex(0), cm.posFromIndex(pos), 'header');
  }

  function setHdrMessage(text) {
    hdrMessage.textContent = text || '';
    hdrMessage.hidden = !text;
    ['hdr-apply', 'hdr-add', 'hdr-add-key'].forEach(function (id) { $(id).disabled = !!text; });
  }

  function refreshHeaderPanel() {
    var parts = H.splitGabc(cm.getValue());
    hdrFields.innerHTML = '';
    if (!parts) {
      hdrHeader = null;
      setHdrMessage(tr('Pas de séparateur « %% » : l\'en-tête ne peut pas être lu. Corrigez le texte pour retrouver les champs.'));
      return;
    }
    setHdrMessage('');
    hdrHeader = H.parseHeader(parts[0]);
    var count = 0;
    hdrHeader.entries.forEach(function (e, i) {
      if (e.kind !== H.FIELD) return;
      count++;
      var row = makeEl('div', 'hdr-row');
      var id = 'hdr-f-' + i;
      var label = makeEl('label', 'hdr-label', e.key);
      label.htmlFor = id;
      var input = document.createElement('input');
      input.type = 'text';
      input.id = id;
      input.spellcheck = false;
      input.autocomplete = 'off';
      if (e.value.indexOf('\n') >= 0) {
        input.value = e.value.replace(/\n/g, ' ⏎ ');
        input.readOnly = true;
        input.title = tr('Valeur sur plusieurs lignes : modifiez-la dans le texte');
      } else {
        input.value = e.value;
        input.addEventListener('change', function () { onHeaderEdited(i, e.key, input); });
        input.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter') { ev.preventDefault(); onHeaderEdited(i, e.key, input); }
        });
      }
      var rm = makeEl('button', 'icon-btn hdr-remove', '✕');
      rm.type = 'button';
      rm.title = tr('Retirer le champ « {key} »', { key: e.key });
      rm.setAttribute('aria-label', rm.title);
      rm.addEventListener('click', function () { removeHeaderField(i, e.key); });
      row.appendChild(label);
      row.appendChild(input);
      row.appendChild(rm);
      hdrFields.appendChild(row);
    });
    if (!count) {
      hdrFields.appendChild(makeEl('p', 'modal-note',
        tr('Aucun champ. Ajoutez-en un ci-dessous ou appliquez un modèle.')));
    }
  }

  // Le texte a pu changer depuis l'affichage : on relit avant d'ecrire.
  function currentHeaderAt(index, key) {
    var parts = H.splitGabc(cm.getValue());
    if (!parts) return null;
    var h = H.parseHeader(parts[0]);
    var e = h.entries[index];
    return e && e.kind === H.FIELD && e.key === key ? h : null;
  }

  function onHeaderEdited(index, key, input) {
    var h = currentHeaderAt(index, key);
    if (!h) { refreshHeaderPanel(); return; }
    var value = input.value;
    if (value.indexOf(';') >= 0) {
      setStatus(tr('Le caractère « ; » termine une valeur GABC : il ne peut pas figurer dans un champ.'), 'error');
      input.value = h.entries[index].value;
      return;
    }
    if (value === h.entries[index].value) return;
    replaceHeaderText(H.withValue(h, index, value).text());
  }

  function removeHeaderField(index, key) {
    var h = currentHeaderAt(index, key);
    if (h) replaceHeaderText(H.without(h, index).text());
    refreshHeaderPanel();
  }

  function addHeaderField() {
    var keyInput = $('hdr-add-key');
    var key = keyInput.value.trim();
    if (!key || !hdrHeader) return;
    if (!H.KEY_OK.test(key)) {
      setStatus(tr('Clé invalide : « {key} » (lettres, chiffres, - et _).', { key: key }), 'error');
      return;
    }
    var parts = H.splitGabc(cm.getValue());
    if (!parts) return;
    var h = H.parseHeader(parts[0]);
    var limit = H.MAX_OCCURRENCES[key];
    if (limit !== undefined && h.values(key).length >= limit) {
      setStatus(tr('Au plus {limit} champs « {key} ».', { limit: limit, key: key }), 'error');
      return;
    }
    replaceHeaderText(H.withField(h, key, '').text());
    keyInput.value = '';
    refreshHeaderPanel();
    // Curseur dans le nouveau champ (le dernier de ce nom).
    var inputs = hdrFields.querySelectorAll('.hdr-row');
    for (var i = inputs.length - 1; i >= 0; i--) {
      if (inputs[i].querySelector('.hdr-label').textContent === key) {
        inputs[i].querySelector('input').focus();
        break;
      }
    }
  }

  // Applique un modele (nom, ou '' : selon l'office-part) a l'en-tete.
  async function applyHeaderTemplate(name) {
    var content = cm.getValue();
    var parts = H.splitGabc(content);
    if (!parts) {
      setStatus(tr('Le contenu ne contient pas de séparateur « %% ».'), 'error');
      return;
    }
    var header = H.parseHeader(parts[0]);
    var tpl;
    try {
      tpl = headerStore().select(header, name || null);
    } catch (e) {
      setStatus(e.message, 'error');
      return;
    }
    var result;
    try {
      result = await H.resolveWithForm(tpl, header, function (qs, ctx) {
        return askHeaderForm(qs, ctx, tpl.name);
      }, H.defaultContext(headerFileName()));
    } catch (e) {
      if (H.isCancel(e)) setStatus(tr('En-tête inchangé.'), 'info');
      else setStatus(tr('Modèle impossible à appliquer : {error}', { error: e.message }), 'error');
      return;
    }
    if (cm.getValue() !== content) {
      setStatus(tr('Modèle non appliqué : le texte a changé pendant les questions.'), 'error');
      return;
    }
    replaceHeaderText(result.text);
    if (hdrModal.open) refreshHeaderPanel();
    setStatus(tr('En-tête : modèle « {name} » appliqué.', { name: tplLabel(tpl.name) }), 'ok');
    showHeaderNotes(result.notes);
  }

  function openHeaderPanel() {
    fillTemplateSelect();
    refreshHeaderPanel();
    openDialog(hdrModal);
  }

  $('btn-header').addEventListener('click', openHeaderPanel);
  $('hdr-template').addEventListener('change', function () {
    state.headerTemplate = this.value;
  });
  $('hdr-apply').addEventListener('click', function () {
    applyHeaderTemplate($('hdr-template').value);
  });
  $('hdr-add').addEventListener('click', addHeaderField);
  $('hdr-add-key').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); addHeaderField(); }
  });
  $('hdr-manage').addEventListener('click', function () { openTemplatesDialog(); });
  $('hdr-close').addEventListener('click', function () { closeDialog(hdrModal); });
  hdrModal.addEventListener('cancel', function (e) {
    e.preventDefault();
    closeDialog(hdrModal);
  });
  onBackdropClick(hdrModal, function () { closeDialog(hdrModal); });

  /* ---------- Fenetre des modeles ---------- */

  var tplModal = $('tpl-modal');
  var tplWork = null;        // copie de travail (Store)
  var tplCurrent = null;     // modele affiche
  var tplDirty = false;
  var tplPreviewSeq = 0;
  var tplPreviewTimer = null;

  function tplNames() { return tplWork.names(); }

  function tplChanged() {
    tplDirty = true;
    clearTimeout(tplPreviewTimer);
    tplPreviewTimer = setTimeout(refreshTplPreview, 150);
  }

  function fillTplSelect(select) {
    var names = tplNames();
    var name = select || (tplCurrent && tplCurrent.name) || tplWork.default;
    if (names.indexOf(name) < 0) name = names[0];
    fillSelect($('tpl-select'), names.map(function (n) {
      return [n, tplLabel(n) + (n === tplWork.default ? ' ★' : '')];
    }), name);
    tplCurrent = tplWork.get(name);
    renderTplFields();
  }

  function moveField(i, delta) {
    var lay = tplCurrent.layout, j = i + delta;
    if (j < 0 || j >= lay.length) return;
    var t = lay[i]; lay[i] = lay[j]; lay[j] = t;
    renderTplFields(j);
    tplChanged();
  }

  function rowButtons(row, i) {
    var box = makeEl('span', 'tpl-move');
    [['↑', tr('Monter'), -1], ['↓', tr('Descendre'), 1]].forEach(function (b) {
      var btn = makeEl('button', 'icon-btn', b[0]);
      btn.type = 'button';
      btn.title = b[1];
      btn.setAttribute('aria-label', b[1]);
      btn.disabled = (b[2] < 0 && i === 0) ||
        (b[2] > 0 && i === tplCurrent.layout.length - 1);
      btn.addEventListener('click', function () { moveField(i, b[2]); });
      box.appendChild(btn);
    });
    var rm = makeEl('button', 'icon-btn', '✕');
    rm.type = 'button';
    rm.title = tr('Retirer');
    rm.setAttribute('aria-label', tr('Retirer cette ligne'));
    rm.addEventListener('click', function () {
      tplCurrent.layout.splice(i, 1);
      renderTplFields(Math.min(i, tplCurrent.layout.length - 1));
      tplChanged();
    });
    box.appendChild(rm);
    row.appendChild(box);
  }

  // focusRow : ligne dont le premier bouton de deplacement garde le
  // focus apres un nouvel affichage (Monter/Descendre au clavier).
  function renderTplFields(focusRow) {
    var host = $('tpl-fields');
    host.innerHTML = '';
    var tpl = tplCurrent;
    var head = makeEl('div', 'tpl-field tpl-head');
    [tr('Clé'), tr('Valeur par défaut'), tr('Comportement'), tr('Espace'), tr('Choix'), ''].forEach(function (t) {
      head.appendChild(makeEl('span', '', t));
    });
    host.appendChild(head);
    tpl.layout.forEach(function (fl, i) {
      var row = makeEl('div', 'tpl-field');
      if (fl.separator) {
        row.classList.add('tpl-sep-row');
        row.appendChild(makeEl('span', 'tpl-sep-text', SEPARATOR_TEXT));
        rowButtons(row, i);
        host.appendChild(row);
        return;
      }
      var n = i + 1;
      var key = document.createElement('input');
      key.type = 'text';
      key.value = fl.key;
      key.setAttribute('list', 'hdr-keys');
      key.spellcheck = false;
      key.setAttribute('aria-label', tr('Clé, ligne {n}', { n: n }));
      key.placeholder = tr('Clé');
      key.addEventListener('input', function () {
        fl.key = key.value.trim();
        tpl.order = (tpl.order || []).filter(function (k) {
          return H.templateKeys(tpl).indexOf(k) >= 0;
        });
        tplChanged();
      });
      var dflt = document.createElement('input');
      dflt.type = 'text';
      dflt.value = fl.default;
      dflt.spellcheck = false;
      dflt.setAttribute('aria-label', tr('Valeur par défaut, ligne {n}', { n: n }));
      dflt.placeholder = tr('Valeur par défaut');
      dflt.addEventListener('input', function () { fl.default = dflt.value; tplChanged(); });
      var beh = document.createElement('select');
      fillSelect(beh, BEHAVIOR_LABELS, fl.behavior);
      beh.setAttribute('aria-label', tr('Comportement, ligne {n}', { n: n }));
      beh.addEventListener('change', function () { fl.behavior = beh.value; tplChanged(); });
      var spaceLbl = makeEl('label', 'tpl-space');
      var space = document.createElement('input');
      space.type = 'checkbox';
      space.checked = fl.space !== false;
      space.title = tr('Espace après « : » (« name: x; » ou « mode:8; »)');
      space.setAttribute('aria-label', tr('Espace après les deux-points, ligne {n}', { n: n }));
      space.addEventListener('change', function () { fl.space = space.checked; tplChanged(); });
      spaceLbl.appendChild(space);
      spaceLbl.appendChild(makeEl('span', 'tpl-space-text', tr('espace')));
      var ch = document.createElement('select');
      fillSelect(ch, CHOICE_LABELS, fl.choices || '');
      ch.title = tr('Pour « Demander » : liste proposée au lieu d\'une saisie libre');
      ch.setAttribute('aria-label', tr('Choix proposés, ligne {n}', { n: n }));
      ch.addEventListener('change', function () { fl.choices = ch.value; tplChanged(); });
      [key, dflt, beh, spaceLbl, ch].forEach(function (w) { row.appendChild(w); });
      rowButtons(row, i);
      host.appendChild(row);
    });
    $('tpl-unknown').value = tpl.unknown;
    $('tpl-comments').value = tpl.comments;
    if (focusRow != null && focusRow >= 0) {
      var rows = host.querySelectorAll('.tpl-field:not(.tpl-head)');
      var target = rows[focusRow] && rows[focusRow].querySelector('.tpl-move button:not([disabled])');
      if (target) target.focus();
    }
    refreshTplPreview();
  }

  async function refreshTplPreview() {
    var seq = ++tplPreviewSeq;
    var tpl = tplCurrent;
    var err = '';
    var text = '';
    try {
      H.validateTemplate(tpl);
      var res = await H.applyTemplate(tpl, H.parseHeader(SAMPLE_HEADER),
        async function (key) { return '‹' + key + ' ?›'; },
        H.defaultContext('exemple.gabc'));
      text = res.text + '%%';
      if (res.notes.length) text += '\n\n' + res.notes.map(function (n) { return '% ' + n; }).join('\n');
    } catch (e) {
      err = e.message;
    }
    if (seq !== tplPreviewSeq) return;
    $('tpl-error').textContent = err;
    $('tpl-preview').textContent = text;
  }

  function fillTplMap() {
    var host = $('tpl-map');
    host.innerHTML = '';
    var names = tplNames();
    Object.keys(H.OFFICE).sort(function (a, b) { return a - b; }).forEach(function (k) {
      var office = H.OFFICE[k];
      var id = 'tpl-map-' + k;
      var label = makeEl('label', '', office);
      label.htmlFor = id;
      var sel = document.createElement('select');
      sel.id = id;
      fillSelect(sel, [['', tr('(modèle par défaut)')]].concat(names.map(function (n) { return [n, tplLabel(n)]; })),
                 tplWork.officeMap[office] || '');
      sel.addEventListener('change', function () {
        if (sel.value) tplWork.officeMap[office] = sel.value;
        else delete tplWork.officeMap[office];
        tplDirty = true;
      });
      host.appendChild(label);
      host.appendChild(sel);
    });
  }

  async function askTplName(title, initial) {
    var name = await showModal({ title: title, body: tr('Nom du modèle :'), input: 'text', initial: initial || '' });
    name = (name || '').trim();
    if (!name) return null;
    if (tplNames().indexOf(name) >= 0) {
      await showModal({ title: title, body: tr('« {name} » existe déjà.', { name: name }) });
      return null;
    }
    return name;
  }

  function uniqueName(base) {
    var name = base, n = 2;
    while (tplNames().indexOf(name) >= 0) name = base + ' (' + (n++) + ')';
    return name;
  }

  function downloadJson(text, fileName) {
    var blob = new Blob([text], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);
    }, 400);
  }

  function openTemplatesDialog() {
    var store = H.loadStore();
    tplWork = store.clone();
    tplCurrent = null;
    tplDirty = false;
    var warn = $('tpl-warn');
    warn.hidden = !store.loadError;
    warn.textContent = store.loadError
      ? tr('Les modèles enregistrés sont illisibles ({error}) : le modèle Classique est affiché. « Enregistrer » les remplacera, après confirmation.',
        { error: store.loadError })
      : '';
    fillTplSelect(tplWork.default);
    fillTplMap();
    openDialog(tplModal);
  }

  async function closeTemplatesDialog() {
    if (tplDirty) {
      var r = await showModal({
        title: tr('Modèles d\'en-tête'),
        body: tr('Abandonner les modifications des modèles ?'),
        buttons: [
          { label: tr('Continuer à modifier'), cls: '', value: 'stay' },
          { label: tr('Abandonner'), cls: 'danger', value: 'discard' }
        ]
      });
      if (r !== 'discard') return;
    }
    tplDirty = false;
    closeDialog(tplModal);
  }

  async function saveTemplates() {
    var stored = H.loadStore();
    var overwrite = false;
    if (stored.loadError) {
      var r = await showModal({
        title: tr('Modèles d\'en-tête'),
        body: tr('Les modèles enregistrés dans ce navigateur sont illisibles ({error}). Les remplacer ? L\'ancienne valeur est gardée en copie.',
          { error: stored.loadError }),
        buttons: [
          { label: tr('Annuler'), cls: '', value: 'cancel' },
          { label: tr('Remplacer'), cls: 'danger', value: 'ok' }
        ]
      });
      if (r !== 'ok') return;
      overwrite = true;
    }
    try {
      H.saveStore(tplWork, null, { overwriteUnreadable: overwrite });
    } catch (e) {
      $('tpl-error').textContent = e.message;
      setStatus(tr('Modèles non enregistrés : {error}', { error: e.message }), 'error');
      return;
    }
    storeWarned = false;
    tplDirty = false;
    closeDialog(tplModal);
    if (hdrModal.open) fillTemplateSelect();
    setStatus(tr('Modèles d\'en-tête enregistrés.'), 'ok');
  }

  $('tpl-select').addEventListener('change', function () {
    tplCurrent = tplWork.get(this.value);
    renderTplFields();
  });
  $('tpl-unknown').addEventListener('change', function () { tplCurrent.unknown = this.value; tplChanged(); });
  $('tpl-comments').addEventListener('change', function () { tplCurrent.comments = this.value; tplChanged(); });
  $('tpl-add').addEventListener('click', function () {
    tplCurrent.layout.push(H.field('occasion', 'keep'));
    renderTplFields();
    tplChanged();
    var keys = $('tpl-fields').querySelectorAll('.tpl-field:not(.tpl-head) input[type="text"]');
    if (keys.length) { keys[keys.length - 2].focus(); keys[keys.length - 2].select(); }
  });
  $('tpl-sep').addEventListener('click', function () {
    tplCurrent.layout.push(H.separator());
    renderTplFields();
    tplChanged();
  });
  $('tpl-new').addEventListener('click', async function () {
    var name = await askTplName(tr('Nouveau modèle'));
    if (!name) return;
    tplWork.templates.push({ name: name, layout: [H.field('name', 'keep')], order: [],
                             unknown: 'keep', comments: 'keep' });
    fillTplSelect(name);
    fillTplMap();
    tplChanged();
  });
  $('tpl-dup').addEventListener('click', async function () {
    var name = await askTplName(tr('Dupliquer'), tr('{name} (copie)', { name: tplLabel(tplCurrent.name) }));
    if (!name) return;
    var copy = H.cloneTemplate(tplCurrent);
    copy.name = name;
    tplWork.templates.push(copy);
    fillTplSelect(name);
    fillTplMap();
    tplChanged();
  });
  $('tpl-rename').addEventListener('click', async function () {
    var old = tplCurrent.name;
    var name = await askTplName(tr('Renommer'), old);
    if (!name) return;
    tplCurrent.name = name;
    if (tplWork.default === old) tplWork.default = name;
    Object.keys(tplWork.officeMap).forEach(function (k) {
      if (tplWork.officeMap[k] === old) tplWork.officeMap[k] = name;
    });
    fillTplSelect(name);
    fillTplMap();
    tplChanged();
  });
  $('tpl-delete').addEventListener('click', async function () {
    if (tplWork.templates.length === 1) {
      showModal({ title: tr('Supprimer'), body: tr('Il faut garder au moins un modèle.') });
      return;
    }
    var name = tplCurrent.name;
    var r = await showModal({
      title: tr('Supprimer'),
      body: tr('Supprimer le modèle « {name} » ?', { name: tplLabel(name) }),
      buttons: [{ label: tr('Annuler'), cls: '', value: 'no' },
                { label: tr('Supprimer'), cls: 'danger', value: 'yes' }]
    });
    if (r !== 'yes') return;
    tplWork.templates = tplWork.templates.filter(function (t) { return t.name !== name; });
    if (tplWork.default === name) tplWork.default = tplWork.templates[0].name;
    Object.keys(tplWork.officeMap).forEach(function (k) {
      if (tplWork.officeMap[k] === name) delete tplWork.officeMap[k];
    });
    tplCurrent = null;
    fillTplSelect(tplWork.default);
    fillTplMap();
    tplChanged();
  });
  $('tpl-default').addEventListener('click', function () {
    tplWork.default = tplCurrent.name;
    fillTplSelect(tplCurrent.name);
    tplChanged();
  });
  $('tpl-reset').addEventListener('click', async function () {
    var classic = H.classicTemplate();
    var existing = tplWork.get(H.CLASSIC_NAME);
    if (existing) {
      var r = await showModal({
        title: tr('Rétablir Classique'),
        body: tr('Remplacer le modèle « Classique » par celui d\'origine ?'),
        buttons: [{ label: tr('Annuler'), cls: '', value: 'no' },
                  { label: tr('Remplacer'), cls: 'primary', value: 'yes' }]
      });
      if (r !== 'yes') return;
      tplWork.templates[tplWork.templates.indexOf(existing)] = classic;
    } else {
      tplWork.templates.unshift(classic);
    }
    tplCurrent = null;
    fillTplSelect(H.CLASSIC_NAME);
    fillTplMap();
    tplChanged();
  });
  $('tpl-export').addEventListener('click', function () {
    try {
      H.validateTemplate(tplCurrent);
    } catch (e) {
      $('tpl-error').textContent = e.message;
      return;
    }
    var one = new H.Store([H.cloneTemplate(tplCurrent)], tplCurrent.name, {});
    var safe = tplCurrent.name.replace(/[\\/:*?"<>|]+/g, '_');
    downloadJson(JSON.stringify(one.toJson(), null, 2) + '\n', safe + '.json');
    setStatus(tr('Modèle « {name} » exporté.', { name: tplLabel(tplCurrent.name) }), 'ok');
  });
  $('tpl-import').addEventListener('click', function () {
    var input = $('tpl-file');
    input.onchange = async function () {
      var file = this.files[0];
      this.value = '';
      if (!file) return;
      var incoming;
      try {
        incoming = H.storeFromJson(JSON.parse(await file.text()));
      } catch (e) {
        showModal({ title: tr('Importer'), body: tr('Import impossible : {error}', { error: e.message }) });
        return;
      }
      var added = incoming.templates.map(function (t) {
        t.name = uniqueName(t.name);
        tplWork.templates.push(t);
        return t.name;
      });
      fillTplSelect(added[0]);
      fillTplMap();
      tplChanged();
      setStatus(tr('Modèles ajoutés : {names} (pas encore enregistrés).', { names: added.join(', ') }), 'ok');
    };
    input.click();
  });
  $('tpl-save').addEventListener('click', saveTemplates);
  $('tpl-cancel').addEventListener('click', closeTemplatesDialog);
  tplModal.addEventListener('cancel', function (e) {
    e.preventDefault();
    closeTemplatesDialog();
  });

  /* ================= Fichiers ================= */

  function setFileName(name) {
    state.fileName = name;
    setModeFor(name);
    refreshStatus();
  }

  function applyContent(text, name) {
    state.suppressChange = true;
    cm.setValue(text);
    state.suppressChange = false;
    state.dirty = false;
    setFileName(name);
    updateNeumeInput();
    schedulePreview();
  }

  async function newFile() {
    state.fileHandle = null;
    state.fileFormat = null;
    // En-tete du modele d'en-tete par defaut (Classique au depart).
    var text = await newGabcText();
    applyContent(text, 'nouveau.gabc');
    // Meme regle que l'ouverture : un brouillon « nouveau.gabc »
    // plus recent que le gabarit est propose.
    await proposeDraft('nouveau.gabc', text);
    setStatus(tr('Nouveau fichier .gabc'));
  }

  // Lit le fichier sans alterer son format (textfile.js) : le BOM, les
  // fins de ligne et l'encodage sont repris a l'enregistrement.
  async function openFile(file, handle) {
    var read = await TF.readFile(file);
    state.fileHandle = handle || null;
    state.fileFormat = read.format;
    applyContent(read.text, file.name);
    await proposeDraft(file.name, read.text);
    setStatus(read.format.converted
      ? tr('Ouvert : {file} — lu en Windows-1252 (pas en UTF-8) : il sera enregistré en UTF-8.',
           { file: file.name })
      : tr('Ouvert : {file}', { file: file.name }));
  }

  async function openFileHandle(handle) {
    await openFile(await handle.getFile(), handle);
  }

  async function openFileObject(file) {
    await openFile(file, null);
  }

  $('btn-new').addEventListener('click', async function () {
    if (!(await guardDirty())) return;
    await newFile();
  });

  // Import d'un Typo.json : il remplace les reglages de l'apercu
  // memorises dans le navigateur (le fichier n'est pas reecrit).
  async function importParamsJson(file) {
    try {
      var data = JSON.parse(await file.text());
      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        throw new Error(tr('objet JSON attendu'));
      }
      var flat = P.flattenParams(data);
      delete flat._comment;
      commitParams(flat, typeof data._comment === 'string' ? data._comment : null);
      setStatus(tr('Paramètres importés depuis {file}', { file: file.name }), 'ok');
    } catch (e) {
      setStatus(tr('JSON invalide : {error}', { error: e.message }), 'error');
    }
  }

  // Un JSON choisi par « Ouvrir… » n'est jamais importe en silence :
  // il remplacerait les parametres de l'apercu sans que le texte change.
  async function confirmJsonImport(file, handle) {
    var r = await showModal({
      title: tr('Fichier de paramètres'),
      body: tr('« {file} » est un fichier JSON, pas une partition.\n\nL\'utiliser comme paramètres de l\'aperçu (Typo.json) ? Le texte de la partition ne change pas.',
        { file: file.name }),
      buttons: [
        { label: tr('Annuler'), cls: '', value: 'cancel' },
        { label: tr('Importer les paramètres'), cls: 'primary', value: 'import' }
      ]
    });
    if (r === 'import') await importParamsJson(file);
  }

  // Selecteur de repli (<input type=file>). click() doit venir avant
  // tout await : sinon le navigateur bloque l'ouverture du selecteur.
  function pickWithInput(accept, onFile) {
    var input = $('file-input');
    input.accept = accept;
    input.onchange = function () {
      var f = this.files[0];
      this.value = '';
      if (f) onFile(f);
    };
    input.click();
  }

  async function openChosenSource(file, handle) {
    if (!(await guardDirty())) return;
    if (handle) await openFileHandle(handle);
    else await openFileObject(file);
  }

  function isJsonName(name) { return /\.json$/i.test(name || ''); }

  $('btn-open').addEventListener('click', async function () {
    if (!window.showOpenFilePicker) {
      pickWithInput('.gabc,.tex,.json', function (f) {
        if (isJsonName(f.name)) confirmJsonImport(f, null);
        else openChosenSource(f, null);
      });
      return;
    }
    var h;
    try {
      // Pas de filtre MIME : .gabc/.tex n'ont pas de type connu,
      // un filtre risquerait de les masquer dans le selecteur.
      h = (await showOpenFilePicker({ multiple: false }))[0];
    } catch (e) {
      if (e.name !== 'AbortError') setStatus(tr('Ouverture impossible : {error}', { error: e.message }), 'error');
      return;
    }
    if (isJsonName(h.name)) await confirmJsonImport(await h.getFile(), h);
    else await openChosenSource(null, h);
  });

  /* ================= Recherche GregoBase ================= */

  var gbInput = $('gb-input');
  var gbResults = $('gb-results');
  var gbList = $('gb-list');
  var gbInsertOpt = $('gb-insert');
  var gbTimer = null;
  var gbSeq = 0;
  var gbHits = [];
  var gbSel = -1;

  function gbShow(open) {
    gbResults.hidden = !open;
    gbInput.setAttribute('aria-expanded', String(open));
    if (!open) gbInput.removeAttribute('aria-activedescendant');
  }

  function gbHide() {
    gbShow(false);
    gbHits = [];
    gbSel = -1;
  }

  function gbRenderList(hits) {
    gbHits = hits || [];
    gbSel = -1;
    gbList.innerHTML = '';
    if (!gbHits.length) {
      var empty = document.createElement('div');
      empty.className = 'gb-empty';
      empty.textContent = tr('Aucun résultat.');
      gbList.appendChild(empty);
    } else {
      gbHits.forEach(function (h, i) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'gb-item';
        b.id = 'gb-opt-' + i;
        b.tabIndex = -1;
        b.setAttribute('role', 'option');
        b.setAttribute('aria-selected', 'false');
        var inc = document.createElement('span');
        inc.className = 'gb-inc';
        inc.textContent = h.incipit || ('#' + h.id);
        var meta = document.createElement('span');
        meta.className = 'gb-meta';
        var parts = [];
        if (h.version) parts.push(h.version);
        if (h.usage) parts.push(h.usage);
        if (h.mode) parts.push(tr('mode {mode}', { mode: h.mode }));
        parts.push(tr('n° {id}', { id: h.id }));
        meta.textContent = parts.join(' · ');
        b.appendChild(inc);
        b.appendChild(meta);
        b.addEventListener('mousedown', function (e) {
          // mousedown : agir avant que le input ne perde le focus.
          e.preventDefault();
          gbSelect(h, e.shiftKey);
        });
        gbList.appendChild(b);
      });
    }
    gbInput.removeAttribute('aria-activedescendant');
    gbShow(true);
  }

  function gbRenderNote(text, cls) {
    gbList.innerHTML = '';
    var d = document.createElement('div');
    d.className = cls || 'gb-loading';
    d.textContent = text;
    gbList.appendChild(d);
    gbShow(true);
  }

  function gbSearch() {
    var q = gbInput.value.trim();
    var seq = ++gbSeq;
    if (!q) { gbHide(); return; }
    gbRenderNote(tr('Recherche dans GregoBase…'));
    GB.search(q, 50).then(function (hits) {
      if (seq !== gbSeq) return;
      gbRenderList(hits);
    }).catch(function (e) {
      if (seq !== gbSeq) return;
      gbRenderNote(tr('GregoBase : {error}', { error: e.message }), 'gb-empty');
    });
  }

  function gbMove(delta) {
    if (!gbHits.length) return;
    gbSel = (gbSel + delta + gbHits.length) % gbHits.length;
    var items = gbList.querySelectorAll('.gb-item');
    items.forEach(function (el, i) {
      el.classList.toggle('sel', i === gbSel);
      el.setAttribute('aria-selected', String(i === gbSel));
      if (i === gbSel) {
        el.scrollIntoView({ block: 'nearest' });
        gbInput.setAttribute('aria-activedescendant', el.id);
      }
    });
  }

  // Corps d'un .gabc (apres la ligne « %% ») ; le texte entier s'il n'a
  // pas d'en-tete (gabc_body du bureau).
  function gabcBody(text) {
    var m = /^%%[ \t]*$/m.exec(text);
    return m ? text.slice(m.index + m[0].length).replace(/^\n+/, '') : text;
  }

  // « Insérer au curseur » (comme le bureau) : le document a deja son
  // en-tete, on n'insere que les neumes, sinon le fichier aurait deux
  // en-tetes et deux %%. Ctrl+Z annule l'insertion.
  async function gbInsertAtCursor(hit) {
    setStatus(tr('GregoBase : téléchargement de la partition…'));
    try {
      var text = (await GB.loadGabc(hit.id)).replace(/\r\n?/g, '\n');
      if (/^%%[ \t]*$/m.test(cm.getValue())) text = gabcBody(text);
      if (!/\n$/.test(text)) text += '\n';
      var cur = cm.getCursor();
      if (cur.ch !== 0) text = '\n' + text;
      cm.replaceRange(text, cur);
      if (mqMobile.matches && layout.view !== 'code') { layout.view = 'code'; applyLayout(); }
      cm.focus();
      setStatus(tr('Inséré au curseur : {title}', { title: hit.incipit || tr('n° {id}', { id: hit.id }) }), 'ok');
    } catch (e) {
      setStatus('GregoBase : ' + e.message, 'error');
    }
  }

  async function gbSelect(hit, insert) {
    gbHide();
    gbInput.value = '';
    gbInput.blur();
    if (insert || (gbInsertOpt && gbInsertOpt.checked)) {
      await gbInsertAtCursor(hit);
      return;
    }
    if (!(await guardDirty())) return;
    setStatus(tr('GregoBase : téléchargement de la partition…'));
    try {
      // ~8 400 chants GregoBase sont en CRLF : l'editeur travaille en LF.
      var text = (await GB.loadGabc(hit.id)).replace(/\r\n?/g, '\n');
      var name = 'gregobase-' + hit.id + '.gabc';
      state.fileHandle = null;
      state.fileFormat = null;
      applyContent(text, name);
      await proposeDraft(name, text);
      setStatus(tr('Ouvert : {file}', { file: name }) +
        (hit.incipit ? ' — ' + hit.incipit : ''));
    } catch (e) {
      setStatus('GregoBase : ' + e.message, 'error');
    }
  }

  if (GB && gbInput && gbResults) {
    gbInput.addEventListener('input', function () {
      clearTimeout(gbTimer);
      gbTimer = setTimeout(gbSearch, 250);
    });
    gbInput.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); gbMove(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); gbMove(-1); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        if (gbSel >= 0 && gbHits[gbSel]) gbSelect(gbHits[gbSel], e.shiftKey);
        else if (gbHits.length === 1) gbSelect(gbHits[0], e.shiftKey);
      } else if (e.key === 'Escape') { gbHide(); }
    });
    gbInput.addEventListener('focus', function () {
      if (gbInput.value.trim()) gbSearch();
    });
    document.addEventListener('mousedown', function (e) {
      if (!gbResults.contains(e.target) && e.target !== gbInput) gbHide();
    });
    // La case « Insérer au curseur » ne doit pas retirer le focus du
    // champ de recherche (fleches et Entree restent actives).
    $('gb-foot').addEventListener('mousedown', function (e) { e.preventDefault(); });
  }

  // Retourne true si le fichier a ete enregistre, false sinon
  // (annulation ou erreur) — utilise par guardDirty().
  async function saveCurrent() {
    // Texte a ecrire avec le format du fichier lu (BOM, CRLF), en UTF-8.
    var text = TF.encode(cm.getValue(), state.fileFormat);
    var name = state.fileName || 'nouveau.gabc';
    var downloaded = false;
    if (!name.toLowerCase().endsWith('.gabc') &&
        !name.toLowerCase().endsWith('.tex')) {
      name += '.gabc';
    }
    try {
      if (state.fileHandle) {
        var writable = await state.fileHandle.createWritable();
        await writable.write(text);
        await writable.close();
      } else if (window.showSaveFilePicker) {
        // Fichier sans emplacement (nouveau, GregoBase) : l'utilisateur
        // choisit ou l'ecrire ; les enregistrements suivants y vont.
        var picked;
        try {
          picked = await showSaveFilePicker({ suggestedName: name });
        } catch (e) {
          if (e.name === 'AbortError') {
            setStatus(tr('Enregistrement annulé.'));
            return false;
          }
          throw e;
        }
        var wp = await picked.createWritable();
        await wp.write(text);
        await wp.close();
        clearDraft(name);
        state.fileHandle = picked;
        name = picked.name;
        setFileName(name);
      } else {
        // Telechargement simple (navigateur sans File System Access).
        downloaded = true;
        var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = name;
        document.body.appendChild(a);
        a.click();
        setTimeout(function () {
          document.body.removeChild(a);
          URL.revokeObjectURL(a.href);
        }, 400);
      }
      clearDraft(name);
      state.dirty = false;
      // Un fichier lu en Windows-1252 est desormais en UTF-8.
      if (state.fileFormat && state.fileFormat.converted) {
        state.fileFormat = Object.assign({}, state.fileFormat,
          { encoding: 'utf-8', converted: false });
      }
      refreshStatus();
      setStatus(downloaded
        ? tr('Téléchargé : {file} (dossier des téléchargements)', { file: name })
        : tr('Enregistré : {file}', { file: name }), 'ok');
      return true;
    } catch (e) {
      setStatus(tr('Enregistrement impossible : {error}', { error: e.message }), 'error');
      return false;
    }
  }

  $('btn-save').addEventListener('click', saveCurrent);

  /* ---------- Largeur de l'apercu (auto / fixe JSON) ------------- */

  var widthSel = $('preview-width');
  if (widthSel && Prev.setWidthMode) {
    widthSel.value = Prev.widthMode ? Prev.widthMode() : 'auto';
    widthSel.addEventListener('change', function () {
      Prev.setWidthMode(this.value);
      // Re-render immediat avec la nouvelle largeur de composition.
      schedulePreview();
    });
  }

  /* ================= Export du rendu ================= */

  var exportFormat = $('export-format');
  Object.keys(Prev.PAGE_FORMATS).forEach(function (k) {
    var opt = document.createElement('option');
    opt.value = k;
    opt.textContent = tr(Prev.PAGE_FORMATS[k].label);
    exportFormat.appendChild(opt);
  });
  exportFormat.value = 'auto';
  var savedFormat = readUi('gabc-export-format', '');
  if (savedFormat && Prev.PAGE_FORMATS[savedFormat]) exportFormat.value = savedFormat;
  exportFormat.addEventListener('change', function () {
    writeUi('gabc-export-format', this.value);
  });

  // Nom des fichiers exportes : « name: » de l'en-tete, sinon le nom
  // du fichier sans extension.
  function exportStem(src) {
    var base = (state.fileName || '').replace(/\.(gabc|tex)$/i, '');
    return Prev.stemFrom(src, base || 'partition');
  }

  var exportBusy = false;

  // L'export rend le texte courant hors ecran : il ne depend ni de
  // l'apercu (ferme, ou en retard de 400 ms sur la frappe) ni de sa
  // largeur pour les formats de page.
  function doExport(kind) {
    if (exportBusy) return;
    var fmt = exportFormat.value;
    var src = cm.getValue();
    var label = kind === 'jpg' ? 'JPEG' : kind.toUpperCase();
    exportBusy = true;
    ['btn-exp-svg', 'btn-exp-png', 'btn-exp-jpg'].forEach(function (id) { $(id).disabled = true; });
    setStatus(tr('Export {kind} en cours…', { kind: label }));
    Prev.exportScore(kind, fmt, src, effectiveParams(), {
      stem: exportStem(src),
      liveWidth: previewOpen ? chantHost.clientWidth : 0,
      scale: 2,
      quality: 0.92
    }).then(function (r) {
      var v = { kind: label, format: tr(Prev.PAGE_FORMATS[fmt].label), pages: r.pages };
      var done = r.pages > 1
        ? tr('Export {kind} ({format}) : {pages} pages terminé', v)
        : tr('Export {kind} ({format}) terminé', v);
      setStatus(done + (r.reduced ? tr(', image réduite (taille maximale du navigateur)') : '') + '.', 'ok');
    }).catch(function (e) {
      setStatus(tr('Export impossible : {error}', { error: e.message }), 'error');
    }).then(function () {
      exportBusy = false;
      ['btn-exp-svg', 'btn-exp-png', 'btn-exp-jpg'].forEach(function (id) { $(id).disabled = false; });
    });
  }

  $('btn-exp-svg').addEventListener('click', function () { doExport('svg'); });
  $('btn-exp-png').addEventListener('click', function () { doExport('png'); });
  $('btn-exp-jpg').addEventListener('click', function () { doExport('jpg'); });

  /* ================= Init ================= */

  buildPalette();
  loadStoredParams();
  buildParamsPane();
  refreshStatus();
  updateNeumeInput();

  // Etat memorise des panneaux. Premiere visite : la palette est
  // fermee (comme au bureau) et l'apercu ouvert sur un grand ecran.
  layout.palette = readUi('gabc-ui-palette', '0') === '1';
  layout.preview = readUi('gabc-ui-preview', window.innerWidth > 1200 ? '1' : '0') === '1';
  applyLayout();
  if (mqMobile.addEventListener) mqMobile.addEventListener('change', applyLayout);
  else if (mqMobile.addListener) mqMobile.addListener(applyLayout);

  /* ---------- Menu « ⋯ » des petits ecrans ---------- */

  // Sous 600 px, les actions secondaires (En-tete, Nettoyer,
  // Style, JSON) sont deplacees dans le menu ; elles reviennent a leur
  // place au-dela. Deplacer les noeuds garde leurs ecouteurs.
  (function initToolbarMenu() {
    var mqCompact = window.matchMedia('(max-width: 600px)');
    var menu = $('tb-menu'), more = $('btn-more');
    var items = Array.prototype.slice.call(
      document.querySelectorAll('#ed-toolbar > .tb-secondary'));
    items.forEach(function (el) {
      var mark = document.createComment('tb');
      el.parentNode.insertBefore(mark, el);
      el._home = mark;
    });
    function setOpen(open) {
      menu.hidden = !open;
      more.setAttribute('aria-expanded', String(open));
    }
    function place() {
      items.forEach(function (el) {
        if (mqCompact.matches) menu.appendChild(el);
        else el._home.parentNode.insertBefore(el, el._home.nextSibling);
      });
      setOpen(false);
    }
    more.addEventListener('click', function () { setOpen(menu.hidden); });
    // Une action du menu le referme (pas la case æ/œ ni le style).
    menu.addEventListener('click', function (e) {
      if (e.target.closest('button')) setOpen(false);
    });
    document.addEventListener('pointerdown', function (e) {
      if (!menu.hidden && !menu.contains(e.target) && e.target !== more) setOpen(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !menu.hidden) { setOpen(false); more.focus(); }
    });
    place();
    if (mqCompact.addEventListener) mqCompact.addEventListener('change', place);
    else if (mqCompact.addListener) mqCompact.addListener(place);
  })();

  /* ---------- Bandeau beta refermable ---------- */

  if (readUi('gabc-beta-hidden', '0') === '1') $('beta-banner').hidden = true;
  $('beta-close').addEventListener('click', function () {
    $('beta-banner').hidden = true;
    writeUi('gabc-beta-hidden', '1');
    requestAnimationFrame(function () { cm.refresh(); });
  });

  /* ---------- Navigateurs sans File System Access ---------- */

  // iOS, Firefox, Safari : pas d'ecriture sur le disque, les fichiers
  // sont telecharges.
  (function initCapabilities() {
    if (!window.showOpenFilePicker) $('status-limited').hidden = false;
  })();

  /* ---------- Raccourcis clavier ---------- */

  // Ctrl/Cmd+S enregistre, Ctrl/Cmd+O ouvre (aussi depuis CodeMirror :
  // ecoute en phase de capture). Inactifs quand une modale est ouverte.
  document.addEventListener('keydown', function (e) {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
    var k = (e.key || '').toLowerCase();
    if (k !== 's' && k !== 'o') return;
    e.preventDefault();
    if (anyDialogOpen()) return;
    if (k === 's') saveCurrent();
    else $('btn-open').click();
  }, true);

  /* ---------- Clavier virtuel ---------- */

  // Sur ecran tactile, la page suit la zone visible : le clavier
  // virtuel ne cache plus la barre d'outils ni la ligne en cours.
  if (window.visualViewport && window.matchMedia('(pointer: coarse)').matches) {
    var vv = window.visualViewport;
    var fitViewport = function () {
      document.body.style.height = Math.round(vv.height) + 'px';
      if (window.scrollY) window.scrollTo(0, 0);
    };
    vv.addEventListener('resize', fitViewport);
    fitViewport();
  }

  // Parametres : valeurs par defaut + reglages memorises.
  reloadParamWidgets();

  // Premier affichage : en-tete du modele par defaut de l'utilisateur
  // (le texte de depart est celui du modele Classique).
  newGabcText().then(function (text) {
    if (text === NEW_GABC_TEMPLATE || state.fileName || state.dirty ||
        cm.getValue() !== NEW_GABC_TEMPLATE) return;
    state.suppressChange = true;
    cm.setValue(text);
    cm.clearHistory();
    state.suppressChange = false;
    schedulePreview();
  });

  // Warn si fermeture avec modifications (les reglages de l'apercu
  // sont deja memorises dans le navigateur).
  window.addEventListener('beforeunload', function (e) {
    if (state.dirty) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

})();
