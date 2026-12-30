// I dati del corpo, giorno per giorno: battito, sonno, recupero. Li portano Garmin e le app della salute del telefono, mai la persona a mano.
// Stanno sul dispositivo (IndexedDB) e, un file per anno, nel Drive di chi usa l'app. Mai nei viaggi né nei link condivisi.
// Un giorno: { G: da Garmin, S: da Connessione Salute }. Chiavi: ps passi, m metri, su salita, pi piani, ca/ct calorie attive e totali, bn/bx/bm battito minimo, massimo, medio,
// br a riposo, hv HRV, hb [basso, alto] la fascia di HRV, so [inizio, minuti dormiti, profondo, leggero, rem, sveglio, fine], pu punteggio del sonno, st stress, bb [min, max], ox ossigeno, re respiri, vo VO2max, in minuti intensi
import { avvisa, leggiLS, scriviLS, oggi } from './base.js';
import { collegato, cercaFile, leggiFileDrive, scriviFileDrive, cestinaFoto } from './drive.js';

let db = null; const apriDb = () => db || (db = new Promise((ok, ko) => { const r = indexedDB.open('gev-salute', 1); r.onupgradeneeded = () => r.result.createObjectStore('anni'); r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; ko(r.error); }; }));
const conDb = async (modo, fn) => { const d = await apriDb(); return new Promise((ok, ko) => { const t = d.transaction('anni', modo), q = fn(t.objectStore('anni')); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => ko(t.error); }); };
const anni = new Map(), GIORNO = /^\d{4}-\d\d-\d\d$/, CHIAVI = ['ps', 'm', 'su', 'pi', 'ca', 'ct', 'bn', 'bx', 'bm', 'br', 'hv', 'pu', 'st', 'ox', 're', 'vo', 'in'];
const fonte = (o) => { const r = {}; if (!o || typeof o !== 'object') return null; CHIAVI.forEach((k) => { if (Number.isFinite(o[k]) && o[k] > 0 && o[k] < 1e6) r[k] = o[k]; }); for (const [k, n] of [['so', 7], ['bb', 2], ['hb', 2]]) if (Array.isArray(o[k]) && o[k].length === n && o[k].every(Number.isFinite)) r[k] = o[k]; return Object.keys(r).length ? r : null; };
const pulisci = (o) => { const g = {}; for (const [k, v] of Object.entries((o && o.g) || {})) { if (!GIORNO.test(k) || !v) continue; const G = fonte(v.G), S = fonte(v.S); if (G || S) g[k] = { ...(G ? { G } : {}), ...(S ? { S } : {}), t: +v.t || 0 }; } return { g, sporco: !!(o && o.sporco) }; };
async function leggi(a) { if (!anni.has(a)) { const v = pulisci(await conDb('readonly', (s) => s.get(a)).catch(() => null)); if (!anni.has(a)) anni.set(a, v); } return anni.get(a); }
const scrivi = (a) => conDb('readwrite', (s) => s.put(anni.get(a), a)).catch((e) => console.warn('salute', e));
// Da due dispositivi: per ogni fonte vale la lettura più nuova, e quello che sa solo l'altra resta
function unisci(q, g) { let n = 0; for (const [k, v] of Object.entries(g)) { const u = q.g[k]; if (!u) { q.g[k] = v; n++; continue; } const [x, y] = (v.t || 0) >= (u.t || 0) ? [u, v] : [v, u], z = { t: y.t || 0 }; for (const f of ['G', 'S']) if (x[f] || y[f]) z[f] = { ...(x[f] || {}), ...(y[f] || {}) }; if (JSON.stringify([z.G, z.S]) !== JSON.stringify([u.G, u.S])) { q.g[k] = z; n++; } } return n; }

let tutto = null; // tutti i giorni in memoria, per grafici e medie
export async function caricaSalute() { if (tutto) return tutto; const k = (await conDb('readonly', (s) => s.getAllKeys()).catch(() => [])) || []; const t = {}; for (const a of k) Object.assign(t, (await leggi(a)).g); tutto = t; return t; }
export const haSalute = () => !!tutto && Object.keys(tutto).length > 0;
export const giornoSalute = (g) => (tutto && tutto[g]) || null;
// giorni: { giorno: { chiave: valore } } da una fonte sola
export async function mettiSalute(giorni, f) {
  const per = new Map(), t = Date.now(); for (const [g, v] of Object.entries(giorni)) { const p = fonte(v); if (!p || !GIORNO.test(g) || g > oggi()) continue; const a = g.slice(0, 4); if (!per.has(a)) per.set(a, {}); per.get(a)[g] = { [f]: p, t }; }
  let n = 0; for (const [a, g] of per) { const q = await leggi(a), k = unisci(q, g); if (k) { n += k; q.sporco = true; await scrivi(a); } } if (n) { tutto = null; await caricaSalute(); avvisa('salute'); mandaSalute(); } return n;
}
let manda = null, presi = false;
export function mandaSalute() {
  if (!collegato() || manda) return manda; manda = (async () => { for (const a of (await conDb('readonly', (s) => s.getAllKeys())) || []) { const q = await leggi(a); if (!q.sporco) continue; const l = await cercaFile(`salute-${a}`); if (l.length) unisci(q, pulisci(JSON.parse(await leggiFileDrive(l[0].id))).g); await scriviFileDrive(`salute-${a}`, `salute-${a}.json`, JSON.stringify({ g: q.g }), l.length ? l[0].id : ''); q.sporco = false; await scrivi(a); } })().catch(() => {}).finally(() => { manda = null; }); return manda;
}
// Su un altro dispositivo i dati arrivano dal Drive: si guarda una volta per apertura, gli ultimi due anni
export async function prendiSalute() { if (presi || !collegato() || !navigator.onLine) return; presi = true; try { let n = 0; for (const a of [0, 1].map((i) => String(new Date().getFullYear() - i))) { const l = await cercaFile(`salute-${a}`); if (l.length) { const q = await leggi(a), k = unisci(q, pulisci(JSON.parse(await leggiFileDrive(l[0].id))).g); if (k) { n += k; await scrivi(a); } } } if (n) { tutto = null; await caricaSalute(); avvisa('salute'); } } catch (e) { presi = false; } }
export async function svuotaSalute(ancheDrive = false) {
  if (ancheDrive && collegato()) for (let a = 2009; a <= new Date().getFullYear() + 1; a++) for (const f of await cercaFile(`salute-${a}`).catch(() => [])) await cestinaFoto(f.id).catch(() => {});
  anni.clear(); tutto = null; await conDb('readwrite', (s) => s.clear()).catch(() => {}); scriviLS('gev.fonti', null); avvisa('salute');
}

// ---------- Cosa si misura ----------
const num = (k) => (o) => (o && Number.isFinite(o[k]) ? o[k] : null), sonno = (i) => (o) => (o && o.so && o.so[i] > 0 ? o.so[i] : null);
// n: nome, u: unità, di: il valore in una fonte, cifre, meglio: 1 più alto, -1 più basso, 0 dipende; scarto: di quanto due fonti possono non essere d'accordo
export const VITALI = {
  br: { n: 'Battito a riposo', ico: 'cuore', u: 'bpm', di: num('br'), scarto: 4 }, so: { n: 'Sonno', ico: 'luna', u: '', di: sonno(1), ore: true, scarto: 40 }, hv: { n: 'HRV di notte', ico: 'onda', u: 'ms', di: num('hv'), scarto: 9 }, bb: { n: 'Body Battery', ico: 'batteria', u: '', di: (o) => (o && o.bb ? o.bb[1] : null), scarto: 99 },
  st: { n: 'Stress', ico: 'nota', u: '', di: num('st'), scarto: 99 }, ps: { n: 'Passi', ico: 'scarpa', u: '', di: num('ps'), scarto: 0.12, somma: true }, ca: { n: 'Calorie attive', ico: 'fiamma', u: 'kcal', di: num('ca'), scarto: 0.25, somma: true }, in: { n: 'Minuti intensi', ico: 'corsa', u: 'min', di: num('in'), scarto: 99, somma: true },
  bx: { n: 'Battito massimo', ico: 'attivita', u: 'bpm', di: num('bx'), scarto: 12 }, ox: { n: 'Ossigeno', ico: 'goccia', u: '%', di: num('ox'), scarto: 3 }, re: { n: 'Respiri al minuto', ico: 'fiato', u: '', di: num('re'), scarto: 3, cifre: 1 }, vo: { n: 'VO₂ max', ico: 'vetta', u: '', di: num('vo'), scarto: 3, cifre: 1 }, pu: { n: 'Punteggio del sonno', ico: 'luna', u: '', di: num('pu'), scarto: 99 },
};
// Il numero che vale: Garmin in diretta sa più cose, poi le altre app. Per i passi il più alto: chi conta meno non ce l'aveva addosso
export function valore(k, g) { const d = giornoSalute(g); if (!d) return null; const f = VITALI[k].di, a = f(d.G), b = f(d.S); return k === 'ps' ? (a == null ? b : b == null ? a : Math.max(a, b)) : a == null ? b : a; }
// Le fonti non sono d'accordo: [garmin, app del telefono], altrimenti null
export function discordi(k, g) { const d = giornoSalute(g); if (!d) return null; const f = VITALI[k].di, a = f(d.G), b = f(d.S), s = VITALI[k].scarto; if (a == null || b == null) return null; return (s < 1 ? Math.abs(a - b) > s * Math.max(a, b) : Math.abs(a - b) > s) ? [a, b] : null; }
const piu = (g, n) => new Date(Date.parse(g + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
// La tua media dei 28 giorni prima, se ce ne sono almeno 7
export function solita(k, g) { const l = []; for (let i = 1; i <= 28; i++) { const v = valore(k, piu(g, -i)); if (v != null) l.push(v); } if (l.length < 7) return null; const m = l.reduce((s, v) => s + v, 0) / l.length; return { m, sd: Math.sqrt(l.reduce((s, v) => s + (v - m) ** 2, 0) / l.length), n: l.length }; }
export const quando = () => (leggiLS('gev.fonti', null) || {});
