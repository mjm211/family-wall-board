/*
  Family Wall Board service worker.
  Network first, so a new version shows up as soon as the tablet is online;
  the saved copy keeps the board working when the Wi-Fi drops.
  The calendar link is on another site and is never cached here.
*/
const CACHE = 'fwb-v4';
const SHELL = ['./', 'index.html', 'styles.css', 'data.js', 'characters.js', 'app.js', 'manifest.webmanifest', 'icons/icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // 'no-cache' asks the site whether each file changed instead of trusting the
  // browser's own copy, which GitHub Pages lets it keep for 10 minutes.
  // Without it a reload right after a new version could show the old one.
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then((res) => {
        // The private address answers 401 once this device is no longer approved.
        if (res.status === 401) e.waitUntil(caches.delete(CACHE));
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
