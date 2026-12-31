// Gli altri mezzi del 3D, disegnati per quest'app e costruiti nel codice: aereo di linea, treno, tram, bus, nave, bici. In metri: x avanti, y a sinistra, z in alto.
// Ogni pezzo ha un numero di materia: che cos'è lo decide mezzi-luce.js.
import { Corpo } from './corpo3d.js';

export const K = { fusoliera: 40, ala: 41, gondola: 42, nero: 43, deriva: 44, carrozza: 45, coda: 46, bus: 47, scafo: 48, ponte: 49, fumaiolo: 50, metallo: 51 };
const F = [0, 0, 0], due = (f) => [1, -1].forEach(f);
// Quanto è lungo un mezzo e quanto se ne vede sullo schermo: [frazione dell'altezza dello schermo, metri a cui corrisponde]
export const MISURE = { piedi: [0.070, 1.76], auto: [0.037, 1.48], bici: [0.064, 1.76], aereo: [0.118, 37], treno: [0.029, 3.9], metro: [0.028, 3.6], tram: [0.030, 3.5], bus: [0.036, 3.4], nave: [0.135, 64] };
// Un piano sottile (ala, coda) fatto di fette: [y, x del bordo davanti, corda, z, spessore]
const piano = (c, m, l, s, lati = 16) => c.tubo(m, l.map(([y, x, q, z, sp]) => ({ c: [x - q / 2, y * s, z], u: [q / 2, 0, 0], v: [0, 0, sp / 2], o: F, e: 1.8 })), lati);

function aereo() {
  const c = new Corpo();
  c.avanti(K.fusoliera, [[-18.6, 0, 1.30, 0.12, 0.16], [-18.2, 0, 1.26, 0.26, 0.34], [-16.5, 0, 1.06, 0.62, 0.78], [-14, 0, 0.76, 1.06, 1.22], [-11, 0, 0.40, 1.52, 1.60], [-8, 0, 0.13, 1.83, 1.88], [-5, 0, 0, 1.95, 2.0], [0, 0, 0, 1.96, 2.02], [6, 0, 0, 1.96, 2.02], [11, 0, 0, 1.95, 2.0], [13.4, 0, -0.03, 1.86, 1.92], [15.2, 0, -0.12, 1.62, 1.68], [16.7, 0, -0.27, 1.22, 1.28], [17.8, 0, -0.42, 0.74, 0.80], [18.4, 0, -0.50, 0.32, 0.36], [18.55, 0, -0.52, 0.08, 0.09]].map((q) => [...q, F]), 28);
  c.avanti(K.ala, [[-5.2, 0, -1.62, 0.5, 0.2], [-4.2, 0, -1.68, 1.5, 0.52], [0, 0, -1.70, 1.9, 0.68], [3.6, 0, -1.66, 1.6, 0.56], [4.8, 0, -1.55, 0.5, 0.2]].map((q) => [...q, F]), 18); // la carenatura sotto
  due((s) => {
    piano(c, K.ala, [[1.2, 4.6, 8.0, -1.22, 1.05], [3.6, 2.9, 6.3, -1.02, 0.78], [6.1, 1.2, 4.6, -0.76, 0.56], [11.5, -2.3, 3.0, -0.18, 0.34], [16.2, -5.3, 1.75, 0.34, 0.20], [17.0, -5.95, 1.45, 0.62, 0.16], [17.35, -6.45, 1.15, 1.35, 0.12], [17.62, -7.15, 0.70, 2.55, 0.07]], s);
    piano(c, K.ala, [[0.4, -14.1, 4.0, 1.18, 0.42], [3.2, -15.7, 2.7, 1.38, 0.28], [6.2, -17.4, 1.5, 1.60, 0.14]], s);
    c.avanti(K.gondola, [[-0.9, 5.75, -1.78, 0.22, 0.22], [-0.3, 5.75, -1.80, 0.44, 0.44], [0.35, 5.75, -1.84, 0.62, 0.62], [0.36, 5.75, -1.84, 0.86, 0.86], [1.6, 5.75, -1.90, 1.12, 1.12], [3.0, 5.75, -1.94, 1.20, 1.20], [4.1, 5.75, -1.94, 1.13, 1.13], [4.42, 5.75, -1.94, 1.03, 1.03], [4.36, 5.75, -1.94, 0.93, 0.93], [3.6, 5.75, -1.94, 0.90, 0.90]].map(([x, y, z, a, b]) => [x, y * s, z, a, b, F]), 26);
    c.scatola(K.ala, [1.3, 5.75 * s, -0.86], [1.9, 0.13, 0.36], 3);
  });
  c.tubo(K.deriva, [[1.2, -11.2, 6.6, 0.46], [2.0, -12.2, 5.7, 0.42], [4.5, -14.1, 4.0, 0.32], [7.6, -16.3, 2.25, 0.20], [7.95, -16.75, 1.6, 0.10]].map(([z, x, q, sp]) => ({ c: [x - q / 2, 0, z], u: [q / 2, 0, 0], v: [0, sp / 2, 0], o: F, e: 1.8 })), 16);
  return c;
}
// Tre carrozze, ognuna con le sue ossa: in curva si piegano. muso: quanto è affusolato il davanti
export const CARRI = { treno: [16.4, 17.0], metro: [13.6, 14.1], tram: [9.0, 9.5] }; // lunghezza di una carrozza, e passo fra una e l'altra
function treno(tipo) {
  const c = new Corpo(), [L] = CARRI[tipo], h = tipo === 'treno' ? 1.62 : 1.50, z0 = tipo === 'tram' ? 1.98 : 2.24, w = tipo === 'tram' ? 1.24 : 1.44, M = L / 2, muso = tipo === 'treno';
  const punta = (s, o, m) => { const P = muso ? [[0, 0.30, 0.24, -0.98], [0.20, 0.60, 0.46, -0.90], [0.75, 0.92, 0.72, -0.72], [1.9, 1.16, 1.02, -0.48], [3.4, 1.32, 1.30, -0.26], [5.2, w - 0.03, 1.54, -0.07], [6.6, w, h, 0]] : [[0, w * 0.72, h * 0.80, -0.06], [0.10, w * 0.86, h * 0.92, -0.03], [0.45, w * 0.96, h * 0.98, 0], [1.1, w, h, 0]]; const l = [...P.map(([d, a, b, z]) => [s * (M - d), 0, z0 + z, a, b, o, 3.1]), [-s * (M - 0.12), 0, z0, w, h, o, 3.6], [-s * M, 0, z0, w * 0.93, h * 0.95, o, 3.6]]; c.avanti(m, s > 0 ? l.reverse() : l, 32); };
  [0, 1, 2].forEach((k) => {
    const o = [k, 0, 0]; if (k === 1) c.avanti(K.carrozza, [[-M, 0, z0, w * 0.93, h * 0.95], [-M + 0.12, 0, z0, w, h], [M - 0.12, 0, z0, w, h], [M, 0, z0, w * 0.93, h * 0.95]].map((q) => [...q, o, 3.6]), 32); else punta(k ? -1 : 1, o, k ? K.coda : K.carrozza);
    due((s) => { const x = s * (M - (muso && (k === 0 ? s > 0 : k === 2 && s < 0) ? 5.2 : 2.5)); c.scatola(K.nero, [x, 0, 0.46], [1.45, 1.06, 0.30], 4, o); due((r) => due((t) => c.tubo(K.metallo, [[0.60, 0.40], [0.74, 0.43], [0.80, 0.41]].map(([y, r1]) => ({ c: [x + t * 0.95, y * r, 0.43], u: [r1, 0, 0], v: [0, 0, r1], o })), 16))); });
    c.scatola(K.nero, [0, 0, 0.74], [M * (muso && k !== 1 ? 0.52 : 0.80), w * 0.90, 0.22], 5, o); if (k < 2) c.scatola(K.nero, [-M - 0.28, 0, z0 - 0.05], [0.34, w * 0.80, h * 0.84], 4, o); // il soffietto
    if (k === 1) { c.scatola(K.nero, [M * 0.42, 0, z0 + h + 0.09], [0.75, 0.55, 0.09], 4, o); [[0.42, 0.16, 0.02, 0.72], [0.02, 0.72, 0.42, 1.28]].forEach(([x1, z1, x2, z2]) => c.tubo(K.metallo, [[x1, z1], [x2, z2]].map(([x, z]) => ({ c: [M * 0.42 + x - 0.2, 0, z0 + h + z], u: [0.035, 0, 0.02], v: [0, 0.045, 0], o })), 8)); c.scatola(K.metallo, [M * 0.42 + 0.22, 0, z0 + h + 1.30], [0.14, 0.80, 0.03], 3, o); } else if (tipo !== 'treno') c.scatola(K.nero, [0, 0, z0 + h + 0.10], [M * 0.42, 0.72, 0.14], 5, o);
  }); return c;
}
const ruota = (c, x, y, r, s) => c.tubo(K.nero, [[-0.16, r * 0.94], [-0.12, r], [0.10, r], [0.14, r * 0.95], [0.142, r * 0.62], [0.10, r * 0.58]].map(([d, a]) => ({ c: [x, (y + d) * s, r], u: [a, 0, 0], v: [0, 0, a], o: F })), 24);
function bus() {
  const c = new Corpo(); c.avanti(K.bus, [[-6.02, 0, 1.92, 1.02, 1.36], [-5.95, 0, 1.92, 1.18, 1.48], [-5.7, 0, 1.92, 1.26, 1.52], [5.35, 0, 1.92, 1.26, 1.52], [5.75, 0, 1.90, 1.23, 1.50], [5.98, 0, 1.84, 1.12, 1.42], [6.06, 0, 1.78, 0.94, 1.28]].map((q) => [...q, F, 5]), 36);
  c.scatola(K.nero, [-1.4, 0, 3.50], [1.9, 0.92, 0.12], 5); c.scatola(K.nero, [0, 0, 0.44], [5.2, 1.08, 0.16], 5); due((s) => { ruota(c, 3.45, 1.12, 0.50, s); ruota(c, -3.35, 1.12, 0.50, s); c.scatola(K.nero, [6.10, 1.30 * s, 2.55], [0.10, 0.09, 0.26], 3); }); return c;
}
function nave() {
  const c = new Corpo(), Z = [[-32, 4.6], [-31.6, 5.6], [-26, 6.3], [-12, 6.6], [4, 6.6], [15, 5.9], [23, 4.0], [28.5, 1.9], [31.6, 0.55], [32.4, 0.12]];
  c.sezioni(K.scafo, Z.map(([x, w]) => { const su = 5.0 + 1.9 * Math.max(0, (x - 8) / 24) ** 1.6, k = 0.86 - 0.55 * Math.max(0, (x - 6) / 26); return { x, L: [[0, -2.2], [w * 0.55 * k, -2.0], [w * 0.85 * k, -1.2], [w * (0.88 + 0.1 * k) * Math.min(1, k + 0.35), 0.4], [w * 0.97, 2.4], [w, su - 0.5], [w * 0.98, su], [w * 0.93, su], [w * 0.92, su - 0.45], [0, su - 0.45]] }; }));
  c.scatola(K.ponte, [-5, 0, 6.0], [21, 5.7, 1.6], 7); c.scatola(K.ponte, [-6, 0, 8.7], [18, 5.2, 1.35], 7); c.scatola(K.ponte, [3.5, 0, 11.0], [6.2, 4.7, 1.15], 6); c.scatola(K.ponte, [6.6, 0, 11.6], [1.6, 6.4, 0.75], 5);
  c.su(K.fumaiolo, [[9.8, -12, 0, 3.0, 1.7], [11.4, -12.2, 0, 2.9, 1.65], [14.6, -12.9, 0, 2.5, 1.45], [14.9, -12.95, 0, 2.3, 1.3], [14.7, -12.95, 0, 1.9, 1.0]].map((q) => [...q, F, 2.8]), 24); c.su(K.metallo, [[12.0, 1.2, 0, 0.28, 0.28], [18.6, 0.9, 0, 0.10, 0.10]].map((q) => [...q, F]), 10); c.scatola(K.metallo, [1.1, 0, 16.2], [0.10, 1.9, 0.10], 3);
  due((s) => [-20, -14, -8, -2].forEach((x) => c.scatola(K.gondola, [x, 5.75 * s, 7.9], [2.1, 0.55, 0.55], 2.6))); return c; // le scialuppe
}
export const formaDi = (tipo) => (tipo === 'aereo' ? aereo() : tipo === 'bus' ? bus() : tipo === 'nave' ? nave() : treno(tipo));
// La bici sta sotto chi pedala, e usa le sue ossa (13 il telaio): BB è dove girano i pedali
export const BB = [0.16, 0.30];
export function bici(c, osso = 13) {
  const o = [osso, 0, 0], Y = (m, a, b, r, r2 = r) => { const d = [b[0] - a[0], 0, b[2] - a[2]], n = Math.hypot(...d) || 1; c.tubo(m, [[a, r], [b, r2]].map(([p, q]) => ({ c: p, u: [(-d[2] / n) * q, 0, (d[0] / n) * q], v: [0, q, 0], o })), 10); }, R = 0.34, P = [-0.27, 0, R], A = [0.76, 0, R], B = [BB[0], 0, BB[1]], S = [0.035, 0, 0.80], T = [0.585, 0, 0.83];
  [P, A].forEach((w) => { const l = []; for (let i = 0; i <= 30; i++) { const a = (i / 30) * 6.2832; l.push({ c: [w[0] + Math.cos(a) * R * 0.955, 0, w[2] + Math.sin(a) * R * 0.955], u: [Math.cos(a) * 0.017, 0, Math.sin(a) * 0.017], v: [0, 0.015, 0], o }); } c.tubo(12, l, 8, false); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI; Y(7, [w[0] - Math.cos(a) * R * 0.93, 0, w[2] - Math.sin(a) * R * 0.93], [w[0] + Math.cos(a) * R * 0.93, 0, w[2] + Math.sin(a) * R * 0.93], 0.0025); } });
  Y(5, B, S, 0.017); Y(5, B, T, 0.021); Y(5, [0.045, 0, 0.77], [0.575, 0, 0.90], 0.018); Y(5, T, [0.565, 0, 0.96], 0.020); Y(5, B, P, 0.011); Y(5, S, P, 0.009); Y(12, T, A, 0.017, 0.010); Y(7, S, [0.005, 0, 0.92], 0.014); c.avanti(12, [[-0.12, 0, 0.945, 0.07, 0.018], [-0.02, 0, 0.950, 0.06, 0.018], [0.13, 0, 0.945, 0.018, 0.012]].map((q) => [...q, o]), 12); // sella
  c.tubo(12, [-0.215, -0.20, 0.20, 0.215].map((y) => ({ c: [0.625, y, 1.0], u: [0.014, 0, 0], v: [0, 0, 0.014], o })), 10); Y(12, [0.565, 0, 0.95], [0.625, 0, 1.0], 0.015); c.tubo(7, [-0.012, 0.012].map((y) => ({ c: [BB[0], y + 0.05, BB[1]], u: [0.095, 0, 0], v: [0, 0, 0.095], o })), 24); return c;
}
