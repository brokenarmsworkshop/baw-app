const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');

function between(start, end) {
  const from = html.indexOf(start);
  assert.notEqual(from, -1, `Début introuvable : ${start}`);
  const to = html.indexOf(end, from);
  assert.notEqual(to, -1, `Fin introuvable : ${end}`);
  return html.slice(from, to);
}

const envoyerSource = between('async function envoyerDrive(){', '\n</script>');
const voirInboxSource = between('async function voirInbox(){', '\nfunction saveG(){');
const patWSource = between('function getPatW(){', '\nasync function monterStock(){');
const deconnecterSource = between('function deconnecterG(){', '\nasync function connecterG(){');

function element(tag = 'div') {
  return {
    tagName: tag.toUpperCase(),
    children: [],
    style: {},
    dataset: {},
    textContent: '',
    innerHTML: '',
    className: '',
    id: '',
    appendChild(child) {
      this.children.push(child);
      return child;
    }
  };
}

function storage() {
  const values = new Map();
  return {
    values,
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(key, String(value));
    },
    removeItem(key) {
      values.delete(key);
    }
  };
}

function slug(value) {
  return (value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function media() {
  return { f: { name: 'a.jpg', size: 1, type: 'image/jpeg' } };
}

function driveHarness(options = {}) {
  const elements = {};
  const status = element();
  status.parentNode = {
    appendChild(child) {
      elements['lot-rapport'] = child;
      return child;
    }
  };
  elements['drive-etat'] = status;
  elements['p-titre'] = Object.assign(element('input'), { value: 'Test' });
  elements['lot-rapport'] = null;
  const uploads = [];
  const existing = options.existing || [];
  let listCalls = 0;
  const context = {
    document: {
      getElementById: id => elements[id] || null,
      createElement: element,
      createTextNode: text => ({ textContent: text })
    },
    lot: options.lot || [],
    fiche: options.fiche === undefined ? 'fiche' : options.fiche,
    gTok: 'token',
    idDossier: async () => 'folder',
    listerInbox: async () => {
      listCalls++;
      if (options.listError) throw options.listError;
      return existing.slice();
    },
    uploadFichier: async (...args) => {
      uploads.push(args);
      if (options.upload) return options.upload(...args);
      return { id: `file-${uploads.length}` };
    },
    nomFichier: () => 'photo.jpg',
    slug,
    URL: { createObjectURL: () => 'blob:mock' },
    Blob,
    Date: options.Date || Date,
    console
  };
  vm.createContext(context);
  vm.runInContext(`${envoyerSource}\nthis.envoyerDrive=envoyerDrive;`, context);
  return {
    context,
    elements,
    uploads,
    existing,
    listCalls: () => listCalls,
    status: () => elements['drive-etat'].textContent
  };
}

function inboxHarness(name) {
  const elements = {
    'inbox-vue': element(),
    'inbox-nb': element(),
    'inbox-mode': Object.assign(element('input'), { checked: false })
  };
  const rendered = [];
  elements['inbox-vue'].appendChild = child => {
    rendered.push(child);
    return child;
  };
  const context = {
    document: {
      getElementById: id => elements[id] || null,
      createElement: element
    },
    gTok: 'token',
    idDossier: async () => 'folder',
    reqG: async () => ({
      files: [{ id: '1', name, modifiedTime: '2026-01-01', mimeType: 'image/jpeg' }]
    }),
    inboxFichiers: [],
    inboxVignettes: {},
    inboxGalerie: true,
    window: { open() {} },
    console
  };
  vm.createContext(context);
  vm.runInContext(`${voirInboxSource}\nthis.voirInbox=voirInbox;`, context);
  return { context, elements, rendered };
}

test('les scripts inline et le service worker sont syntaxiquement valides', () => {
  const inline = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  new vm.Script(inline);
  new vm.Script(sw);
});

test('les versions 1.5.17 sont cohérentes', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.version, '1.5.17');
  assert.ok((html.match(/v1\.5\.17/g) || []).length >= 2);
  assert.match(sw, /baw-studio-v1\.5\.17/);
  assert.doesNotMatch(html + sw, /v1\.5\.16/);
});

test('une fiche seule liste INBOX et est envoyée sans ReferenceError', async () => {
  const h = driveHarness({ lot: [], existing: [] });
  await h.context.envoyerDrive();
  assert.equal(h.listCalls(), 1);
  assert.equal(h.uploads.length, 1);
  assert.equal(h.uploads[0][0], 'fiche-test.md');
  assert.match(h.status(), /1\/1/);
  assert.doesNotMatch(h.status(), /existants is not defined|Envoi incomplet/);
});

test('un média et une fiche réussis comptent deux envois sur deux', async () => {
  const h = driveHarness({ lot: [media()], existing: [] });
  await h.context.envoyerDrive();
  assert.equal(h.uploads.length, 2);
  assert.match(h.status(), /2\/2/);
  assert.doesNotMatch(h.status(), /Envoi incomplet/);
});

test('un listing INBOX en échec bloque tous les uploads', async () => {
  const h = driveHarness({ lot: [media()], listError: new Error('Drive 503') });
  await h.context.envoyerDrive();
  assert.equal(h.listCalls(), 1);
  assert.equal(h.uploads.length, 0);
  assert.match(h.status(), /aucun envoi effectué/);
  assert.doesNotMatch(h.status(), /Envoi terminé/);
});

test('un média en échec et une fiche réussie produisent un échec global', async () => {
  const h = driveHarness({
    lot: [media()],
    upload: (nom, mime) => {
      if (mime.startsWith('image/')) throw new Error('Drive 500');
      return { id: 'fiche' };
    }
  });
  await h.context.envoyerDrive();
  assert.match(h.status(), /Envoi incomplet/);
  assert.match(h.status(), /Drive 500/);
  assert.doesNotMatch(h.status(), /Envoi terminé|vider la galerie|déjà en sécurité/);
});

test('un média déjà présent est ignoré sans fausser le compte de la fiche', async () => {
  const lot = [media()];
  const h = driveHarness({
    lot,
    existing: [{ name: 'a.jpg', appProperties: { o: 'a.jpg', s: '1' } }]
  });
  await h.context.envoyerDrive();
  assert.equal(h.uploads.length, 1);
  assert.equal(h.uploads[0][0], 'fiche-test.md');
  assert.equal(lot[0].stat, 'ignoré');
  assert.match(h.status(), /1\/1/);
  assert.match(h.status(), /1 déjà présent\(s\) ignoré\(s\)/);
});

test('un lot entièrement dupliqué n’affiche pas un faux 0/0', async () => {
  const h = driveHarness({
    lot: [media()],
    fiche: '',
    existing: [{ name: 'a.jpg', appProperties: { o: 'a.jpg', s: '1' } }]
  });
  await h.context.envoyerDrive();
  assert.equal(h.uploads.length, 0);
  assert.match(h.status(), /Aucun nouvel envoi/);
  assert.doesNotMatch(h.status(), /0\/0/);
});

test('une fiche existante est listée puis versionnée', async () => {
  const h = driveHarness({ lot: [], existing: [{ name: 'fiche-test.md' }] });
  await h.context.envoyerDrive();
  assert.equal(h.listCalls(), 1);
  assert.equal(h.uploads.length, 1);
  assert.match(h.uploads[0][0], /^fiche-test-\d{4}\.md$/);
  assert.match(h.status(), /1\/1/);
});

test('un nom Drive hostile est rendu comme texte, pas comme HTML', async () => {
  const payload = '<img src=x onerror=alert(1)>';
  const h = inboxHarness(payload);
  await h.context.voirInbox();
  assert.equal(h.rendered.length, 1);
  const card = h.rendered[0];
  const strong = card.children.find(child => child.tagName === 'B');
  assert.equal(strong.textContent, payload);
  assert.equal(card.innerHTML, '');
  assert.equal(h.elements['inbox-vue'].innerHTML, '');
  assert.doesNotMatch(h.elements['inbox-nb'].textContent, /sans risque|vider la galerie/);
});

test('le PAT écriture est enregistré puis effacé de la session', () => {
  const sessionStorage = storage();
  const elements = {
    patw: Object.assign(element('input'), { value: 'test-token' }),
    'patw-état': element()
  };
  const context = {
    sessionStorage,
    document: { getElementById: id => elements[id] }
  };
  vm.createContext(context);
  vm.runInContext(`${patWSource}\nthis.savePatW=savePatW;this.effacerPatW=effacerPatW;this.getPatW=getPatW;`, context);
  context.savePatW();
  assert.equal(context.getPatW(), 'test-token');
  assert.equal(elements.patw.value, '');
  assert.match(elements['patw-état'].textContent, /cette session/);
  context.effacerPatW();
  assert.equal(context.getPatW(), '');
  assert.match(elements['patw-état'].textContent, /effacé/);
});

test('la déconnexion Drive efface les jetons de session et les anciennes clés', () => {
  const sessionStorage = storage();
  const localStorage = storage();
  sessionStorage.setItem('baw_gtok', 'test-token');
  sessionStorage.setItem('baw_gtok_exp', '123');
  localStorage.setItem('baw_folder', 'folder');
  localStorage.setItem('baw_pat_w', 'legacy-token');
  const elements = { 'g-état': element() };
  const context = {
    sessionStorage,
    localStorage,
    gTok: 'test-token',
    document: { getElementById: id => elements[id] }
  };
  vm.createContext(context);
  vm.runInContext(`${deconnecterSource}\nthis.deconnecterG=deconnecterG;`, context);
  const purge = html.match(/\['baw_pat_ro','baw_pat_w','baw_gtok','baw_gtok_exp'\]\.forEach\(k=>localStorage\.removeItem\(k\)\);/)[0];
  vm.runInContext(purge, context);
  context.deconnecterG();
  assert.equal(context.gTok, null);
  assert.equal(sessionStorage.getItem('baw_gtok'), null);
  assert.equal(sessionStorage.getItem('baw_gtok_exp'), null);
  assert.equal(localStorage.getItem('baw_folder'), null);
  assert.equal(localStorage.getItem('baw_pat_w'), null);
  assert.match(elements['g-état'].textContent, /déconnecté/);
});

test('les jetons utilisent sessionStorage et les anciens jetons sont purgés', () => {
  for (const key of ['baw_pat_ro', 'baw_pat_w', 'baw_gtok', 'baw_gtok_exp']) {
    assert.doesNotMatch(html, new RegExp(`localStorage\\.(?:getItem|setItem)\\('${key}'\\)`));
  }
  assert.match(html, /\['baw_pat_ro','baw_pat_w','baw_gtok','baw_gtok_exp'\]\.forEach\(k=>localStorage\.removeItem\(k\)\)/);
  assert.match(html, /sessionStorage\.setItem\('baw_pat_w'/);
  assert.match(html, /sessionStorage\.setItem\('baw_gtok'/);
  assert.ok(html.indexOf('let gTok=null') < html.indexOf("const gt=sessionStorage.getItem('baw_gtok')"));
});

test('les anciens messages et injections HTML sont supprimés', () => {
  assert.doesNotMatch(html, /voirPatW|vider la galerie|supprimer de la galerie sans risque|déjà en sécurité/);
  assert.doesNotMatch(html, /innerHTML=.*x\.name/);
  assert.doesNotMatch(html, /catch\(err\)\{e\.innerHTML/);
});
