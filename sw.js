/* Gratta & Viaggia: funziona anche senza rete. Google e la ricerca dei posti non passano mai dalla cache. */
const CACHE = 'gev-v55';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'marchio.svg', 'icon-192.png',
  ...['avvio', 'app', 'base', 'geo', 'motore', 'dettagli', 'scene', 'metalli', 'dati', 'nomi', 'fogli', 'icone', 'vista', 'schede', 'viaggi', 'grattata', 'ricordi', 'altro', 'drive', 'config', 'foto', 'link', 'riepilogo', 'musica', 'mosse', 'spostamenti', 'cronologia', 'cornice', 'poster', 'tela', 'video', 'da-github', 'vedute', 'stili', 'satellite', 'globo', 'antica', 'leggende', 'retro', 'lingua', 'en', 'en-leggende', 'aggiornamenti', 'app-android', 'diario', 'giri', 'passi', 'posizione', 'attivita', 'tratte', 'meteo', 'accesso', 'luoghi', 'tipi', 'leggi', 'percorsi', 'quote', 'mappina', 'domande', 'nomi-luoghi', 'corso', 'archivio', 'preciso', 'altezza', 'terra3d', 'mezzi3d', 'film', 'feste', 'altimetria', 'colma', 'zona', 'ritmo', 'giorno', 'componi', 'orologio', 'salute', 'collega', 'fonti', 'corpo', 'confini', 'tratta', 'voli', 'rotte', 'corse', 'rilievo', 'sorvolo', 'abbina', 'trekking', 'raccolte', 'foto-aeree', 'tempo-allora', 'atmosfera', 'figure', 'strade', 'auto3d', 'auto-luce', 'cinema', 'viaggio3d', 'terreno-conti', 'mezzi-forme', 'mezzi-luce', 'mezzi-figura', 'corpo3d', 'vettori', 'marcia', 'conti', 'montaggio', 'funzioni', 'feste-elenco'].map((n) => `js/${n}.js`),
  'novita.json', 'accesso.html', 'dati/mondo.json', 'dati/paesi.json', 'dati/dettagli.json', 'dati/aeroporti.json', 'dati/comuni.json', 'dati/stazioni.json', 'dati/icao.json', 'dati/metro.json', 'caratteri/onest.woff2', 'caratteri/onest-ext.woff2', 'caratteri/unbounded.woff2', 'caratteri/bandiere.woff2'];
// Un intoppo passeggero del sito (un 503, la rete che cade un attimo) non deve buttare via tutto: si riprova fino a quattro volte, sempre più piano
const riprova = async (q, volte = 4) => { for (let i = 1; ; i++) { try { const r = await fetch(q.clone()); if (r.ok || r.status < 500 || i >= volte) return r; } catch (e) { if (i >= volte) throw e; } await new Promise((ok) => { setTimeout(ok, 400 * i * i); }); } };
// Otto file per volta
const prendiTutto = async (c, l) => { const fila = l.slice(), uno = async () => { while (fila.length) { const q = new Request(fila.shift(), { cache: 'reload' }), r = await riprova(q); if (!r.ok) throw new Error(q.url + ' ' + r.status); await c.put(q, r); } }; await Promise.all(Array.from({ length: 8 }, uno)); };
// La versione nuova si installa in silenzio e parte quando chi usa l'app tocca «Aggiorna» (o alla prossima apertura),
// così i pezzi di due versioni non si mescolano mai.
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => prendiTutto(c, FILES))
    .then(() => caches.keys()).then((k) => (k.some((n) => /^gev-v\d$|^gev-v1[0-6]$/.test(n)) ? self.skipWaiting() : null))); // dalla prima versione si passa subito
});
self.addEventListener('message', (e) => { if (e.data === 'aggiorna') self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('gev-') && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin || u.pathname.includes('/app/')) return; // l'app Android si prende sempre dalla rete
  const chiave = e.request.mode === 'navigate' && !/(privacy|accesso)\.html$/.test(u.pathname) ? 'index.html' : e.request;
  e.respondWith(caches.open(CACHE).then((c) => c.match(chiave, { ignoreSearch: true }).then((r) => r || riprova(e.request, 2).then((n) => { if (n.ok && n.status === 200) c.put(e.request, n.clone()).catch(() => {}); return n; }))));
});
