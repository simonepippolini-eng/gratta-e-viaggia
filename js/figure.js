// Chi si muove sulla traccia in 3D: l'omino che cammina e l'auto coi fari. Tutto disegnato qui, senza modelli da scaricare: forme tonde costruite ad anelli, ossa che le muovono, la stessa luce del paesaggio.
// Sono più grandi del vero, sennò da lassù non si vedrebbero.
import { limita } from './base.js';
import { GLSL, meno, punto, unita, croce } from './rilievo.js';

const GR = Math.PI / 180, TAU = Math.PI * 2;
// ---------- Matrici 4x4, per colonne ----------
const per = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const sposta = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
const giraX = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); }, giraY = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); }, giraZ = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
const attorno = (p, ...r) => [sposta(...p), ...r, sposta(-p[0], -p[1], -p[2])].reduce(per), su = (m, p) => [0, 1, 2].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]);
const FERMA = sposta(0, 0, 0);

// ---------- Le forme ----------
// Un corpo è una fila di anelli: { c centro, u e v i due semiassi, o [osso, osso, quanto del secondo], e quanto è squadrato }
class Corpo {
  constructor() { this.v = []; this.ix = []; }
  tubo(m, anelli, lati = 14) {
    const da = this.v.length, P = [], O = []; anelli.forEach((a) => { const n = 2 / (a.e || 2); for (let k = 0; k < lati; k++) { const w = (k / lati) * TAU, c = Math.cos(w), s = Math.sin(w), x = Math.sign(c) * Math.abs(c) ** n, y = Math.sign(s) * Math.abs(s) ** n; P.push([0, 1, 2].map((i) => a.c[i] + a.u[i] * x + a.v[i] * y)); O.push(a.o || [0, 0, 0]); } });
    [anelli[0], anelli[anelli.length - 1]].forEach((a) => { P.push(a.c.slice()); O.push(a.o || [0, 0, 0]); }); const T = [], n = anelli.length, f = n * lati; for (let r = 0; r < n - 1; r++) for (let k = 0; k < lati; k++) { const a = r * lati + k, b = r * lati + ((k + 1) % lati); T.push([a, b, a + lati], [b, b + lati, a + lati]); } for (let k = 0; k < lati; k++) { const q = (k + 1) % lati; T.push([f, q, k], [f + 1, (n - 1) * lati + k, (n - 1) * lati + q]); }
    const N = P.map(() => [0, 0, 0]); let verso = 0; T.forEach((t) => { const [a, b, c] = t.map((i) => P[i]), w = croce(meno(b, a), meno(c, a)), r = Math.min(n - 1, Math.floor(Math.min(...t) / lati)); verso += punto(w, meno([0, 1, 2].map((i) => (a[i] + b[i] + c[i]) / 3), anelli[r].c)); t.forEach((i) => w.forEach((x, j) => { N[i][j] += x; })); }); const g = verso < 0 ? -1 : 1;
    P.forEach((p, i) => { const q = unita(N[i]); this.v.push([...p, q[0] * g, q[1] * g, q[2] * g, ...O[i], m]); }); T.forEach((t) => t.forEach((i) => this.ix.push(da + i))); return this;
  }
  // anelli orizzontali, dal basso in alto: [z, x, y, semiasse avanti, semiasse di lato, ossa, squadrato]
  su(m, l, lati) { return this.tubo(m, l.map(([z, x, y, a, b, o, e]) => ({ c: [x, y, z], u: [a, 0, 0], v: [0, b, 0], o, e })), lati); }
  // anelli in piedi, da dietro in avanti: [x, y, z, semiasse di lato, semiasse in alto, ossa, squadrato]
  avanti(m, l, lati) { return this.tubo(m, l.map(([x, y, z, a, b, o, e]) => ({ c: [x, y, z], u: [0, a, 0], v: [0, 0, b], o, e })), lati); }
}
// Le ossa dell'omino
const B = { bacino: 0, petto: 1, testa: 2, coscia: [3, 6], stinco: [4, 7], piede: [5, 8], braccio: [9, 11], mano: [10, 12], bastone: [13, 14] };
const ANCA = 0.95, GIN = 0.5, CAV = 0.09, SPA = 1.415, GOM = 1.145, POL = 0.9;
function omino({ zaino, bastoni, freddo }) {
  const c = new Corpo(), tra = (z, b, a) => limita((z - b) / (a - b), 0, 1);
  // busto: pantaloni sotto, giacca sopra; la vita piega un po' alla volta
  c.su(0, [[0.86, 0, 0, 0.07, 0.10], [0.885, -0.004, 0, 0.10, 0.145], [0.95, -0.006, 0, 0.118, 0.168], [1.02, -0.002, 0, 0.112, 0.158], [1.1, 0.002, 0, 0.108, 0.15], [1.2, 0.006, 0, 0.117, 0.162], [1.3, 0.006, 0, 0.126, 0.178], [1.38, 0, 0, 0.115, 0.178], [1.43, -0.006, 0, 0.092, 0.142], [1.47, -0.008, 0, 0.066, 0.086], [1.5, -0.006, 0, 0.058, 0.064]].map((q) => [...q, [0, 1, tra(q[0], 0.98, 1.2)], 2.3]), 20);
  c.su(2, [[1.46, -0.008, 0, 0.05, 0.05, [1, 2, 0.2]], [1.52, 0, 0, 0.048, 0.047, [1, 2, 0.7]], [1.57, 0.004, 0, 0.047, 0.046, [2, 2, 0]]], 12);
  // testa: cranio, mento, naso e orecchie
  c.su(3, [[1.528, 0.03, 0, 0.03, 0.024], [1.54, 0.03, 0, 0.056, 0.043], [1.57, 0.02, 0, 0.078, 0.058], [1.61, 0.009, 0, 0.09, 0.069], [1.655, 0.002, 0, 0.097, 0.076], [1.7, -0.004, 0, 0.097, 0.077], [1.735, -0.008, 0, 0.082, 0.066], [1.758, -0.009, 0, 0.052, 0.042], [1.768, -0.009, 0, 0.016, 0.014]].map((q) => [...q, [2, 2, 0]]), 18);
  c.su(2, [[1.602, 0.098, 0, 0.012, 0.011], [1.615, 0.106, 0, 0.017, 0.014], [1.65, 0.096, 0, 0.012, 0.009], [1.665, 0.09, 0, 0.004, 0.004]].map((q) => [...q, [2, 2, 0]]), 8);
  [-1, 1].forEach((s) => c.su(2, [[1.6, -0.004, s * 0.074, 0.008, 0.006], [1.62, -0.006, s * 0.08, 0.018, 0.009], [1.65, -0.01, s * 0.081, 0.02, 0.009], [1.665, -0.01, s * 0.078, 0.006, 0.005]].map((q) => [...q, [2, 2, 0]]), 8));
  if (freddo) { c.su(4, [[1.664, -0.004, 0, 0.106, 0.086], [1.668, -0.004, 0, 0.112, 0.091], [1.705, -0.006, 0, 0.112, 0.091], [1.71, -0.006, 0, 0.106, 0.086], [1.75, -0.01, 0, 0.094, 0.077], [1.785, -0.012, 0, 0.062, 0.051], [1.803, -0.013, 0, 0.022, 0.018]].map((q) => [...q, [2, 2, 0]]), 18); c.su(8, [[1.795, -0.013, 0, 0.012, 0.012], [1.806, -0.013, 0, 0.03, 0.03], [1.826, -0.013, 0, 0.036, 0.036], [1.846, -0.013, 0, 0.026, 0.026], [1.856, -0.013, 0, 0.006, 0.006]].map((q) => [...q, [2, 2, 0]]), 10); } else { c.su(4, [[1.69, -0.004, 0, 0.103, 0.083], [1.7, -0.005, 0, 0.106, 0.086], [1.735, -0.009, 0, 0.096, 0.078], [1.765, -0.011, 0, 0.064, 0.053], [1.78, -0.012, 0, 0.02, 0.018]].map((q) => [...q, [2, 2, 0]]), 18); c.avanti(4, [[0.06, 0, 1.7, 0.07, 0.007], [0.1, 0, 1.702, 0.07, 0.007], [0.14, 0, 1.697, 0.06, 0.006], [0.168, 0, 1.688, 0.034, 0.005], [0.174, 0, 1.686, 0.008, 0.003]].map((q) => [...q, [2, 2, 0]]), 12); }
  [1, -1].forEach((s, i) => {
    const y = 0.094 * s, K = (z) => (z > 0.88 ? [B.coscia[i], 0, tra(z, 0.86, 1.02) * 0.7] : z > 0.42 ? [B.stinco[i], B.coscia[i], tra(z, 0.44, 0.57)] : z > 0.12 ? [B.stinco[i], 0, 0] : [B.piede[i], B.stinco[i], tra(z, 0.07, 0.16)]);
    c.su(1, [[0.985, 0, 0.075, 0.095, 0.082], [0.93, 0, 0.09, 0.104, 0.094], [0.84, 0.002, 0.094, 0.098, 0.09], [0.74, 0.004, 0.094, 0.088, 0.082], [0.64, 0.006, 0.094, 0.077, 0.073], [0.57, 0.008, 0.094, 0.071, 0.068], [0.52, 0.01, 0.094, 0.069, 0.066], [0.47, 0.006, 0.094, 0.067, 0.064], [0.41, -0.002, 0.094, 0.068, 0.063], [0.34, -0.008, 0.094, 0.066, 0.06], [0.26, -0.008, 0.094, 0.06, 0.055], [0.18, -0.004, 0.094, 0.056, 0.052], [0.125, 0, 0.094, 0.056, 0.053], [0.12, 0, 0.094, 0.048, 0.045]].map(([z, x, yy, a, b]) => [z, x, yy * s, a, b, K(z)]), 14);
    // scarponi
    c.su(6, [[0.2, -0.004, y, 0.05, 0.046, [B.stinco[i], 0, 0]], [0.195, -0.004, y, 0.054, 0.05, [B.stinco[i], B.piede[i], 0.3]], [0.14, 0, y, 0.052, 0.047, [B.piede[i], B.stinco[i], 0.4]], [0.08, 0.004, y, 0.056, 0.046, [B.piede[i], 0, 0]], [0.04, 0.004, y, 0.05, 0.04, [B.piede[i], 0, 0]]], 12);
    c.avanti(6, [[-0.082, y, 0.045, 0.02, 0.028], [-0.074, y, 0.045, 0.037, 0.043], [-0.03, y, 0.05, 0.043, 0.05], [0.04, y, 0.052, 0.045, 0.052], [0.1, y, 0.042, 0.05, 0.042], [0.155, y, 0.034, 0.05, 0.034], [0.19, y, 0.03, 0.036, 0.028], [0.202, y, 0.03, 0.014, 0.014]].map((q) => [...q, [B.piede[i], 0, 0], 2.8]), 14);
    // braccia e mani
    const A = (z) => (z > 1.36 ? [B.braccio[i], 1, tra(z, 1.36, 1.46) * 0.75] : z > 1.06 ? [B.mano[i], B.braccio[i], tra(z, 1.095, 1.195)] : [B.mano[i], 0, 0]), S = 0.186 * s, lato = (z) => S + s * 0.05 * tra(SPA - z, 0, 0.5);
    c.su(9, [[1.462, 0, 0.135 * s, 0.04, 0.03], [1.448, 0, 0.158 * s, 0.062, 0.052], [1.415, 0, S, 0.066, 0.058], [1.36, 0, lato(1.36), 0.061, 0.054], [1.27, 0, lato(1.27), 0.055, 0.05], [1.19, 0, lato(1.19), 0.051, 0.047], [1.145, -0.002, lato(1.145), 0.051, 0.047], [1.1, 0, lato(1.1), 0.049, 0.045]].map((q) => [...q, A(q[0])]), 12);
    c.su(10, [[1.12, 0, lato(1.12), 0.046, 0.043], [1.08, 0, lato(1.08), 0.048, 0.044], [1.02, 0, lato(1.02), 0.044, 0.04], [0.95, 0, lato(0.95), 0.038, 0.034], [0.91, 0, lato(0.91), 0.037, 0.032], [0.905, 0, lato(0.905), 0.028, 0.024]].map((q) => [...q, A(q[0])]), 12);
    c.su(freddo ? 12 : 2, [[0.92, 0, lato(0.9), 0.026, 0.02], [0.885, 0.004, lato(0.9), 0.034, 0.021], [0.85, 0.008, lato(0.9), 0.04, 0.022], [0.815, 0.01, lato(0.9), 0.034, 0.02], [0.795, 0.01, lato(0.9), 0.014, 0.01]].map((q) => [...q, [B.mano[i], 0, 0]]), 10);
    if (bastoni) c.su(7, [[-1, 0, 0, 0.005, 0.005], [-0.94, 0, 0, 0.011, 0.011], [-0.93, 0, 0, 0.03, 0.03], [-0.92, 0, 0, 0.011, 0.011], [-0.12, 0, 0, 0.012, 0.012], [-0.1, 0, 0, 0.018, 0.018], [0.05, 0, 0, 0.018, 0.018], [0.06, 0, 0, 0.008, 0.008]].map((q) => [...q, [B.bastone[i], B.bastone[i], 0]]), 8);
  });
  if (zaino) {
    c.su(5, [[1.0, -0.2, 0, 0.05, 0.09], [1.02, -0.205, 0, 0.082, 0.13], [1.1, -0.215, 0, 0.097, 0.15], [1.28, -0.215, 0, 0.1, 0.152], [1.4, -0.205, 0, 0.09, 0.142], [1.46, -0.195, 0, 0.074, 0.124]].map((q) => [...q, [1, 1, 0], 3.6]), 20);
    c.su(5, [[1.445, -0.2, 0, 0.09, 0.135], [1.455, -0.2, 0, 0.1, 0.146], [1.5, -0.195, 0, 0.096, 0.14], [1.535, -0.19, 0, 0.07, 0.11], [1.545, -0.19, 0, 0.03, 0.05]].map((q) => [...q, [1, 1, 0], 3.2]), 18);
    c.su(5, [[1.06, -0.31, 0, 0.012, 0.08], [1.08, -0.315, 0, 0.028, 0.105], [1.22, -0.317, 0, 0.032, 0.108], [1.33, -0.31, 0, 0.016, 0.085]].map((q) => [...q, [1, 1, 0], 3.4]), 16);
    c.tubo(8, [-0.2, -0.195, 0.195, 0.2].map((y, i) => ({ c: [-0.225, y, 0.965], u: [i % 3 ? 0.052 : 0.03, 0, 0], v: [0, 0, i % 3 ? 0.052 : 0.03], o: [1, 0, 0.5] })), 14); // il materassino arrotolato
    c.su(11, [[1.06, -0.2, 0.17, 0.026, 0.026], [1.07, -0.2, 0.17, 0.034, 0.034], [1.24, -0.2, 0.17, 0.034, 0.034], [1.27, -0.2, 0.17, 0.018, 0.018], [1.3, -0.2, 0.17, 0.018, 0.018]].map((q) => [...q, [1, 1, 0]]), 12);
  } return c;
}
// Una cinque porte compatta: la carrozzeria, l'abitacolo, le ruote, gli specchietti. Vetri, fari e fughe li disegna il colore
const RA = [1.31, -1.29], RAGGIO = 0.325;
function auto() {
  const c = new Corpo(), PR = [[2.13, 0.3, 0.62, 0.5], [2.1, 0.25, 0.7, 0.66], [2.0, 0.21, 0.755, 0.785], [1.8, 0.195, 0.8, 0.855], [1.5, 0.19, 0.85, 0.89], [1.1, 0.185, 0.93, 0.9], [0.6, 0.18, 0.965, 0.9], [0, 0.18, 0.975, 0.9], [-0.7, 0.18, 0.985, 0.9], [-1.3, 0.19, 1.0, 0.895], [-1.7, 0.22, 1.0, 0.875], [-1.95, 0.27, 0.97, 0.83], [-2.06, 0.32, 0.92, 0.75], [-2.11, 0.4, 0.82, 0.6]];
  // sezione della carrozzeria: dal fondo, su per la fiancata, fino al centro del cofano
  const anello = (x, L, o) => ({ x, L, o }), chiudi = (m, l, lati) => { const da = c.v.length, P = [], n = l[0].L.length * 2; l.forEach(({ x, L }) => { L.forEach(([y, z]) => P.push([x, y, z])); L.slice().reverse().forEach(([y, z]) => P.push([x, -y, z])); }); const T = []; for (let r = 0; r < l.length - 1; r++) for (let k = 0; k < n; k++) { const a = r * n + k, b = r * n + ((k + 1) % n); T.push([a, b, a + n], [b, b + n, a + n]); } [0, l.length - 1].forEach((r) => { const i = P.length, q = P.slice(r * n, r * n + n); P.push([0, 1, 2].map((j) => q.reduce((s, p) => s + p[j], 0) / n)); for (let k = 0; k < n; k++) T.push(r ? [i, r * n + k, r * n + ((k + 1) % n)] : [i, (k + 1) % n, k]); }); void lati;
    const N = P.map(() => [0, 0, 0]); let verso = 0; T.forEach((t) => { const [a, b, d] = t.map((i) => P[i]), w = croce(meno(b, a), meno(d, a)); verso += punto(w, meno(a, [a[0] * 0.8, 0, 0.6])); t.forEach((i) => w.forEach((v, j) => { N[i][j] += v; })); }); const g = verso < 0 ? -1 : 1; P.forEach((p, i) => { const q = unita(N[i]); c.v.push([...p, q[0] * g, q[1] * g, q[2] * g, 0, 0, 0, m]); }); T.forEach((t) => t.forEach((i) => c.ix.push(da + i))); };
  const fitto = (l, n) => { const o = []; for (let i = 0; i < l.length - 1; i++) for (let k = 0; k < n; k++) { const u = k / n, g = (j) => { const p0 = l[Math.max(0, i - 1)][j], p1 = l[i][j], p2 = l[i + 1][j], p3 = l[Math.min(l.length - 1, i + 2)][j]; return 0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u ** 3); }; o.push(l[0].map((_, j) => g(j))); } o.push(l[l.length - 1]); return o; };
  chiudi(20, fitto(PR, 4).map(([x, b, t, w]) => { const h = t - b; return anello(x, [[0, b], [w * 0.6, b], [w * 0.9, b + h * 0.02], [w * 0.975, b + h * 0.1], [w * 0.995, b + h * 0.28], [w, b + h * 0.48], [w * 0.985, b + h * 0.68], [w * 0.965, b + h * 0.82], [w * 0.945, b + h * 0.92], [w * 0.9, b + h * 0.985], [w * 0.78, b + h * 1.015], [w * 0.5, b + h * 1.035], [0, b + h * 1.045]]); }));
  // abitacolo: parabrezza, tetto, lunotto
  const AB = [[1.0, 0.93, 0.955, 0.77, 0.70], [0.9, 0.94, 1.02, 0.80, 0.70], [0.6, 0.95, 1.2, 0.83, 0.67], [0.3, 0.955, 1.36, 0.84, 0.64], [0.1, 0.96, 1.435, 0.845, 0.63], [-0.2, 0.965, 1.472, 0.845, 0.635], [-0.7, 0.975, 1.478, 0.84, 0.635], [-1.2, 0.985, 1.455, 0.83, 0.62], [-1.55, 0.985, 1.41, 0.81, 0.60], [-1.72, 0.98, 1.35, 0.79, 0.58], [-1.88, 0.965, 1.16, 0.76, 0.6], [-1.98, 0.95, 1.0, 0.72, 0.62]];
  chiudi(21, fitto(AB, 4).map(([x, b, t, wb, wt]) => { const h = t - b, L = (u) => wb + (wt - wb) * u; return anello(x, [[0, b - 0.06], [wb * 0.9, b - 0.06], [L(0), b], [L(0.25), b + h * 0.25], [L(0.5), b + h * 0.5], [L(0.78), b + h * 0.78], [L(0.93), b + h * 0.93], [L(1) * 0.94, b + h * 0.985], [L(1) * 0.8, b + h * 1.005], [L(1) * 0.45, b + h * 1.015], [0, b + h * 1.02]]); }));
  // ruote
  RA.forEach((x, i) => [1, -1].forEach((s) => c.tubo(22, [[0.69, 0.2], [0.695, 0.29], [0.72, RAGGIO - 0.008], [0.78, RAGGIO], [0.86, RAGGIO], [0.9, RAGGIO - 0.012], [0.912, 0.27], [0.906, 0.235], [0.89, 0.225], [0.875, 0.1], [0.89, 0.05], [0.89, 0.02]].map(([y, r]) => ({ c: [x, y * s, RAGGIO], u: [r, 0, 0], v: [0, 0, r], o: [1 + i, 0, 0] })), 26)));
  [1, -1].forEach((s) => { c.avanti(23, [[0.64, s * 0.975, 1.0, 0.02, 0.02], [0.66, s * 0.98, 1.0, 0.085, 0.058], [0.72, s * 0.98, 1.0, 0.095, 0.066], [0.78, s * 0.975, 1.0, 0.07, 0.05], [0.8, s * 0.97, 1.0, 0.02, 0.018]].map((q) => [...q, [0, 0, 0], 3]), 14); c.tubo(24, [[0.82, 0.97], [0.93, 0.985]].map(([y, z]) => ({ c: [0.72, y * s, z], u: [0.03, 0, 0], v: [0, 0, 0.018] })), 8); });
  return c;
}

// ---------- Come si cammina ----------
const gobba = (p, dove, largo) => { let d = Math.abs(p - dove); d = Math.min(d, 1 - d); return Math.exp(-((d / largo) ** 2)); };
// f: a che punto del passo si è, 0..1; pend: quanto sale la strada (alto su lungo)
export function posa(f, { pend = 0, bastoni = false } = {}) {
  const M = Array.from({ length: 15 }, () => FERMA), sale = limita(pend, -0.5, 0.5), ang = Math.atan(sale), fasi = [f % 1, (f + 0.5) % 1], gir = 4.5 * GR * Math.cos(TAU * f), pie = (d) => { const chi = attorno([0, 0, ANCA], giraZ(-gir), giraX(2.2 * GR * Math.sin(TAU * f))); return per(sposta(0, 0, d), chi); };
  const gambe = fasi.map((p) => { const passo = 1 + 0.25 * Math.abs(sale), anca = (9 + 7 * Math.max(0, sale) * 2 + 21 * passo * Math.cos(TAU * p) + 3 * Math.cos(2 * TAU * p)) * GR, gin = (6 + (13 + 22 * Math.max(0, -sale) * 2) * gobba(p, 0.13, 0.09) + (57 + 18 * Math.max(0, sale) * 2) * gobba(p, 0.72, 0.125)) * GR, pianta = (17 * gobba(p, 0, 0.055) - 48 * gobba(p, 0.63, 0.085) - 8 * gobba(p, 0.78, 0.09)) * GR + ang; return { anca, gin, cav: pianta - anca + gin }; });
  const monta = (d) => { M[0] = pie(d); gambe.forEach((g, i) => { const y = i ? -0.094 : 0.094; M[B.coscia[i]] = per(M[0], attorno([0, y, ANCA], giraY(-g.anca))); M[B.stinco[i]] = per(M[B.coscia[i]], attorno([0.008, y, GIN], giraY(g.gin))); M[B.piede[i]] = per(M[B.stinco[i]], attorno([0, y, CAV], giraY(-g.cav))); }); }; monta(0);
  let basso = 9; B.piede.forEach((k, i) => { const y = i ? -0.094 : 0.094; [-0.07, 0.03, 0.14].forEach((x) => { const q = su(M[k], [x, y, 0]); basso = Math.min(basso, q[2] - q[0] * sale); }); }); monta(-basso);
  const chino = (3 + 13 * Math.max(0, sale) * 2 - 3 * Math.max(0, -sale) * 2 + 1.2 * Math.cos(2 * TAU * f)) * GR; M[1] = per(M[0], attorno([0, 0, 1.02], giraZ(gir * 2.1), giraX(-1.6 * GR * Math.sin(TAU * f)), giraY(chino))); M[2] = per(M[1], attorno([0, 0, 1.5], giraY(-chino * 0.75), giraZ(-gir * 1.1)));
  fasi.forEach((p0, i) => {
    const s = i ? -1 : 1, p = (p0 + 0.5) % 1, S = [0, 0.186 * s, SPA], G = [0, 0.213 * s, GOM], sp = bastoni ? 24 + 17 * Math.cos(TAU * p) : 2 + 19 * Math.cos(TAU * p), go = bastoni ? 66 - 16 * Math.cos(TAU * p) : 24 + 9 * Math.cos(TAU * p); M[B.braccio[i]] = per(M[1], attorno(S, giraX(s * (bastoni ? 7 : 4) * GR), giraY(-sp * GR))); M[B.mano[i]] = per(M[B.braccio[i]], attorno(G, giraX(-s * 5 * GR), giraY(-go * GR)));
    if (bastoni) { const h = su(M[B.mano[i]], [0.012, 0.236 * s, 0.85]), a = p < 0.6 ? 0.42 - (p / 0.6) * 0.84 : -0.42 + ((p - 0.6) / 0.4) * 0.84, z = a * sale + (p < 0.6 ? 0 : 0.13 * Math.sin(((p - 0.6) / 0.4) * Math.PI)), d = [a - h[0], h[2] - z], l = Math.hypot(...d); const m = per(sposta(...h), giraY(-Math.atan2(d[0], d[1]))); for (let k = 8; k < 11; k++) m[k] *= l; M[B.bastone[i]] = m; } // la punta sta ferma dove tocca terra
  }); return M;
}

// ---------- Ombreggiatori ----------
const FV = `#version 300 es
precision highp float; layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 o; layout(location=3) in float m; uniform mat4 uM, uW, uO[15]; uniform vec4 uPiano; uniform vec3 uRaggio; uniform float uPiatto; out vec3 vP, vN, vB, vNb; flat out int vM;
void main() { mat4 k = uO[int(o.x)] * (1.0 - o.z) + uO[int(o.y)] * o.z; vec4 q = uW * (k * vec4(p, 1.0)); vN = mat3(uW) * (mat3(k) * n); vB = p; vNb = n; vM = int(m + 0.5); if (uPiatto > 0.5) q.xyz -= uRaggio * (dot(q.xyz, uPiano.xyz) + uPiano.w) / max(dot(uRaggio, uPiano.xyz), 0.2); vP = q.xyz; gl_Position = uM * q; }`;
const FF = `#version 300 es
precision highp float; in vec3 vP, vN, vB, vNb; flat in int vM; uniform vec3 uLuce, uOmbra, uVernice, uGiacca, uPant, uTerra; uniform float uPiatto, uL, uFari, uManica, uCorsa, uNebK, uBagna, uSporco; uniform sampler2D uNorm; uniform vec4 uQui; out vec4 col;
${GLSL.ARIA}
${GLSL.RUMORE}
${GLSL.NUVOLE}
vec3 specchio(vec3 r) { return r.z > 0.0 ? cielo(r) * (0.85 + 0.75 * smoothstep(0.0, 0.5, r.z)) : mix(cielo(vec3(r.xy, 0.02)) * 0.8, uTerra * 0.7, smoothstep(0.0, -0.10, r.z)); }
void main() {
  if (uPiatto > 0.5) { col = vec4(0.0, 0.0, 0.0, 0.42 * uQui.w); return; }
  vec3 V = normalize(uC - vP), N = normalize(vN); if (dot(N, V) < 0.0) N = -N; vec3 b = vec3(0.5), em = vec3(0.0); float lucido = 0.0, punta = 20.0, met = 0.0, vetro = 0.0, ao = 1.0; vec3 q = vB;
  if (vM < 20) { // l'omino
    vec3 pelle = vec3(0.62, 0.40, 0.28);
    if (vM == 0) { b = q.z > 0.945 ? uGiacca : uPant; if (q.z > 0.945 && q.z < 0.965) b *= 0.55; if (uQui.x > 0.5 && q.x > -0.03 && q.z > 0.99) { float t = abs(abs(q.y) - 0.098); b = mix(vec3(0.05, 0.055, 0.06), b, smoothstep(0.018, 0.024, t)); if (q.z > 0.985 && q.z < 1.035) b = vec3(0.05, 0.055, 0.06); } if (abs(q.y) < 0.005 && q.x > 0.05) b *= 0.45; }
    else if (vM == 1) { b = q.z < 0.44 && uManica > 1.5 ? pelle : uPant; ao = 0.72 + 0.28 * smoothstep(0.02, 0.10, abs(q.y)); if (abs(q.z - 0.53) < 0.045 && q.x > 0.04) b *= 0.80; }
    else if (vM == 2) b = pelle; else if (vM == 3) { b = q.z > 1.695 || (q.x < 0.018 && q.z > 1.585 + q.x * 0.9) ? vec3(0.075, 0.05, 0.035) : pelle; if (q.x > 0.075 && abs(q.z - 1.662) < 0.009 && abs(abs(q.y) - 0.031) < 0.013) b = vec3(0.03); if (q.x > 0.05 && q.z < 1.587 && q.z > 1.53) b = mix(b, vec3(0.16, 0.10, 0.075), 0.45); }
    else if (vM == 4) b = vec3(0.10, 0.11, 0.13); else if (vM == 5) { b = vec3(0.86, 0.36, 0.06); if (q.z > 1.445 || abs(abs(q.y) - 0.085) < 0.010) b = vec3(0.10, 0.10, 0.11); if (abs(q.z - 1.30) < 0.006 || abs(q.z - 1.15) < 0.005) b *= 0.4; }
    else if (vM == 6) { b = q.z < 0.021 ? vec3(0.03) : q.z < 0.032 ? vec3(0.55, 0.28, 0.08) : vec3(0.23, 0.13, 0.07); if (q.x > 0.02 && q.x < 0.11 && q.z > 0.075 && abs(fract(q.x * 45.0) - 0.5) < 0.2) b = vec3(0.5, 0.42, 0.30); lucido = 0.05; }
    else if (vM == 7) { b = q.z > -0.11 ? vec3(0.05) : q.z < -0.9 ? vec3(0.06) : vec3(0.72, 0.74, 0.76); lucido = 0.3; punta = 60.0; } else if (vM == 8) b = vec3(0.16, 0.42, 0.30); else if (vM == 9) b = uGiacca; else if (vM == 10) b = uManica > 0.5 ? pelle : uGiacca * (q.z < 0.93 ? 0.5 : 1.0); else if (vM == 11) { b = q.z > 1.25 ? vec3(0.05) : vec3(0.20, 0.45, 0.62); lucido = 0.35; punta = 90.0; } else if (vM == 12) b = vec3(0.09);
    if (vM != 2 && vM != 3 && vM != 7) { float t = rum(q.xy * 60.0 + q.z * 47.0) * 0.5 + rum(vec2(q.z * 23.0 + q.x * 14.0, q.y * 25.0)) * 0.5; b *= 0.86 + 0.28 * t; N = normalize(N + (vec3(rum(q.yz * 34.0), rum(q.zx * 34.0 + 4.0), rum(q.xy * 34.0 + 8.0)) - 0.5) * 0.28); } if (vM == 1 || vM == 6) b = mix(b, uTerra * 1.6, uSporco * smoothstep(0.55, 0.0, q.z) * 0.6);
  } else { // l'auto
    float ay = abs(q.y); vec2 rq = vec2(q.x - (q.x > 0.0 ? 1.31 : -1.29), q.z - 0.325); float rr = length(rq); lucido = 0.045; punta = 900.0; met = 1.0; b = uVernice;
    if (vM == 20) {
      if (q.z < 0.30 || (abs(q.x) > 1.98 && q.z < 0.40)) { b = vec3(0.035); met = 0.0; lucido = 0.03; punta = 30.0; }
      if (ay > 0.52 && rr < 0.375 && q.z < 0.74) { b = vec3(rr < 0.36 ? 0.006 : 0.03); met = 0.0; lucido = 0.0; }
      if (q.x > 1.70 && q.z > 0.60 && q.z < 0.745 && ay > 0.36 + (1.0 - smoothstep(1.7, 2.1, q.x)) * 0.3) { vetro = 0.6; b = vec3(0.10); float f = max(1.0 - smoothstep(0.035, 0.075, length(vec2(ay - 0.62, q.z - 0.672))), 1.0 - smoothstep(0.004, 0.014, abs(q.z - 0.615 - (ay - 0.4) * 0.05))); em = vec3(1.0, 0.94, 0.82) * f * (1.0 + 2.2 * uFari); }
      if (q.x > 2.02 && ay < 0.52 && q.z > 0.33 && q.z < 0.56) { b = vec3(0.012); met = 0.0; lucido = 0.02; if (fract(q.z * 26.0) < 0.22) b = vec3(0.09); } if (q.x > 2.05 && ay < 0.26 && abs(q.z - 0.44) < 0.055) { b = vec3(0.78); met = 0.0; }
      if (q.x < -1.86 && q.z > 0.70 && q.z < 0.90 && ay > 0.44) { vetro = 0.5; b = vec3(0.20, 0.004, 0.004); em = vec3(1.0, 0.05, 0.03) * (0.30 + 0.9 * uFari) * (abs(q.z - 0.80) < 0.05 ? 1.0 : 0.35); } if (q.x < -2.0 && ay < 0.26 && abs(q.z - 0.62) < 0.055) { b = vec3(0.78); met = 0.0; }
      if (ay > 0.72 && q.z > 0.30 && q.z < 0.97) { float f = min(min(abs(q.x - 1.0), abs(q.x + 0.12)), abs(q.x + 1.02 + max(0.0, 0.62 - q.z) * 0.5)); b *= mix(0.12, 1.0, smoothstep(0.004, 0.012, f)); if (abs(q.z - 0.86) < 0.012 && (abs(q.x - 0.05) < 0.09 || abs(q.x + 0.88) < 0.09)) b = uVernice * 1.4; } if (ay > 0.80 && abs(q.z - 0.42) < 0.012 && abs(q.x) < 0.95) b *= 0.35;
      if (q.x > 1.02 && q.x < 1.95 && q.z > 0.72 && abs(ay - 0.70 + (q.x - 1.0) * 0.08) < 0.007) b *= 0.25; ao = smoothstep(0.10, 0.55, q.z) * 0.5 + 0.5;
    } else if (vM == 21) {
      float t = clamp((q.z - 0.96) / 0.5, 0.0, 1.0), nf = abs(normalize(vNb).y); bool fianco = nf > 0.60; bool tetto = q.z > 1.405 && q.x < 0.16 && q.x > -1.62; vetro = 1.0;
      if (tetto) { vetro = 0.0; } if (fianco && !tetto) { if (abs(q.x + 0.14) < 0.045 || q.x < -1.30 - (1.0 - t) * 0.16) vetro = 0.0; if (q.x > 0.10 && abs(q.z - (0.955 + (1.0 - q.x) * 0.535)) < 0.045) vetro = 0.0; if (q.z > 1.385 - max(0.0, -q.x - 0.9) * 0.10 || q.z < 0.975) vetro = 0.0; } if (!fianco && !tetto) { if (q.x > 0.0 && nf > 0.34) vetro = 0.0; if (q.x < -1.5 && (nf > 0.36 || q.z < 1.02)) vetro = 0.0; }
      if (vetro > 0.5) { b = vec3(0.012, 0.016, 0.02); if (fianco && q.z < 1.12 && abs(q.x - 0.32) < 0.13) b = vec3(0.05, 0.04, 0.035); } else if (fianco && !tetto && q.x > -1.30 - (1.0 - t) * 0.16) { b = vec3(0.015); met = 0.0; }
    } else if (vM == 22) { b = vec3(0.022); met = 0.0; lucido = 0.02; punta = 18.0; if (ay > 0.868 && rr < 0.232) { float a = atan(rq.y, rq.x), r = rr / 0.232, w = abs(fract(a / 6.2832 * 5.0) - 0.5) * 2.0, raz = smoothstep(0.42, 0.52, w + (r - 0.5) * 0.10), razze = mix(raz, 0.52, uCorsa); razze = max(razze, max(1.0 - smoothstep(0.24, 0.27, r), smoothstep(0.90, 0.93, r))); b = mix(vec3(0.01), vec3(0.52, 0.54, 0.57), razze); lucido = 0.35 * razze; punta = 80.0; } }
    else if (vM == 23) { if (q.x < 0.672) { vetro = 1.0; b = vec3(0.03); } } else { b = vec3(0.02); met = 0.0; } b = mix(b, uTerra * 1.7, uSporco * (1.0 - vetro) * smoothstep(0.75, 0.25, q.z + (rum(q.xz * 9.0) - 0.5) * 0.4) * 0.65); if (uSporco > 0.0 && q.z < 0.6) met *= 1.0 - uSporco * 0.6;
  }
  float s = texture(uNorm, vec2(uQui.y / uL + 0.5, 0.5 - uQui.z / uL)).b * mix(0.45, 1.0, nuvole(vP)), nl = dot(N, uS), dif = max(vM < 20 ? nl * 0.86 + 0.14 : nl, 0.0), nv = max(dot(N, V), 0.0); vec3 HH = normalize(V + uS), R = reflect(-V, N);
  vec3 o = b * (uOmbra * (0.66 + 0.44 * N.z) * ao + uTerra * 0.5 * (0.5 - 0.5 * N.z) + uLuce * dif * s); float fr = pow(1.0 - nv, 5.0);
  if (met > 0.0 || vetro > 0.0) { float f = vetro > 0.0 ? 0.13 + 0.80 * fr : 0.17 + 0.66 * fr; vec3 r = specchio(R); o = mix(o, r, f * (vetro > 0.0 ? 1.0 : met)); o += uLuce * s * (pow(max(dot(N, HH), 0.0), 900.0) * 9.0 + (1.0 - vetro) * pow(max(dot(N, HH), 0.0), 34.0) * 0.30 * met); }
  o += uLuce * s * lucido * pow(max(dot(N, HH), 0.0), punta) * (met > 0.0 ? 0.0 : 1.0) + specchio(R) * uBagna * (0.04 + 0.5 * fr) * (vM < 20 ? 1.0 : 0.0);
  o += uCaldo * pow(1.0 - nv, 3.0) * pow(max(dot(-V, uS), 0.0), 2.0) * 0.9 * s; // il bordo che si accende quando il sole sta dietro
  o += em; float neb = (1.0 - exp(-pow(distance(vP, uC) / uNebbia, 1.35))) * uNebK; o = mix(o, cielo(normalize(vec3(-V.xy, max(-V.z, 0.03)))) * 0.92, neb); col = vec4(pellicola(o), 1.0);
}`;
// Per terra: l'ombra morbida sotto, un filo di luce arancio attorno e la chiazza dei fari. In metri della figura
const SV = `#version 300 es
precision highp float; layout(location=0) in vec2 p; uniform mat4 uM; uniform vec3 uPos, uAvanti, uLato; uniform vec4 uBox; out vec2 vQ; void main() { vQ = mix(uBox.xy, uBox.zw, p * 0.5 + 0.5); gl_Position = uM * vec4(uPos + uAvanti * vQ.x + uLato * vQ.y, 1.0); }`;
const SF = `#version 300 es
precision highp float; in vec2 vQ; uniform vec4 uSotto; uniform float uFari, uAuto, uK; out vec4 col;
void main() { vec2 q = vQ / uSotto.xy; float d = length(q), buio = 0.62 * exp(-d * d * 1.5), an = length(vQ / uSotto.zw), ring = (exp(-pow((an - 1.0) * 7.0, 2.0)) * 0.26 + exp(-an * an * 1.1) * 0.10) * (uAuto > 0.5 ? 0.32 : 1.0); vec3 luce = vec3(1.0, 0.46, 0.14) * ring;
  if (uAuto > 0.5) { float x = vQ.x - 2.2, y = abs(vQ.y), a = 0.0; if (x > 0.0) { float w = 0.45 + x * 0.30; a = (exp(-pow((vQ.y - 0.62) / w, 2.0)) + exp(-pow((vQ.y + 0.62) / w, 2.0))) * smoothstep(0.0, 0.9, x) * exp(-x * 0.30) * (1.0 - smoothstep(5.0, 8.6, x)); } luce += vec3(1.0, 0.90, 0.70) * a * uFari * 0.85; }
  col = vec4(luce, buio) * uK; }`;
// I fari nell'aria: due coni di luce, più densi al centro, con la polvere che ci passa dentro
const CV1 = `#version 300 es
precision highp float; layout(location=0) in vec2 p; uniform mat4 uM, uW; uniform vec3 uDa, uVa; uniform vec2 uR; out vec3 vP, vN; out float vK;
void main() { float a = p.x * 6.2832, r = mix(uR.x, uR.y, p.y); vec3 z = vec3(0.0, 0.0, 1.0), d = normalize(uVa), l = normalize(cross(z, d)), h = cross(d, l); vec3 n = l * cos(a) + h * sin(a), q = uDa + uVa * p.y + n * r; vP = (uW * vec4(q, 1.0)).xyz; vN = mat3(uW) * n; vK = p.y; gl_Position = uM * vec4(vP, 1.0); }`;
const CF1 = `#version 300 es
precision highp float; in vec3 vP, vN; in float vK; uniform vec3 uC1, uTinta; uniform float uFari, uT, uG; out vec4 col;
${GLSL.RUMORE}
void main() { vec3 V = normalize(uC1 - vP); float c = abs(dot(normalize(vN), V)), n = rum(vP.xy / uG * 1.3 + uT * 0.5) * 0.6 + rum(vec2(vP.x + vP.y, vP.z * 2.0) / uG * 2.6 - uT * 0.35) * 0.4; float a = pow(c, 2.2) * pow(1.0 - vK, 1.7) * smoothstep(0.0, 0.03, vK) * (0.45 + 0.95 * n) * uFari; col = vec4(uTinta * a * 0.40, 0.0); }`;
// Polvere, fango, spruzzi e neve sollevata
const OV = `#version 300 es
precision highp float; layout(location=0) in vec2 k; layout(location=1) in vec4 q; layout(location=2) in vec4 a; uniform mat4 uM; uniform vec3 uR, uU; out vec2 vK; out vec4 vA; void main() { vK = k; vA = a; float g = a.y * 6.283, c = cos(g), s = sin(g); vec2 r = vec2(k.x * c - k.y * s, k.x * s + k.y * c); gl_Position = a.x > 0.001 ? uM * vec4(q.xyz + (uR * r.x + uU * r.y) * q.w, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`;
const OF = `#version 300 es
precision highp float; in vec2 vK; in vec4 vA; uniform vec3 uTinta, uGoccia; out vec4 col;
${GLSL.RUMORE}
void main() { float r = length(vK); if (vA.z > 0.5) { float a = (1.0 - smoothstep(0.55, 1.0, r)) * vA.x; col = vec4(uGoccia * (0.75 + 0.35 * vK.y), 1.0) * a; return; } float n = rum(vK * 1.9 + vA.y * 91.0) * 0.55 + rum(vK * 4.6 + vA.y * 37.0) * 0.30 + rum(vK * 10.0 + vA.y * 53.0) * 0.15, a = smoothstep(0.95, 0.15, r + (n - 0.5) * 1.5) * vA.x; col = vec4(uTinta * (0.60 + 0.70 * n + 0.12 * vK.y), 1.0) * a; }`;

const NP = 150;
export class Figura {
  // tipo: 'piedi' o 'auto'. trek: con zaino e bastoncini; gradi: la temperatura, per vestirlo
  constructor(ril, tipo, { trek = false, gradi = 15 } = {}) {
    const g = ril.g; this.ril = ril; this.tipo = tipo; this.trek = trek; this.pF = ril.prog(FV, FF); this.pS = ril.prog(SV, SF); this.pC = ril.prog(CV1, CF1); this.pO = ril.prog(OV, OF);
    const c = tipo === 'auto' ? auto() : omino({ zaino: trek, bastoni: trek, freddo: gradi < 7 }), v = new Float32Array(c.v.flat()), ix = new Uint32Array(c.ix); this.n = ix.length; this.manica = gradi > 25 ? 2 : gradi > 18 ? 1 : 0; this.va = g.createVertexArray(); g.bindVertexArray(this.va); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, v, g.STATIC_DRAW); [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 1, 36]].forEach(([i, n, o]) => { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, g.FLOAT, false, 40, o); }); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, ix, g.STATIC_DRAW);
    this.vq = g.createVertexArray(); g.bindVertexArray(this.vq); const quad = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, quad); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    const N = 22, cono = []; for (let i = 0; i <= N; i++) cono.push(i / N, 0, i / N, 1); this.nc = cono.length / 2; this.vc = g.createVertexArray(); g.bindVertexArray(this.vc); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array(cono), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    this.vo = g.createVertexArray(); g.bindVertexArray(this.vo); g.bindBuffer(g.ARRAY_BUFFER, quad); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); this.bo = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, this.bo); g.bufferData(g.ARRAY_BUFFER, NP * 32, g.DYNAMIC_DRAW); [[1, 0], [2, 16]].forEach(([i, o]) => { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, 4, g.FLOAT, false, 32, o); g.vertexAttribDivisor(i, 1); }); g.bindVertexArray(null); this.grani = new Float32Array(NP * 8); this.caso = Array.from({ length: NP * 6 }, () => ril.sorte());
  }
  // s: quanti metri del paesaggio vale un metro della figura; p dove sta; capo la direzione, in piano; pend la pendenza; v da 0 a 1 quanto corre; dov(t) dov'era; terra 0..1 sterrato; che: 'polvere' 'fango' 'spruzzi' 'neve' o ''
  disegna({ vista, F, cielo, lega, C, t }, { s, p, capo, pend, v = 1, k = 1, dov, lungo1, che = '', quanto = 0 }) {
    const { ril, tipo } = this, { g } = ril, eAuto = tipo === 'auto', S = ril.S, piano1 = this.piano(p, capo, s * (eAuto ? 1.6 : 0.5)), L = unita(croce(piano1.n, capo)), A = eAuto ? unita(croce(L, piano1.n)) : [...unita([capo[0], capo[1], 0])], Z = eAuto ? piano1.n : [0, 0, 1], lat = eAuto ? L : [-A[1], A[0], 0], pz = [p[0], p[1], piano1.z], W = new Float32Array([A[0] * s, A[1] * s, A[2] * s, 0, lat[0] * s, lat[1] * s, lat[2] * s, 0, Z[0] * s, Z[1] * s, Z[2] * s, 0, ...pz, 1]);
    const O = new Float32Array(15 * 16), ossa = eAuto ? [this.molle(t, quanto * v, che), ...RA.map((x) => per(FERMA, attorno([x, 0, RAGGIO], giraY(t * 17 * v))))] : posa(t * 0.92, { pend, bastoni: this.trek }); for (let i = 0; i < 15; i++) O.set(ossa[i] || FERMA, i * 16);
    const lum = F.chiuso, fari = eAuto ? limita(0.42 + 0.5 * F.chiuso + 0.5 * limita((0.42 - Math.asin(S[2])) / 0.3, 0, 1) + 0.35 * limita(F.cade, 0, 1), 0.4, 1.15) : 0, base = [0.30, 0.235, 0.165].map((c, i) => c * (F.ombra[i] * 0.75 + F.luce[i] * 0.55)), terra = che === 'neve' ? [0.62, 0.68, 0.78] : base;
    // per terra
    g.disable(g.DEPTH_TEST); g.depthMask(false); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.useProgram(this.pS.p); let u = this.pS.u; g.uniformMatrix4fv(u.uM, false, vista.m); g.uniform3fv(u.uPos, pz.map((x, i) => x + piano1.n[i] * s * 0.02)); g.uniform3fv(u.uAvanti, unita(croce(L, piano1.n)).map((x) => x * s)); g.uniform3fv(u.uLato, L.map((x) => x * s)); g.uniform4f(u.uBox, ...(eAuto ? [-3.6, -3.4, 11, 3.4] : [-1.5, -1.5, 1.5, 1.5])); g.uniform4f(u.uSotto, ...(eAuto ? [2.25, 1.15, 3.0, 1.75] : [0.36, 0.30, 0.62, 0.52])); g.uniform1f(u.uFari, fari); g.uniform1f(u.uAuto, eAuto ? 1 : 0); g.uniform1f(u.uK, k); g.bindVertexArray(this.vq); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    // l'ombra vera, stesa sul terreno: ogni punto si scurisce una volta sola
    u = this.pF.u; g.useProgram(this.pF.p); cielo(u); lega(1, g.TEXTURE_2D, ril.lembi[ril.lembi.length - 1].norm); g.uniform1i(u.uNorm, 1); g.uniform1f(u.uL, ril.lembi[ril.lembi.length - 1].L); g.uniformMatrix4fv(u.uM, false, vista.m); g.uniformMatrix4fv(u.uW, false, W); g.uniformMatrix4fv(u['uO[0]'], false, O); g.uniform4f(u.uPiano, ...piano1.n, -punto(piano1.n, pz) - s * 0.01); g.uniform4f(u.uQui, this.trek ? 1 : 0, p[0], p[1], k * (1 - 0.85 * lum)); const alto = punto(S, piano1.n); g.uniform3fv(u.uRaggio, alto > 0.3 ? S : unita(S.map((x, i) => x + piano1.n[i] * (0.3 - alto)))); g.uniform1f(u.uPiatto, 1); g.bindVertexArray(this.va);
    if (lum < 0.95) { g.clearStencil(0); g.clear(g.STENCIL_BUFFER_BIT); g.enable(g.STENCIL_TEST); g.stencilFunc(g.EQUAL, 0, 255); g.stencilOp(g.KEEP, g.KEEP, g.INCR); g.drawElements(g.TRIANGLES, this.n, g.UNSIGNED_INT, 0); g.disable(g.STENCIL_TEST); }
    // quello che si solleva dietro, poi la figura, poi i fari
    this.sbuffi({ vista, F, C, t }, { s, p, dov, lungo1, che, quanto: quanto * k, v, A, lat, n: piano1.n, terra }); g.disable(g.BLEND); g.depthMask(true); g.enable(g.DEPTH_TEST); g.clear(g.DEPTH_BUFFER_BIT); g.useProgram(this.pF.p); g.bindVertexArray(this.va); g.uniform1f(u.uPiatto, 0); g.uniform3f(u.uVernice, 0.045, 0.135, 0.27); g.uniform3f(u.uGiacca, 0.05, 0.30, 0.62); g.uniform3f(u.uPant, 0.115, 0.12, 0.125); g.uniform3fv(u.uTerra, terra); g.uniform1f(u.uFari, fari); g.uniform1f(u.uManica, this.manica); g.uniform1f(u.uCorsa, limita(v * 1.2 - 0.2, 0, 0.8)); g.uniform1f(u.uNebK, 0.45); g.uniform1f(u.uBagna, limita(F.cade * 0.8, 0, 0.7) * (F.neve ? 0 : 1)); g.uniform1f(u.uSporco, che === 'fango' ? 0.9 * quanto : che === 'polvere' ? 0.45 * quanto : 0); g.drawElements(g.TRIANGLES, this.n, g.UNSIGNED_INT, 0);
    if (eAuto) { u = this.pC.u; g.useProgram(this.pC.p); g.depthMask(false); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.uniformMatrix4fv(u.uM, false, vista.m); g.uniformMatrix4fv(u.uW, false, W); g.uniform3fv(u.uC1, C); g.uniform3f(u.uTinta, 1, 0.92, 0.76); g.uniform1f(u.uFari, fari * k * (1 + 0.6 * limita(F.cade, 0, 1) + 0.4 * quanto)); g.uniform1f(u.uT, t); g.uniform1f(u.uG, s); lega(2, g.TEXTURE_2D, ril.caso); g.uniform1i(u.uCaso, 2); g.bindVertexArray(this.vc); [0.62, -0.62].forEach((y) => [[7.5, 1.35], [4.2, 0.5]].forEach(([l, r]) => { g.uniform3f(u.uDa, 2.02, y, 0.675); g.uniform3f(u.uVa, l, y * 0.35, -0.055 * l); g.uniform2f(u.uR, 0.05, r); g.drawArrays(g.TRIANGLE_STRIP, 0, this.nc); })); g.disable(g.BLEND); g.depthMask(true); }
    g.bindVertexArray(null);
  }
  // Il terreno sotto la figura, spianato: la normale e l'altezza
  piano(p, capo, r) { const { ril } = this, m = this.tipo === 'auto' ? 0.62 : 1, c = unita([capo[0], capo[1], 0]), l = [-c[1], c[0]], q = (a, b) => ril.terra(p[0] + c[0] * a * r + l[0] * b * r, p[1] + c[1] * a * r + l[1] * b * r), a = q(1, 0), b = q(-1, 0), d = q(0, 1), e = q(0, -1), su1 = limita(((a - b) / (2 * r)) * m, -0.5, 0.5), di = limita(((d - e) / (2 * r)) * m, -0.35, 0.35); return { n: unita([-c[0] * su1 - l[0] * di, -c[1] * su1 - l[1] * di, 1]), z: Math.max(q(0, 0), (a + b) / 2) }; }
  molle(t, f, che) { const a = che === 'polvere' || che === 'fango' ? f : 0.12 * f; return per(sposta(0, 0, 0.012 * a * (Math.sin(t * 23) + Math.sin(t * 37 + 1))), attorno([0, 0, 0.4], giraY(0.010 * a * Math.sin(t * 19 + 2)), giraX(0.013 * a * Math.sin(t * 27)))); }
  sbuffi({ vista, F, t }, { s, dov, lungo1, che, quanto, v, A, lat, n, terra }) {
    if (!che || quanto < 0.04 || v < 0.05) return; const { ril, grani: q, caso: z, tipo } = this, { g } = ril, eAuto = tipo === 'auto', N = eAuto ? NP : 34, gocce = che === 'fango' ? 0.55 : che === 'spruzzi' ? 0.15 : che === 'neve' ? 0.2 : 0, dura = eAuto ? limita((che === 'polvere' ? 4.6 : 3.2) * 4.25 / Math.max(0.5, lungo1), 0.30, 1.5) : 0.75, W = F.spinta; let k = 0;
    for (let i = 0; i < NP; i++) {
      const c = (j) => z[i * 6 + j], e = (((t / dura + c(0)) % 1) + 1) % 1, eta = e * dura, o = i * 8; if (i >= N) { q.fill(0, o, o + 8); continue; } const goccia = c(5) < gocce, dietro = eAuto ? (i % 2 ? -1.35 : -1.75) - c(1) * 0.5 : -0.08, di = eAuto ? (i % 4 < 2 ? 0.78 : -0.78) + (c(2) - 0.5) * 0.35 : (i % 2 ? 0.09 : -0.09), P = dov(t - eta); let a, r, x = dietro, y = di, h;
      if (goccia) { const vv = 2.2 + 2.6 * c(3), T = e * 0.62; x -= T * (1.6 + 2.2 * c(4)); y += (c(2) - 0.5) * 2.2 * T; h = 0.12 + vv * T - 4.9 * T * T; a = h > 0 ? 0.95 * quanto : 0; r = (0.020 + 0.045 * c(4)) * (eAuto ? 1 : 0.35); if (h <= 0) h = 0; } else { const e2 = 1 - (1 - e) ** 2; x -= e2 * 0.5; y += (c(2) - 0.5) * (0.5 + 2.4 * e2) * (eAuto ? 1 : 0.35); h = (eAuto ? 0.18 : 0.03) + e2 * (eAuto ? 0.5 + 1.1 * c(3) : 0.16 + 0.12 * c(3)); r = eAuto ? 0.28 + e2 * (1.1 + 0.9 * c(4)) : 0.05 + e2 * 0.20; a = quanto * (che === 'spruzzi' ? 0.13 : che === 'neve' ? 0.34 : che === 'fango' ? 0.16 : 0.30) * (eAuto ? 1 : 0.8) * limita(e * 9, 0, 1) * (1 - e) ** 1.3; }
      for (let j = 0; j < 3; j++) q[o + j] = P[j] + (A[j] * x + lat[j] * y + n[j] * h) * s + (j < 2 ? W[j] * eta * s * 0.05 : 0); q[o + 3] = r * s; q[o + 4] = a; q[o + 5] = c(1) + e * 0.12; q[o + 6] = goccia ? 1 : 0; q[o + 7] = 0; k++;
    } if (!k) return; const lu = [0, 1, 2].map((i) => F.ombra[i] * 0.8 + F.luce[i] * 0.42), col = che === 'neve' ? [0.95, 0.97, 1] : che === 'spruzzi' ? [0.72, 0.76, 0.80] : che === 'fango' ? [0.36, 0.27, 0.19] : [0.70, 0.57, 0.42], u = this.pO.u;
    g.useProgram(this.pO.p); g.bindBuffer(g.ARRAY_BUFFER, this.bo); g.bufferSubData(g.ARRAY_BUFFER, 0, q); g.uniformMatrix4fv(u.uM, false, vista.m); g.uniform3fv(u.uR, vista.R); g.uniform3fv(u.uU, vista.U); g.uniform3fv(u.uTinta, col.map((x, i) => Math.min(1, x * lu[i]))); g.uniform3fv(u.uGoccia, che === 'fango' ? [0.17, 0.115, 0.07] : che === 'neve' ? [0.95, 0.97, 1] : terra.map((x) => x * 0.3 + 0.5)); g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D, ril.caso); g.uniform1i(u.uCaso, 2); g.bindVertexArray(this.vo); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, NP);
  }
}
