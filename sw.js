/* Jeu jouable hors ligne : réseau d'abord (toujours la dernière version), copie locale sinon.
   À CHAQUE MISE EN LIGNE : remplacer 13 par 14 (etc.) dans « quipasse-v13 » et dans tous les « ?v=13 », ici ET dans index.html.
   Sans cela, le cache du navigateur (10 min chez GitHub Pages) peut mélanger la nouvelle page et les anciens scripts. */
const CACHE = 'quipasse-v13';
const FICHIERS = ['./', 'index.html', 'css/style.css?v=13', 'js/scenes.js?v=13', 'js/suite.js?v=13', 'js/dessin.js?v=13', 'js/jeu.js?v=13', 'js/relais.js?v=13', 'js/qr.js?v=13', 'js/amis.js?v=13', 'js/duel.js?v=13', 'js/garage.js?v=13', 'js/musique.js?v=13', 'js/manches.js?v=13', 'js/images.js?v=13', 'js/vie.js?v=13', 'js/infractions.js?v=13', 'js/modes.js?v=13', 'js/defi.js?v=13', 'js/validation.js?v=13', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(cles => Promise.all(cles.filter(c => c.startsWith('quipasse-') && c !== CACHE).map(c => caches.delete(c))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const police = /fonts\.(googleapis|gstatic)\.com$/.test(new URL(e.request.url).hostname);
  if (!police && !e.request.url.startsWith(self.registration.scope)) return;
  const reseau = () => fetch(e.request, police ? {} : { cache: 'no-cache' }).then(r => {
    if (r.ok || r.type === 'opaque') { const copie = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copie))); }
    return r;
  });
  // Le fichier exact d'abord (bon numéro de version), n'importe quelle version sinon.
  const local = () => caches.match(e.request).then(r => r || (police ? r : caches.match(e.request, { ignoreSearch: true })));
  e.respondWith(police ? local().then(r => r || reseau()) : reseau().catch(() => local().then(r => r || Response.error())));
});
