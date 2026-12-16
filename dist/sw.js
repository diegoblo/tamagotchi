const CACHE = 'nolan-pocket-25';
const ASSETS = [
  './', './index.html', './styles.css?v=25', './app.js?v=25', './game.js?v=25', './art.js?v=25',
  './room-care.js?v=25', './pet-motion.js?v=25', './ball-physics.js?v=25', './music.js?v=25', './cloud.js?v=25', './lighting.js?v=25', './flight.js?v=25', './polaroid.js?v=25',
  './manifest.webmanifest', './assets/cuarto.jpg', './assets/cuarto-dia.jpg', './assets/cuarto-noche.jpg', './assets/nolan.png', './assets/nolan-movimiento.png', './assets/nolan-cestita.png', './assets/icon-192.png',
  './assets/icon-512.png', './assets/icon-maskable.png', './decor-editor.js?v=25', './decor-art.js?v=25',
  './assets/cuarto-decorable.jpg', './assets/decor-muebles.png', './assets/decor-navidad.png', './assets/silla-escritorio.png',
  './assets/rincon-tania.jpg', './assets/decor-rincon-tania.png', './assets/transportin.png',
  './assets/decor-muebles-rear.png', './assets/decor-muebles-angle.png', './assets/decor-navidad-rear.png',
  './assets/decor-navidad-angle.png', './assets/decor-rincon-tania-rear.png', './assets/decor-rincon-tania-angle.png'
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
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => (
      (await caches.open(CACHE)).match('./index.html')
    )));
    return;
  }
  if (!URLS.has(request.url)) return;
  event.respondWith(caches.open(CACHE).then(async (cache) => (await cache.match(request)) ?? fetch(request)));
});
