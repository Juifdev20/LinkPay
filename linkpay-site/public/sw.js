/* Pages déjà vues : consultables sans réseau (CDC §9). Réseau d'abord (3,5 s au plus), cache en secours. */
const CACHE = 'slp-site-v2';
self.addEventListener('install', () => { self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const fromCache = () => caches.match(req).then((hit) => hit || caches.match('/'));
  const network = fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  });
  // Réseau muet (connexion coupée mais « connectée ») : on n'attend pas, on sert la copie gardée.
  const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 3500));
  e.respondWith(Promise.race([network, timeout]).catch(fromCache));
});
