// I percorsi giorno per giorno: stanno sul dispositivo (IndexedDB) e, un file per anno, nel Drive di chi usa l'app. Mai nei dati dei viaggi né nei link condivisi.
import { avvisa, leggiLS, scriviLS } from './base.js';
import { collegato, cercaFile, leggiFileDrive, scriviFileDrive, cestinaFoto } from './drive.js';
import { decodifica, raddrizza } from './mosse.js';

let db = null; const NOME = 'gev-percorsi';
const apriDb = () => db || (db = new Promise((ok, ko) => { const r = indexedDB.open(NOME, 1); r.onupgradeneeded = () => r.result.createObjectStore('anni'); r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; ko(r.error); }; }));
const conDb = async (modo, fn) => { const d = await apriDb(); return new Promise((ok, ko) => { const t = d.transaction('anni', modo), q = fn(t.objectStore('anni')); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => ko(t.error); }); };
const anni = new Map(); // anno → { g: { giorno: { s, f, d? } }, sporco }
const ANNO = /^\d{4}$/, GIORNO = /^\d{4}-\d\d-\d\d$/;
const buona = (q) => Array.isArray(q) && typeof q[0] === 'string' && isFinite(q[1]) && isFinite(q[2]) && isFinite(q[3]) && typeof q[4] === 'string';
function pulisci(o) { const g = {}; for (const [k, v] of Object.entries((o && o.g) || {})) if (GIORNO.test(k) && v && Array.isArray(v.s)) g[k] = { s: v.s.filter(buona), f: (Array.isArray(v.f) ? v.f : []).filter((q) => Array.isArray(q) && q.length === 4 && q.every(isFinite)), ...(v.d ? { d: 1 } : {}), ...(v.t >= 0 && v.t < 1440 ? { t: +v.t } : {}) }; return { g, sporco: !!(o && o.sporco) }; }
async function leggi(a) { if (!anni.has(a)) anni.set(a, pulisci(await conDb('readonly', (s) => s.get(a)).catch(() => null))); return anni.get(a); }
const scrivi = (a) => conDb('readwrite', (s) => s.put(anni.get(a), a)).catch((e) => { console.warn('percorsi', e); });
// Fra due versioni dello stesso giorno: il file di Google batte il diario del telefono, e il più lungo il più corto
const peso = (v) => (v.d ? 0 : 1e6) + v.s.reduce((t, q) => t + q[4].length, 0);
// L'ultimo giorno di un file di Google è raccontato a metà: fin dove arriva vale lui, dopo valgono i punti del telefono. t: il minuto in cui comincia il telefono
const finoA = (v) => Math.max(0, ...v.s.map((q) => q[1] + q[2]), ...v.f.map((q) => q[3])), mezzo = (q) => q[1] + q[2] / 2;
const soloGoogle = (v) => (v.d ? null : v.t === undefined ? v : { s: v.s.filter((q) => mezzo(q) < v.t), f: v.f.filter((q) => q[2] < v.t) });
const soloTelefono = (v) => (v.d ? v : v.t === undefined ? null : { d: 1, s: v.s.filter((q) => mezzo(q) >= v.t), f: v.f.filter((q) => q[2] >= v.t) });
const piuRicco = (a, b) => (!a ? b : !b ? a : peso(b) > peso(a) ? b : a);
function insieme(u, v) {
  const g = piuRicco(soloGoogle(u), soloGoogle(v)), d = piuRicco(soloTelefono(u), soloTelefono(v)); if (!g || !d) return g || d; const t = finoA(g); if (t >= 1420) return g;
  const s = d.s.filter((q) => mezzo(q) >= t); return s.length ? { s: [...g.s, ...s], f: [...g.f, ...d.f.filter((q) => q[3] > t + 10).map((q) => [q[0], q[1], Math.max(q[2], t), q[3]])], t } : g;
}
function unisci(q, g) { let n = 0; for (const [k, v] of Object.entries(g)) { const u = q.g[k], x = u ? insieme(u, v) : v; if (!u || JSON.stringify(x) !== JSON.stringify(u)) { q.g[k] = x; n++; } } return n; }
export async function mettiPercorsi(giorni, diario = false) {
  const per = new Map(); for (const [g, v] of Object.entries(giorni)) { const a = g.slice(0, 4); if (!per.has(a)) per.set(a, {}); per.get(a)[g] = diario ? { ...v, d: 1 } : v; }
  let n = 0; for (const [a, g] of per) { const q = await leggi(a), k = unisci(q, pulisci({ g }).g); if (k) { n += k; q.sporco = true; await scrivi(a); } }
  if (n) { avvisa('percorsi'); mandaPercorsi(); } return n;
}
const cercati = new Set();
// Un giorno; se qui non c'è, si guarda una volta nel Drive
export async function percorsoDi(g) {
  const a = g.slice(0, 4), q = await leggi(a); if (q.g[g] || !collegato() || cercati.has(a)) return q.g[g] || null; cercati.add(a);
  try { const l = await cercaFile(`percorsi-${a}`); if (l.length && unisci(q, pulisci(JSON.parse(await leggiFileDrive(l[0].id))).g)) await scrivi(a); } catch (e) { cercati.delete(a); } return q.g[g] || null;
}
export async function giorniConPercorso(a) { return new Set(Object.keys((await leggi(a)).g)); }
export const tratteDelGiorno = (v) => raddrizza(v.s.map(([m, o, min, km, p]) => ({ m, o, min, km, punti: decodifica(p) })).sort((a, b) => a.o - b.o));
// Salva nel Drive gli anni cambiati, unendo quello che c'è già
let manda = null;
export function mandaPercorsi() {
  if (!collegato() || manda) return manda;
  manda = (async () => {
    const tutti = (await conDb('readonly', (s) => s.getAllKeys())) || []; for (const a of tutti.filter((x) => ANNO.test(x))) {
      const q = await leggi(a); if (!q.sporco) continue; const l = await cercaFile(`percorsi-${a}`); if (l.length) unisci(q, pulisci(JSON.parse(await leggiFileDrive(l[0].id))).g);
      await scriviFileDrive(`percorsi-${a}`, `percorsi-${a}.json`, JSON.stringify({ g: q.g }), l.length ? l[0].id : ''); q.sporco = false; await scrivi(a);
    }
  })().catch(() => {}).finally(() => { manda = null; }); return manda;
}
export async function quantiPercorsi() { const k = (await conDb('readonly', (s) => s.getAllKeys()).catch(() => [])) || []; let n = 0; for (const a of k) n += Object.keys((await leggi(a)).g).length; return n; }
// I file nel Drive, anche degli anni che su questo dispositivo non ci sono
export async function percorsiNelDrive() { if (!collegato() || !navigator.onLine) return []; const l = []; for (let a = 2009; a <= new Date().getFullYear() + 1; a++) l.push(cercaFile(`percorsi-${a}`).catch(() => [])); return (await Promise.all(l)).flat(); }
export async function svuotaPercorsi(ancheDrive = false) {
  anni.clear(); cercati.clear(); await conDb('readwrite', (s) => s.clear()).catch(() => {}); scriviLS('gev.quote', null); scriviLS('gev.profili', null);
  if (ancheDrive) for (const f of await percorsiNelDrive()) await cestinaFoto(f.id).catch(() => {}); avvisa('percorsi');
}
export const quoteProvate = () => leggiLS('gev.quote', {}) || {};
