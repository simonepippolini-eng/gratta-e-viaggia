// Matrici e forme per le figure del 3D: un corpo è fatto di tubi, ogni tubo di anelli, ogni anello è legato a una o due ossa.
import { meno, punto, unita, croce } from './vettori.js';

const TAU = Math.PI * 2;
// ---------- Matrici 4x4, per colonne ----------
export const per = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
export const sposta = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
export const giraX = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); }, giraY = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); }, giraZ = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
export const attorno = (p, ...r) => [sposta(...p), ...r, sposta(-p[0], -p[1], -p[2])].reduce(per), su = (m, p) => [0, 1, 2].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]);
export const FERMA = sposta(0, 0, 0);

// ---------- Le forme ----------
// Un anello: { c centro, u e v i due semiassi, o [osso, osso, quanto del secondo], e quanto è squadrato }
export class Corpo {
  constructor() { this.v = []; this.ix = []; }
  // Punti e triangoli diventano vertici con la loro direzione, tutte rivolte in fuori rispetto a dentro(triangolo)
  metti(m, P, O, T, dentro) {
    const da = this.v.length, N = P.map(() => [0, 0, 0]); let verso = 0; T.forEach((t) => { const [a, b, c] = t.map((i) => P[i]), w = croce(meno(b, a), meno(c, a)); verso += punto(w, meno([0, 1, 2].map((i) => (a[i] + b[i] + c[i]) / 3), dentro(t))); t.forEach((i) => w.forEach((x, j) => { N[i][j] += x; })); }); const g = verso < 0 ? -1 : 1;
    P.forEach((p, i) => { const q = unita(N[i]); this.v.push([...p, q[0] * g, q[1] * g, q[2] * g, ...(O[i] || [0, 0, 0]), m]); }); T.forEach((t) => t.forEach((i) => this.ix.push(da + i))); return this;
  }
  tubo(m, anelli, lati = 14, tappi = true) {
    const P = [], O = [], T = [], n = anelli.length, f = n * lati; anelli.forEach((a) => { const e = 2 / (a.e || 2); for (let k = 0; k < lati; k++) { const w = (k / lati) * TAU, c = Math.cos(w), s = Math.sin(w), x = Math.sign(c) * Math.abs(c) ** e, y = Math.sign(s) * Math.abs(s) ** e; P.push([0, 1, 2].map((i) => a.c[i] + a.u[i] * x + a.v[i] * y)); O.push(a.o); } });
    for (let r = 0; r < n - 1; r++) for (let k = 0; k < lati; k++) { const a = r * lati + k, b = r * lati + ((k + 1) % lati); T.push([a, b, a + lati], [b, b + lati, a + lati]); } if (tappi) { [anelli[0], anelli[n - 1]].forEach((a) => { P.push(a.c.slice()); O.push(a.o); }); for (let k = 0; k < lati; k++) { const q = (k + 1) % lati; T.push([f, q, k], [f + 1, (n - 1) * lati + k, (n - 1) * lati + q]); } }
    return this.metti(m, P, O, T, (t) => anelli[Math.min(n - 1, Math.floor(Math.min(...t) / lati))].c);
  }
  // anelli orizzontali, dal basso in alto: [z, x, y, semiasse avanti, semiasse di lato, ossa, squadrato]
  su(m, l, lati) { return this.tubo(m, l.map(([z, x, y, a, b, o, e]) => ({ c: [x, y, z], u: [a, 0, 0], v: [0, b, 0], o, e })), lati); }
  // anelli in piedi, da dietro in avanti: [x, y, z, semiasse di lato, semiasse in alto, ossa, squadrato]
  avanti(m, l, lati) { return this.tubo(m, l.map(([x, y, z, a, b, o, e]) => ({ c: [x, y, z], u: [0, a, 0], v: [0, 0, b], o, e })), lati); }
  // Una scatola dagli spigoli morbidi: centro, semilati, squadratura; pende all'indietro di pend radianti
  scatola(m, c, l, e = 4, o = [0, 0, 0], pend = 0) { const S = Math.sin(pend), C = Math.cos(pend); return this.tubo(m, [[-1, 0.80], [-0.94, 0.95], [-0.75, 1], [0.75, 1], [0.94, 0.95], [1, 0.80]].map(([z, k]) => ({ c: [c[0] - S * z * l[2], c[1], c[2] + C * z * l[2]], u: [l[0] * k * C, 0, l[0] * k * S], v: [0, l[1] * k, 0], o, e })), 20); }
  // Sezioni a specchio lungo x: { x, L: [[y, z], …] } dal fondo alla cima, sulla metà sinistra
  sezioni(m, l) {
    const P = [], T = [], n = l[0].L.length * 2; l.forEach(({ x, L }) => { L.forEach(([y, z]) => P.push([x, y, z])); L.slice().reverse().forEach(([y, z]) => P.push([x, -y, z])); }); for (let r = 0; r < l.length - 1; r++) for (let k = 0; k < n; k++) { const a = r * n + k, b = r * n + ((k + 1) % n); T.push([a, b, a + n], [b, b + n, a + n]); }
    [0, l.length - 1].forEach((r) => { const i = P.length, q = P.slice(r * n, r * n + n); P.push([0, 1, 2].map((j) => q.reduce((s, p) => s + p[j], 0) / n)); for (let k = 0; k < n; k++) T.push(r ? [i, r * n + k, r * n + ((k + 1) % n)] : [i, (k + 1) % n, k]); }); return this.metti(m, P, [], T, (t) => { const a = P[t[0]]; return [a[0] * 0.8, 0, 0.6]; });
  }
}
