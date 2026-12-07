// Ridgefront offline-first Service Worker (zero runtime dependencies).
// Build pipeline stamps __BUILD_ID__ on production builds to cleanly bust stale caches.
const CACHE_NAME = 'ridgefront-__BUILD_ID__';

const CORE_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/icons/icon-192.png',
  './assets/icons/favicon-32.png',
  './assets/art/logo.webp',
  './assets/fonts/reem-kufi-latin.woff2',
  './src/styles.css',
  './src/main.mjs',
  './src/data.mjs',
  './src/council.mjs',
  './src/meta.mjs',
  './src/honours.mjs',
  './src/challenges.mjs',
  './src/history.mjs',
  './src/speeches.mjs',
  './src/timeline.mjs',
  './src/trials.mjs',
  './src/voice-manifest.mjs',
  './src/audio.mjs',
  './src/sim/game.mjs',
  './src/sim/ai.mjs',
  './src/sim/rng.mjs',
  './src/sim/features.mjs',
  './src/sim/objectives.mjs',
  './src/sim/replay.mjs',
  './src/net/lockstep.mjs',
  './src/net/rtc.mjs',
  './src/input/gamepad.mjs',
  './src/render/art.mjs',
  './src/render/banner.mjs',
  './src/render/effects.mjs',
  './src/render/features.mjs',
  './src/render/fortdamage.mjs',
  './src/render/objectives.mjs',
  './src/render/postfx.mjs',
  './src/render/props.mjs',
  './src/render/renderer.mjs',
  './src/render/rig.mjs',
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
