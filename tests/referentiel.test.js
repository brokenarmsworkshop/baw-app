const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const referentiel = JSON.parse(fs.readFileSync(path.join(root, 'referentiel.json'), 'utf8'));
function between(start, end) {
  const from = app.indexOf(start);
  const to = app.indexOf(end, from);
  assert.ok(from >= 0 && to > from, `Source introuvable : ${start}`);
  return app.slice(from, to);
}
const referentielSource = between('const EMBAX=', '\nfunction slug');
const chipsSource = between('function chips(', "\nchips('chips-u'");

function element() {
  const el = {
    children: [],
    style: {},
    attributes: {},
    className: '',
    appendChild(child) { this.children.push(child); return child; },
    setAttribute(name, value) { this.attributes[name] = String(value); }
  };
  let text = '';
  Object.defineProperty(el, 'textContent', {
    get: () => text,
    set: value => { text = String(value); el.children = []; }
  });
  return el;
}

function harness() {
  const elements = {};
  let nomCalls = 0;
  const context = {
    document: {
      getElementById: id => elements[id] || (elements[id] = element()),
      createElement: tag => Object.assign(element(), { tagName: tag.toUpperCase() })
    },
    sel: { u: 'À classer', g: 'À classer', t: 'Coulisses', e: 'À classer', j: [] },
    majNom: () => { nomCalls++; },
    fetch: () => new Promise(() => {}),
    console
  };
  vm.createContext(context);
  vm.runInContext(`${referentielSource}\n${chipsSource}\nthis.validerAxes=validerAxes;this.filtrerLiens=filtrerLiens;this.appliquerReferentiel=appliquerReferentiel;this.appliquerLiens=appliquerLiens;this.chips=chips;this.etat=()=>({AX,LIENS});`, context);
  return { context, elements, nomCalls: () => nomCalls };
}

test('le référentiel versionné est structurellement valide et charge ses liens', () => {
  const h = harness();
  assert.equal(h.context.validerAxes(referentiel.axes), true);
  assert.equal(h.context.appliquerReferentiel(referentiel), true);
  const state = h.context.etat();
  assert.equal(state.AX, referentiel.axes);
  assert.equal(state.LIENS.Frostgrave.u, 'Fantasy');
  assert.equal(state.LIENS.Frostgrave.e, '28 mm');
});

test('un axe manquant, une couleur invalide ou un doublon conservent le fallback', () => {
  const h = harness();
  const initial = h.context.etat().AX;
  const missing = { ...referentiel.axes };
  delete missing.j;
  assert.equal(h.context.appliquerReferentiel({ axes: missing }), false);
  assert.equal(h.context.etat().AX, initial);
  const badColor = { ...referentiel.axes, u: [['Fantasy', 'red']] };
  assert.equal(h.context.validerAxes(badColor), false);
  const duplicate = { ...referentiel.axes, u: [['Fantasy', '#ffffff'], ['Fantasy', '#000000']] };
  assert.equal(h.context.validerAxes(duplicate), false);
  assert.equal(h.context.appliquerReferentiel({ axes: badColor }), false);
  assert.equal(h.context.etat().AX, initial);
});

test('les liens inconnus ou incohérents sont filtrés sans invalider les axes', () => {
  const h = harness();
  const liens = h.context.filtrerLiens({
    Frostgrave: { u: 'Fantasy', e: 'échelle inexistante', g: 42 },
    Inconnu: { u: 'Fantasy' },
    HeroQuest: null
  }, referentiel.axes);
  assert.deepEqual(Object.keys(liens), ['Frostgrave']);
  assert.equal(liens.Frostgrave.u, 'Fantasy');
  assert.equal(liens.Frostgrave.e, undefined);
  assert.equal(liens.Frostgrave.g, undefined);
});

test('un jeu applique ses liens sans écraser un choix utilisateur', () => {
  const h = harness();
  h.context.appliquerReferentiel(referentiel);
  h.context.chips('chips-j', 'j', true);
  let frostgrave = h.elements['chips-j'].children.find(button => button.textContent === 'Frostgrave');
  frostgrave.onclick();
  assert.deepEqual(Array.from(h.context.sel.j), ['Frostgrave']);
  assert.equal(h.context.sel.u, 'Fantasy');
  assert.equal(h.context.sel.e, '28 mm');
  assert.equal(h.context.sel.t, 'Coulisses');
  h.context.sel.j = [];
  h.context.sel.u = 'Contemporain';
  h.context.sel.e = 'À classer';
  h.context.chips('chips-j', 'j', true);
  frostgrave = h.elements['chips-j'].children.find(button => button.textContent === 'Frostgrave');
  frostgrave.onclick();
  assert.equal(h.context.sel.u, 'Contemporain');
  assert.equal(h.context.sel.e, '28 mm');
});

test('les pastilles sont des boutons avec aria-pressed et mettent à jour le nom', () => {
  const h = harness();
  h.context.chips('chips-u', 'u', false);
  const buttons = h.elements['chips-u'].children;
  assert.ok(buttons.every(button => button.tagName === 'BUTTON'));
  assert.ok(buttons.every(button => button.type === 'button'));
  assert.equal(buttons.find(button => button.textContent === 'À classer').attributes['aria-pressed'], 'true');
  assert.equal(buttons.find(button => button.textContent === 'Fantasy').attributes['aria-pressed'], 'false');
  buttons.find(button => button.textContent === 'Fantasy').onclick();
  assert.equal(h.context.sel.u, 'Fantasy');
  assert.equal(h.nomCalls(), 1);
  const updated = h.elements['chips-u'].children;
  assert.equal(updated.find(button => button.textContent === 'Fantasy').attributes['aria-pressed'], 'true');
  assert.equal(updated.find(button => button.textContent === 'À classer').attributes['aria-pressed'], 'false');
});

test('les labels, groupes et statuts principaux sont accessibles dans le HTML', () => {
  for (const id of ['p-titre', 'p-constat', 'p-etape', 'pat', 'patw', 'gcid', 'obs-qui', 'obs-txt']) {
    assert.match(html, new RegExp(`<label for="${id}">`));
  }
  for (const id of ['u', 'g', 't', 'e', 'j']) {
    assert.match(html, new RegExp(`id="chips-${id}" role="group" aria-labelledby="label-${id}"`));
  }
  for (const id of ['drive-etat', 'sync-état', 'inbox-nb', 'pat-état', 'patw-état', 'g-état', 'obs-état']) {
    assert.match(html, new RegExp(`id="${id}"[^>]*aria-live="polite"`));
  }
  assert.match(html, /id="chip-ia" aria-pressed="false"/);
  assert.match(html, /id="chip-suppr" aria-pressed="false"/);
  assert.match(html, /<nav aria-label="Navigation principale">/);
  assert.match(html, /data-t="cap" class="on" aria-current="page"/);
  for (const id of ['f-lib', 'f-cam', 'f-vid']) {
    assert.ok(html.includes(`onclick="document.getElementById('${id}').click()"`));
  }
  assert.match(html, /id="banner" role="status" aria-live="polite"/);
  assert.doesNotMatch(app, /const b=event\.target|innerHTML/);
});
