const C = 'ganim-v24';
const FILES = ['./', 'index.html', 'style.css', 'policies.js', 'app.js', 'fb.js', 'env-config.js', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'vendor/leaflet.js', 'vendor/leaflet.css'];
const WAIT = 3000;
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const req = e.request;
  const u = new URL(req.url);
  // the app's own files and the database's code are kept for no signal; the database's own traffic is never cached
  if (req.method !== 'GET' || req.headers.has('range') || u.pathname.includes('/docs/') || u.pathname.includes('/apk/') || u.pathname.endsWith('/install.html') || (u.origin !== location.origin && !['www.gstatic.com', 'fonts.googleapis.com', 'fonts.gstatic.com'].includes(u.hostname))) return;
  const cached = () => caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === 'navigate' ? caches.match('index.html') : undefined));
  // fresh files when the network is fine; the saved copy when it is offline or very slow (weak signal on a trip)
  const net = fetch(req).then(r => {
    if (r.status === 200 || r.type === 'opaque') { const cp = r.clone(); caches.open(C).then(c => c.put(req, cp)).catch(() => {}); }
    return r;
  });
  e.respondWith(new Promise(resolve => {
    let done = false;
    const fallback = () => cached().then(r => { if (r && !done) { done = true; resolve(r); } return r; });
    const t = setTimeout(fallback, WAIT);
    net.then(r => { clearTimeout(t); if (done) return; if (r.ok || r.type === 'opaque') { done = true; resolve(r); } else fallback().then(c => { if (!c && !done) { done = true; resolve(r); } }); })
      .catch(() => { clearTimeout(t); fallback().then(c => { if (!c && !done) { done = true; resolve(Response.error()); } }); });
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow('./')));
});
