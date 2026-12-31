// Il cielo com'è davvero: la luce del sole attraversa l'aria, l'azzurro si sparge dappertutto e vicino all'orizzonte resta l'oro. Si calcola una volta per l'altezza del sole di quel momento.
import { limita } from './base.js';

const RT = 6371e3, RA = 6471e3, BR = [5.8e-6, 13.5e-6, 33.1e-6], OZ = [0.9e-6, 2.5e-6, 0.12e-6], BM = 6e-6, HR = 8000, HM = 1200, GM = 0.78;
const esce = (z, mu) => { const r = RT + z, b = r * mu; return -b + Math.sqrt(Math.max(0, b * b - r * r + RA * RA)); }; // quanta aria c'è fino allo spazio, da quota z in una direzione
function spessore(z, mu, n = 6) { const L = esce(z, mu), d = L / n; let r = 0, m = 0; for (let i = 0; i < n; i++) { const s = (i + 0.5) * d, h = Math.sqrt((RT + z) ** 2 + s * s + 2 * (RT + z) * s * mu) - RT; if (h < 0) return [1e9, 1e9]; r += Math.exp(-h / HR) * d; m += Math.exp(-h / HM) * d; } return [r, m]; }
export const NA = 96, NE = 64;
// alto: altezza del sole in radianti; z: la quota di chi guarda. Colonne: sin(mezzo angolo dal sole); righe: radice del seno dell'altezza
export function atmosfera(alto, z = 800) {
  const o = new Float32Array(NA * NE * 4), ss = Math.sin(alto), cs = Math.cos(alto), P = 12; let somma = 0, pesi = 0; const zen = [0, 0, 0];
  for (let j = 0; j < NE; j++) {
    const v = j / (NE - 1), mu = Math.max(0.004, v * v), cm = Math.sqrt(1 - mu * mu), L = Math.min(esce(z, mu), 4e5);
    // lungo lo sguardo, quanta luce arriva a ogni passo: non dipende dall'angolo, si fa una volta per riga
    const passi = []; let dr = 0, dm = 0, prima = 0; for (let i = 0; i < P; i++) { const s = L * ((i + 1) / P) ** 2, d = s - prima, c = prima + d / 2; prima = s; const h = Math.sqrt((RT + z) ** 2 + c * c + 2 * (RT + z) * c * mu) - RT, er = Math.exp(-h / HR) * d, em = Math.exp(-h / HM) * d; dr += er; dm += em; passi.push([er, em, dr, dm, h, c]); }
    for (let i = 0; i < NA; i++) {
      const u = i / (NA - 1), ca = 1 - 2 * u * u, cos = limita(mu * ss + cm * cs * ca, -1, 1), fr = (3 / (16 * Math.PI)) * (1 + cos * cos), fm = ((3 / (8 * Math.PI)) * (1 - GM * GM) * (1 + cos * cos)) / ((2 + GM * GM) * (1 + GM * GM - 2 * GM * cos) ** 1.5), c = [0, 0, 0];
      passi.forEach((q) => { if (q.sp === undefined) q.sp = null; const x = (ss * (RT + z) + q[5] * cos) / (RT + q[4]), t = spessore(q[4], x, 4); for (let k = 0; k < 3; k++) { const a = Math.exp(-((BR[k] + OZ[k]) * (q[2] + t[0]) + BM * 1.1 * (q[3] + t[1]))); c[k] += a * (q[0] * BR[k] * fr + q[1] * BM * fm); } });
      // la luce che rimbalza più di una volta: schiarisce l'orizzonte e toglie il giallo sporco
      const p = (j * NA + i) * 4, l = c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15; for (let k = 0; k < 3; k++) o[p + k] = c[k] * 0.62 + l * [0.33, 0.375, 0.50][k]; o[p + 3] = 1; if (v > 0.35 && v < 0.85) { somma += l; pesi++; } if (v > 0.7) for (let k = 0; k < 3; k++) zen[k] += o[p + k];
    }
  }
  const espo = 0.40 / (somma / pesi); for (let i = 0; i < o.length; i += 4) for (let k = 0; k < 3; k++) o[i + k] = Math.min(6, o[i + k] * espo); const zl = zen[0] * 0.3 + zen[1] * 0.55 + zen[2] * 0.15, T = spessore(z, Math.max(0.02, ss), 24), sole = BR.map((b, k) => Math.exp(-((b + OZ[k]) * T[0] + BM * 1.1 * T[1])));
  return { tab: o, alto: zen.map((x) => x / zl), sole }; // alto: la tinta del cielo sopra la testa; sole: quello che resta del bianco del sole
}
