const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');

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

const driveSource = between('async function sha256Contenu(', '\n</script>');
const listerSource = between('async function listerInbox(', '\nasync function sha256Contenu(');
const uploadSource = between('async function uploadFichier(', '\nasync function listerInbox(');
const registrationSource = between("if('serviceWorker' in navigator){", '\nconst EMBAX=');
const voirInboxSource = between('async function voirInbox(){', '\nfunction saveG(){');
const patWSource = between('function getPatW(){', '\nasync function monterStock(){');
const deconnecterSource = between('function deconnecterG(){', '\nasync function connecterG(){');
const monterSource = between('async function monterStock(){', '\nlet inboxGalerie');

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

function media(contenu = 'x') {
  const f = new Blob([contenu], { type: 'image/jpeg' });
  f.name = 'a.jpg';
  return { f, kind: 'photo' };
}

async function empreinte(blob) {
  const tampon = await blob.arrayBuffer();
  const hash = await webcrypto.subtle.digest('SHA-256', tampon);
  return Buffer.from(hash).toString('hex');
}

function apiResponse(ok, status, data) {
  return { ok, status, json: async () => data };
}

function monterHarness(options = {}) {
  const elements = {
    'sync-état': element(),
    'btn-sync': null,
    'p-titre': Object.assign(element('input'), { value: options.titre || 'Titre' }),
    'p-constat': Object.assign(element('textarea'), { value: options.constat || 'Constat' }),
    'chip-ia': { classList: { contains: () => false } }
  };
  const sessionStorage = storage();
  if (options.pending) sessionStorage.setItem('baw_pub_pending', JSON.stringify(options.pending));
  const calls = [];
  class FixedDate extends Date {
    constructor(...args) {
      super(...(args.length ? args : ['2026-12-23T12:00:00']));
    }
  }
  const defaultFetch = async (url, opt = {}) => {
    const method = opt.method || 'GET';
    if (url.endsWith('/git/ref/heads/main')) return apiResponse(true, 200, { object: { sha: 'base-sha' } });
    if (url.includes('/contents/') && method === 'GET') {
      const branch = url.includes('ref=app%2F');
      return apiResponse(true, 200, {
        content: Buffer.from('## PUB 1 — ancienne').toString('base64'),
        sha: branch ? 'branch-file-sha' : 'file-sha'
      });
    }
    if (url.includes('/git/ref/heads/')) return apiResponse(false, 404, {});
    if (url.endsWith('/git/refs') && method === 'POST') return apiResponse(true, 201, {});
    if (url.includes('/contents/') && method === 'PUT') return apiResponse(true, 200, {});
    if (url.endsWith('/pulls') && method === 'POST') return apiResponse(true, 201, { html_url: 'https://example.test/pr/1' });
    if (url.includes('/pulls?head=')) return apiResponse(true, 200, [{ html_url: 'https://example.test/pr/1' }]);
    throw new Error(`URL inattendue : ${method} ${url}`);
  };
  const context = {
    document: {
      getElementById: id => elements[id] || null,
      createElement: element
    },
    sessionStorage,
    getPatW: () => 'token',
    fiche: 'fiche',
    lot: [],
    sel: { u: 'U', g: 'G', t: 'T', e: 'E', j: [] },
    nomFichier: () => 'photo.jpg',
    slug,
    sha256Contenu: async () => options.hash || 'hash-1',
    crypto: { randomUUID: () => 'uid-1' },
    Date: FixedDate,
    montageEnCours: false,
    TextEncoder,
    TextDecoder,
    atob: value => Buffer.from(value, 'base64').toString('binary'),
    btoa: value => Buffer.from(value, 'binary').toString('base64'),
    Blob,
    fetch: async (url, opt = {}) => {
      calls.push({ url, opt });
      return options.fetch ? options.fetch(url, opt) : defaultFetch(url, opt);
    },
    console
  };
  vm.createContext(context);
  vm.runInContext(`${monterSource}\nthis.monterStock=monterStock;`, context);
  return { context, elements, calls, sessionStorage };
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
    envoiEnCours: false,
    crypto: webcrypto,
    fetch: options.fetch || (async () => ({ ok: true, blob: async () => new Blob(['x']) })),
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
  vm.runInContext(`${driveSource}\nthis.envoyerDrive=envoyerDrive;`, context);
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
    listerInbox: async () => [{ id: '1', name, modifiedTime: '2026-01-01', mimeType: 'image/jpeg' }],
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

test('les icônes PWA sont présentes, valides et cohérentes avec le manifeste', () => {
  for (const [file, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['icon-maskable.png', 512]]) {
    const data = fs.readFileSync(path.join(root, file));
    assert.equal(data.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(data.readUInt32BE(16), size);
    assert.equal(data.readUInt32BE(20), size);
  }
  assert.equal(fs.existsSync(path.join(root, 'logo.png')), false);
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
  assert.equal(manifest.theme_color, '#1a1a2e');
  assert.equal(manifest.background_color, '#1a1a2e');
  assert.equal(manifest.orientation, 'any');
});

test('un seul workflow Pages teste et déploie les assets validés', () => {
  const directory = path.join(root, '.github', 'workflows');
  const files = fs.readdirSync(directory).filter(file => file.endsWith('.yml'));
  assert.deepEqual(files, ['pages.yml']);
  const workflow = fs.readFileSync(path.join(directory, 'pages.yml'), 'utf8');
  assert.match(workflow, /pull_request:/);
  assert.match(workflow, /npm test/);
  assert.match(workflow, /npm run icons/);
  assert.match(workflow, /path: dist/);
  assert.match(workflow, /github\.ref == 'refs\/heads\/main'/);
  assert.doesNotMatch(workflow, /sharp|logo\.png/);
});

test('uploadFichier transmet les appProperties SHA-256 à Drive', async () => {
  const calls = [];
  const context = {
    gTok: 'token',
    fetch: async (url, options) => {
      calls.push({ url, options });
      if (calls.length === 1) {
        return {
          ok: true,
          headers: { get: () => 'https://upload.test/session' }
        };
      }
      return { ok: true, json: async () => ({ id: 'file-1' }) };
    }
  };
  vm.createContext(context);
  vm.runInContext(`${uploadSource}\nthis.uploadFichier=uploadFichier;`, context);
  const props = { o: 'a.jpg', s: '1', sha: 'abc123' };
  const result = await context.uploadFichier('a.jpg', 'image/jpeg', new Blob(['x']), 'folder', props);
  assert.equal(result.id, 'file-1');
  assert.equal(calls.length, 2);
  assert.deepEqual(JSON.parse(calls[0].options.body).appProperties, props);
  assert.equal(calls[1].url, 'https://upload.test/session');
  assert.equal(calls[1].options.method, 'PUT');
});

test('la mise à jour du service worker ne recharge qu’au clic utilisateur', () => {
  const banner = element();
  let listener;
  let reloads = 0;
  const document = {
    getElementById: id => {
      if (id === 'banner') return banner;
      if (id === 'btn-update') return banner.children.find(child => child.id === 'btn-update') || null;
      return null;
    },
    createElement: element,
    createTextNode: text => ({ textContent: text })
  };
  const context = {
    document,
    navigator: {
      serviceWorker: {
        register: () => Promise.resolve(),
        addEventListener: (type, callback) => { listener = callback; }
      }
    },
    location: { reload: () => { reloads++; } }
  };
  vm.createContext(context);
  vm.runInContext(registrationSource, context);
  listener({ data: 'baw-update' });
  assert.equal(reloads, 0);
  const button = banner.children.find(child => child.id === 'btn-update');
  assert.ok(button);
  listener({ data: 'baw-update' });
  assert.equal(banner.children.filter(child => child.id === 'btn-update').length, 1);
  button.onclick();
  assert.equal(reloads, 1);
});

test('les scripts inline et le service worker sont syntaxiquement valides', () => {
  const inline = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  new vm.Script(inline);
  new vm.Script(sw);
});

test('les versions 1.5.18 sont cohérentes', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.version, '1.5.18');
  assert.ok((html.match(/v1\.5\.18/g) || []).length >= 2);
  assert.match(sw, /const PREFIX = 'baw-studio-';/);
  assert.match(sw, /const CACHE = PREFIX \+ 'v1\.5\.18';/);
  assert.doesNotMatch(html + sw, /v1\.5\.17/);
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
  assert.match(h.uploads[0][4].sha, /^[0-9a-f]{64}$/);
  assert.match(h.uploads[1][4].sha, /^[0-9a-f]{64}$/);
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
    existing: [{ id: 'legacy-1', name: 'a.jpg', appProperties: { o: 'a.jpg', s: '1' } }]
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
    existing: [{ id: 'legacy-1', name: 'a.jpg', appProperties: { o: 'a.jpg', s: '1' } }]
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
  assert.match(h.uploads[0][0], /^fiche-test-\d{8}-\d{6}(?:-\d+)?\.md$/);
  assert.match(h.status(), /1\/1/);
});

test('monterStock utilise un SHA coherent, une branche unique et un Markdown assaini', async () => {
  const h = monterHarness({ titre: 'Titre # danger\n## PUB 99', constat: 'ligne1\n## injected' });
  await h.context.monterStock();
  const branch = h.calls.find(call => call.url.endsWith('/git/refs') && call.opt.method === 'POST');
  const branchBody = JSON.parse(branch.opt.body);
  assert.equal(branchBody.sha, 'base-sha');
  assert.equal(branchBody.ref, 'refs/heads/app/pub-2-2026-12-23-uid-1');
  const put = h.calls.find(call => call.url.includes('/contents/') && call.opt.method === 'PUT');
  const putBody = JSON.parse(put.opt.body);
  assert.equal(putBody.sha, 'file-sha');
  const stock = Buffer.from(putBody.content, 'base64').toString('utf8');
  assert.match(stock, /> ## injected/);
  assert.doesNotMatch(stock, /Titre # danger|\n## PUB 99/);
  const pr = h.calls.find(call => call.url.endsWith('/pulls') && call.opt.method === 'POST');
  assert.doesNotMatch(JSON.parse(pr.opt.body).title, /#|\n/);
  assert.equal(h.sessionStorage.getItem('baw_pub_pending'), null);
  assert.equal(h.context.montageEnCours, false);
  assert.equal(h.elements['sync-état'].children[0].href, 'https://example.test/pr/1');
});

test('monterStock reprend la branche et la PR existantes après un 422', async () => {
  const pending = { hash: 'hash-1', br: 'app/pub-2-2026-12-23-uid-1' };
  const h = monterHarness({
    pending,
    fetch: async (url, opt = {}) => {
      const method = opt.method || 'GET';
      if (url.endsWith('/git/ref/heads/main')) return apiResponse(true, 200, { object: { sha: 'base-sha' } });
      if (url.includes('/git/ref/heads/')) return apiResponse(true, 200, {});
      if (url.includes('/contents/') && method === 'GET') {
        return apiResponse(true, 200, {
          content: Buffer.from('## PUB 1 — ancienne').toString('base64'),
          sha: url.includes('ref=base-sha') ? 'file-sha' : 'branch-file-sha'
        });
      }
      if (url.includes('/contents/') && method === 'PUT') return apiResponse(true, 200, {});
      if (url.endsWith('/pulls') && method === 'POST') return apiResponse(false, 422, {});
      if (url.includes('/pulls?head=')) return apiResponse(true, 200, [{ html_url: 'https://example.test/pr/retry' }]);
      throw new Error(`URL inattendue : ${method} ${url}`);
    }
  });
  await h.context.monterStock();
  assert.equal(h.calls.some(call => call.url.endsWith('/git/refs') && call.opt.method === 'POST'), false);
  const put = h.calls.find(call => call.url.includes('/contents/') && call.opt.method === 'PUT');
  assert.equal(JSON.parse(put.opt.body).sha, 'branch-file-sha');
  assert.equal(h.elements['sync-état'].children[0].href, 'https://example.test/pr/retry');
  assert.equal(h.sessionStorage.getItem('baw_pub_pending'), null);
});

test('le listing Drive suit nextPageToken et agrège toutes les pages', async () => {
  const urls = [];
  const context = {
    idDossier: async () => 'folder',
    reqG: async url => {
      urls.push(url);
      if (urls.length === 1) return { files: [{ id: '1' }], nextPageToken: 'token 2' };
      return { files: [{ id: '2' }] };
    }
  };
  vm.createContext(context);
  vm.runInContext(`${listerSource}\nthis.listerInbox=listerInbox;`, context);
  const fichiers = await context.listerInbox();
  assert.deepEqual(Array.from(fichiers, f => f.id), ['1', '2']);
  assert.equal(urls.length, 2);
  assert.match(urls[0], /nextPageToken/);
  assert.match(urls[1], /pageToken=token%202/);
});

test('un média avec la même empreinte SHA-256 est ignoré', async () => {
  const f = media().f;
  const hash = await empreinte(f);
  const h = driveHarness({
    lot: [media()],
    fiche: '',
    existing: [{ id: 'sha-1', name: 'a.jpg', appProperties: { sha: hash } }]
  });
  await h.context.envoyerDrive();
  assert.equal(h.uploads.length, 0);
  assert.match(h.status(), /Aucun nouvel envoi/);
});

test('un contenu différent avec le même nom et la même taille est uploadé', async () => {
  const h = driveHarness({
    lot: [media('y')],
    fiche: '',
    existing: [{ id: 'legacy-1', name: 'a.jpg', appProperties: { o: 'a.jpg', s: '1' } }],
    fetch: async () => ({ ok: true, blob: async () => new Blob(['x']) })
  });
  await h.context.envoyerDrive();
  assert.equal(h.uploads.length, 1);
  assert.match(h.uploads[0][4].sha, /^[0-9a-f]{64}$/);
  assert.match(h.status(), /1\/1/);
});

test('une fiche identique par SHA-256 est ignorée', async () => {
  const hash = await empreinte(new Blob(['fiche'], { type: 'text/markdown' }));
  const h = driveHarness({
    lot: [],
    existing: [{ id: 'fiche-1', name: 'fiche-test.md', appProperties: { sha: hash } }]
  });
  await h.context.envoyerDrive();
  assert.equal(h.uploads.length, 0);
  assert.match(h.status(), /Aucun nouvel envoi/);
  assert.match(h.status(), /1 élément\(s\) déjà présent\(s\)/);
});

test('les versions de fiche utilisent la seconde et un compteur anti-collision', () => {
  class FixedDate extends Date {
    constructor(...args) {
      super(...(args.length ? args : ['2026-12-23T23:12:00']));
    }
  }
  const h = driveHarness({ lot: [], fiche: '' });
  const existants = [
    { name: 'fiche-test.md' },
    { name: 'fiche-test-20261223-231200.md' }
  ];
  assert.equal(
    h.context.nomVersionFiche('fiche-test.md', existants, new FixedDate()),
    'fiche-test-20261223-231200-2.md'
  );
});

test('un double-clic ne lance pas deux envois Drive', async () => {
  let started;
  let release;
  const began = new Promise(resolve => { started = resolve; });
  const gate = new Promise(resolve => { release = resolve; });
  const h = driveHarness({
    lot: [],
    upload: async () => {
      started();
      await gate;
      return { id: 'fiche-1' };
    }
  });
  const premier = h.context.envoyerDrive();
  await began;
  const second = h.context.envoyerDrive();
  await second;
  assert.match(h.status(), /déjà en cours/);
  release();
  await premier;
  assert.equal(h.uploads.length, 1);
  assert.equal(h.context.envoiEnCours, false);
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
