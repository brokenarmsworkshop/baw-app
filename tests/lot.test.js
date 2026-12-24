const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.resolve(__dirname, '..', 'app.js'), 'utf8');
function between(start, end) {
  const from = html.indexOf(start);
  const to = html.indexOf(end, from);
  assert.ok(from >= 0 && to > from, `Source introuvable : ${start}`);
  return html.slice(from, to);
}
const lotSource = between('function cleMedia(', 'function majNom()');
const genererSource = between('function generer(){', '\nfunction copierFiche()');

function classList() {
  const values = new Set();
  return {
    values,
    contains: value => values.has(value),
    add: value => values.add(value),
    remove: value => values.delete(value),
    toggle: value => values.has(value) ? (values.delete(value), false) : (values.add(value), true)
  };
}

function element(tag = 'div') {
  return {
    tagName: tag.toUpperCase(),
    children: [],
    style: {},
    dataset: {},
    attributes: {},
    classList: classList(),
    textContent: '',
    innerHTML: '',
    hidden: false,
    disabled: false,
    value: '',
    appendChild(child) { this.children.push(child); return child; },
    setAttribute(name, value) { this.attributes[name] = String(value); },
    click() { this.clicked = true; }
  };
}

function file(name, type, content = 'x', lastModified = 1) {
  const blob = new Blob([content], { type });
  blob.name = name;
  blob.lastModified = lastModified;
  return blob;
}

function slug(value) {
  return (value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function harness() {
  const elements = {
    media: element(),
    'btn-media': element('button'),
    'p-titre': Object.assign(element('input'), { value: 'Titre test' }),
    'p-constat': Object.assign(element('textarea'), { value: 'Constat' }),
    'p-etape': Object.assign(element('input'), { value: '' }),
    'chip-suppr': element('button'),
    'chip-ia': element('button'),
    sortie: element('pre'),
    'btn-copy': element('button'),
    'btn-dl': element('button'),
    'btn-drive': element('button'),
    'btn-sync': element('button')
  };
  const created = [];
  const revoked = [];
  const listeners = {};
  class FixedDate extends Date {
    constructor(...args) { super(...(args.length ? args : ['2026-12-23T23:12:45'])); }
  }
  const context = {
    document: { getElementById: id => elements[id] || null, createElement: element },
    lot: [],
    lotUrls: [],
    lotRevision: 0,
    fiche: '',
    ficheRevision: -1,
    ficheNoms: [],
    ficheNomBase: '',
    sel: { u: 'À classer', g: 'À classer', t: 'Coulisses', e: 'À classer', j: [] },
    slug,
    majNom() {},
    URL: {
      createObjectURL: () => { const url = `blob:${created.length + 1}`; created.push(url); return url; },
      revokeObjectURL: url => { revoked.push(url); }
    },
    window: { addEventListener: (type, callback) => { listeners[type] = callback; } },
    Date: FixedDate,
    console
  };
  vm.createContext(context);
  vm.runInContext(`${lotSource}\n${genererSource}\nthis.mediaIn=mediaIn;this.renderLot=renderLot;this.retirerMedia=retirerMedia;this.deplacerMedia=deplacerMedia;this.nomFichier=nomFichier;this.extensionMedia=extensionMedia;this.nomMediaCourant=nomMediaCourant;this.generer=generer;this.libererLotUrls=libererLotUrls;`, context);
  return { context, elements, created, revoked, listeners };
}

test('la sélection ajoute les médias et dédoublonne nom/taille/date/MIME', () => {
  const h = harness();
  const a = file('a.png', 'image/png', 'a', 1);
  const b = file('b.mp4', 'video/mp4', 'b', 2);
  const c = file('c.webp', 'image/webp', 'c', 3);
  const input = { files: [a, b], value: 'selection' };
  h.context.mediaIn({ target: input });
  assert.deepEqual(h.context.lot.map(m => m.f.name), ['a.png', 'b.mp4']);
  assert.equal(input.value, '');
  assert.equal(h.context.lotRevision, 1);
  h.context.mediaIn({ target: { files: [a, c], value: 'selection' } });
  assert.deepEqual(h.context.lot.map(m => m.f.name), ['a.png', 'b.mp4', 'c.webp']);
  assert.equal(h.context.lotRevision, 2);
  h.context.mediaIn({ target: { files: [a], value: 'selection' } });
  assert.equal(h.context.lot.length, 3);
  assert.equal(h.context.lotRevision, 2);
});

test('les contrôles du lot sont des boutons natifs et réorganisent/retirent les médias', () => {
  const h = harness();
  const a = file('a.png', 'image/png');
  const b = file('b.png', 'image/png');
  const c = file('c.png', 'image/png');
  h.context.mediaIn({ target: { files: [a, b, c], value: '' } });
  const firstCard = h.elements.media.children[1];
  const controls = firstCard.children[2].children;
  assert.ok(controls.every(button => button.tagName === 'BUTTON' && button.type === 'button'));
  assert.ok(controls.every(button => button.attributes['aria-label']));
  assert.equal(controls[0].disabled, true);
  h.context.deplacerMedia(0, 1);
  assert.deepEqual(h.context.lot.map(m => m.f.name), ['b.png', 'a.png', 'c.png']);
  h.context.retirerMedia(1);
  assert.deepEqual(h.context.lot.map(m => m.f.name), ['b.png', 'c.png']);
  const revision = h.context.lotRevision;
  h.context.deplacerMedia(0, -1);
  h.context.retirerMedia(99);
  assert.equal(h.context.lotRevision, revision);
  h.context.retirerMedia(0);
  h.context.retirerMedia(0);
  assert.equal(h.elements['btn-media'].hidden, true);
});

test('les URL des aperçus du lot sont révoquées au rendu et au pagehide', () => {
  const h = harness();
  h.context.mediaIn({ target: { files: [file('a.png', 'image/png'), file('b.png', 'image/png')], value: '' } });
  assert.deepEqual(h.created, ['blob:1', 'blob:2']);
  h.listeners.pagehide();
  assert.deepEqual(h.revoked, ['blob:1', 'blob:2']);
  assert.equal(h.context.lotUrls.length, 0);
  h.context.renderLot();
  assert.deepEqual(h.created.slice(2), ['blob:3', 'blob:4']);
  h.context.retirerMedia(0);
  assert.deepEqual(h.revoked.slice(2), ['blob:3', 'blob:4']);
});

test('le nom contient tous les jeux, les secondes et la vraie extension MIME', () => {
  const h = harness();
  h.context.sel = { j: ['HeroQuest', 'Frostgrave'], e: '28 mm', u: 'Fantasy', g: 'PU Decor', t: 'Coulisses' };
  h.context.lot = [
    { f: file('original.jpg', 'image/png'), kind: 'photo' },
    { f: file('movie.mp4', 'video/quicktime'), kind: 'video' }
  ];
  assert.equal(h.context.nomFichier(0), 'heroquest_frostgrave_28-mm_fantasy_pu-decor_coulisses_photo_titre-test_2026-12-23_231245-1.png');
  assert.equal(h.context.nomFichier(1), 'heroquest_frostgrave_28-mm_fantasy_pu-decor_coulisses_video_titre-test_2026-12-23_231245-2.mov');
});

test('un nom sans axes ne commence pas par un underscore et conserve HEIC/WebM/MKV', () => {
  const h = harness();
  h.context.sel = { j: [], e: 'À classer', u: 'À classer', g: 'À classer', t: 'À classer' };
  h.elements['p-titre'].value = '';
  h.context.lot = [{ f: file('photo.jpg', 'image/heic'), kind: 'photo' }];
  assert.equal(h.context.nomFichier(0), 'photo_sans-titre_2026-12-23_231245.heic');
  assert.equal(h.context.extensionMedia(file('film.webm', ''), 'video'), 'webm');
  assert.equal(h.context.extensionMedia(file('film.mkv', 'application/octet-stream'), 'video'), 'mkv');
  assert.equal(h.context.extensionMedia(file('image.png', 'image/webp'), 'photo'), 'webp');
});

test('la fiche conserve les noms générés mais un lot modifié invalide cette cohérence', () => {
  const h = harness();
  h.context.lot = [{ f: file('a.png', 'image/png'), kind: 'photo' }];
  h.context.generer();
  const generated = h.context.ficheNoms[0];
  assert.ok(generated.endsWith('.png'));
  assert.match(h.context.fiche, new RegExp(generated.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.equal(h.context.ficheRevision, h.context.lotRevision);
  assert.equal(h.context.nomMediaCourant(0), generated);
  assert.equal(h.context.ficheNomBase, 'fiche-titre-test.md');
  h.context.retirerMedia(0);
  assert.notEqual(h.context.ficheRevision, h.context.lotRevision);
});
