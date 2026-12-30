// I percorsi giorno per giorno: stanno sul dispositivo (IndexedDB) e, un file per anno, nel Drive di chi usa l'app. Mai nei dati dei viaggi né nei link condivisi.
import { avvisa, leggiLS, scriviLS } from './base.js';
import { collegato, cercaFile, leggiFileDrive, scriviFileDrive, cestinaFoto } from './drive.js';
import { decodifica, raddrizza, lunghezza } from './mosse.js';
import { distanzaKm } from './geo.js';

let db = null; const NOME = 'gev-percorsi';
const apriDb = () => db || (db = new Promise((ok, ko) => { const r = indexedDB.open(NOME, 1); r.onupgradeneeded = () => r.result.createObjectStore('anni'); r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; ko(r.error); }; }));
const conDb = async (modo, fn) => { const d = await apriDb(); return new Promise((ok, ko) => { const t = d.transaction('anni', modo), q = fn(t.objectStore('anni')); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => ko(t.error); }); };
const anni = new Map(); // anno → { g: { giorno: { s, f, d? } }, sporco }
const ANNO = /^\d{4}$/, GIORNO = /^\d{4}-\d\d-\d\d$/;
const buona = (q) => Array.isArray(q) && typeof q[0] === 'string' && isFinite(q[1]) && isFinite(q[2]) && isFinite(q[3]) && typeof q[4] === 'string';
function pulisci(o) { const g = {}; for (const [k, v] of Object.entries((o && o.g) || {})) if (GIORNO.test(k) && v && Array.isArray(v.s)) g[k] = { s: v.s.filter(buona), f: (Array.isArray(v.f) ? v.f : []).filter((q) => Array.isArray(q) && q.length === 4 && q.every(isFinite)), ...(v.d ? { d: 1 } : {}), ...(v.t >= 0 && v.t < 1440 ? { t: +v.t } : {}), ...(v.r > 0 ? { r: +v.r } : {}), ...(v.u ? { u: +v.u } : {}), ...(Array.isArray(v.w) && v.w.length ? { w: v.w.filter((a) => a && a.id && isFinite(a.o) && isFinite(a.min) && a.x).slice(0, 12) } : {}) }; return { g, sporco: !!(o && o.sporco) }; }
async function leggi(a) { if (!anni.has(a)) anni.set(a, pulisci(await conDb('readonly', (s) => s.get(a)).catch(() => null))); return anni.get(a); }
const scrivi = (a) => conDb('readwrite', (s) => s.put(anni.get(a), a)).catch((e) => { console.warn('percorsi', e); });
// Fra due versioni dello stesso giorno: il file di Google batte il diario del telefono, e il più lungo il più corto
const peso = (v) => (v.d ? 0 : 1e6) + v.s.reduce((t, q) => t + q[4].length, 0);
// L'ultimo giorno di un file di Google è raccontato a metà: fin dove arriva vale lui, dopo valgono i punti del telefono. t: il minuto in cui comincia il telefono
const finoA = (v) => Math.max(0, ...v.s.map((q) => q[1] + q[2]), ...v.f.map((q) => q[3])), mezzo = (q) => q[1] + q[2] / 2;
const conR = (v) => (v.r ? { r: v.r } : {});
const soloGoogle = (v) => (v.d ? null : v.t === undefined ? v : { ...conR(v), s: v.s.filter((q) => mezzo(q) < v.t), f: v.f.filter((q) => q[2] < v.t) });
const soloTelefono = (v) => (v.d ? v : v.t === undefined ? null : { ...conR(v), d: 1, s: v.s.filter((q) => mezzo(q) >= v.t), f: v.f.filter((q) => q[2] >= v.t) });
// Una lettura nuova batte la vecchia (r: con che versione è stata letta), purché racconti almeno la stessa parte di giornata
export const LETTORE = 32; const coperto = (v) => v.s.reduce((t, q) => t + q[2], 0) + v.f.reduce((t, q) => t + q[3] - q[2], 0);
const piuRicco = (a, b) => { if (!a || !b) return a || b; const ra = a.r || 0, rb = b.r || 0; if (ra !== rb) { const [n, w] = ra > rb ? [a, b] : [b, a]; if (coperto(n) >= coperto(w) * 0.7) return n; } return peso(b) > peso(a) ? b : a; };
const quantiPunti = (v) => v.s.reduce((t, q) => t + q[4].length, 0);
function insieme(u, v) {
  if (u.u || v.u) return (u.u || 0) >= (v.u || 0) ? u : v; // corretta a mano: non si tocca più, vale l'ultima correzione
  const g = piuRicco(soloGoogle(u), soloGoogle(v)), d = piuRicco(soloTelefono(u), soloTelefono(v)); if (!g || !d) return g || d; if (d.r && quantiPunti(d) > quantiPunti(g) * 1.6 && coperto(d) >= coperto(g) * 0.8) return d; const t = finoA(g); // col percorso preciso il telefono ne sa più di Google if (t >= 1420) return g;
  const s = d.s.filter((q) => mezzo(q) >= t); return s.length ? { ...(g.r ? { r: g.r } : {}), s: [...g.s, ...s], f: [...g.f, ...d.f.filter((q) => q[3] > t + 10).map((q) => [q[0], q[1], Math.max(q[2], t), q[3]])], t } : g;
}
// La stessa attività da due app (Garmin e Strava, per dire): resta quella che ne sa di più, e prende la strada o il battito dall'altra se le mancano
const ricca = (a) => (a.p ? 4 : 0) + (a.x && a.x.b ? 2 : 0) + (a.da === 'garmin' ? 1.5 : 0) + (a.x && a.x.q ? 0.5 : 0);
function senzaDoppie(l) { const o = []; l.slice().sort((a, b) => ricca(b) - ricca(a)).forEach((a) => { const z = o.find((b) => Math.min(a.o + a.min, b.o + b.min) - Math.max(a.o, b.o) > 0.6 * Math.max(3, Math.min(a.min, b.min))); if (!z || z.id === a.id) { o.push(a); return; } if (!z.p && a.p) z.p = a.p; if (z.x && !z.x.b && a.x && a.x.b) { z.x = { ...z.x, b: a.x.b }; z.b = z.b || a.b; z.bm = z.bm || a.bm; } if (!z.cal && a.cal) z.cal = a.cal; }); return o; }
const volo = (a) => a.t === 'aereo', linea = (a) => a.t === 'linea', orologio = (a) => !volo(a) && !linea(a), conOrologio = (x, u, v) => { const m = new Map(); [u, v].forEach((z) => ((z && z.w) || []).forEach((a) => { const e = m.get(a.id); if (!e || (a.i || 0) > (e.i || 0)) m.set(a.id, a); })); const { w, ...resto } = x, l = [...m.values()].map((a) => ({ ...a })); return m.size ? { ...resto, w: [...l.filter((a) => !orologio(a)), ...senzaDoppie(l.filter(orologio))].sort((a, b) => a.o - b.o) } : resto; };
function unisci(q, g) { let n = 0; for (const [k, v] of Object.entries(g)) { const u = q.g[k], x = conOrologio(u ? insieme(u, v) : v, u, v); if (!u || JSON.stringify(x) !== JSON.stringify(u)) { q.g[k] = x; n++; } } return n; }
export async function mettiPercorsi(giorni, diario = false) {
  const per = new Map(); for (const [g, v] of Object.entries(giorni)) { const a = g.slice(0, 4); if (!per.has(a)) per.set(a, {}); per.get(a)[g] = { ...v, ...(diario ? { d: 1 } : {}), ...(v.u ? {} : { r: LETTORE }) }; }
  let n = 0; for (const [a, g] of per) { const q = await leggi(a), k = unisci(q, pulisci({ g }).g); if (k) { n += k; q.sporco = true; await scrivi(a); } }
  if (n) { avvisa('percorsi'); mandaPercorsi(); } return n;
}
// Una giornata corretta dalla persona: da qui in poi né Google né il telefono la riscrivono
export async function scriviGiorno(g, { s, f }) { const a = g.slice(0, 4), q = await leggi(a); q.g[g] = { ...(q.g[g] && q.g[g].w ? { w: q.g[g].w } : {}), ...(pulisci({ g: { [g]: { s, f } } }).g[g]), r: LETTORE, u: Date.now() }; q.sporco = true; await scrivi(a); avvisa('percorsi'); mandaPercorsi(); }
const cercati = new Set();
// Un giorno; se qui non c'è, si guarda una volta nel Drive
export async function percorsoDi(g) {
  const a = g.slice(0, 4), q = await leggi(a); if (q.g[g] || !collegato() || cercati.has(a)) return q.g[g] || null; cercati.add(a);
  try { const l = await cercaFile(`percorsi-${a}`); if (l.length && unisci(q, pulisci(JSON.parse(await leggiFileDrive(l[0].id))).g)) await scrivi(a); } catch (e) { cercati.delete(a); } return q.g[g] || null;
}
export async function giorniConPercorso(a) { return new Set(Object.keys((await leggi(a)).g)); }
// Decine di chilometri «fatti» da un posto allo stesso posto, senza nemmeno un punto di strada: era il telefono, fermo, che saltava da una cella all'altra
const fantasma = (q) => q.m !== 'piedi' && q.m !== 'bici' && q.km > 1 && q.punti.length <= 2 && (q.punti.length < 2 || distanzaKm(q.punti[0], q.punti[1]) < Math.min(0.6, q.km * 0.2));
export const tratteDelGiorno = (v) => { const l = v.s.map(([m, o, min, km, p, x]) => ({ m, o, min, km, punti: decodifica(p), ...(x && Array.isArray(x.v) ? { x } : {}) })).filter((q) => !fantasma(q)).sort((a, b) => a.o - b.o); return fondi(v.u ? l : raddrizza(v.d && !v.r ? l.map(guarisci) : l), (v.w || []).filter((a) => a.p && !a.via && !linea(a) && (volo(a) || !(v.u > (a.i || 0)))), v.u ? (v.w || []).filter((a) => a.p && orologio(a) && v.u > (a.i || 0)) : []).map((q) => conCorsa(q, v.w)); };
// La corsa del treno o della metro, trovata negli orari: dice la linea e il verso, e sottoterra anche la strada
function conCorsa(q, w) { const a = !q.w && (w || []).find((c) => linea(c) && !c.via && Math.min(q.o + q.min, c.o + c.min) - Math.max(q.o, c.o) >= 0.6 * Math.max(1, Math.max(q.min, c.min))); return a ? { ...q, m: a.m, w: a, ...(a.usa && a.p ? { punti: decodifica(a.p), km: a.km } : {}) } : q; }
// Le fonti insieme: dove c'era l'orologio vale lui. Quello che Google o il telefono dicono di quelle ore si toglie, o si accorcia se ne racconta anche prima o dopo
// gia: le attività di un giorno corretto a mano, che nelle tratte ci sono già: lì si rimette solo quello che sapeva l'orologio
function fondi(l, w, gia = []) {
  gia.forEach((a) => { const t = l.find((q) => !q.w && Math.abs(q.o - a.o) <= 2 && Math.abs(q.min - a.min) <= 3); if (t) { t.w = a; t.x = t.x || a.x; } });
  if (!w.length) return l; let o = l;
  for (const a of w) {
    const A = a.o, B = a.o + a.min, P = volo(a) ? decodifica(a.p) : null; o = o.flatMap((q) => {
      if (P) { const capi = q.punti.length > 1 && a.km > 150 && distanzaKm(q.punti[0], P[0]) < 90 && distanzaKm(q.punti[q.punti.length - 1], P[P.length - 1]) < 90; if (capi || (q.m === 'aereo' && !a.circa && Math.min(q.o + q.min, B) > Math.max(q.o, A))) return []; if (a.circa) return [q]; } // lo stesso volo, visto dal telefono o da Google
      const x = q.o, y = q.o + q.min, dentro = Math.min(y, B) - Math.max(x, A); if (dentro <= 0) return [q]; if (dentro >= q.min * 0.7 || q.min < 6) return []; const pz = []; if (A - x > 2) pz.push(parte(q, 0, (A - x) / q.min)); if (y - B > 2) pz.push(parte(q, (B - x) / q.min, 1)); return pz.filter((z) => z.punti.length > 1 && z.km > 0.1);
    });
    o.push({ m: { bici: 'bici', altro: 'altro', aereo: 'aereo' }[a.t] || 'piedi', o: a.o, min: a.min, km: a.km, punti: decodifica(a.p), x: a.x, w: a });
  } return o.sort((a, b) => a.o - b.o);
}
// Una fetta di tratta, da una frazione all'altra del tempo: la strada segue la velocità, se si sa
function parte(q, u0, u1) {
  const v = q.x && q.x.v, tot = lunghezza(q.punti), sv = v ? v.reduce((s, z) => s + z, 0) : 0, via = (u) => { if (!sv) return u; let s = 0; for (let i = 0; i < v.length; i++) s += v[i] * Math.max(0, Math.min(1, u * v.length - i)); return s / sv; }, d0 = via(u0) * tot, d1 = via(u1) * tot; let c = 0; const p = q.punti.filter((z, i) => { if (i) c += distanzaKm(q.punti[i - 1], z); return c >= d0 - 1e-6 && c <= d1 + 1e-6; });
  return { ...q, o: q.o + q.min * u0, min: q.min * (u1 - u0), km: Math.round(q.km * (via(u1) - via(u0)) * 10) / 10, punti: p, x: v ? { v: v.slice(Math.floor(u0 * v.length), Math.ceil(u1 * v.length)) } : undefined };
}
// Le attività dell'orologio, nel giorno in cui sono state fatte
export async function mettiOrologio(l) { const per = new Map(); l.forEach((a) => { const y = a.g.slice(0, 4); if (!per.has(y)) per.set(y, []); per.get(y).push(a); }); for (const [y, q0] of per) { const q = await leggi(y); q0.forEach((a) => { const u = q.g[a.g] || { s: [], f: [] }; q.g[a.g] = conOrologio(u, u, { w: [a] }); }); q.sporco = true; await scrivi(y); } avvisa('percorsi'); mandaPercorsi(); }
export async function tutteOrologio() { const o = []; for (const a of (await conDb('readonly', (s) => s.getAllKeys()).catch(() => [])) || []) for (const [, v] of Object.entries((await leggi(a)).g)) if (v.w) o.push(...v.w.filter(orologio)); return o.sort((a, b) => (b.g + String(b.o).padStart(4, '0')).localeCompare(a.g + String(a.o).padStart(4, '0'))); }
// I voli stanno accanto alle attività dell'orologio: { t: 'aereo', id, i, g, o, min, km, p, x, n numero, ... }. Così si salvano, si uniscono e vanno nel Drive allo stesso modo. via: tolto dalla persona
export async function tuttiVoli() { const o = []; for (const a of (await conDb('readonly', (s) => s.getAllKeys()).catch(() => [])) || []) for (const [g, v] of Object.entries((await leggi(a)).g)) if (v.w) o.push(...v.w.filter((q) => volo(q) && !q.via).map((q) => ({ ...q, g }))); return o.sort((a, b) => b.g.localeCompare(a.g) || b.o - a.o); }
// Un giorno del telefono letto prima della 2.16 può avere dentro falsi contatti: via le punte, e i km sono quelli della strada che resta
const guarisci = (q) => { if (q.m === 'aereo' || q.punti.length < 4) return q; const l = q.punti; let p = l.filter((x, i) => !i || i === l.length - 1 || distanzaKm(l[i - 1], x) < 15 || distanzaKm(l[i - 1], x) + distanzaKm(x, l[i + 1]) <= 1.6 * distanzaKm(l[i - 1], l[i + 1]) + 6); const km = lunghezza(p); return q.km > km * 1.15 || p.length < l.length ? { ...q, punti: p, km: Math.round(km * 10) / 10 } : q; };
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
