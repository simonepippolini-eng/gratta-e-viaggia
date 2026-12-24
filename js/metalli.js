// Metalli, ossidazione e lamina d'oro: colori e superfici usati da mappa, grattata, poster e video.
import { tx } from './lingua.js';
import { oggi, dataOk } from './base.js';

// Più visite, più ci si avvicina al platino. Ogni metallo: [base, riflesso, ombra].
export const METALLI = [
  { nome: 'Titanio', st: ['#56677f', '#93a5bc', '#36435a'] },
  { nome: 'Acciaio', st: ['#8c98a4', '#c3ccd5', '#626e7a'] },
  { nome: 'Argento', st: ['#bfc3c8', '#f0f1f3', '#93989f'] },
  { nome: 'Oro bianco', st: ['#e2d4b4', '#fbf4e3', '#b9a986'] },
  { nome: 'Platino', st: ['#e9f0f8', '#ffffff', '#b9c8db'] },
];
export const PLATINO = METALLI.length - 1;
export const ETICHETTE_VOLTE = ['1', '2', '3', '4', '5+'];
export const OFFSET = [0, 0.42, 1];
// Gli anni senza visite: il metallo vira al rame e poi prende la patina verde, come un tetto antico.
const OSSIDO = [
  { st: ['#a8826f', '#d3ae9b', '#75564a'], peso: 0.42 },
  { st: ['#a9674a', '#d6926f', '#6d3d29'], peso: 0.74 },
  { st: ['#8f5b45', '#bd8468', '#573426'], peso: 0.88 },
  { st: ['#6f7d6c', '#9dab95', '#434f44'], peso: 0.94 },
  { st: ['#4b8377', '#82b5a7', '#2c544c'], peso: 1 },
];
export const RAME = '#c07a58';
export const VERDERAME = '#5fa896';
export const PATINA = [0, 0.18, 0.34, 0.5, 0.72, 0.95];
const canali = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mescola = (a, b, t) => { const A = canali(a), B = canali(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const luce = (h) => { const [r, g, b] = canali(h).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

export const livello = (volte) => Math.max(0, Math.min(METALLI.length, volte) - 1);
export function anniSenza(data, adesso = oggi()) {
  if (!dataOk(data) || data >= adesso) return 0;
  const a = +adesso.slice(0, 4) - +data.slice(0, 4);
  return Math.max(0, Math.min(5, adesso.slice(5) < data.slice(5) ? a - 1 : a));
}
// Aspetto = { liv, oss }: il platino non si ossida mai.
export const aspetto = (volte, ultima) => { const liv = livello(volte); return { liv, oss: liv === PLATINO ? 0 : anniSenza(ultima) }; };
const memo = new Map();
export function tinte({ liv, oss = 0 }) {
  const ch = liv * 10 + oss;
  if (!memo.has(ch)) {
    const b = METALLI[liv].st;
    memo.set(ch, oss ? b.map((c, i) => mescola(c, OSSIDO[oss - 1].st[i], OSSIDO[oss - 1].peso)) : b);
  }
  return memo.get(ch);
}
// Le scritte sopra: scure sui metalli chiari, chiare su quelli scuri
export const scuro = (a) => luce(tinte(a)[0]) < 0.24;
export const css = (a) => { const t = tinte(a); return `linear-gradient(135deg, ${t[0]}, ${t[1]} 42%, ${t[2]})`; };
export function sfumatura(x, [x0, y0, x1, y1], a) {
  const g = x.createLinearGradient(x0, y0, x1, y1);
  tinte(a).forEach((c, i) => g.addColorStop(OFFSET[i], c));
  return g;
}
export function descrivi(a, casa = false) {
  const m = METALLI[a.liv].nome;
  if (casa) return tx`${m}. Ci vivi, quindi non si ossida.`;
  if (a.liv === PLATINO) return tx`${m}: paese masterato, non si ossida più.`;
  if (!a.oss) return tx`${m}, lucido.`;
  return a.oss >= 5 ? tx`${m} ossidato: più di 5 anni senza visite.` : tx`${m}, si sta ossidando: ${a.oss} ${a.oss === 1 ? 'anno' : 'anni'} senza visite.`;
}

// ---------- Lamina d'oro ----------
export const ORO = [[0, '#7d5f28'], [0.1, '#d9b56a'], [0.2, '#f6e4b0'], [0.3, '#b88f40'], [0.42, '#e8cc85'], [0.55, '#8a6a2e'], [0.68, '#f0d89a'], [0.82, '#c39a4a'], [1, '#7d5f28']];
const tela = (l, a = l) => { const c = document.createElement('canvas'); c.width = l; c.height = a; return c; };
export function caso(seme) { let a = seme >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const tessere = {};
const unaVolta = (n, fn) => tessere[n] || (tessere[n] = fn());
// Tessera che si ripete senza giunture: riflessi in diagonale, granelli e graffi. Vale 512 px sullo schermo.
const LAM_ORO = [[0, '#c9a253'], [0.14, '#e6c77f'], [0.25, '#f3dea2'], [0.36, '#d3ac5e'], [0.5, '#a27f3c'], [0.62, '#c69e50'], [0.75, '#ecd18d'], [0.88, '#bd9548'], [1, '#c9a253']];
const LAM_RAME = [[0, '#b0713f'], [0.14, '#d39a6c'], [0.25, '#ecc4a0'], [0.36, '#b97a4a'], [0.5, '#8a5230'], [0.62, '#ad6d40'], [0.75, '#dfb08a'], [0.88, '#a3633a'], [1, '#b0713f']];
export const tesseraOro = () => unaVolta('oro', () => lamina(LAM_ORO));
export const tesseraRame = () => unaVolta('rame', () => lamina(LAM_RAME));
function lamina(s) {
  const L = 1024, c = tela(L), x = c.getContext('2d'), r = caso(11);
  c.vett = s; // colori per i file vettoriali
  // la sfumatura percorre la tessera in diagonale e torna indietro: ai bordi combacia
  for (const dx of [-L, 0, L]) {
    const g = x.createLinearGradient(dx, 0, dx + L / 2, L / 2);
    s.forEach(([o, col]) => g.addColorStop(o, col));
    x.save(); x.beginPath(); x.moveTo(dx, 0); x.lineTo(dx + L, 0); x.lineTo(dx, L); x.lineTo(dx - L, L); x.closePath(); x.clip();
    x.fillStyle = g; x.fillRect(-L, 0, 3 * L, L); x.restore();
  }
  for (let i = 0; i < 9000; i++) { x.fillStyle = r() < 0.5 ? `rgba(255,248,220,${(r() * 0.32).toFixed(2)})` : `rgba(90,62,18,${(r() * 0.26).toFixed(2)})`; const q = r() * 2 + 0.6; x.fillRect(r() * L, r() * L, q, q); }
  return c;
}
// Metallo spazzolato: righe sottilissime sopra i paesi visitati
export const tesseraSpazzolata = () => unaVolta('spazzolata', () => {
  const L = 256, c = tela(L), x = c.getContext('2d'), r = caso(23);
  for (let i = 0; i < 520; i++) {
    const y = r() * L, x0 = r() * L, l = 40 + r() * 180;
    x.strokeStyle = r() < 0.5 ? `rgba(255,255,255,${(r() * 0.09).toFixed(3)})` : `rgba(10,14,22,${(r() * 0.055).toFixed(3)})`;
    x.lineWidth = 0.5 + r();
    for (const d of [0, -L]) { x.beginPath(); x.moveTo(x0 + d, y); x.lineTo(x0 + d + l, y); x.stroke(); }
  }
  return c;
});
// Patina: macchie di verderame e punti scuri
export const tesseraPatina = () => unaVolta('patina', () => {
  const L = 256, c = tela(L), x = c.getContext('2d'), r = caso(99);
  for (let i = 0; i < 120; i++) {
    const px = r() * L, py = r() * L, R = 6 + r() * 30, verde = r() < 0.72, al = 0.08 + r() * 0.2;
    for (const ox of [0, L, -L]) for (const oy of [0, L, -L]) {
      if (px + ox < -R || px + ox > L + R || py + oy < -R || py + oy > L + R) continue;
      const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, R);
      const col = verde ? '104,190,168' : '46,26,16';
      g.addColorStop(0, `rgba(${col},${al.toFixed(2)})`); g.addColorStop(1, `rgba(${col},0)`);
      x.fillStyle = g; x.fillRect(px + ox - R, py + oy - R, R * 2, R * 2);
    }
  }
  for (let i = 0; i < 700; i++) { x.fillStyle = r() < 0.55 ? `rgba(150,220,200,${(0.1 + r() * 0.28).toFixed(2)})` : `rgba(30,18,10,${(0.15 + r() * 0.3).toFixed(2)})`; const d = 0.6 + r() * 1.6; x.fillRect(r() * L, r() * L, d, d); }
  return c;
});
