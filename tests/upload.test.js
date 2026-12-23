const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.resolve(__dirname, '..', 'app.js'), 'utf8');
const start = html.indexOf('const UPLOAD_CHUNK');
const end = html.indexOf('\nasync function listerInbox(', start);
assert.ok(start >= 0 && end > start);
const source = html.slice(start, end);
const CHUNK = 8 * 1024 * 1024;

function headers(values = {}) {
  return { get: name => values[name] || values[name.toLowerCase()] || values[name.toUpperCase()] || null };
}

function response({ ok = false, status = 200, data = { id: 'file-1' }, ranges = {}, location } = {}) {
  return {
    ok,
    status,
    headers: headers(location ? { Location: location, ...ranges } : ranges),
    json: async () => data
  };
}

function harness(fetchImpl) {
  const pauses = [];
  const context = {
    gTok: 'token',
    AbortController,
    Blob,
    Date,
    Math,
    setTimeout,
    clearTimeout,
    fetch: fetchImpl,
    console
  };
  vm.createContext(context);
  vm.runInContext(`${source}\nthis.uploadFichier=uploadFichier;this.fetchUpload=fetchUpload;this.uploadPause=uploadPause;`, context);
  context.uploadPause = async ms => { pauses.push(ms); };
  return { context, pauses };
}

function initiation(call) {
  if (call === 1) return response({ ok: true, location: 'https://upload.test/session' });
  return null;
}

test('un gros fichier est envoyé en chunks avec Content-Range et progression', async () => {
  const calls = [];
  const h = harness(async (url, options) => {
    calls.push({ url, options });
    const first = initiation(calls.length);
    if (first) return first;
    if (calls.length === 2) return response({ status: 308, ranges: { Range: `bytes=0-${CHUNK - 1}` } });
    return response({ ok: true, status: 200, data: { id: 'gros-fichier' } });
  });
  const progress = [];
  const content = new Blob([new Uint8Array(CHUNK + 123)], { type: 'video/mp4' });
  const result = await h.context.uploadFichier('film.mp4', 'video/mp4', content, 'folder', { sha: 'abc' }, value => progress.push(value));
  assert.equal(result.id, 'gros-fichier');
  assert.equal(calls.length, 3);
  assert.equal(calls[1].options.headers['Content-Range'], `bytes 0-${CHUNK - 1}/${CHUNK + 123}`);
  assert.equal(calls[2].options.headers['Content-Range'], `bytes ${CHUNK}-${CHUNK + 122}/${CHUNK + 123}`);
  assert.equal(calls[1].options.body.size, CHUNK);
  assert.equal(calls[2].options.body.size, 123);
  assert.equal(progress.at(-1).ratio, 1);
  assert.ok(progress.some(value => value.charge === CHUNK));
});

test('une interruption réseau reprend au premier octet non confirmé par Drive', async () => {
  const calls = [];
  const h = harness(async (url, options) => {
    calls.push({ url, options });
    const first = initiation(calls.length);
    if (first) return first;
    if (calls.length === 2) throw new TypeError('réseau coupé');
    if (calls.length === 3) {
      assert.equal(options.headers['Content-Range'], 'bytes */1000');
      return response({ status: 308, ranges: { Range: 'bytes=0-399' } });
    }
    return response({ ok: true, status: 200 });
  });
  const progress = [];
  await h.context.uploadFichier('photo.jpg', 'image/jpeg', new Blob([new Uint8Array(1000)]), 'folder', {}, value => progress.push(value));
  assert.equal(calls.length, 4);
  assert.equal(calls[3].options.headers['Content-Range'], 'bytes 400-999/1000');
  assert.equal(calls[3].options.body.size, 600);
  assert.deepEqual(h.pauses, [500]);
  assert.ok(progress.some(value => value.charge === 400 && value.ratio === 0.4));
  assert.equal(progress.at(-1).ratio, 1);
});

test('un statut 308 sans Range réinitialise la reprise à zéro', async () => {
  const calls = [];
  const h = harness(async (url, options) => {
    calls.push({ url, options });
    const first = initiation(calls.length);
    if (first) return first;
    if (calls.length === 2) return response({ status: 308, ranges: { Range: 'bytes=0-499' } });
    if (calls.length === 3) throw new TypeError('réseau coupé');
    if (calls.length === 4) return response({ status: 308 });
    return response({ ok: true, status: 200 });
  });
  const progress = [];
  await h.context.uploadFichier('photo.jpg', 'image/jpeg', new Blob([new Uint8Array(1000)]), 'folder', {}, value => progress.push(value));
  assert.equal(calls.length, 5);
  assert.equal(calls[2].options.headers['Content-Range'], 'bytes 500-999/1000');
  assert.equal(calls[4].options.headers['Content-Range'], 'bytes 0-999/1000');
  assert.equal(calls[4].options.body.size, 1000);
  assert.ok(progress.some(value => value.charge === 0));
});

test('une réponse 503 est retentrie après statut sans Range', async () => {
  const calls = [];
  const h = harness(async (url, options) => {
    calls.push({ url, options });
    const first = initiation(calls.length);
    if (first) return first;
    if (calls.length === 2) return response({ status: 503 });
    if (calls.length === 3) return response({ status: 308 });
    return response({ ok: true, status: 200 });
  });
  await h.context.uploadFichier('photo.jpg', 'image/jpeg', new Blob(['abc']), 'folder', {});
  assert.equal(calls.length, 4);
  assert.equal(calls[3].options.headers['Content-Range'], 'bytes 0-2/3');
  assert.deepEqual(h.pauses, [500]);
});

test('une erreur Drive 400 est fatale et ne déclenche aucun retry', async () => {
  const calls = [];
  const h = harness(async (url, options) => {
    calls.push({ url, options });
    return initiation(calls.length) || response({ status: 400 });
  });
  await assert.rejects(
    h.context.uploadFichier('photo.jpg', 'image/jpeg', new Blob(['abc']), 'folder', {}),
    /Envoi 400/
  );
  assert.equal(calls.length, 2);
  assert.deepEqual(h.pauses, []);
});

test('les reprises sont bornées avec backoff exponentiel', async () => {
  const calls = [];
  const h = harness(async (url, options) => {
    calls.push({ url, options });
    const first = initiation(calls.length);
    if (first) return first;
    if (options.headers['Content-Range'] === 'bytes */3') return response({ status: 308 });
    return response({ status: 503 });
  });
  await assert.rejects(
    h.context.uploadFichier('photo.jpg', 'image/jpeg', new Blob(['abc']), 'folder', {}),
    /après 4 reprises/
  );
  assert.deepEqual(h.pauses, [500, 1000, 2000, 4000]);
  assert.equal(calls.length, 10);
});

test('un fichier vide utilise un multipart avec métadonnées et progression finale', async () => {
  const calls = [];
  const h = harness(async (url, options) => {
    calls.push({ url, options });
    return response({ ok: true, status: 200, data: { id: 'vide' } });
  });
  const progress = [];
  const result = await h.context.uploadFichier('vide.txt', 'text/plain', new Blob([]), 'folder', { sha: 'empty' }, value => progress.push(value));
  assert.equal(result.id, 'vide');
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /uploadType=multipart/);
  assert.match(calls[0].options.headers['Content-Type'], /multipart\/related; boundary=/);
  const body = await calls[0].options.body.text();
  assert.match(body, /"name":"vide.txt"/);
  assert.match(body, /"sha":"empty"/);
  assert.equal(progress.length, 1);
  assert.equal(progress[0].charge, 0);
  assert.equal(progress[0].total, 0);
  assert.equal(progress[0].ratio, 1);
});

test('le timeout avorte une requête Drive bloquée', async () => {
  const timers = [];
  const context = {
    AbortController,
    setTimeout: (callback, delay) => { timers.push({ callback, delay }); return timers.length; },
    clearTimeout() {},
    fetch: (url, options) => new Promise((resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
    })
  };
  vm.createContext(context);
  vm.runInContext(`${source}\nthis.fetchUpload=fetchUpload;`, context);
  const pending = context.fetchUpload('https://upload.test/session', { method: 'PUT' });
  assert.equal(timers[0].delay, 30000);
  timers[0].callback();
  await assert.rejects(pending, /Aborted/);
});
