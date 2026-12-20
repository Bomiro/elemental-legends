/* Elemental Legends service worker — offline shell + lite cache (v14) */
const CACHE = 'elemental-legends-v14';
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const shell = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './og.jpg', './fonts/cairo-arabic.woff2'];
    await Promise.allSettled(shell.map(u => cache.add(u)));
    try {
      const html = await (await fetch('./index.html')).text();
      const assets = [...html.matchAll(/(?:src|href)="([^"]*assets\/[^"]+)"/g)].map(m => './' + m[1].replace(/^\//, ''));
      await Promise.allSettled(assets.map(u => cache.add(u)));
    } catch { /* shell still cached */ }
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  const immutable = /\/models\/|\/fonts\/|\/assets\/|icon-\d+\.png|og\.jpg/.test(url.pathname);
  if (immutable) {
    e.respondWith(caches.open(CACHE).then(async cache => {
      const hit = await cache.match(e.request);
      if (hit) return hit;
      try {
        const res = await fetch(e.request);
        if (res.ok) cache.put(e.request, res.clone());
        return res;
      } catch {
        // a rejected respondWith left the model loader hanging forever (no error, no retry);
        // a clean 504 lets the game's retry/backoff + retry button work
        return new Response('', { status: 504, statusText: 'offline' });
      }
    }));
    return;
  }
  // page / everything else: network-first, cache fallback (offline replay)
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(async () => (await caches.match(e.request)) || caches.match('./index.html')));
});
