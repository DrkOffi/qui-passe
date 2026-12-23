/* Jeu jouable hors ligne : réseau d'abord (toujours la dernière version), copie locale sinon. */
const CACHE = 'quipasse-v3';
const FICHIERS = ['./', 'index.html', 'css/style.css', 'js/scenes.js', 'js/dessin.js', 'js/jeu.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(cles => Promise.all(cles.filter(c => c.startsWith('quipasse-') && c !== CACHE).map(c => caches.delete(c))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const police = /fonts\.(googleapis|gstatic)\.com$/.test(new URL(e.request.url).hostname);
  if (!police && !e.request.url.startsWith(self.registration.scope)) return;
  const reseau = () => fetch(e.request).then(r => {
    if (r.ok || r.type === 'opaque') { const copie = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copie))); }
    return r;
  });
  const local = () => caches.match(e.request, { ignoreSearch: !police });
  e.respondWith(police ? local().then(r => r || reseau()) : reseau().catch(() => local().then(r => r || Response.error())));
});
