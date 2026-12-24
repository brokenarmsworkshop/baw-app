const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.resolve(__dirname, '..', 'sw.js'), 'utf8');

function response(ok, body = 'ok', status = 200) {
  return {
    ok,
    status,
    body,
    clone() {
      return response(ok, body, status);
    }
  };
}

function request(url, method = 'GET', mode = 'same-origin', range = false) {
  return {
    url,
    method,
    mode,
    headers: { has: name => name === 'range' && range }
  };
}

function key(request) {
  return typeof request === 'string' ? request : request.url;
}

function harness() {
  const listeners = {};
  const deleted = [];
  const messages = [];
  const store = new Map();
  const names = new Set(['baw-studio-old', 'other-app', 'baw-studio-v1.5.18']);
  let fetchImpl = async () => response(true);
  let claimed = false;
  let skipped = false;
  const caches = {
    open: async () => ({
      put: async (req, res) => {
        store.set(key(req), res);
      }
    }),
    keys: async () => [...names],
    delete: async name => {
      deleted.push(name);
      names.delete(name);
      return true;
    },
    match: async req => store.get(key(req))
  };
  const self = {
    location: { origin: 'https://example.test' },
    clients: {
      claim: async () => { claimed = true; },
      matchAll: async () => [{ postMessage: message => messages.push(message) }]
    },
    skipWaiting: async () => { skipped = true; },
    addEventListener: (type, listener) => { listeners[type] = listener; }
  };
  const context = {
    self,
    caches,
    URL,
    Promise,
    fetch: (...args) => fetchImpl(...args),
    console
  };
  vm.createContext(context);
  vm.runInContext(source, context);
  return {
    listeners,
    deleted,
    messages,
    store,
    names,
    setFetch: fn => { fetchImpl = fn; },
    claimed: () => claimed,
    skipped: () => skipped
  };
}

async function waitUntil(listener, event = {}) {
  let promise;
  event.waitUntil = value => { promise = value; };
  listener(event);
  await promise;
}

async function respond(listener, req) {
  let promise;
  const event = { request: req, respondWith: value => { promise = value; } };
  listener(event);
  return promise;
}

test('install précharge tous les assets avec cache reload', async () => {
  const h = harness();
  const calls = [];
  h.setFetch(async (asset, options) => {
    calls.push({ asset, options });
    return response(true, asset);
  });
  await waitUntil(h.listeners.install);
  assert.equal(calls.length, 10);
  assert.ok(calls.every(call => call.options.cache === 'reload'));
  assert.equal(h.skipped(), true);
  assert.equal(h.store.has('./icon-192.png'), true);
  assert.equal(h.store.has('./icon-maskable.png'), true);
  assert.equal(h.store.has('./app.js'), true);
  assert.equal(h.store.has('./styles.css'), true);
});

test('activate supprime uniquement les anciens caches BAW et annonce la mise à jour', async () => {
  const h = harness();
  await waitUntil(h.listeners.activate);
  assert.deepEqual(h.deleted, ['baw-studio-old', 'baw-studio-v1.5.18']);
  assert.equal(h.names.has('other-app'), true);
  assert.equal(h.claimed(), true);
  assert.deepEqual(h.messages, ['baw-update']);
});

test('PUT, Range et origines tierces contournent le service worker', async () => {
  const h = harness();
  let fetchCalls = 0;
  h.setFetch(async () => { fetchCalls++; return response(true); });
  assert.equal(await respond(h.listeners.fetch, request('https://example.test/upload', 'PUT')), undefined);
  assert.equal(await respond(h.listeners.fetch, request('https://example.test/video', 'GET', 'same-origin', true)), undefined);
  assert.equal(await respond(h.listeners.fetch, request('https://api.github.com/repos')), undefined);
  assert.equal(fetchCalls, 0);
});

test('la navigation ne cache pas les erreurs et replie hors ligne sur index', async () => {
  const h = harness();
  const req = request('https://example.test/index.html', 'GET', 'navigate');
  h.setFetch(async () => response(false, 'erreur', 503));
  const online = await respond(h.listeners.fetch, req);
  assert.equal(online.status, 503);
  assert.equal(h.store.has(req.url), false);
  h.store.set('./index.html', response(true, 'offline'));
  h.setFetch(async () => { throw new Error('offline'); });
  const offline = await respond(h.listeners.fetch, req);
  assert.equal(offline.body, 'offline');
});

test('referentiel.json est réseau d’abord puis cache hors ligne', async () => {
  const h = harness();
  const req = request('https://example.test/referentiel.json');
  h.store.set(req.url, response(true, 'ancien'));
  h.setFetch(async () => response(true, 'nouveau'));
  const online = await respond(h.listeners.fetch, req);
  assert.equal(online.body, 'nouveau');
  assert.equal(h.store.get(req.url).body, 'nouveau');
  h.setFetch(async () => { throw new Error('offline'); });
  const offline = await respond(h.listeners.fetch, req);
  assert.equal(offline.body, 'nouveau');
});

test('les assets statiques utilisent le cache d’abord', async () => {
  const h = harness();
  const req = request('https://example.test/icon-192.png');
  h.store.set(req.url, response(true, 'cached'));
  let fetchCalls = 0;
  h.setFetch(async () => { fetchCalls++; return response(true, 'network'); });
  const result = await respond(h.listeners.fetch, req);
  assert.equal(result.body, 'cached');
  assert.equal(fetchCalls, 0);
});
