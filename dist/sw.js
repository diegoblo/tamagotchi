const CACHE = 'nolan-pocket-6';
const ASSETS = [
  './', './index.html', './styles.css?v=6', './app.js?v=6', './game.js?v=6', './art.js?v=6',
  './room-care.js?v=6', './pet-motion.js?v=6',
  './manifest.webmanifest', './assets/cuarto.jpg', './assets/nolan.png', './assets/nolan-movimiento.png', './assets/icon-192.png',
  './assets/icon-512.png', './assets/icon-maskable.png'
];
const URLS = new Set(ASSETS.map((asset) => new URL(asset, self.registration.scope).href));

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then(async (cache) => {
    await cache.addAll(ASSETS);
    await self.skipWaiting();
  }));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then(async (keys) => {
    await Promise.all(keys.filter((name) => name.startsWith('nolan-pocket-') && name !== CACHE)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  }));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => (
      (await caches.open(CACHE)).match('./index.html')
    )));
    return;
  }
  if (!URLS.has(request.url)) return;
  event.respondWith(caches.open(CACHE).then(async (cache) => (await cache.match(request)) ?? fetch(request)));
});
