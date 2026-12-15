/* كتاب الماء — Service Worker */
const VERSION = 'kitab-al-ma-v1.1.5';
const CORE = [
 "./",
 "./index.html",
 "./style.css",
 "./i18n.js",
 "./author.js",
 "./app.js",
 "./data.js",
 "./manifest.json",
 "./assets/fonts.css",
 "./icons/icon-32.png",
 "./icons/icon-152.png",
 "./icons/icon-180.png",
 "./icons/icon-192.png",
 "./icons/icon-384.png",
 "./icons/icon-512.png",
 "./icons/maskable-192.png",
 "./icons/maskable-512.png",
 "./assets/fonts/amiri-arabic-400-italic.woff2",
 "./assets/fonts/amiri-arabic-400-normal.woff2",
 "./assets/fonts/amiri-arabic-700-normal.woff2",
 "./assets/fonts/amiri-latin-400-italic.woff2",
 "./assets/fonts/amiri-latin-400-normal.woff2",
 "./assets/fonts/amiri-latin-700-normal.woff2",
 "./assets/fonts/amiri-latin-ext-400-italic.woff2",
 "./assets/fonts/amiri-latin-ext-400-normal.woff2",
 "./assets/fonts/amiri-latin-ext-700-normal.woff2",
 "./assets/fonts/arefruqaa-arabic-400-normal.woff2",
 "./assets/fonts/arefruqaa-arabic-700-normal.woff2",
 "./assets/fonts/arefruqaa-latin-400-normal.woff2",
 "./assets/fonts/arefruqaa-latin-700-normal.woff2",
 "./assets/fonts/arefruqaa-latin-ext-400-normal.woff2",
 "./assets/fonts/arefruqaa-latin-ext-700-normal.woff2",
 "./assets/fonts/cairo-arabic-300-normal.woff2",
 "./assets/fonts/cairo-arabic-400-normal.woff2",
 "./assets/fonts/cairo-arabic-600-normal.woff2",
 "./assets/fonts/cairo-arabic-700-normal.woff2",
 "./assets/fonts/cairo-arabic-800-normal.woff2",
 "./assets/fonts/cairo-latin-300-normal.woff2",
 "./assets/fonts/cairo-latin-400-normal.woff2",
 "./assets/fonts/cairo-latin-600-normal.woff2",
 "./assets/fonts/cairo-latin-700-normal.woff2",
 "./assets/fonts/cairo-latin-800-normal.woff2",
 "./assets/fonts/cairo-latin-ext-300-normal.woff2",
 "./assets/fonts/cairo-latin-ext-400-normal.woff2",
 "./assets/fonts/cairo-latin-ext-600-normal.woff2",
 "./assets/fonts/cairo-latin-ext-700-normal.woff2",
 "./assets/fonts/cairo-latin-ext-800-normal.woff2"
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await Promise.all(CORE.map(async (url) => {
      try {
        const res = await fetch(url, { cache: 'reload' });
        if (res && res.ok) await cache.put(url, res);
      } catch (e) {}
    }));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

async function networkFirst(request, fallbackUrl) {
  const cache = await caches.open(VERSION);
  const cached = (await cache.match(request)) || (fallbackUrl ? await cache.match(fallbackUrl) : null);
  try {
    const fresh = await fetch(request);
    if (fresh && fresh.ok) {
      cache.put(request, fresh.clone());
      return fresh;
    }
    return cached || fresh;
  } catch (e) {
    return cached || Response.error();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(VERSION);
  const hit = await cache.match(request);
  if (hit) {
    fetch(request).then((fresh) => { if (fresh && fresh.ok) cache.put(request, fresh); }).catch(() => {});
    return hit;
  }
  const fresh = await fetch(request);
  if (fresh && fresh.ok) cache.put(request, fresh.clone());
  return fresh;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    event.respondWith(networkFirst(req, './index.html'));
    return;
  }
  event.respondWith(cacheFirst(req));
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});
