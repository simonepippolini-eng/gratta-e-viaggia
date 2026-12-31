/* Maparasa: funziona anche senza rete. Google e la ricerca dei posti non passano mai dalla cache. */
const CACHE = 'gev-v57';
const FILES = ['./', 'index.html', 'js/indirizzo.js', 'marchio.svg', 'caratteri/onest.woff2', 'manifest.webmanifest', 'novita.json'];
const APP = /; wv\)/.test(self.navigator.userAgent); // dentro la vecchia app Android: lì l'avviso per passare a Maparasa deve comparire subito, senza aspettare che qualcuno tocchi «Aggiorna»
// Un intoppo passeggero del sito (un 503, la rete che cade un attimo) non deve buttare via tutto: si riprova fino a quattro volte, sempre più piano
const riprova = async (q, volte = 4) => { for (let i = 1; ; i++) { try { const r = await fetch(q.clone()); if (r.ok || r.status < 500 || i >= volte) return r; } catch (e) { if (i >= volte) throw e; } await new Promise((ok) => { setTimeout(ok, 400 * i * i); }); } };
// Otto file per volta
const prendiTutto = async (c, l) => { const fila = l.slice(), uno = async () => { while (fila.length) { const q = new Request(fila.shift(), { cache: 'reload' }), r = await riprova(q); if (!r.ok) throw new Error(q.url + ' ' + r.status); await c.put(q, r); } }; await Promise.all(Array.from({ length: 8 }, uno)); };
// La versione nuova si installa in silenzio e parte quando chi usa l'app tocca «Aggiorna» (o alla prossima apertura),
// così i pezzi di due versioni non si mescolano mai.
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => prendiTutto(c, FILES)).then(() => (APP ? self.skipWaiting() : null)));
});
self.addEventListener('message', (e) => { if (e.data === 'aggiorna') self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('gev-') && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())
  .then(() => (APP ? self.clients.matchAll({ type: 'window' }) : [])).then((l) => { l.forEach((c) => { c.navigate(c.url).catch(() => null); }); })); }); // senza aspettarle: la pagina nuova passa di qui, e si aspetterebbero a vicenda
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin || u.pathname.includes('/app/')) return; // l'app Android si prende sempre dalla rete
  const chiave = e.request.mode === 'navigate' && !/(privacy|accesso)\.html$/.test(u.pathname) ? 'index.html' : e.request;
  e.respondWith(caches.open(CACHE).then((c) => c.match(chiave, { ignoreSearch: true }).then((r) => r || riprova(e.request, 2).then((n) => { if (n.ok && n.status === 200) c.put(e.request, n.clone()).catch(() => {}); return n; }))));
});
