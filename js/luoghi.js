// Che nome dare a un punto: in Italia il comune, non la frazione, e la città della sua zona. Belverde è Monteriggioni, zona di Siena.
import { distanzaKm } from './geo.js';
import { cittaTutte, cittaVicina } from './schede.js';

export const haComuni = () => !!L;
let L = null, celle = null, lc = [], attesa = null;
const abitanti = (c) => 100 * 2 ** ((c.charCodeAt(0) - 97) / 1.6), bordo = (ab) => Math.min(25, 0.014 * Math.sqrt(ab)), somma = (l) => { let t = 0; return l.map((v) => (t += v)); };
const ch = (x, y) => `${Math.floor(x * 4)}|${Math.floor(y * 4)}`; // caselle di un quarto di grado
export function caricaLuoghi() {
  if (!attesa) attesa = (async () => {
    lc = await cittaTutte();
    try {
      const r = await fetch('dati/comuni.json'); if (!r.ok) throw new Error('rete'); const j = await r.json(), n = j.n.split('|'), x = somma(j.x), y = somma(j.y);
      const C = n.map((q, i) => ({ n: q, lon: x[i] / 1000, lat: y[i] / 1000, ab: abitanti(j.ab[i]) })); C.forEach((q, i) => { q.capo = C[j.c[i]]; });
      const fi = somma(j.f.i), P = [...C.map((q) => ({ c: q, lon: q.lon, lat: q.lat, b: bordo(q.ab) })), ...fi.map((k, i) => ({ c: C[k], lon: (x[k] + j.f.x[i]) / 1000, lat: (y[k] + j.f.y[i]) / 1000, b: bordo(abitanti(j.f.ab[i])) }))];
      celle = new Map(); P.forEach((q) => { const g = ch(q.lon, q.lat); if (!celle.has(g)) celle.set(g, []); celle.get(g).push(q); });
      L = { C, frazioni: new Map(j.f.n.split('|').map((q, i) => [`${q}|${C[fi[i]].n}`, C[fi[i]]])), nomi: new Set(j.f.n.split('|')) };
    } catch (e) { L = null; attesa = null; } // senza rete valgono le città dell'elenco lungo
  })();
  return attesa;
}
function comune(p) {
  let m = 1e9, o = null; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of celle.get(ch(p[0] + i / 4, p[1] + j / 4)) || []) { const d = distanzaKm(p, [q.lon, q.lat]) - q.b; if (d < m) { m = d; o = q; } }
  return o && o.c;
}
// La città con cui si ricorda quel posto: un comune piccolo prende il nome del capoluogo, se è vicino; uno grande tiene il suo.
function zonaDi(c) {
  const k = c.capo; if (!k || k === c) return c; const d = distanzaKm([c.lon, c.lat], [k.lon, k.lat]);
  return (c.ab < 4e4 && d <= 45) || (d <= 20 && k.ab >= 3 * c.ab) ? k : c;
}
// { n, lat, lon, k, ab, z: { n, lat, lon } }; null se attorno non c'è niente. Prima serve caricaLuoghi().
export function luogo(p, k) {
  if (k === '380' && L) { const c = comune(p); if (c) return { n: c.n, lat: c.lat, lon: c.lon, k, ab: c.ab, z: zonaDi(c) }; }
  const c = cittaVicina(lc, p[0], p[1], 25, k) || cittaVicina(lc, p[0], p[1], 60, k); if (!c) return null;
  let z = c; for (const q of lc) if (q.ab >= 1e5 && q.ab >= 5 * c.ab && q.ab > z.ab && Math.abs(q.lat - c.lat) < 0.2 && distanzaKm([q.lon, q.lat], [c.lon, c.lat]) < 20) z = q; // la periferia di una città grande
  return { n: c.n, lat: c.lat, lon: c.lon, k, ab: c.ab, z };
}
// Il nome salvato da una versione vecchia è quello di una frazione: qual è il comune? null se il nome va bene
export function correggiNome(n, p, k) {
  if (k !== '380' || !L || !L.nomi.has(n)) return null; const q = luogo(p, k); return q && q.n !== n && L.frazioni.has(`${n}|${q.n}`) ? q : null;
}
