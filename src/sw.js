// Works on the lift: the page, the mountain and the last answer stay on the device when the signal drops.
const V = 'ski-__V__', KEEP = __KEEP__, HOME = __HOME__, NOW = __NOW__;
addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(KEEP)).then(() => skipWaiting())));
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== V && x !== 'ski-api').map((x) => caches.delete(x)))).then(() => clients.claim())));
addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname === NOW) return e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open('ski-api').then((k) => k.put(u.pathname, c))); } return r; }).catch(async () => (await caches.match(u.pathname, { cacheName: 'ski-api' })) ?? Response.error()));
  /* the page itself always fresh, never from the browser's ten-minute memory */ if (e.request.mode === 'navigate') return e.respondWith(fetch(new Request(e.request, { cache: 'no-cache' })).catch(() => { const r = /\/r\/([\w-]+)\/?$/.exec(u.pathname); return r ? Response.redirect(`${HOME}?run=${r[1]}`) : caches.match(HOME); }));
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r ?? fetch(e.request)));
});
