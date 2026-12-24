const PREFIX = 'baw-studio-';
const CACHE = PREFIX + 'v1.5.19';
const ASSETS = ['./', './index.html', './styles.css', './app.js', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png', './icon-maskable.png', './referentiel.json'];

async function precache() {
  const cache = await caches.open(CACHE);
  await Promise.all(ASSETS.map(async asset => {
    const response = await fetch(asset, { cache: 'reload' });
    if (!response.ok) throw new Error('Asset ' + asset + ' : ' + response.status);
    await cache.put(asset, response);
  }));
}

function cacheResponse(request, response) {
  if (!response.ok) return Promise.resolve();
  return caches.open(CACHE).then(cache => cache.put(request, response.clone()));
}

self.addEventListener('install', event => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
      .then(() => self.clients.matchAll({ type: 'window' }))
      .then(windows => windows.forEach(window => window.postMessage('baw-update')))
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('range')) return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname === '/' || url.pathname === '') {
    event.respondWith(
      fetch(request)
        .then(async response => {
          await cacheResponse(request, response);
          return response;
        })
        .catch(() => caches.match(request).then(cached => cached || caches.match('./index.html')))
    );
    return;
  }
  if (url.pathname.endsWith('/referentiel.json')) {
    event.respondWith(
      fetch(request)
        .then(async response => {
          await cacheResponse(request, response);
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }
  event.respondWith(
    caches.match(request).then(cached => cached || fetch(request).then(async response => {
      await cacheResponse(request, response);
      return response;
    }))
  );
});
