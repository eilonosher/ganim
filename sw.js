const C = 'ganim-v25';
const FILES = ['./', 'index.html', 'style.css', 'policies.js', 'app.js', 'fb.js', 'env-config.js', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'vendor/leaflet.js', 'vendor/leaflet.css'];
const WAIT = 3000;
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const req = e.request;
  const u = new URL(req.url);
  // the app's own files and the database's code are kept for no signal; the database's own traffic is never cached
  if (req.method !== 'GET' || req.headers.has('range') || u.pathname.includes('/docs/') || u.pathname.includes('/apk/') || u.pathname.endsWith('/install.html') || u.pathname.endsWith('/qa.html') || u.pathname.endsWith('/dev-qa-personas.js') || u.pathname.endsWith('/lab.html') || u.pathname.endsWith('/lab.js') || (u.origin !== location.origin && !['www.gstatic.com', 'fonts.googleapis.com', 'fonts.gstatic.com'].includes(u.hostname))) return;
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
// alerts sent through the alerts service (Web Push): shown even when the app is closed or the phone is locked
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'טיולים', { body: d.body || '', icon: 'icon-192.png', badge: 'icon-192.png', tag: d.tag || undefined, renotify: !!d.tag, requireInteraction: true, vibrate: [300, 100, 300, 100, 300], data: { url: d.url || '' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  let url = './';
  try { const u = new URL(e.notification.data?.url || '', self.registration.scope); if (u.origin === location.origin) url = u.href; } catch { /* stay on the app */ }
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    if (cs.length) {
      cs[0].postMessage({ type: 'ganim-open', url });
      return cs[0].focus();
    }
    return self.clients.openWindow(url);
  }));
});
