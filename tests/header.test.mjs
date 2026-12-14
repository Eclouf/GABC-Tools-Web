/* En-tête GABC et modèles d'en-tête (site/assets/js/gabc-header.js),
 * port de core/gabc_header.py et core/header_templates.py (gabc-tools).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSiteScripts, plain } from './helpers.mjs';

const { GABCHeader: H } = loadSiteScripts('gabc-header.js');
const noAsk = async () => '';

/* ---------- lecture ---------- */

test('parseHeader : relire puis réécrire redonne le texte d\'origine', () => {
  const text = 'name: Ave;\n\n% commentaire\nannotation:Ant.;\nligne libre\n' +
    'user-notes: a\nb\nc;;\nmode:8;\n';
  const h = H.parseHeader(text);
  assert.equal(h.text(), text);
  assert.deepEqual(plain(h.entries.map((e) => e.kind)),
    ['field', 'blank', 'comment', 'field', 'other', 'field', 'field']);
});

test('parseHeader : valeurs, doublons et valeur sur plusieurs lignes', () => {
  const h = H.parseHeader('name:  Ave ;\nannotation: A;\nannotation: B;\nuser-notes: x\ny;;\n');
  assert.equal(h.get('name'), 'Ave ');
  assert.deepEqual(plain(h.values('annotation')), ['A', 'B']);
  assert.equal(h.get('user-notes'), 'x\ny');
  assert.equal(h.get('absent'), null);
  assert.equal(h.get('absent', ''), '');
});

test('parseHeader : valeur « ;; » jamais terminée conservée telle quelle', () => {
  const text = 'name: x;\nuser-notes: sans fin\nsuite\n';
  const h = H.parseHeader(text);
  assert.equal(h.text(), text);
  assert.equal(h.has('user-notes'), false);
});

test('splitGabc : coupe au premier %%', () => {
  assert.deepEqual(plain(H.splitGabc('a: b;\n%%\n(c4) a(g)')), ['a: b;\n', '%%\n(c4) a(g)']);
  assert.equal(H.splitGabc('pas de séparateur'), null);
});

test('formatField : espace, « ;; » pour plusieurs lignes', () => {
  assert.equal(H.formatField('name', 'x'), 'name: x;');
  assert.equal(H.formatField('mode', '8', false), 'mode:8;');
  assert.equal(H.formatField('notes', 'a\nb'), 'notes: a\nb;;');
});

/* ---------- modèle Classique ---------- */

const CLASSIC_EMPTY = 'name: ;\ndate: ;\n\nbook: ;\nlanguage: Latin;\n\n' +
  'office-part: ;\nannotation:;\nannotation:;\nmode:;\nmode-differentia:;\n' +
  'commentary: ;\n\n';

test('newHeader : en-tête Classique d\'un nouveau fichier', async () => {
  assert.equal(await H.newHeader(H.classicTemplate()), CLASSIC_EMPTY);
});

test('applyTemplate : en-tête complet repris sans question', async () => {
  const src = 'name: Ave;\ndate: 2026;\nbook: LU;\nlanguage: latin;\n' +
    'office-part: Antiphona;\nannotation:Ant.;\nannotation:8. G;\nmode:8;\n' +
    'mode-differentia:G;\ncommentary: c;\n';
  const asked = [];
  const res = await H.applyTemplate(H.classicTemplate(), H.parseHeader(src),
    async (k) => { asked.push(k); return ''; });
  assert.deepEqual(asked, []);
  assert.equal(res.text, 'name: Ave;\ndate: 2026;\n\nbook: LU;\nlanguage: Latin;\n\n' +
    'office-part: Antiphona;\nannotation:Ant.;\nannotation:8. G;\nmode:8;\n' +
    'mode-differentia:G;\ncommentary: c;\n\n');
  assert.equal(res.value('mode'), '8');
});

test('applyTemplate : questions dans l\'ordre historique, avec les listes', async () => {
  const asked = [];
  const res = await H.applyTemplate(H.classicTemplate(), H.parseHeader(''),
    async (key, label, choices) => {
      asked.push(key);
      if (key === 'office-part') {
        assert.equal(choices[2], 'Antiphona');
        return 'Antiphona';
      }
      if (key === 'annotation') return '1. Ant.';
      return key === 'mode' ? '8' : '';
    });
  assert.deepEqual(asked, ['name', 'date', 'book', 'office-part',
    'mode-differentia', 'mode', 'commentary', 'annotation']);
  assert.match(res.text, /annotation:1\. Ant\.;\nannotation:8\. ;/);
});

test('applyTemplate : Kyriale, première annotation « ~ »', async () => {
  const res = await H.applyTemplate(H.classicTemplate(),
    H.parseHeader('name: K;\noffice-part: Kyriale;\nannotation: X;\nmode: 1;\n'), noAsk);
  assert.deepEqual(plain(res.values.annotation), ['~', '1. ']);
});

test('applyTemplate : au plus 2 annotations, la 3e est retirée et signalée', async () => {
  const src = 'name: x;\noffice-part: Varia;\nmode: 1;\n' +
    'annotation: A;\nannotation: B;\nannotation: C;\n';
  const res = await H.applyTemplate(H.classicTemplate(), H.parseHeader(src), noAsk);
  assert.equal(res.text.match(/^annotation:/gm).length, 2);
  assert.equal(res.notes.length, 1);
  assert.match(res.notes[0], /annotation: C/);
});

test('applyTemplate : champs inconnus et commentaires à la fin, avant la ligne vide', async () => {
  const src = 'name: x;\ntranscriber: T;\n% c\noffice-part: Varia;\nmode: 1;\n';
  const res = await H.applyTemplate(H.classicTemplate(), H.parseHeader(src), noAsk);
  assert.ok(res.text.endsWith('commentary: ;\n\ntranscriber: T;\n% c\n\n'), res.text);
});

test('applyTemplate : une annulation (rejet) remonte telle quelle', async () => {
  const stop = new Error('stop');
  await assert.rejects(
    H.applyTemplate(H.classicTemplate(), H.parseHeader(''), async () => { throw stop; }),
    (e) => e === stop);
});

test('expand et defaultContext : variables {fichier}, {date}, {annee}', () => {
  const ctx = H.defaultContext('in--ave.gabc', new Date(2026, 11, 3));
  assert.deepEqual(plain(ctx), { fichier: 'in--ave', date: '2026-12-03', annee: '2026' });
  assert.equal(H.expand('{fichier} {annee} {inconnu}', ctx), 'in--ave 2026 {inconnu}');
});

test('modèle avec force, keep et variables', async () => {
  const tpl = H.templateFromJson({
    name: 'Perso',
    layout: [
      { key: 'name', default: '{fichier}', behavior: 'keep' },
      { key: 'book', default: 'Antiphonale {annee}', behavior: 'force' },
      { key: 'occasion', default: '{name}', behavior: 'keep' },
    ],
  });
  const res = await H.applyTemplate(tpl, H.parseHeader('book: ancien;\n'), noAsk,
    H.defaultContext('ave.gabc', new Date(2026, 0, 1)));
  assert.equal(res.text, 'name: ave;\nbook: Antiphonale 2026;\noccasion: ave;\n');
});

/* ---------- validation et collection ---------- */

test('templateFromJson : refuse les modèles invalides', () => {
  const bad = [
    { layout: [{ key: 'name' }] },                                   // sans nom
    { name: 'X', layout: [{ key: 'book' }] },                        // sans name
    { name: 'X', layout: [{ key: 'name', behavior: 'oops' }] },
    { name: 'X', layout: [{ key: 'name' }, { key: 'book', behavior: 'compute' }] },
    { name: 'X', layout: [{ key: 'name', default: 'a;b' }] },
    { name: 'X', layout: [{ key: 'name' }, { key: 'annotation' },
      { key: 'annotation' }, { key: 'annotation' }] },
    { name: 'X', layout: [{ key: 'name' }], order: ['mode'] },
  ];
  for (const t of bad) assert.throws(() => H.templateFromJson(t), JSON.stringify(t));
});

test('Store : modèle selon l\'office-part, sinon modèle par défaut', () => {
  const store = H.storeFromJson({
    version: 1, default: 'Classique', office_map: { Hymnus: 'Hymne' },
    templates: [
      H.classicTemplate(),
      { name: 'Hymne', layout: [{ key: 'name', behavior: 'keep' }] },
    ],
  });
  assert.equal(store.select(H.parseHeader('office-part: Hymnus;\n')).name, 'Hymne');
  assert.equal(store.select(H.parseHeader('office-part: Varia;\n')).name, 'Classique');
  assert.equal(store.select(null, 'Hymne').name, 'Hymne');
  assert.throws(() => store.select(null, 'Absent'));
});

test('loadStore : absent → Classique ; illisible → Classique et erreur', () => {
  const mem = (v) => ({ getItem: () => v });
  assert.equal(H.loadStore(mem(null)).defaultTemplate().name, 'Classique');
  const broken = H.loadStore(mem('{"version": 2}'));
  assert.equal(broken.defaultTemplate().name, 'Classique');
  assert.match(broken.loadError, /version/);
});

/* ---------- lot 6 : édition ligne à ligne ---------- */

test('withValue : seule la ligne modifiée change, espace d\'origine gardé', () => {
  const h = H.parseHeader('name: Ave;\n% c\nmode:8;\n');
  assert.equal(H.withValue(h, 2, '7').text(), 'name: Ave;\n% c\nmode:7;\n');
  assert.equal(H.withValue(h, 0, 'Salve').text(), 'name: Salve;\n% c\nmode:8;\n');
  assert.throws(() => H.withValue(h, 1, 'x'));
});

test('withField / without : ajout avant les lignes vides finales, retrait', () => {
  const h = H.parseHeader('name: Ave;\n\n');
  assert.equal(H.withField(h, 'occasion', 'Pascha').text(), 'name: Ave;\noccasion: Pascha;\n\n');
  assert.equal(H.without(h, 0).text(), '\n');
});

/* ---------- lot 6 : formulaire groupé ---------- */

test('resolveWithForm : une seule question par champ, un seul formulaire', async () => {
  const rounds = [];
  const res = await H.resolveWithForm(H.classicTemplate(),
    H.parseHeader('name: Ave;\noffice-part: Varia;\nmode: 1;\n'),
    async (qs) => {
      rounds.push(plain(qs.map((q) => q.key)));
      return Object.fromEntries(qs.map((q) => [q.id, q.key === 'date' ? '2026' : '']));
    });
  assert.deepEqual(rounds, [['date', 'book', 'mode-differentia', 'commentary']]);
  assert.match(res.text, /^date: 2026;$/m);
});

test('resolveWithForm : type d\'antienne demandé dans un second formulaire', async () => {
  const rounds = [];
  const res = await H.resolveWithForm(H.classicTemplate(), H.parseHeader(''),
    async (qs) => {
      rounds.push(plain(qs.map((q) => q.key)));
      const out = {};
      for (const q of qs) {
        if (q.key === 'office-part') {
          assert.equal(q.choices[1], 'Antiphona');
          out[q.id] = 'Antiphona';
        } else if (q.key === 'annotation') {
          assert.ok(q.choices.includes('Ad Magnif.'));
          out[q.id] = 'Ad Magnif.';
        } else if (q.key === 'mode') out[q.id] = '8';
        else if (q.key === 'mode-differentia') out[q.id] = 'G';
        else out[q.id] = '';
      }
      return out;
    });
  assert.equal(rounds.length, 2);
  assert.deepEqual(rounds[1], ['mode-differentia', 'annotation']);
  assert.match(res.text, /annotation:Ad Magnif\.;\nannotation:8\. G;\nmode:8;\nmode-differentia:G;/);
});

test('resolveWithForm : même résultat que les questions une par une', async () => {
  const answer = (key) => ({ name: 'Ave', 'office-part': 'Introitus', mode: '7' }[key] || '');
  const one = await H.applyTemplate(H.classicTemplate(), H.parseHeader(''),
    async (key) => answer(key));
  const grouped = await H.resolveWithForm(H.classicTemplate(), H.parseHeader(''),
    async (qs) => Object.fromEntries(qs.map((q) => [q.id, answer(q.key)])));
  assert.equal(grouped.text, one.text);
  assert.match(grouped.text, /annotation:Intr\.;\nannotation:7\.;/);
});

test('resolveWithForm : Annuler → HeaderCancelled', async () => {
  await assert.rejects(
    H.resolveWithForm(H.classicTemplate(), H.parseHeader(''), async () => null),
    (e) => H.isCancel(e));
});

test('cleanGabc avec form : formulaire groupé, Annuler laisse le texte', async () => {
  const { GABCCleaner: C, GABCHeader: H2 } = loadSiteScripts('gabc-header.js', 'cleaner.js');
  const store = new H2.Store();
  const src = 'name: Ave;\noffice-part: Varia;\nmode: 1;\n%%\n(c4) A(g) (::)\n';
  let seen = null;
  const out = await C.cleanGabc(src, null, null, {
    store,
    form: async (qs, ctx, name) => { seen = name; return {}; },
  });
  assert.equal(seen, 'Classique');
  assert.match(out, /^name: Ave;/);
  await assert.rejects(C.cleanGabc(src, null, null, { store, form: async () => null }),
    (e) => C.isCancel(e));
});

/* ---------- lot 6 : enregistrement ---------- */

function memStorage(init) {
  const data = Object.assign({}, init);
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
  };
}

test('saveStore / loadStore : aller-retour, copie .bak', () => {
  const mem = memStorage();
  const store = new H.Store();
  store.templates.push(H.templateFromJson({ name: 'Hymne', layout: [{ key: 'name' }] }));
  store.default = 'Hymne';
  store.officeMap = { Hymnus: 'Hymne' };
  H.saveStore(store, mem);
  const back = H.loadStore(mem);
  assert.deepEqual(plain(back.names()), ['Classique', 'Hymne']);
  assert.equal(back.default, 'Hymne');
  assert.equal(back.select(H.parseHeader('office-part: Hymnus;\n')).name, 'Hymne');
  assert.deepEqual(plain(back.toJson()), plain(store.toJson()));
  assert.equal(mem.data['gabc-header-templates.bak'], undefined);
  H.saveStore(back, mem);
  assert.ok(mem.data['gabc-header-templates.bak']);
});

test('saveStore : refuse d\'écraser des modèles illisibles sans confirmation', () => {
  const mem = memStorage({ 'gabc-header-templates': '{pas du json' });
  assert.throws(() => H.saveStore(new H.Store(), mem), /illisibles/);
  H.saveStore(new H.Store(), mem, { overwriteUnreadable: true });
  assert.equal(mem.data['gabc-header-templates.bak'], '{pas du json');
  assert.equal(H.loadStore(mem).loadError, '');
});

test('saveStore : refuse un modèle invalide ou deux noms identiques', () => {
  const mem = memStorage();
  const s = new H.Store();
  s.templates.push(H.cloneTemplate(s.templates[0]));
  assert.throws(() => H.saveStore(s, mem), /même nom/);
  const t = new H.Store();
  t.templates[0].layout = t.templates[0].layout.filter((fl) => fl.key !== 'name');
  assert.throws(() => H.saveStore(t, mem), /name/);
  assert.equal(mem.data['gabc-header-templates'], undefined);
});

test('JSON : le fichier d\'exemple du bureau (docs/en-tetes.md) se relit à l\'identique', () => {
  const desktop = {
    version: 1, default: 'Antienne', office_map: { Antiphona: 'Antienne' },
    templates: [{
      name: 'Antienne',
      layout: [
        { key: 'name', default: '{fichier}', behavior: 'ask' },
        { key: 'office-part', default: 'Antiphona', behavior: 'keep' },
        { separator: true },
        { key: 'annotation', default: '', behavior: 'compute', space: false },
        { key: 'annotation', default: '', behavior: 'compute', space: false },
        { key: 'mode', default: '', behavior: 'ask', space: false },
        { key: 'mode-differentia', default: '', behavior: 'compute', space: false },
        { key: 'transcriber', default: 'Abbé X', behavior: 'force' },
      ],
      unknown: 'keep', comments: 'keep',
    }],
  };
  assert.deepEqual(plain(H.storeFromJson(desktop).toJson()), desktop);
});

test('clone : copie de travail indépendante', () => {
  const s = new H.Store();
  const c = s.clone();
  c.templates[0].layout[0].default = 'changé';
  c.templates[0].name = 'Autre';
  assert.equal(s.templates[0].name, 'Classique');
  assert.equal(s.templates[0].layout[0].default, '');
});
