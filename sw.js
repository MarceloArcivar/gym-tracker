// Minimal app-shell service worker (Phase 5) — caches everything needed for
// a cold offline load. No app logic here; the app already works offline
// once loaded since all data access is IndexedDB with zero network calls.
// The version comes from version.js via the registration URL (sw-register.js).
const CACHE_NAME = `gym-tracker-v${new URL(self.location.href).searchParams.get('v') || 'unversioned'}`;

const SHELL_FILES = [
  './',
  './index.html',
  './style.css',
  './router.js',
  './sw-register.js',
  './version.js',
  './db.js',
  './util.js',
  './home.js',
  './programs.js',
  './workouts.js',
  './exercises.js',
  './presets.js',
  './exercise-history.js',
  './set-editor.js',
  './past-workouts.js',
  './progression.js',
  './progression-rules.js',
  './onboarding.js',
  './seed.js',
  './starter-exercises.js',
  './session.js',
  './body.js',
  './export.js',
  './ui.js',
  './progress.js',
  './progress-screen.js',
  './settings.js',
  './muscle-tagging.js',
  './library-check.js',
  './backup.js',
  './restore.js',
  './quick-timer.js',
  './sound.js',
  './plan-import.js',
  './plan-import-screen.js',
  './install-guide.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './lib/dexie.mjs',
  './lib/fonts/Fraunces-variable.woff2',
  './lib/fonts/Inter-variable.woff2'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) => Promise.all(
      names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n))
    ))
  );
  self.clients.claim();
});

// Cache-first: instant + offline-capable. Refreshes the cache in the
// background on every successful network fetch so updates still arrive.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const networkFetch = fetch(event.request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
