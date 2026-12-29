// Works on the lift: the page, the mountain and the last answer stay on the device when the signal drops.
const V = 'ski-ad1b75e739', KEEP = ["/","/a/main-VL3AMUZB.js","/a/style-22GEOSNR.css","/a/runs-542b58d3c1.json","/a/places-8499148447.json","/a/terrain-dfcac90268.sr","/a/scene-5WGCSJZG.js","/a/flat-L7TL2RGN.js","/a/chunk-FRKWSWOI.js","/fonts/publicsans.woff2","/fonts/newsreader.woff2","/icon.svg"];
addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(KEEP)).then(() => skipWaiting())));
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== V && x !== 'ski-api').map((x) => caches.delete(x)))).then(() => clients.claim())));
addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.startsWith('/api/')) return e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open('ski-api').then((k) => k.put(u.pathname, c))); } return r; }).catch(async () => (await caches.match(u.pathname, { cacheName: 'ski-api' })) ?? Response.error()));
  if (e.request.mode === 'navigate') return e.respondWith(fetch(e.request).catch(() => caches.match('/')));
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r ?? fetch(e.request)));
});
