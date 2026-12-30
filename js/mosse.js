// Come ci si è mossi in un viaggio: tratte con mezzo, giorno, chilometri, minuti e tracciato compresso.
import { distanzaKm } from './geo.js';

export const MEZZI = { aereo: 'In aereo', treno: 'In treno', metro: 'In metro', tram: 'In tram', auto: 'In auto', bus: 'In bus', nave: 'In nave', bici: 'In bici', piedi: 'A piedi', altro: 'Altri mezzi' };
export const MAX_TRATTE = 160;
export const suRotaia = (m) => m === 'treno' || m === 'metro' || m === 'tram';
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
// A volte Google scrive la città sbagliata come partenza o arrivo (Bologna, quando il treno parte da Milano) mentre la strada è giusta.
// Se il primo punto è lontano dal secondo e dal posto in cui si era prima, si toglie; lo stesso in fondo. prima, dopo: dove si era e dove si va dopo
export function capiGiusti(pt, prima, dopo) {
  const LUNGO = 12; let a = 0, b = pt.length; if (b < 3) return pt;
  if (prima && distanzaKm(pt[0], pt[1]) > LUNGO && distanzaKm(prima, pt[0]) > distanzaKm(prima, pt[1]) + LUNGO) a = 1;
  if (dopo && b - a > 2 && distanzaKm(pt[b - 1], pt[b - 2]) > LUNGO && distanzaKm(dopo, pt[b - 1]) > distanzaKm(dopo, pt[b - 2]) + LUNGO) b--;
  return a || b < pt.length ? pt.slice(a, b) : pt;
}
// tutte le tratte in fila: { punti, km }; quelle corrette riprendono i chilometri della strada
export const raddrizza = (l) => l.map((q, i) => { if (q.m === 'aereo' || !q.punti || q.punti.length < 3) return q; const u = l[i - 1], d = l[i + 1], fine = (z) => z && z.punti && z.punti.length ? z.punti : null, p = capiGiusti(q.punti, fine(u) && u.punti[u.punti.length - 1], fine(d) && d.punti[0]); return p === q.punti ? q : { ...q, punti: p, km: Math.round(lunghezza(p) * 10) / 10, storta: true }; });
// Le tratte di un viaggio pronte da disegnare; null se non c'è un tracciato vero
export function tratteDi(v) {
  const l = ((v && v.mosse) || []).filter((q) => q.p).map((q) => { const p = decodifica(q.p), volo = q.m === 'aereo'; return { volo, m: q.m, ...(volo && q.vera ? { vera: true } : {}), punti: volo && p.length > 2 && !q.vera ? [p[0], p[p.length - 1]] : p }; }).filter((q) => q.punti.length > 1); // un volo è un arco, anche se Google aveva segnato una strada; vera: la rotta l'ha detta l'aereo
  return l.length ? l : null;
}
// Google scambia spesso un volo per un'auto o un treno: lo dicono la velocità in linea d'aria e i salti nel tracciato.
export function mezzoVero(m, punti, ore) {
  if (m === 'aereo' || punti.length < 2 || !(ore > 0)) return m;
  const aria = distanzaKm(punti[0], punti[punti.length - 1]), v = aria / ore; let salto = 0; for (let i = 1; i < punti.length; i++) salto = Math.max(salto, distanzaKm(punti[i - 1], punti[i]));
  if (aria >= 150 && v > 260) return 'aereo';
  if (m !== 'treno' && aria >= 120 && v > 170) return aria > 300 ? 'aereo' : 'treno';
  return (m === 'auto' || m === 'bus') && salto >= 300 && v > 130 ? 'aereo' : m;
}
// Una tratta salvata con un mezzo impossibile: { m mezzo più probabile, v km/h }. Quelle guardate dalla persona non si discutono.
export function dubbia(q) {
  if (q.c || !q.p || !q.min || q.m === 'aereo') return null; const p = decodifica(q.p), m = mezzoVero(q.m, p, q.min / 60);
  return m === q.m ? null : { m, v: Math.round(distanzaKm(p[0], p[p.length - 1]) / (q.min / 60)) };
}
// La stessa tratta con un altro mezzo: in volo i chilometri sono in linea d'aria. Il tracciato resta, così si può tornare indietro.
export function conMezzo(q, m) {
  const p = q.p ? decodifica(q.p) : [], aria = p.length > 1 ? distanzaKm(p[0], p[p.length - 1]) : 0; let km = q.km;
  if (aria && m !== q.m) { if (m === 'aereo') km = aria; else if (q.m === 'aereo') km = p.length > 2 ? lunghezza(p) : aria * (m === 'nave' ? 1 : 1.2); }
  return { ...q, m, km: Math.max(0.1, Math.round(km * 10) / 10), c: 1 };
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
