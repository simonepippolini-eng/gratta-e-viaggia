// Come ci si è mossi in un viaggio: tratte con mezzo, giorno, chilometri, minuti e tracciato compresso.
import { distanzaKm } from './geo.js';

export const MEZZI = { aereo: 'In aereo', treno: 'In treno', auto: 'In auto', bus: 'In bus', nave: 'In nave', bici: 'In bici', piedi: 'A piedi', altro: 'Altri mezzi' };
export const MAX_TRATTE = 160;
// Tracciato in lettere (formato polyline, precisione di 11 metri): un viaggio intero pesa pochi KB
export function codifica(pt) {
  let s = '', x = 0, y = 0; const num = (n) => { let v = n < 0 ? ~(n << 1) : n << 1; while (v >= 0x20) { s += String.fromCharCode((0x20 | (v & 0x1f)) + 63); v >>= 5; } s += String.fromCharCode(v + 63); };
  pt.forEach(([lon, lat]) => { const a = Math.round(lat * 1e4), b = Math.round(lon * 1e4); num(a - y); num(b - x); y = a; x = b; }); return s;
}
export function decodifica(s) {
  const o = []; let i = 0, x = 0, y = 0; const num = () => { let r = 0, k = 0, b; do { b = s.charCodeAt(i++) - 63; if (!(b >= 0) || k > 30) throw new Error('tracciato'); r |= (b & 0x1f) << k; k += 5; } while (b >= 0x20); return r & 1 ? ~(r >> 1) : r >> 1; };
  while (i < s.length) { y += num(); x += num(); o.push([x / 1e4, y / 1e4]); } return o;
}
export function tracciatoBuono(s) { try { return typeof s === 'string' && s.length > 3 && s.length <= 6000 && /^[?-~]+$/.test(s) && decodifica(s).every((q) => Math.abs(q[0]) <= 180.01 && Math.abs(q[1]) <= 90); } catch (e) { return false; } }
// Le tratte di un viaggio pronte da disegnare; null se non c'è un tracciato vero
export function tratteDi(v) {
  const l = ((v && v.mosse) || []).filter((q) => q.p).map((q) => ({ volo: q.m === 'aereo', m: q.m, punti: decodifica(q.p) })).filter((q) => q.punti.length > 1);
  return l.length ? l : null;
}
// Totale per mezzo, dal più usato
export function perMezzo(l) {
  const o = new Map(); l.forEach((q) => { const z = o.get(q.m) || { m: q.m, km: 0, min: 0 }; z.km += q.km; z.min += q.min; o.set(q.m, z); });
  return [...o.values()].filter((z) => z.km >= 0.5).sort((a, b) => b.km - a.km);
}
export const kmMosse = (v) => ((v && v.mosse) || []).reduce((s, q) => s + q.km, 0);
export const lunghezza = (pt) => { let k = 0; for (let i = 1; i < pt.length; i++) k += distanzaKm(pt[i - 1], pt[i]); return k; };
// Toglie i punti che non cambiano la forma (Douglas-Peucker, tolleranza in gradi)
export function snellisci(pt, tol) {
  if (pt.length < 3) return pt; const c = Math.cos((pt[0][1] * Math.PI) / 180) || 1, tieni = new Uint8Array(pt.length), pila = [[0, pt.length - 1]]; tieni[0] = tieni[pt.length - 1] = 1;
  while (pila.length) { const [a, b] = pila.pop(), ax = pt[a][0] * c, ay = pt[a][1], dx = pt[b][0] * c - ax, dy = pt[b][1] - ay, q = dx * dx + dy * dy; let m = 0, k = -1; for (let i = a + 1; i < b; i++) { const px = pt[i][0] * c - ax, py = pt[i][1] - ay, t = q ? Math.max(0, Math.min(1, (px * dx + py * dy) / q)) : 0, d = Math.hypot(px - t * dx, py - t * dy); if (d > m) { m = d; k = i; } } if (m > tol && k > 0) { tieni[k] = 1; pila.push([a, k], [k, b]); } }
  return pt.filter((_, i) => tieni[i]);
}
