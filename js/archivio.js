// La copia del file degli Spostamenti: un pezzo compresso per anno, sul dispositivo e nel Drive di chi usa l'app. Così, quando la lettura migliora, l'app se lo rilegge da sola.
import { pausa, leggiLS, scriviLS } from './base.js';
import { collegato, cercaFile, scriviFileDrive, scaricaFoto, cestinaFoto } from './drive.js';
import { dati, cambia } from './dati.js';

let db = null; const NOME = 'gev-archivio', G = 864e5, TIPO = (a) => `spostamenti-${a}`;
const apriDb = () => db || (db = new Promise((ok, ko) => { const r = indexedDB.open(NOME, 1); r.onupgradeneeded = () => r.result.createObjectStore('anni'); r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; ko(r.error); }; }));
const conDb = async (modo, fn) => { const d = await apriDb(); return new Promise((ok, ko) => { const t = d.transaction('anni', modo), q = fn(t.objectStore('anni')); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => ko(t.error); }); };
const prendi = (a) => conDb('readonly', (s) => s.get(a)), metti = (a, v) => conDb('readwrite', (s) => s.put(v, a)), anniQui = async () => ((await conDb('readonly', (s) => s.getAllKeys()).catch(() => [])) || []).filter((a) => /^\d{4}$/.test(a)).sort();
export const siPuo = () => typeof CompressionStream === 'function' && typeof DecompressionStream === 'function' && !!window.indexedDB;
const ms = (t) => (t == null ? NaN : typeof t === 'number' || /^\d{12,}$/.test(t) ? +t : Date.parse(t));
// Quando comincia una voce, in tutti i formati che Google ha usato
const quando = (s) => { const d = (s.placeVisit || s.activitySegment || {}).duration || {}; return ms(s.startTime ?? d.startTimestamp ?? d.startTimestampMs ?? s.timestamp ?? s.timestampMs); };
const strizza = () => { // compressore: si scrive a pezzi, così la memoria resta bassa
  const c = new CompressionStream('gzip'), w = c.writable.getWriter(), esito = new Response(c.readable).arrayBuffer(), cod = new TextEncoder(); let l = [], n = 0, k = 0;
  const manda = () => { if (l.length) { w.write(cod.encode(l.join(''))).catch(() => {}); l = []; n = 0; } };
  return { voce(t) { l.push(k++ ? ',' : '[', t); n += t.length; if (n > 262144) manda(); }, async fine() { l.push(k ? ']' : '[]'); manda(); await w.close(); return { z: await esito, n: k }; } };
};
const apri = async (z) => JSON.parse(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).text());

// Raccoglie le voci mentre il file si legge; tieni() le salva unendole a quelle che c'erano: il file nuovo vale per i suoi giorni, il resto della copia resta
export function raccogli() {
  const anni = new Map(); let da = Infinity, a = 0;
  return { voce(s, dove) { const t = s && quando(s); if (!isFinite(t) || t < G * 365 * 30) return; da = Math.min(da, t); a = Math.max(a, t); const y = String(new Date(t).getUTCFullYear()); if (!anni.has(y)) anni.set(y, strizza()); anni.get(y).voce(JSON.stringify(dove === 'locations' ? { locations: s } : s)); },
    async tieni() {
      const qui = await anniQui(); let n = 0;
      for (const [y, c] of anni) {
        const v = qui.includes(y) ? await prendi(y) : null; if (v && (v.da < da || v.a > a)) (await apri(v.z)).forEach((s) => { const t = quando(s.locations || s); if (t < da || t > a) c.voce(JSON.stringify(s)); });
        const { z, n: k } = await c.fine(); n += k; await metti(y, { z, n: k, da: Math.min(da, v ? v.da : Infinity), a: Math.max(a, v ? v.a : 0), sporco: true }); await pausa(0);
      }
      if (!n) return; const p = dati.archivio, g = (t) => new Date(t).toISOString().slice(0, 10); scriviLS('gev.archivio-su', true); cambia({ t: 'archivio', q: { dal: p && p.dal < g(da) ? p.dal : g(da), al: p && p.al > g(a) ? p.al : g(a) } }); mandaArchivio();
    } };
}
// Manda nel Drive gli anni cambiati
let manda = null;
export function mandaArchivio() {
  if (!collegato() || manda || !leggiLS('gev.archivio-su', false)) return manda;
  manda = (async () => { for (const a of await anniQui()) { const q = await prendi(a); if (!q || !q.sporco) continue; const l = await cercaFile(TIPO(a)); await scriviFileDrive(TIPO(a), `spostamenti-${a}.json.gz`, q.z, l.length ? l[0].id : '', 'application/gzip'); await metti(a, { ...q, sporco: false }); } scriviLS('gev.archivio-su', null); })().catch(() => {}).finally(() => { manda = null; }); return manda;
}
// Rilegge la copia, una voce per volta; quello che su questo dispositivo non c'è lo prende dal Drive. Falso se non c'è proprio.
export async function leggiArchivio(voce, avanti = () => {}) {
  if (!dati.archivio || !siPuo()) return false; const a0 = +dati.archivio.dal.slice(0, 4), a1 = +dati.archivio.al.slice(0, 4), qui = await anniQui(); let letti = 0;
  for (let a = a0; a <= a1; a++) {
    const y = String(a); let z = qui.includes(y) ? (await prendi(y)).z : null;
    if (!z && collegato()) { if (!navigator.onLine) return false; const l = await cercaFile(TIPO(y)); if (l.length) { z = await (await scaricaFoto(l[0].id)).arrayBuffer(); const v = await apri(z), t = v.map((s) => quando(s.locations || s)).filter(isFinite); await metti(y, { z, n: v.length, da: Math.min(...t.slice(0, 1), ...t.slice(-1)), a: Math.max(...t.slice(0, 1), ...t.slice(-1)), sporco: false }); } }
    if (!z) continue; const v = await apri(z); for (let i = 0; i < v.length; i++) { if (v[i].locations) voce(v[i].locations, 'locations'); else voce(v[i], 'semanticSegments'); if (i % 3000 === 2999) await pausa(0); } letti += v.length; avanti((a - a0 + 1) / (a1 - a0 + 1)); await pausa(0);
  }
  return letti > 0;
}
export async function svuotaArchivio(ancheDrive = false) {
  await conDb('readwrite', (s) => s.clear()).catch(() => {}); if (!ancheDrive) return;
  if (collegato() && navigator.onLine) for (let a = 2009; a <= new Date().getFullYear() + 1; a++) for (const f of await cercaFile(TIPO(a)).catch(() => [])) await cestinaFoto(f.id).catch(() => {});
  cambia({ t: 'archivio', q: null });
}
