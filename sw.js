/* FormCheck service worker: caches the app and the MediaPipe library/wasm so the app works offline.
   It never sees your video: videos are local blob: URLs, which don't go through a service worker.
   The pose model is cached by the page itself (Cache Storage 'formcheck-models-v1'). */
const CACHE = 'formcheck-app-v2';
const LIB = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@';
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', './index.html'])).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('formcheck-app-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    // app shell: network first (so updates arrive), cache as fallback offline
    // revalidate with the server every time, so a new upload shows up on the next reload
    e.respondWith(fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./index.html'))));
    return;
  }
  if (req.url.startsWith(LIB)) {
    // versioned library files never change: cache first
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    })));
  }
  // everything else (including the model, which the page caches itself) passes through untouched
});
