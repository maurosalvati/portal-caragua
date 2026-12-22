/* Service worker: páginas visitadas e índices ficam disponíveis sem sinal (praia com conexão ruim). */
const V = 'caragua-v1';
const CORE = ['/styles.css', '/app.js', '/icon.svg', '/pt/caraguatatuba/', '/es/caraguatatuba/', '/en/caraguatatuba/'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request; const u = new URL(req.url);
  if (req.method !== 'GET') return;
  if (u.origin !== location.origin) {
    // Tiles do mapa: cache-first (o que já foi visto continua visível offline)
    if (u.hostname.endsWith('tile.openstreetmap.org')) e.respondWith(caches.open(V + '-tiles').then((c) => c.match(req).then((r) => r || fetch(req).then((res) => { c.put(req, res.clone()); return res; }))));
    return;
  }
  const isPage = req.mode === 'navigate' || u.pathname.endsWith('.json');
  if (isPage) {
    // Rede primeiro, cache como reserva
    e.respondWith(fetch(req).then((res) => { const cp = res.clone(); caches.open(V).then((c) => c.put(req, cp)); return res; })
      .catch(() => caches.match(req).then((r) => r || caches.match('/pt/caraguatatuba/'))));
  } else {
    e.respondWith(caches.match(req).then((r) => r || fetch(req).then((res) => { const cp = res.clone(); caches.open(V).then((c) => c.put(req, cp)); return res; })));
  }
});
