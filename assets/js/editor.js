/* Éditeur web gabc-tools — orchestration UI.
 * Reproduit SourceEditorDialog : palette symboles, editeur CodeMirror
 * colore, apercu ExSurge en direct, panneau parametres (JSON Typo),
 * nettoyage GABC, aide symboles, import/export de fichiers.
 */
(function () {
  'use strict';

  var P = window.GABCParams;
  var Pal = window.GABCPalette;
  var Prev = window.GABCPreview;
  var Cleaner = window.GABCCleaner;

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
    dirHandle: null,         // FileSystemDirectoryHandle
    dirFiles: [],            // [{name, handle?|file?}]
    dirIndex: -1,
    paramsFile: null,        // {name, handle?|file?, data}
    paramsCache: {},
    paramsLoaded: false,
    paramOverrides: {},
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

  function setStatus(msg) { statusMsg.textContent = msg; }

  function refreshStatus() {
    statusFile.textContent = state.fileName ? state.fileName : 'nouveau.gabc';
    statusMod.textContent = state.dirty ? '● modifié' : '';
    $('btn-clean').disabled =
      !cm.getValue().includes('%%') ||
      ((state.fileName || '').toLowerCase().endsWith('.tex'));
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

  var draftTimer = null;
  function draftKey() { return 'gabc-draft:' + (state.fileName || 'nouveau.gabc'); }
  function saveDraft() {
    clearTimeout(draftTimer);
    draftTimer = setTimeout(function () {
      try { localStorage.setItem(draftKey(), cm.getValue()); } catch (e) {}
    }, 600);
  }
  function loadDraft(name) {
    try {
      var d = localStorage.getItem('gabc-draft:' + name);
      return d;
    } catch (e) { return null; }
  }
  function clearDraft(name) {
    try { localStorage.removeItem('gabc-draft:' + (name || state.fileName || 'nouveau.gabc')); } catch (e) {}
  }

  /* ================= Apercu ExSurge ================= */

  var liveTimer = null;
  var previewOpen = false;

  function effectiveParams() {
    var values = Object.assign({}, P.DEFAULT_PARAM, state.paramsCache,
                               state.paramOverrides);
    // Normalise les booleens saisis en chaines (meme regle que le
    // compositeur Python) pour que l'apercu les interprete bien.
    Object.keys(values).forEach(function (k) {
      var v = values[k];
      if (typeof v === 'string' && P.isBoolValue(v) &&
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

  function pushPreview() {
    if (!previewOpen) return;
    // Un seul rendu a la fois : sur les partitions longues, chaque
    // layout ExSurge est couteux — on garde seulement la derniere
    // version demandee dans la file.
    if (state._pvBusy) { state._pvQueued = true; return; }
    state._pvBusy = true;
    state._pvQueued = false;
    Prev.renderGabc(cm.getValue(), effectiveParams(), chantHost,
      function () {
        state._pvBusy = false;
        if (state._pvQueued) {
          state._pvQueued = false;
          pushPreview();
        }
      });
  }

  function togglePreview(open) {
    previewOpen = open;
    previewPane.style.display = open ? 'flex' : 'none';
    $('btn-preview').classList.toggle('active', open);
    if (open) {
      pushPreview();
      // Re-render au redimensionnement. On observe le panneau (pas
      // #chant) : sa largeur ne depend pas de la scrollbar verticale
      // du score, ce qui evite une boucle de re-renders (clignotement).
      if (!state._ro) {
        state._lastPreviewW = 0;
        state._ro = new ResizeObserver(function () {
          var w = previewPane.clientWidth;
          if (Math.abs(w - state._lastPreviewW) > 2) {
            state._lastPreviewW = w;
            schedulePreview();
          }
        });
        state._ro.observe(previewPane);
      }
    }
  }

  $('btn-preview').addEventListener('click', function () {
    togglePreview(!previewOpen);
  });
  $('btn-preview-close').addEventListener('click', function () {
    togglePreview(false);
  });

  /* Redimensionnement manuel du volet apercu (poignee a gauche). */
  (function initPreviewResizer() {
    var rz = $('preview-resizer');
    if (!rz) return;
    try {
      var saved = parseInt(localStorage.getItem('gabc-preview-width'), 10);
      if (saved >= 200 && saved <= 1200) {
        previewPane.style.width = saved + 'px';
      }
    } catch (e) {}
    rz.addEventListener('mousedown', function (e) {
      e.preventDefault();
      var startX = e.clientX;
      var startW = previewPane.getBoundingClientRect().width;
      rz.classList.add('drag');
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
      function mv(ev) {
        var w = Math.round(
          Math.min(900, Math.max(220, startW + (startX - ev.clientX))));
        previewPane.style.width = w + 'px';
      }
      function up() {
        document.removeEventListener('mousemove', mv);
        document.removeEventListener('mouseup', up);
        rz.classList.remove('drag');
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
        try {
          localStorage.setItem('gabc-preview-width',
            String(previewPane.getBoundingClientRect().width | 0));
        } catch (e2) {}
        schedulePreview();
      }
      document.addEventListener('mousemove', mv);
      document.addEventListener('mouseup', up);
    });
  })();

  /* ================= Parametres (panneau + JSON) ================= */

  var paramWidgets = {}; // key -> {el, kind}
  var fontDatalistBuilt = false;

  function buildParamsPane() {
    var pane = paramsPane;
    pane.innerHTML = '';
    paramWidgets = {};
    P.PREVIEW_PARAMS.forEach(function (sec) {
      var title = sec[0], entries = sec[1];
      var h = document.createElement('h5');
      h.textContent = title;
      pane.appendChild(h);
      entries.forEach(function (entry) {
        var key = entry[0], label = entry[1], kind = entry[2];
        var row = document.createElement('div');
        row.className = 'param-row';
        var lab = document.createElement('label');
        lab.textContent = label;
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
        } else if (kind === 'color') {
          w = document.createElement('input');
          w.type = 'text';
        } else if (kind === 'int') {
          w = document.createElement('input');
          w.type = 'number';
          w.min = 8; w.max = 48;
        } else {
          w = document.createElement('input');
          w.type = 'text';
        }
        w.addEventListener('input', function () { onParamChanged(key, w, kind); });
        w.addEventListener('change', function () { onParamChanged(key, w, kind); });
        row.appendChild(w);
        var sw = null;
        if (kind === 'color') {
          // Palette de tons nommes (compatibles CSS et LaTeX/xcolor).
          sw = document.createElement('span');
          sw.className = 'param-swatches';
          P.COLOR_PRESETS.forEach(function (preset) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'swatch';
            b.style.background = preset[1];
            b.title = preset[0];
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
        return '<option value="' + f.replace(/"/g, '&quot;') + '">';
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
  }

  function onParamChanged(key, el, kind) {
    var v;
    if (kind === 'bool') v = el.checked;
    else if (kind === 'int') v = String(el.value);
    else v = el.value;
    state.paramOverrides[key] = v;
    syncSwatch(paramWidgets[key]);
    schedulePreview();
  }

  $('btn-params').addEventListener('click', function () {
    paramsPane.classList.toggle('open');
    this.classList.toggle('active', paramsPane.classList.contains('open'));
  });

  /* ---------- Recherche du JSON de parametres (regle du composer) */

  async function findParamsFile() {
    if (!state.dirHandle && !state.dirFiles.length) return null;
    var files = state.dirFiles.filter(function (f) {
      return /\.json$/i.test(f.name);
    });
    if (!files.length) return null;
    var typo = files.filter(function (f) { return /typo/i.test(f.name); });
    var candidates = typo.length ? typo : files;
    // Plus recent par derniere modification.
    var best = null, bestTime = -1;
    for (var i = 0; i < candidates.length; i++) {
      var f = candidates[i];
      var t = -1;
      try {
        var file = f.handle ? await f.handle.getFile() : f.file;
        t = file.lastModified || 0;
      } catch (e) {}
      if (t > bestTime) { bestTime = t; best = f; }
    }
    return best || null;
  }

  async function loadParams() {
    state.paramsLoaded = true;
    state.paramsCache = {};
    state.paramsFile = await findParamsFile();
    if (!state.paramsFile) { reloadParamWidgets(); return; }
    try {
      var file = state.paramsFile.handle
        ? await state.paramsFile.handle.getFile()
        : state.paramsFile.file;
      var text = await file.text();
      var data = JSON.parse(text);
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        state.paramsCache = data;
      }
    } catch (e) {
      setStatus('JSON de parametres illisible : ' + e.message);
    }
    reloadParamWidgets();
  }

  async function persistParams() {
    if (!state.paramOverrides || !Object.keys(state.paramOverrides).length) {
      return;
    }
    if (!state.dirHandle && !state.dirFiles.length) {
      // Pas de dossier : on ne peut pas ecrire le JSON a cote —
      // on le propose en telechargement.
      downloadParamsJson();
      state.paramOverrides = {};
      return;
    }
    try {
      var data = {};
      if (state.paramsFile) {
        try {
          var file = state.paramsFile.handle
            ? await state.paramsFile.handle.getFile()
            : state.paramsFile.file;
          var parsed = JSON.parse(await file.text());
          if (parsed && typeof parsed === 'object') data = parsed;
        } catch (e) {}
      } else {
        data = Object.assign({}, P.DEFAULT_PARAM);
      }
      Object.assign(data, state.paramOverrides);
      var target = state.paramsFile;
      var writable = null;
      if (target && target.handle) {
        writable = await target.handle.createWritable();
      } else if (state.dirHandle && !target) {
        // Comme le bureau : cree Typo.json si aucun JSON n'existe.
        var fh = await state.dirHandle.getFileHandle('Typo.json',
                                                    { create: true });
        writable = await fh.createWritable();
        data = Object.assign({}, P.DEFAULT_PARAM, data);
        state.paramsFile = { name: 'Typo.json', handle: fh };
      } else {
        // Fallback input webkitdirectory : pas d'ecriture possible.
        downloadParamsJson(data);
        state.paramOverrides = {};
        reloadParamWidgets();
        return;
      }
      await writable.write(JSON.stringify(data, null, 4) + '\n');
      await writable.close();
      state.paramOverrides = {};
      state.paramsLoaded = false;
      reloadParamWidgets();
      setStatus('Parametres enregistres dans ' + (target ? target.name : 'Typo.json'));
    } catch (e) {
      setStatus('Impossible d\'ecrire le JSON : ' + e.message);
    }
  }

  function downloadParamsJson(dataOverride) {
    var data = dataOverride || Object.assign({},
      P.DEFAULT_PARAM, state.paramsCache, state.paramOverrides);
    var blob = new Blob([JSON.stringify(data, null, 4) + '\n'],
                        { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'Typo.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);
    }, 400);
  }

  /* ---------- Editeur JSON complet (port JsonParamsDialog) ------ */

  function openJsonDialog() {
    var values = Object.assign({}, P.DEFAULT_PARAM, state.paramsCache,
                               state.paramOverrides);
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
        h.textContent = section;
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
      if (P.isBoolValue(v)) {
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
      fields[key] = { el: w, kind: P.isBoolValue(v) ? 'bool' : (P.isFontKey(key) ? 'font' : 'text') };
    });

    showModal({
      title: 'Parametres JSON de la partition',
      bodyEl: body,
      buttons: [
        { label: 'Annuler', cls: '', value: 'cancel' },
        { label: 'Telecharger Typo.json', cls: '', value: 'download' },
        { label: 'Enregistrer', cls: 'primary', value: 'save' }
      ]
    }).then(function (btn) {
      if (!btn) return;
      var result = {};
      Object.keys(fields).forEach(function (k) {
        var f = fields[k];
        if (f.kind === 'bool') result[k] = f.el.checked;
        else result[k] = f.el.value;
      });
      if (btn === 'save' || btn === 'download') {
        // Ecrit dans le fichier JSON du dossier si possible,
        // sinon telecharge Typo.json.
        (async function () {
          if (btn === 'save' && state.paramsFile && state.paramsFile.handle) {
            try {
              var writable = await state.paramsFile.handle.createWritable();
              await writable.write(JSON.stringify(result, null, 4) + '\n');
              await writable.close();
              setStatus('Parametres enregistrés dans ' + state.paramsFile.name);
            } catch (e) {
              downloadParamsJson(result);
            }
          } else {
            downloadParamsJson(result);
          }
          state.paramsCache = result;
          state.paramOverrides = {};
          reloadParamWidgets();
          schedulePreview();
        })();
      }
    });
  }

  $('btn-json').addEventListener('click', openJsonDialog);

  /* ================= Modales generiques ================= */

  var modalOverlay = $('prompt-modal');
  var modalTitle = $('prompt-title');
  var modalBody = $('prompt-body');
  var modalInputZone = $('prompt-input-zone');
  var modalOk = $('prompt-ok');
  var modalCancel = $('prompt-cancel');
  var modalResolver = null;

  // modale simple : body (html ou noeud), zone de saisie optionnelle,
  // boutons personnalises [{label, cls, value}]
  function showModal(opts) {
    return new Promise(function (resolve) {
      modalResolver = resolve;
      modalTitle.textContent = opts.title || '';
      modalBody.innerHTML = '';
      if (opts.bodyEl) modalBody.appendChild(opts.bodyEl);
      else if (opts.body) modalBody.textContent = opts.body;

      modalInputZone.innerHTML = '';
      modalOk.style.display = 'none';
      modalCancel.style.display = 'none';
      var actions = modalOverlay.querySelector('.modal-actions');
      // Retire les boutons custom precedents.
      Array.prototype.slice.call(actions.children).forEach(function (b) {
        if (b.id !== 'prompt-ok' && b.id !== 'prompt-cancel') b.remove();
      });

      var finish = function (value) {
        modalOverlay.style.display = 'none';
        modalResolver = null;
        resolve(value);
      };

      if (opts.input === 'text') {
        var inp = document.createElement('input');
        inp.type = 'text';
        inp.id = 'prompt-text-input';
        inp.value = opts.initial || '';
        modalInputZone.appendChild(inp);
        var submit = function () { finish(inp.value); };
        inp.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') submit();
        });
        modalOk.textContent = 'OK';
        modalOk.style.display = '';
        modalOk.onclick = submit;
        modalCancel.style.display = '';
        modalCancel.onclick = function () { finish(null); };
        setTimeout(function () { inp.focus(); inp.select(); }, 30);
      } else if (opts.input === 'select') {
        var sel = document.createElement('select');
        sel.id = 'prompt-select-input';
        opts.options.forEach(function (o) {
          var opt = document.createElement('option');
          opt.value = o[0];
          opt.textContent = o[1];
          sel.appendChild(opt);
        });
        modalInputZone.appendChild(sel);
        var submitSel = function () { finish(sel.value); };
        modalOk.textContent = 'OK';
        modalOk.style.display = '';
        modalOk.onclick = submitSel;
        modalCancel.style.display = '';
        modalCancel.onclick = function () { finish(null); };
        setTimeout(function () { sel.focus(); }, 30);
      } else {
        (opts.buttons || [{ label: 'OK', cls: 'primary', value: 'ok' }])
          .forEach(function (b) {
            var btn = document.createElement('button');
            btn.className = 'btn ' + (b.cls || '');
            btn.textContent = b.label;
            btn.onclick = function () { finish(b.value); };
            actions.appendChild(btn);
          });
      }

      modalOverlay.style.display = 'flex';
      modalOverlay.onclick = function (e) {
        if (e.target === modalOverlay) finish(null);
      };
    });
  }

  // Prompts utilises par le nettoyage GABC (remplace input() / stdin).
  var GABCDialogs = {
    ask: function (question) {
      return showModal({
        title: 'Nettoyage GABC',
        body: question,
        input: 'text'
      }).then(function (v) { return v == null ? '' : v; });
    },
    choose: function (title, table) {
      // table : [[cle, libelle], ...] -> renvoie le libelle choisi.
      var options = table.map(function (o) { return [String(o[1]), String(o[1])]; });
      return showModal({
        title: title,
        input: 'select',
        options: options
      }).then(function (v) { return v == null ? '' : v; });
    }
  };

  /* ---------- Confirmation « modifications non enregistrees » ---- */

  function confirmDiscard() {
    return showModal({
      title: 'Modifications non enregistrées',
      body: 'Le fichier actuel a été modifié. Enregistrer ?',
      buttons: [
        { label: 'Annuler', cls: '', value: 'cancel' },
        { label: 'Ignorer', cls: 'danger', value: 'discard' },
        { label: 'Enregistrer', cls: 'primary', value: 'save' }
      ]
    });
  }

  async function guardDirty() {
    if (!state.dirty) return true;
    var r = await confirmDiscard();
    if (r === 'save') { await saveCurrent(); return true; }
    if (r === 'discard') { state.dirty = false; return true; }
    return false;
  }

  /* ================= Palette symboles ================= */

  var palButtons = {};   // key -> button
  var palJobs = {};      // key -> {s, k}
  var palStatic = {};    // key -> dataURL ou 'text'

  function iconJobFor(sectionTitle, entry) {
    var iconText = entry[0], snippet = entry[1], mode = entry[3];
    if (mode === 'note' || mode === 'complex') {
      var k = null;
      if (sectionTitle === 'Clefs') k = 'clef';
      else if (sectionTitle === 'Altérations & accents' &&
               iconText.indexOf('gr') === 0 &&
               /^\d+$/.test(iconText.slice(2))) {
        k = parseInt(iconText.slice(2), 10) >= 6 ? 'accent2' : 'accent';
      } else if (sectionTitle === 'Altérations & accents' &&
                 iconText.length > 1 &&
                 'xy#X'.indexOf(iconText[1]) >= 0 &&
                 !iconText.endsWith('?')) {
        k = 'alter';
      } else {
        k = true;
      }
      return { s: '(' + iconText + ')', k: k };
    }
    if (sectionTitle === 'Rythme' && (iconText === 'g.' || iconText === 'g..')) {
      return { staticDots: iconText === 'g.' ? 1 : 2 };
    }
    if ((mode === 'raw' || mode === 'upper') && iconText !== snippet) {
      return { s: '(' + iconText + ')', k: true };
    }
    if (sectionTitle === 'Barres') {
      // Barres : icone dediee (traits de hauteurs variables), comme
      // _bar_icon cote bureau — exsurge ne les isole pas proprement.
      return { staticBar: iconText };
    }
    return null;
  }

  function buildPalette() {
    var host = $('pal-sections');
    host.innerHTML = '';
    palButtons = {}; palJobs = {}; palStatic = {};

    Pal.PALETTE_SECTIONS.forEach(function (sec, si) {
      var title = sec[0], entries = sec[1];
      var h = document.createElement('button');
      h.className = 'pal-section-btn';
      h.textContent = '▾ ' + title;
      var grid = document.createElement('div');
      grid.className = 'pal-grid';
      grid.style.display = 'grid';

      entries.forEach(function (entry, ei) {
        var iconText = entry[0], snippet = entry[1], tip = entry[2], mode = entry[3];
        var key = si + 'x' + ei;
        var btn = document.createElement('button');
        btn.className = 'pal-btn';
        btn.title = tip;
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
        var open = grid.style.display !== 'none';
        grid.style.display = open ? 'none' : 'grid';
        h.textContent = (open ? '▸ ' : '▾ ') + title;
      });
      host.appendChild(h);
      host.appendChild(grid);
    });

    // Rendu des icones exsurge une fois la page d'apercu prete.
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

  function helpJobFor(si, ei, entry, sectionTitle) {
    // Reprend _help_content de source_editor.py : determine le rendu
    // icone (exsurge / statique / texte) et le code affiche.
    var iconText = entry[0], snippet = entry[1], mode = entry[3];
    var code = mode === 'complex' ? iconText : snippet.replace('¦', '');
    var s = null, k = null, staticKind = null;

    if (mode === 'note' || mode === 'complex') {
      s = '(' + iconText + ')';
      if (sectionTitle === 'Clefs') k = 'clef';
      else if (sectionTitle === 'Altérations & accents' &&
               iconText.indexOf('gr') === 0 &&
               /^\d+$/.test(iconText.slice(2))) {
        k = parseInt(iconText.slice(2), 10) >= 6 ? 'accent2' : 'accent';
      } else if (sectionTitle === 'Altérations & accents' &&
                 iconText.length > 1 &&
                 'xy#X'.indexOf(iconText[1]) >= 0 &&
                 !iconText.endsWith('?')) {
        k = 'alter';
      } else {
        k = true;
      }
    } else if (sectionTitle === 'Rythme' &&
               (iconText === 'g.' || iconText === 'g..')) {
      staticKind = 'dots' + (iconText === 'g.' ? '1' : '2');
    } else if ((mode === 'raw' || mode === 'upper') && iconText !== snippet) {
      s = '(' + iconText + ')';
      k = true;
    } else if (sectionTitle === 'Barres') {
      staticKind = 'bar:' + iconText;
    }
    return { key: si + 'x' + ei, code: code, name: entry[2], s: s, k: k,
             staticKind: staticKind };
  }

  function openHelp() {
    var grid = $('help-grid');
    grid.innerHTML = '';
    $('help-modal').style.display = 'flex';

    Pal.PALETTE_SECTIONS.forEach(function (sec, si) {
      var title = sec[0], entries = sec[1];
      var h = document.createElement('div');
      h.className = 'help-section';
      var h4 = document.createElement('h4');
      h4.textContent = title;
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
        nameEl.textContent = entry[2];
        var codeEl = document.createElement('div');
        codeEl.className = 'help-code';
        codeEl.textContent = info.code;
        texts.appendChild(nameEl);
        texts.appendChild(codeEl);
        item.appendChild(texts);
        itemsDiv.appendChild(item);

        // Icone : statique immediat, exsurge en async.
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
    $('help-modal').style.display = 'none';
  });
  $('help-modal').addEventListener('click', function (e) {
    if (e.target === $('help-modal')) $('help-modal').style.display = 'none';
  });

  /* ================= Nettoyage GABC ================= */

  $('btn-clean').addEventListener('click', async function () {
    var content = cm.getValue();
    if (!content.includes('%%')) {
      showModal({
        title: 'Nettoyage GABC',
        body: 'Le contenu ne contient pas de séparateur \'%%\' ; ce n\'est pas un .gabc complet.',
        buttons: [{ label: 'OK', cls: 'primary', value: 'ok' }]
      });
      return;
    }
    setStatus('Nettoyage en cours…');
    try {
      var result = await Cleaner.cleanGabc(content, GABCDialogs.ask, GABCDialogs.choose);
      if (result == null) {
        setStatus('Nettoyage impossible.');
        return;
      }
      state.suppressChange = true;
      cm.setValue(result);
      state.suppressChange = false;
      state.dirty = true;
      refreshStatus();
      schedulePreview();
      setStatus('GABC nettoyé.');
    } catch (e) {
      setStatus('Nettoyage impossible : ' + e.message);
    }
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

  function newFile() {
    state.fileHandle = null;
    state.dirIndex = -1;
    applyContent(NEW_GABC_TEMPLATE, 'nouveau.gabc');
    setStatus('Nouveau fichier .gabc');
    syncNav();
  }

  async function openFileHandle(handle) {
    var file = await handle.getFile();
    var text = await file.text();
    state.fileHandle = handle;
    state.dirIndex = state.dirFiles.findIndex(function (f) {
      return f.handle === handle;
    });
    applyContent(text, file.name);
    // Brouillon local plus recent que le fichier ? on le propose.
    var draft = loadDraft(file.name);
    if (draft != null && draft !== text) {
      var r = await showModal({
        title: 'Brouillon local',
        body: 'Une version non enregistrée de « ' + file.name +
          ' » existe dans ce navigateur. La restaurer ?',
        buttons: [
          { label: 'Fichier disque', cls: '', value: 'disk' },
          { label: 'Brouillon', cls: 'primary', value: 'draft' }
        ]
      });
      if (r === 'draft') {
        state.suppressChange = true;
        cm.setValue(draft);
        state.suppressChange = false;
        state.dirty = true;
      }
    }
    loadParams();
    setStatus('Ouvert : ' + file.name);
    syncNav();
  }

  function openFileObject(file) {
    var reader = new FileReader();
    reader.onload = function () {
      state.fileHandle = null;
      state.dirIndex = state.dirFiles.findIndex(function (f) {
        return f.file === file;
      });
      applyContent(String(reader.result), file.name);
      loadParams();
      setStatus('Ouvert : ' + file.name);
      syncNav();
    };
    reader.readAsText(file, 'utf-8');
  }

  $('btn-new').addEventListener('click', async function () {
    if (!(await guardDirty())) return;
    newFile();
  });

  $('btn-open').addEventListener('click', async function () {
    if (window.showOpenFilePicker) {
      try {
        // Pas de filtre MIME : .gabc/.tex n'ont pas de type connu,
        // un filtre risquerait de les masquer dans le selecteur.
        var handles = await showOpenFilePicker({ multiple: false });
        var h = handles[0];
        var name = h.name.toLowerCase();
        if (name.endsWith('.json')) {
          // Import d'un JSON de parametres.
          var f = await h.getFile();
          try {
            var data = JSON.parse(await f.text());
            state.paramsFile = { name: f.name, handle: h, data: data };
            state.paramsCache = data;
            reloadParamWidgets();
            schedulePreview();
            setStatus('Parametres importes depuis ' + f.name);
          } catch (e) {
            setStatus('JSON invalide : ' + e.message);
          }
          return;
        }
        if (!(await guardDirty())) return;
        await openFileHandle(h);
        return;
      } catch (e) {
        if (e.name === 'AbortError') return;
      }
    }
    // Fallback input fichier.
    $('file-input').accept = '.gabc,.tex';
    $('file-input').onchange = function () {
      var f = this.files[0];
      this.value = '';
      if (!f) return;
      guardDirty().then(function (ok) {
        if (ok) openFileObject(f);
      });
    };
    $('file-input').click();
  });

  $('btn-opendir').addEventListener('click', async function () {
    if (window.showDirectoryPicker) {
      try {
        var dir = await showDirectoryPicker({ mode: 'readwrite' });
        await loadDirectory(dir, null);
        return;
      } catch (e) {
        if (e.name === 'AbortError') return;
      }
    }
    // Fallback : input webkitdirectory (lecture seule).
    $('dir-input').onchange = function () {
      var files = Array.prototype.slice.call(this.files);
      this.value = '';
      if (!files.length) return;
      guardDirty().then(function (ok) {
        if (!ok) return;
        state.dirHandle = null;
        state.dirFiles = files
          .filter(function (f) {
            var n = f.name.toLowerCase();
            return n.endsWith('.gabc') || n.endsWith('.tex');
          })
          .map(function (f) { return { name: f.name, file: f }; })
          .sort(function (a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; });
        var jsons = files.filter(function (f) { return /\.json$/i.test(f.name); });
        // Les JSON entrent dans dirFiles pour findParamsFile (regle
        // du composer : *Typo*.json, sinon le plus recent *.json).
        jsons.forEach(function (j) {
          state.dirFiles.push({ name: j.name, file: j });
        });
        state.dirFiles.sort(function (a, b) {
          return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1;
        });
        state.dirIndex = -1;
        var firstSrc = state.dirFiles.filter(function (f) {
          return /\.(gabc|tex)$/i.test(f.name);
        })[0];
        if (firstSrc) {
          openFileObject(firstSrc.file);
        } else {
          newFile();
        }
        syncNav();
      });
    };
    $('dir-input').click();
  });

  async function loadDirectory(dirHandle, initialName) {
    state.dirHandle = dirHandle;
    state.dirFiles = [];
    state.dirFilesJson = [];
    for await (var entry of dirHandle.values()) {
      if (entry.kind !== 'file') continue;
      var n = entry.name.toLowerCase();
      if (n.endsWith('.gabc') || n.endsWith('.tex')) {
        state.dirFiles.push({ name: entry.name, handle: entry });
      } else if (n.endsWith('.json')) {
        state.dirFilesJson.push({ name: entry.name, handle: entry });
      }
    }
    state.dirFiles.sort(function (a, b) {
      return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1;
    });
    state.dirFilesJson.sort(function (a, b) {
      return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1;
    });
    // Fusionne les JSON dans dirFiles pour findParamsFile.
    state.dirFiles = state.dirFiles.concat(
      state.dirFilesJson.map(function (j) { return j; }));
    state.dirIndex = -1;
    syncNav();
    if (initialName) {
      var idx = state.dirFiles.findIndex(function (f) {
        return f.name.toLowerCase() === initialName.toLowerCase() &&
               /\.(gabc|tex)$/i.test(f.name);
      });
      if (idx >= 0) { await gotoIndex(idx); return; }
    }
    if (state.dirFiles.filter(function (f) { return /\.(gabc|tex)$/i.test(f.name); }).length) {
      await gotoIndex(0);
    } else {
      newFile();
      setStatus('Dossier ouvert (aucun .gabc/.tex)');
    }
  }

  function sourceFiles() {
    return state.dirFiles.filter(function (f) {
      return /\.(gabc|tex)$/i.test(f.name);
    });
  }

  function syncNav() {
    var files = sourceFiles();
    var sel = $('nav-files');
    sel.innerHTML = '';
    if (!files.length) {
      var opt = document.createElement('option');
      opt.textContent = '—';
      sel.appendChild(opt);
      $('nav-prev').disabled = true;
      $('nav-next').disabled = true;
      return;
    }
    files.forEach(function (f) {
      var opt = document.createElement('option');
      opt.value = f.name;
      opt.textContent = f.name;
      sel.appendChild(opt);
    });
    sel.value = state.fileName || '';
    var idx = files.findIndex(function (f) { return f.name === state.fileName; });
    $('nav-prev').disabled = idx <= 0;
    $('nav-next').disabled = idx < 0 || idx >= files.length - 1;
  }

  async function gotoIndex(idx) {
    var files = sourceFiles();
    if (idx < 0 || idx >= files.length) return;
    var f = files[idx];
    if (f.handle) {
      if (!(await guardDirty())) { syncNav(); return; }
      await openFileHandle(f.handle);
    } else if (f.file) {
      if (!(await guardDirty())) { syncNav(); return; }
      openFileObject(f.file);
    }
  }

  $('nav-prev').addEventListener('click', function () {
    var files = sourceFiles();
    var idx = files.findIndex(function (f) { return f.name === state.fileName; });
    gotoIndex(idx - 1);
  });
  $('nav-next').addEventListener('click', function () {
    var files = sourceFiles();
    var idx = files.findIndex(function (f) { return f.name === state.fileName; });
    gotoIndex(idx + 1);
  });
  $('nav-files').addEventListener('change', function () {
    var files = sourceFiles();
    var idx = files.findIndex(function (f) { return f.name === this.value; });
    if (idx >= 0) gotoIndex(idx);
  });

  async function saveCurrent() {
    var text = cm.getValue();
    var name = state.fileName || 'nouveau.gabc';
    if (!name.toLowerCase().endsWith('.gabc') &&
        !name.toLowerCase().endsWith('.tex')) {
      name += '.gabc';
    }
    try {
      if (state.fileHandle) {
        var writable = await state.fileHandle.createWritable();
        await writable.write(text);
        await writable.close();
      } else if (state.dirHandle) {
        // Nouveau fichier dans le dossier : demande le nom.
        var suggested = name === 'nouveau.gabc' ? 'nouveau.gabc' : name;
        var newName = await showModal({
          title: 'Enregistrer dans le dossier',
          body: 'Nom du fichier :',
          input: 'text',
          initial: suggested
        });
        if (newName == null || !newName.trim()) { setStatus('Enregistrement annule.'); return; }
        newName = newName.trim();
        if (!/\.(gabc|tex)$/i.test(newName)) newName += '.gabc';
        var fh = await state.dirHandle.getFileHandle(newName, { create: true });
        var w2 = await fh.createWritable();
        await w2.write(text);
        await w2.close();
        // Le fichier est ecrit : on purge le dirty AVANT de recharger
        // le dossier, sinon la navigation redemanderait de confirmer.
        clearDraft(name);
        state.dirty = false;
        refreshStatus();
        await loadDirectory(state.dirHandle, newName);
        await persistParams();
        return;
      } else {
        // Telechargement simple.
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
      refreshStatus();
      setStatus('Enregistré : ' + name);
      await persistParams();
    } catch (e) {
      setStatus('Enregistrement impossible : ' + e.message);
    }
  }

  $('btn-save').addEventListener('click', saveCurrent);

  /* ================= Export du rendu ================= */

  var exportFormat = $('export-format');
  Object.keys(Prev.PAGE_FORMATS).forEach(function (k) {
    var opt = document.createElement('option');
    opt.value = k;
    opt.textContent = Prev.PAGE_FORMATS[k].label;
    exportFormat.appendChild(opt);
  });
  exportFormat.value = 'auto';

  function currentStem() {
    var text = cm.getValue();
    return (Prev && (function () {
      var m = /name\s*:\s*([^;\n]+)/.exec(text);
      return m ? m[1].trim() : '';
    })()) || state.fileName || 'partition';
  }

  function doExport(kind) {
    var fmt = exportFormat.value;
    var src = cm.getValue();
    var stem = currentStem();
    var p;
    if (kind === 'svg') {
      p = Prev.exportScoreSvg(fmt, src, chantHost);
    } else if (kind === 'png') {
      p = Prev.exportScorePng(fmt, src, 2);
    } else {
      p = Prev.exportScoreJpeg(fmt, src, 2, 0.92);
    }
    p.then(function () {
      setStatus('Export « ' + kind.toUpperCase() + ' » (' +
                Prev.PAGE_FORMATS[fmt].label + ') terminé.');
    }).catch(function (e) {
      setStatus('Export impossible : ' + e.message);
    });
  }

  $('btn-exp-svg').addEventListener('click', function () { doExport('svg'); });
  $('btn-exp-png').addEventListener('click', function () { doExport('png'); });
  $('btn-exp-jpg').addEventListener('click', function () { doExport('jpg'); });

  /* ================= Init ================= */

  buildPalette();
  buildParamsPane();
  refreshStatus();
  syncNav();
  updateNeumeInput();

  // Comme le bureau : palette et apercu sont fermes par defaut,
  // ouverts via les boutons « Symboles » / « Aperçu ».
  paletteEl.style.display = 'none';
  previewPane.style.display = 'none';
  $('btn-symbols').addEventListener('click', function () {
    var open = paletteEl.style.display === 'none';
    paletteEl.style.display = open ? 'flex' : 'none';
    this.classList.toggle('active', open);
  });

  // Parametres : valeurs par defaut du schema.
  state.paramsCache = {};
  reloadParamWidgets();

  // Warn si fermeture avec modifications.
  window.addEventListener('beforeunload', function (e) {
    if (state.dirty) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

})();
