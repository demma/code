// Offline: página e lista de músicas vêm da rede quando há internet (cada abertura já traz a
// versão nova); sem internet, vêm do cache. O resto vem do cache primeiro.
// CACHE e SONGS são preenchidos pelo build.py.
const CACHE = 'teclado-1.0.0-1b7a6db6';
const SONGS = ['./songs/index.json', './songs/separate-ways.json'];
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon.svg', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(SHELL.concat(SONGS).map(u => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

// o endereço demma.github.io é dividido com outros apps: só apaga caches deste app
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('teclado-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const fresh = (req, key) =>
  fetch(req, { cache: 'no-store' })
    .then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(key, copy)); }
      return res;
    })
    .catch(() => caches.open(CACHE).then(c => c.match(key)).then(hit => hit || Response.error()));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.mode === 'navigate') { e.respondWith(fresh(req, './index.html')); return; }
  if (url.origin === location.origin && url.pathname.includes('/songs/')) { e.respondWith(fresh(req, url.href)); return; }
  // YouTube nunca passa pelo cache
  if (url.origin !== location.origin && !/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) return;
  e.respondWith(
    caches.open(CACHE).then(c => c.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok || res.type === 'opaque') c.put(req, res.clone());
      return res;
    })))
  );
});
