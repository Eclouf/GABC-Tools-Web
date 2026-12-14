/* En-tete GABC : lecture fidele et modeles d'en-tete.
 *
 * Port JavaScript de gabc-tools (core/gabc_header.py et
 * core/header_templates.py) : lecture de l'en-tete, edition ligne a
 * ligne, modele Classique, choix du modele selon l'office-part,
 * application d'un modele (questions une par une ou formulaire
 * groupe), modeles de l'utilisateur dans localStorage (meme JSON
 * version 1 que header-templates.json du bureau).
 *
 * L'en-tete est tout ce qui precede le premier « %% ». Il est lu en
 * une liste ordonnee d'entrees (champs « cle: valeur; », lignes vides,
 * commentaires « % », lignes non reconnues) qui gardent leur texte
 * d'origine : rien n'est perdu (transcriber, occasion, user-notes...).
 *
 * Un modele decrit l'en-tete voulu : champs et separateurs, avec pour
 * chaque champ une valeur par defaut (variables {fichier}, {date},
 * {annee} ou {autre-cle}) et un comportement :
 *   keep    : valeur du fichier, sinon valeur par defaut ;
 *   ask     : valeur du fichier, sinon question ;
 *   force   : toujours la valeur par defaut ;
 *   compute : regle propre a la cle (language, mode-differentia,
 *             annotation).
 * Les champs du fichier absents du modele et les commentaires sont
 * conserves a la fin ; au plus 2 lignes « annotation » (GregorioTeX).
 *
 * Questions : ask(cle, libelle, choix) -> Promise<string>. `choix` est
 * null ou un objet {numero: libelle}. Pour annuler, ask rejette la
 * promesse : l'erreur remonte telle quelle.
 *
 * API : window.GABCHeader.
 */
(function () {
  'use strict';

  // Traduction (assets/js/i18n.js) ; sans lui (tests Node), texte source.
  function tr(s, v) {
    if (window.GABCI18n) return window.GABCI18n.t(s, v);
    return v ? s.replace(/\{(\w+)\}/g, function (a, k) { return k in v ? v[k] : a; }) : s;
  }

  /* ---------- Offices (core/offices.py) ---------- */

  var OFFICE = {1:"Alleluia",2:"Antiphona",3:"Canticum",4:"Communio",5:"Graduale",6:"Hymnus",7:"Improperia",8:"Introitus",9:"Kyriale",10:"Offertorium",11:"Toni Communes",12:"Prosa",13:"Praefationes",14:"Psalmus",15:"Responsorium breve",16:"Responsorium",17:"Rhythmus",18:"Sequentia",19:"Supplicatio",20:"Tropa",21:"Tractus",22:"Varia"};
  var ANT = {0:"Ant.",1:"1. Ant.",2:"2. Ant.",3:"3. Ant.",4:"4. Ant.",5:"5. Ant.",6:"6. Ant.",7:"7. Ant.",8:"8. Ant.",9:"9. Ant.",10:"Ad Bened.",11:"Ant. Bened.",12:"Ad Magnif.",13:"Ant. Magnif.",14:"Alia"};
  var REP = {0:"Resp.",1:"1. Resp.",2:"2. Resp.",3:"3. Resp.",4:"4. Resp.",5:"5. Resp",6:"6. Resp.",7:"7. Resp.",8:"8. Resp.",9:"9. Resp."};
  var ANO = {
    "Alleluia":"Alle.","Canticum":"Cant.","Communio":"Comm.",
    "Graduale":"Grad.","Hymnus":"Hymn.","Improperia":"Impro.",
    "Introitus":"Intr.","Kyriale":"","Offertorium":"Offert.",
    "Toni Communes":"","Prosa":"","Praefationes":"","Psalmus":"",
    "Responsorium breve":"R. br.","Responsorium":"Resp.",
    "Rhythmus":"","Sequentia":"Seq.","Supplicatio":"","Tropa":"",
    "Tractus":"Trac.","Varia":""
  };
  var CHOICE_TABLES = { office: OFFICE, ant: ANT, rep: REP };

  /* ---------- Lecture de l'en-tete (core/gabc_header.py) ---------- */

  var KEY_RE = /^\s*([A-Za-z0-9_-]+)\s*:(.*)$/;
  var FIELD = 'field', BLANK = 'blank', COMMENT = 'comment', OTHER = 'other';

  function Header(entries) { this.entries = entries || []; }
  Header.prototype.fields = function () {
    return this.entries.filter(function (e) { return e.kind === FIELD; });
  };
  Header.prototype.has = function (key) {
    return this.fields().some(function (e) { return e.key === key; });
  };
  Header.prototype.values = function (key) {
    return this.fields().filter(function (e) { return e.key === key; })
      .map(function (e) { return e.value; });
  };
  Header.prototype.get = function (key, dflt) {
    var vals = this.values(key);
    return vals.length ? vals[0] : (dflt === undefined ? null : dflt);
  };
  Header.prototype.text = function () {
    return this.entries.map(function (e) { return e.raw + '\n'; }).join('');
  };

  function entry(kind, raw, key, value) {
    return { kind: kind, raw: raw, key: key || '', value: value || '' };
  }

  // Coupe un .gabc en [en-tete, « %% » + corps] ; null sans « %% ».
  function splitGabc(content) {
    var pos = content.indexOf('%%');
    if (pos === -1) return null;
    return [content.slice(0, pos), content.slice(pos)];
  }

  function parseHeader(text) {
    var lines = text.split('\n');
    if (lines.length && lines[lines.length - 1] === '') lines.pop();
    var entries = [];
    var i = 0;
    while (i < lines.length) {
      var line = lines[i];
      var stripped = line.trim();
      if (!stripped) { entries.push(entry(BLANK, line)); i++; continue; }
      if (stripped.charAt(0) === '%') { entries.push(entry(COMMENT, line)); i++; continue; }
      var m = KEY_RE.exec(line);
      if (!m) { entries.push(entry(OTHER, line)); i++; continue; }
      var key = m[1], rest = m[2].replace(/^\s+/, '');
      if (rest.indexOf(';') >= 0) {
        var value;
        var r = rest.replace(/\s+$/, '');
        if (r.slice(-2) === ';;' && rest.split(';').length - 1 === 2) {
          value = r.slice(0, -2);
        } else {
          value = rest.slice(0, rest.indexOf(';'));
        }
        entries.push(entry(FIELD, line, key, value));
        i++;
        continue;
      }
      // Pas de « ; » : valeur sur plusieurs lignes jusqu'a « ;; ».
      var j = i + 1;
      while (j < lines.length && lines[j].replace(/\s+$/, '').slice(-2) !== ';;') j++;
      if (j >= lines.length) {
        // Jamais terminee : on ne devine pas, lignes conservees.
        lines.slice(i).forEach(function (raw) { entries.push(entry(OTHER, raw)); });
        break;
      }
      var block = lines.slice(i, j + 1);
      var v = [rest].concat(block.slice(1)).join('\n').replace(/\s+$/, '').slice(0, -2);
      entries.push(entry(FIELD, block.join('\n'), key, v));
      i = j + 1;
    }
    return new Header(entries);
  }

  // Ligne « cle: valeur; » (« ;; » si la valeur tient sur plusieurs lignes).
  function formatField(key, value, space) {
    var sep = space === false ? ':' : ': ';
    var end = value.indexOf('\n') >= 0 ? ';;' : ';';
    return key + sep + value + end;
  }

  /* ---------- Edition ligne a ligne (panneau En-tete) ---------- */

  // Vrai si la ligne d'origine a un espace apres « : ».
  function hasSpace(raw) {
    var m = /^\s*[A-Za-z0-9_-]+\s*:(\s?)/.exec(raw);
    return !!(m && m[1]);
  }

  // Copie de `header` ou l'entree `index` (un champ) prend `value`.
  // Seule cette ligne est reecrite ; le reste garde son texte.
  function withValue(header, index, value) {
    var entries = header.entries.slice();
    var e = entries[index];
    if (!e || e.kind !== FIELD) throw new Error('pas un champ');
    entries[index] = entry(FIELD, formatField(e.key, value, hasSpace(e.raw)), e.key, value);
    return new Header(entries);
  }

  // Copie de `header` avec le champ ajoute apres le dernier champ
  // (avant les lignes vides finales).
  function withField(header, key, value) {
    value = value || '';
    var entries = header.entries.slice();
    var pos = entries.length;
    while (pos > 0 && entries[pos - 1].kind === BLANK) pos--;
    entries.splice(pos, 0, entry(FIELD, formatField(key, value), key, value));
    return new Header(entries);
  }

  function without(header, index) {
    var entries = header.entries.slice();
    entries.splice(index, 1);
    return new Header(entries);
  }

  /* ---------- Modeles (core/header_templates.py) ---------- */

  var FORMAT_VERSION = 1;
  var BEHAVIORS = ['keep', 'ask', 'force', 'compute'];
  var COMPUTED_KEYS = ['language', 'mode-differentia', 'annotation'];
  var KEY_OK = /^[A-Za-z0-9_-]+$/;
  var MAX_OCCURRENCES = { annotation: 2 };
  var CLASSIC_NAME = 'Classique';
  var STORE_KEY = 'gabc-header-templates';

  function TemplateError(message) {
    var e = new Error(message);
    e.name = 'TemplateError';
    return e;
  }

  function f(key, behavior, opts) {
    opts = opts || {};
    return {
      key: key, behavior: behavior || 'keep',
      default: opts.default || '', label: opts.label || '',
      space: opts.space !== false, choices: opts.choices || '',
      separator: false
    };
  }
  function sep() { return { separator: true }; }

  // En-tete ecrit par le nettoyeur historique. Libelles en francais
  // (les questions du site) ; le reste est identique au bureau.
  function classicTemplate() {
    return {
      name: CLASSIC_NAME,
      layout: [
        f('name', 'ask', { label: 'Nom de la partition :' }),
        f('date', 'ask', { label: 'Date :' }),
        sep(),
        f('book', 'ask', { label: 'Livre :' }),
        f('language', 'compute', { default: 'Latin' }),
        sep(),
        f('office-part', 'ask', { label: 'Type de partie (office-part)',
                                  choices: 'office' }),
        f('annotation', 'compute', { space: false }),
        f('annotation', 'compute', { space: false }),
        f('mode', 'ask', { label: 'Mode :', space: false }),
        f('mode-differentia', 'compute', { label: 'Mode-differentia :',
                                           space: false }),
        f('commentary', 'ask', { label: 'Commentary :' }),
        sep()
      ],
      // Ordre historique des questions du nettoyeur.
      order: ['name', 'date', 'book', 'language', 'office-part',
              'mode-differentia', 'mode', 'commentary', 'annotation'],
      unknown: 'keep',
      comments: 'keep'
    };
  }

  function templateKeys(tpl) {
    var seen = [];
    tpl.layout.forEach(function (fl) {
      if (!fl.separator && seen.indexOf(fl.key) < 0) seen.push(fl.key);
    });
    return seen;
  }

  function fieldsFor(tpl, key) {
    return tpl.layout.filter(function (fl) { return !fl.separator && fl.key === key; });
  }

  // Leve TemplateError au premier probleme trouve.
  function validateTemplate(tpl) {
    if (!tpl.name) throw TemplateError(tr('modèle sans nom'));
    if (['keep', 'drop'].indexOf(tpl.unknown) < 0 ||
        ['keep', 'drop'].indexOf(tpl.comments) < 0) {
      throw TemplateError(tr('{name} : option keep/drop invalide', { name: tpl.name }));
    }
    var keys = templateKeys(tpl);
    if (keys.indexOf('name') < 0) {
      throw TemplateError(tr('{name} : le champ « name » est obligatoire', { name: tpl.name }));
    }
    tpl.layout.forEach(function (fl) {
      if (fl.separator) return;
      if (!KEY_OK.test(fl.key)) throw TemplateError(tr('{name} : clé invalide {key}', { name: tpl.name, key: fl.key }));
      if (BEHAVIORS.indexOf(fl.behavior) < 0) {
        throw TemplateError(tr('{name} : comportement inconnu {behavior}', { name: tpl.name, behavior: fl.behavior }));
      }
      if (fl.behavior === 'compute' && COMPUTED_KEYS.indexOf(fl.key) < 0) {
        throw TemplateError(tr('{name} : pas de règle de calcul pour « {key} »', { name: tpl.name, key: fl.key }));
      }
      if (fl.choices && !CHOICE_TABLES[fl.choices]) {
        throw TemplateError(tr('{name} : liste de choix inconnue {choices}', { name: tpl.name, choices: fl.choices }));
      }
      if (fl.default.indexOf(';') >= 0 || fl.default.indexOf('\n') >= 0) {
        throw TemplateError(tr('{name} : « ; » et sauts de ligne interdits dans la valeur par défaut de « {key} »',
                               { name: tpl.name, key: fl.key }));
      }
    });
    Object.keys(MAX_OCCURRENCES).forEach(function (key) {
      if (fieldsFor(tpl, key).length > MAX_OCCURRENCES[key]) {
        throw TemplateError(tr('{name} : au plus {max} champs « {key} »',
                               { name: tpl.name, max: MAX_OCCURRENCES[key], key: key }));
      }
    });
    (tpl.order || []).forEach(function (key) {
      if (keys.indexOf(key) < 0) {
        throw TemplateError(tr('{name} : « {key} » est dans l\'ordre mais pas dans les champs',
                               { name: tpl.name, key: key }));
      }
    });
  }

  function templateFromJson(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw TemplateError(tr('modèle illisible'));
    }
    if (!Array.isArray(data.layout)) throw TemplateError(tr('modèle sans liste de champs'));
    var order = data.order || [];
    if (!Array.isArray(order)) throw TemplateError(tr('ordre de résolution illisible'));
    var tpl = {
      name: String(data.name || '').trim(),
      layout: data.layout.map(function (d) {
        if (!d || typeof d !== 'object') throw TemplateError(tr('champ de modèle illisible'));
        if (d.separator) return sep();
        return f(String(d.key || ''), String(d.behavior || 'keep'), {
          default: String(d.default || ''), label: String(d.label || ''),
          space: d.space === undefined ? true : !!d.space,
          choices: String(d.choices || '')
        });
      }),
      order: order.map(String),
      unknown: String(data.unknown || 'keep'),
      comments: String(data.comments || 'keep')
    };
    validateTemplate(tpl);
    return tpl;
  }

  // JSON du bureau : seuls les attributs utiles sont ecrits.
  function templateToJson(tpl) {
    var out = {
      name: tpl.name,
      layout: tpl.layout.map(function (fl) {
        if (fl.separator) return { separator: true };
        var o = { key: fl.key, default: fl.default, behavior: fl.behavior };
        if (fl.label) o.label = fl.label;
        if (fl.space === false) o.space = false;
        if (fl.choices) o.choices = fl.choices;
        return o;
      }),
      unknown: tpl.unknown, comments: tpl.comments
    };
    if (tpl.order && tpl.order.length) out.order = tpl.order.slice();
    return out;
  }

  function cloneTemplate(tpl) {
    return {
      name: tpl.name,
      layout: tpl.layout.map(function (fl) { return Object.assign({}, fl); }),
      order: (tpl.order || []).slice(),
      unknown: tpl.unknown, comments: tpl.comments
    };
  }

  /* ---------- Application ---------- */

  function expand(text, variables) {
    return text.replace(/\{([A-Za-z0-9_-]+)\}/g, function (m, name) {
      return Object.prototype.hasOwnProperty.call(variables, name)
        ? String(variables[name]) : m;
    });
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function defaultContext(fileName, today) {
    today = today || new Date();
    var stem = fileName ? String(fileName).replace(/\.[^.]*$/, '') : '';
    return {
      fichier: stem,
      date: today.getFullYear() + '-' + pad2(today.getMonth() + 1) + '-' +
            pad2(today.getDate()),
      annee: String(today.getFullYear())
    };
  }

  function titleCase(s) {
    // str.title() de Python : majuscule apres chaque non-lettre.
    return s.toLowerCase().replace(/(^|[^\p{L}])(\p{L})/gu, function (m, a, b) {
      return a + b.toUpperCase();
    });
  }

  function Resolver(tpl, header, ask, context) {
    this.tpl = tpl;
    this.header = header;
    this.ask = ask;
    this.context = Object.assign({}, context || {});
    this.done = {};
    this.busy = {};
  }

  Resolver.prototype.one = async function (key) {
    var vals = await this.resolve(key);
    return vals.length ? vals[0] : '';
  };

  Resolver.prototype.variables = function () {
    var out = {};
    var done = this.done;
    Object.keys(done).forEach(function (k) { if (done[k].length) out[k] = done[k][0]; });
    return Object.assign(out, this.context);
  };

  Resolver.prototype.askField = async function (fl) {
    var choices = fl.choices ? CHOICE_TABLES[fl.choices] : null;
    var answer = await this.ask(fl.key, fl.label || fl.key, choices);
    return answer !== '' ? answer : expand(fl.default, this.variables());
  };

  Resolver.prototype.resolve = async function (key) {
    if (this.done[key]) return this.done[key];
    if (this.busy[key]) throw TemplateError(tr('dépendance circulaire sur « {key} »', { key: key }));
    this.busy[key] = true;
    var slots = fieldsFor(this.tpl, key);
    var existing = this.header ? this.header.values(key) : [];
    var vals = [];
    if (slots.length && slots[0].behavior === 'compute') {
      vals = await RULES[key](this, slots, existing);
    } else {
      for (var i = 0; i < slots.length; i++) {
        var fl = slots[i];
        if (fl.behavior === 'force') vals.push(expand(fl.default, this.variables()));
        else if (i < existing.length) vals.push(existing[i]);
        else if (fl.behavior === 'ask') vals.push(await this.askField(fl));
        else vals.push(expand(fl.default, this.variables()));
      }
    }
    while (vals.length < slots.length) vals.push('');
    vals = vals.slice(0, slots.length);
    delete this.busy[key];
    this.done[key] = vals;
    return vals;
  };

  var RULES = {
    // Valeur du fichier en « Title Case », sinon defaut.
    language: async function (r, slots, existing) {
      if (existing.length) return [titleCase(existing[0])];
      return [expand(slots[0].default, r.variables())];
    },
    // Une valeur deja renseignee est gardee. Absente ou vide, elle est
    // demandee si office-part figurait dans le fichier, ou si l'office
    // choisi est une antienne.
    'mode-differentia': async function (r, slots, existing) {
      var diff = existing.length ? existing[0].trim() : '';
      var officeInFile = !!r.header && r.header.has('office-part');
      var office = await r.one('office-part');
      if (!diff && (officeInFile || office === 'Antiphona')) {
        diff = await r.ask(slots[0].key, slots[0].label || slots[0].key, null);
      }
      return [diff];
    },
    annotation: async function (r, slots, existing) {
      var office = await r.one('office-part');
      var diff = await r.one('mode-differentia');
      var mode = await r.one('mode');
      if (existing.length) {
        var first = existing[0];
        if (office === 'Kyriale') first = '~';
        var second = existing.length > 1 ? existing[1] : mode + '. ' + diff;
        return [first, second];
      }
      if (office === 'Antiphona') {
        return [await r.ask('annotation', tr('Type d\'antienne'), ANT), mode + '. ' + diff];
      }
      if (office === 'Responsorium') {
        return [await r.ask('annotation', tr('Type de répons'), REP), mode + '.'];
      }
      if (Object.prototype.hasOwnProperty.call(ANO, office)) {
        return [ANO[office], diff ? mode + '. ' + diff : mode + '.'];
      }
      return ['', ''];
    }
  };

  /* Applique `tpl` a `header` (Header lu dans le fichier, ou null pour
   * un nouveau fichier). Renvoie {text, values, notes, value(key)} :
   * text = nouvel en-tete sans « %% ». */
  async function applyTemplate(tpl, header, ask, context) {
    var r = new Resolver(tpl, header, ask, context);
    var keys = templateKeys(tpl);
    var first = (tpl.order && tpl.order.length) ? tpl.order : keys;
    for (var i = 0; i < first.length; i++) await r.resolve(first[i]);
    for (i = 0; i < keys.length; i++) await r.resolve(keys[i]);

    var lines = [];
    var used = {};
    tpl.layout.forEach(function (fl) {
      if (fl.separator) { lines.push(''); return; }
      var n = used[fl.key] || 0;
      used[fl.key] = n + 1;
      lines.push(formatField(fl.key, r.done[fl.key][n], fl.space));
    });

    var extras = [];
    var notes = [];
    if (header) {
      var seen = {};
      var slots = {};
      keys.forEach(function (k) { slots[k] = fieldsFor(tpl, k).length; });
      var written = Object.assign({}, slots);
      header.entries.forEach(function (e) {
        if (e.kind === FIELD) {
          var n = seen[e.key] || 0;
          seen[e.key] = n + 1;
          if (n < (slots[e.key] || 0)) return; // repris par le modele
          if (tpl.unknown !== 'keep') return;
          var limit = MAX_OCCURRENCES[e.key];
          if (limit !== undefined && (written[e.key] || 0) >= limit) {
            notes.push(tr('« {key}: {value}; » retiré : au plus {limit} lignes « {key} »',
                          { key: e.key, value: e.value, limit: limit }));
            return;
          }
          written[e.key] = (written[e.key] || 0) + 1;
          extras.push(e.raw);
        } else if (e.kind === COMMENT) {
          if (tpl.comments === 'keep') extras.push(e.raw);
        } else if (e.kind === OTHER) {
          extras.push(e.raw); // jamais perdu
        }
      });
    }
    if (extras.length) {
      if (lines.length && lines[lines.length - 1] !== '') lines.push('');
      // Les extras prennent place avant la ligne vide finale du modele.
      var trailing = [];
      while (lines.length && lines[lines.length - 1] === '') trailing.push(lines.pop());
      lines.push('');
      lines = lines.concat(extras, trailing.length ? trailing : ['']);
    }
    var values = r.done;
    return {
      text: lines.map(function (l) { return l + '\n'; }).join(''),
      values: values,
      notes: notes,
      // Premiere valeur de `key` : celle du modele, sinon celle du
      // fichier, sinon "".
      value: function (key) {
        var vals = values[key];
        if (vals && vals.length) return vals[0];
        return (header ? header.get(key, '') : '') || '';
      }
    };
  }

  // En-tete d'un nouveau fichier : valeurs par defaut, sans question.
  function newHeader(tpl, context) {
    return applyTemplate(tpl, null, async function () { return ''; }, context)
      .then(function (res) { return res.text; });
  }

  /* ---------- Formulaire groupe (resolve_with_form du bureau) ---------- */

  function HeaderCancelled() {
    var e = new Error(tr('Saisie de l\'en-tête annulée'));
    e.name = 'HeaderCancelled';
    return e;
  }

  function questionId(key, label) { return key + '\u0000' + label; }

  /* Comme applyTemplate, mais les valeurs manquantes sont demandees
   * ensemble : form(questions, context) -> Promise<{id: reponse} | null>.
   * Une question = {id, key, label, choices: [libelles] (vide = saisie
   * libre)}. Certaines questions dependent d'une reponse (type
   * d'antienne apres « Antiphona ») : on resout avec les reponses
   * connues, on pose les questions restantes, et on recommence.
   * Rejette HeaderCancelled si form renvoie null. */
  async function resolveWithForm(tpl, header, form, context, maxRounds) {
    var answers = {};
    context = Object.assign({}, context || {});
    maxRounds = maxRounds || 6;
    for (var round = 0; round < maxRounds; round++) {
      var pending = [];
      var ask = async function (key, label, choices) {
        var id = questionId(key, label);
        if (Object.prototype.hasOwnProperty.call(answers, id)) return answers[id];
        if (!pending.some(function (q) { return q.id === id; })) {
          var labels = choices ? Object.keys(choices)
            .sort(function (a, b) { return a - b; })
            .map(function (k) { return choices[k]; }) : [];
          pending.push({ id: id, key: key, label: label, choices: labels });
        }
        return '';
      };
      var result = await applyTemplate(tpl, header, ask, context);
      if (!pending.length) return result;
      var got = await form(pending, context);
      if (!got) throw HeaderCancelled();
      pending.forEach(function (q) {
        answers[q.id] = got[q.id] == null ? '' : String(got[q.id]);
      });
    }
    throw TemplateError(tr('trop de questions successives pour ce modèle'));
  }

  /* ---------- Collection de modeles ---------- */

  function Store(templates, dflt, officeMap, loadError) {
    this.templates = templates && templates.length ? templates : [classicTemplate()];
    this.default = dflt || CLASSIC_NAME;
    this.officeMap = officeMap || {};
    this.loadError = loadError || '';
  }
  Store.prototype.get = function (name) {
    for (var i = 0; i < this.templates.length; i++) {
      if (this.templates[i].name === name) return this.templates[i];
    }
    return null;
  };
  Store.prototype.defaultTemplate = function () {
    return this.get(this.default) || this.templates[0];
  };
  Store.prototype.names = function () {
    return this.templates.map(function (t) { return t.name; });
  };
  Store.prototype.toJson = function () {
    return {
      version: FORMAT_VERSION, default: this.default,
      office_map: Object.assign({}, this.officeMap),
      templates: this.templates.map(templateToJson)
    };
  };
  // Copie de travail (fenetre des modeles : rien n'est ecrit avant
  // « Enregistrer »).
  Store.prototype.clone = function () {
    var s = new Store(this.templates.map(cloneTemplate), this.default,
                      Object.assign({}, this.officeMap), this.loadError);
    return s;
  };
  // Modele choisi a la main, sinon celui de l'office-part, sinon defaut.
  Store.prototype.select = function (header, explicit) {
    if (explicit) {
      var t = this.get(explicit);
      if (!t) throw TemplateError(tr('modèle inconnu : {name}', { name: explicit }));
      return t;
    }
    var office = header ? String(header.get('office-part', '')).trim() : '';
    var mapped = this.officeMap[office];
    if (mapped && this.get(mapped)) return this.get(mapped);
    return this.defaultTemplate();
  };

  // Meme JSON que header-templates.json du bureau (version 1).
  function storeFromJson(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw TemplateError(tr('fichier de modèles illisible'));
    }
    if (data.version !== FORMAT_VERSION) {
      throw TemplateError(tr('version de fichier non gérée : {version}', { version: data.version }));
    }
    if (!Array.isArray(data.templates) || !data.templates.length) {
      throw TemplateError(tr('aucun modèle dans le fichier'));
    }
    var templates = data.templates.map(templateFromJson);
    var names = templates.map(function (t) { return t.name; });
    if (names.some(function (n, i) { return names.indexOf(n) !== i; })) {
      throw TemplateError(tr('deux modèles portent le même nom'));
    }
    var officeMap = data.office_map || {};
    if (typeof officeMap !== 'object' || Array.isArray(officeMap)) {
      throw TemplateError(tr('correspondance office → modèle illisible'));
    }
    var map = {};
    Object.keys(officeMap).forEach(function (k) { map[String(k)] = String(officeMap[k]); });
    var store = new Store(templates, String(data.default || names[0]), map);
    if (!store.get(store.default)) store.default = names[0];
    return store;
  }

  // Modeles de l'utilisateur (localStorage). Absents : modele livre ;
  // illisibles : modele livre et loadError renseigne.
  function loadStore(storage) {
    var raw = null;
    try {
      storage = storageOf(storage);
      raw = storage ? storage.getItem(STORE_KEY) : null;
    } catch (e) { raw = null; }
    if (!raw) return new Store();
    try {
      return storeFromJson(JSON.parse(raw));
    } catch (e) {
      return new Store(null, null, null, STORE_KEY + ' : ' + e.message);
    }
  }

  function storageOf(storage) {
    try {
      return storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    } catch (e) { return null; }
  }

  /* Enregistre les modeles. L'ancienne valeur est copiee sous
   * STORE_KEY + '.bak'. Une valeur presente mais illisible n'est
   * remplacee qu'avec opts.overwriteUnreadable (confirmation). */
  function saveStore(store, storage, opts) {
    opts = opts || {};
    storage = storageOf(storage);
    if (!storage) throw TemplateError(tr('stockage du navigateur indisponible'));
    store.templates.forEach(validateTemplate);
    var names = store.names();
    if (names.some(function (n, i) { return names.indexOf(n) !== i; })) {
      throw TemplateError(tr('deux modèles portent le même nom'));
    }
    if (!store.get(store.default)) {
      throw TemplateError(tr('modèle par défaut inconnu : {name}', { name: store.default }));
    }
    var old = storage.getItem(STORE_KEY);
    if (old && !opts.overwriteUnreadable) {
      try { storeFromJson(JSON.parse(old)); } catch (e) {
        throw TemplateError(tr('les modèles enregistrés sont illisibles ({error}) : confirmation nécessaire avant de les remplacer',
                               { error: e.message }));
      }
    }
    var text = JSON.stringify(store.toJson(), null, 2) + '\n';
    if (old) storage.setItem(STORE_KEY + '.bak', old);
    storage.setItem(STORE_KEY, text);
    store.loadError = '';
    return text;
  }

  // Cles GABC proposees dans les listes (une cle libre reste possible).
  var KNOWN_KEYS = [
    'name', 'date', 'book', 'language', 'office-part', 'annotation',
    'mode', 'mode-differentia', 'commentary', 'occasion', 'meter',
    'author', 'arranger', 'transcriber', 'transcription-date',
    'manuscript', 'manuscript-reference', 'manuscript-storage-place',
    'gabc-copyright', 'score-copyright', 'user-notes',
    'centering-scheme', 'initial-style'
  ];

  window.GABCHeader = {
    OFFICE: OFFICE, ANT: ANT, REP: REP, ANO: ANO,
    CHOICE_TABLES: CHOICE_TABLES,
    BEHAVIORS: BEHAVIORS,
    COMPUTED_KEYS: COMPUTED_KEYS,
    MAX_OCCURRENCES: MAX_OCCURRENCES,
    KNOWN_KEYS: KNOWN_KEYS,
    KEY_OK: KEY_OK,
    CLASSIC_NAME: CLASSIC_NAME,
    FIELD: FIELD,
    splitGabc: splitGabc,
    parseHeader: parseHeader,
    formatField: formatField,
    hasSpace: hasSpace,
    withValue: withValue,
    withField: withField,
    without: without,
    classicTemplate: classicTemplate,
    validateTemplate: validateTemplate,
    templateFromJson: templateFromJson,
    templateToJson: templateToJson,
    cloneTemplate: cloneTemplate,
    templateKeys: templateKeys,
    field: f,
    separator: sep,
    expand: expand,
    defaultContext: defaultContext,
    applyTemplate: applyTemplate,
    resolveWithForm: resolveWithForm,
    isCancel: function (e) { return !!e && e.name === 'HeaderCancelled'; },
    newHeader: newHeader,
    Store: Store,
    storeFromJson: storeFromJson,
    loadStore: loadStore,
    saveStore: saveStore,
    STORE_KEY: STORE_KEY
  };
})();
