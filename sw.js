// Ridgefront offline-first Service Worker (zero runtime dependencies).
// Build pipeline stamps __BUILD_ID__ on production builds to cleanly bust stale caches.
const CACHE_NAME = 'ridgefront-__BUILD_ID__';

// The shell a first visit caches so the game can start offline. The build replaces the marker
// below with every module main.mjs reaches and the art the first screens and the battle HUD
// need; unbuilt, the list is just the page itself.
const CORE_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  /* __CORE_SHELL__ */
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('ridgefront-') && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Cache-first for static art/audio/fonts; stale-while-revalidate for code and HTML.
  const isMedia = url.pathname.includes('/assets/');
  if (isMedia) {
    event.respondWith(
      caches.match(req).then((cached) => cached || fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        }
        return res;
      })),
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      const fresh = fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => cached);
      return cached || fresh;
    }),
  );
});
