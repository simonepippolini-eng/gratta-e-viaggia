// Le quote del terreno, per il dislivello dei percorsi. Si scaricano riquadri di 10 km (modello Terrain Tiles, dati pubblici su AWS) e il conto si fa qui:
// al servizio non arriva il percorso, solo di che riquadro si tratta.
import { distanzaKm } from './geo.js';

const BASE = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium', tenuti = new Map();
const px = ([lon, lat], z) => { const r = (lat * Math.PI) / 180, N = 2 ** z; return [((lon + 180) / 360) * N * 256, ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * N * 256]; };
export function riquadro(x, y, z) {
  const ch = `${z}/${x}/${y}`; if (tenuti.has(ch)) return tenuti.get(ch);
  const p = (async () => {
    const r = await fetch(`${BASE}/${ch}.png`, { signal: AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined }); if (!r.ok) throw new Error('quote');
    const im = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = document.createElement('canvas'); c.width = c.height = 256; const t = c.getContext('2d', { willReadFrequently: true }); t.drawImage(im, 0, 0); im.close();
    const d = t.getImageData(0, 0, 256, 256).data, o = new Float32Array(65536); for (let i = 0; i < 65536; i++) o[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768; return o;
  })(); p.catch(() => tenuti.delete(ch)); tenuti.set(ch, p); if (tenuti.size > 120) tenuti.delete(tenuti.keys().next().value); return p;
}
// La quota di ogni punto, in metri. z: 12 per chi cammina, meno per i tragitti lunghi
export async function quoteDi(pt, z = 12) {
  const q = pt.map((p) => px(p, z)), R = new Map(); for (const [x, y] of q) R.set(`${x >> 8}/${y >> 8}`, [x >> 8, y >> 8]); const T = new Map(); await Promise.all([...R].map(async ([k, [x, y]]) => T.set(k, await riquadro(x, y, z))));
  return q.map(([x, y]) => { const t = T.get(`${x >> 8}/${y >> 8}`), i = Math.min(254, Math.floor(x) & 255), j = Math.min(254, Math.floor(y) & 255), a = Math.min(1, x - Math.floor(x)), b = Math.min(1, y - Math.floor(y)), v = (u, w) => t[w * 256 + u]; return (v(i, j) * (1 - a) + v(i + 1, j) * a) * (1 - b) + (v(i, j + 1) * (1 - a) + v(i + 1, j + 1) * a) * b; });
}
// Metri saliti e scesi: le ondulazioni sotto i 10 metri sono rumore del modello, non salite
export function dislivello(l, soglia = 10) {
  let su = 0, giu = 0, da = l[0], cima = l[0], verso = 0; // da: l'ultimo punto di svolta, cima: il più alto o il più basso da lì in poi
  for (const v of l) {
    if (!verso) { if (Math.abs(v - da) >= soglia) { verso = v > da ? 1 : -1; cima = v; } } else if ((v - cima) * verso > 0) cima = v;
    else if ((cima - v) * verso >= soglia) { if (verso > 0) su += cima - da; else giu += da - cima; da = cima; cima = v; verso = -verso; }
  }
  if (verso > 0) su += cima - da; if (verso < 0) giu += da - cima; return { su: Math.round(su), giu: Math.round(giu) };
}
// Il profilo di un percorso: un punto ogni 60 metri circa, con la distanza
// Per i tragitti lunghi bastano riquadri più grandi: meno da scaricare, e una collina resta una collina
export async function profilo(pt, z = 12, passo = 0.06) {
  if (pt.length < 2) return null; const f = [pt[0]], km = [0]; let tot = 0; for (let i = 1; i < pt.length; i++) { const d = distanzaKm(pt[i - 1], pt[i]), n = Math.max(1, Math.min(60, Math.round(d / passo))); for (let k = 1; k <= n; k++) { f.push([pt[i - 1][0] + ((pt[i][0] - pt[i - 1][0]) * k) / n, pt[i - 1][1] + ((pt[i][1] - pt[i - 1][1]) * k) / n]); km.push(tot + (d * k) / n); } tot += d; }
  const veri = await quoteDi(pt, z), q = await quoteDi(f, z); // il dislivello si conta solo sui punti veri: fra due punti lontani la linea dritta taglia creste e valli
  const min = Math.min(...veri), max = Math.max(...veri); // in pianura i palazzi e il rumore del modello sembrano salite: lì conta solo quello che supera i 25 metri
  return { km, q, ...dislivello(veri.length > 40 ? q : veri, max - min >= 120 ? 10 : 25), min: Math.round(min), max: Math.round(max) };
}
