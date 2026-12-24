// Le foto della Terra dallo spazio (NASA, Blue Marble): una immagine di base sempre pronta e, ingrandendo,
// le piastrelle più nitide del servizio pubblico NASA GIBS.
import { limita, avvisa } from './base.js';
import { siToccano } from './geo.js';

const GIBS = 'https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/BlueMarble_ShadedRelief_Bathymetry/default/500m/';
let base = null, chiesta = null;
export const terraPronta = () => !!base;
const immagine = (src) => new Promise((ok, ko) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.decoding = 'async'; i.onload = () => ok(i); i.onerror = () => ko(new Error('immagine')); i.src = src; });
export function caricaTerra() {
  if (!chiesta) chiesta = immagine('arte/terra.webp').then((i) => { base = i; return true; }).catch(() => { chiesta = null; return false; });
  return chiesta;
}
// stessi colori dell'immagine di base: mari più chiari, terre più vive
let curve = null;
function ritocca(c) {
  if (!curve) { curve = { t: new Uint8ClampedArray(256), r: new Uint8ClampedArray(256), g: new Uint8ClampedArray(256), b: new Uint8ClampedArray(256) }; for (let i = 0; i < 256; i++) { const v = i / 255, m = v ** 0.72; curve.t[i] = v ** 0.86 * 1.06 * 255; curve.r[i] = m * 0.62 * 255; curve.g[i] = (m * 0.86 + 0.035) * 255; curve.b[i] = (m * 1.02 + 0.075) * 255; } }
  const x = c.getContext('2d', { willReadFrequently: true }), im = x.getImageData(0, 0, c.width, c.height), d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    if (b > r * 1.25 && b > g * 1.05) { d[i] = curve.r[r]; d[i + 1] = curve.g[g]; d[i + 2] = curve.b[b]; }
    else { const R = curve.t[r], G = curve.t[g], B = curve.t[b], q = (R + G + B) / 3; d[i] = q + (R - q) * 1.12; d[i + 1] = q + (G - q) * 1.12; d[i + 2] = q + (B - q) * 1.12; }
  }
  x.putImageData(im, 0, 0);
}
// ---------- Piastrelle: 512 px, 288° / 2^livello ----------
const piastrelle = new Map(); // «z/y/x» → { c } pronta, { p } in arrivo, { no } fallita
let fallite = 0;
function piastrella(z, y, x) {
  const ch = `${z}/${y}/${x}`; let q = piastrelle.get(ch);
  if (q) { piastrelle.delete(ch); piastrelle.set(ch, q); return q.c || null; } // la rimetto in fondo: l'ultima usata
  if (fallite > 6) return null;
  q = {}; piastrelle.set(ch, q);
  immagine(`${GIBS}${z}/${y}/${x}.jpeg`).then((i) => { const c = document.createElement('canvas'); c.width = c.height = 512; c.getContext('2d', { willReadFrequently: true }).drawImage(i, 0, 0); ritocca(c); q.c = c; fallite = 0; avvisa('piastrella'); }).catch(() => { fallite++; piastrelle.delete(ch); });
  const max = 72; for (const [k] of piastrelle) { if (piastrelle.size <= max) break; piastrelle.delete(k); }
  return null;
}
window.addEventListener('online', () => { fallite = 0; });
const LIBERO = 14; // pixel per grado che l'immagine di base regge
// Le foto che coprono un riquadro in gradi, dalla meno alla più nitida: [{ im, lon, lat, w, h }] (lat = bordo in alto)
export function foto(r, densita, { max = 40 } = {}) {
  const o = [];
  if (!base) return o;
  o.push({ im: base, lon: -180, lat: 90, w: 360, h: 180 });
  if (densita < LIBERO) return o;
  let z = limita(Math.ceil(Math.log2(densita * 0.5625) - 0.35), 3, 7);
  const quante = (q) => { const l = 288 / 2 ** q; return (Math.floor((r[2] + 180) / l) - Math.floor((r[0] + 180) / l) + 1) * (Math.floor((90 - r[1]) / l) - Math.floor((90 - r[3]) / l) + 1); };
  while (z > 3 && quante(z) > max) z--;
  const l = 288 / 2 ** z, x1 = Math.ceil(360 / l) - 1, y1 = Math.ceil(180 / l) - 1;
  // mentre arrivano quelle giuste si usano quelle già scaricate meno nitide
  for (const [ch, q] of piastrelle) { const [a, b, c] = ch.split('/').map(Number); if (!q.c || a >= z) continue; const m = 288 / 2 ** a, s = { im: q.c, lon: -180 + c * m, lat: 90 - b * m, w: m, h: m }; if (siToccano([s.lon, s.lat - m, s.lon + m, s.lat], r)) o.push(s); }
  o.sort((a, b) => b.w - a.w);
  for (let y = Math.max(0, Math.floor((90 - r[3]) / l)); y <= Math.min(y1, Math.floor((90 - r[1]) / l)); y++) for (let x = Math.max(0, Math.floor((r[0] + 180) / l)); x <= Math.min(x1, Math.floor((r[2] + 180) / l)); x++) { const c = piastrella(z, y, x); if (c) o.push({ im: c, lon: -180 + x * l, lat: 90 - y * l, w: l, h: l }); }
  return o;
}
let foglio = null; // i quadretti si sovrappongono di un pixel: con le fusioni servono prima su un foglio a parte
export const liberaStrato = () => { if (foglio) foglio.width = foglio.height = 1; };
function strato(w, h) { if (!foglio) foglio = document.createElement('canvas'); foglio.width = w; foglio.height = h; return foglio; }
// Stende le foto sulla mappa con qualunque proiezione, a quadretti. m: mappa (per la veduta), r: riquadro in gradi
// im: un'altra immagine del mondo al posto della foto (con il suo modo di fondersi)
export function stendi(x, m, proj, r, { grezzo = false, im = null, modo = '', al = 1 } = {}) {
  const { k } = m.v0, dens = k * Math.PI * (m.dpr || 1), l = im ? [{ im, lon: -180, lat: 90, w: 360, h: 180 }] : foto(r, grezzo ? 0 : dens), pp = 1 / (k * (m.dpr || 1)); // un pixel vero, in unità
  if (im && modo) { const c = strato(x.canvas.width, x.canvas.height), z = c.getContext('2d'); z.setTransform(x.getTransform()); stendi(z, m, proj, r, { im }); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = modo; x.globalAlpha *= al; x.drawImage(c, 0, 0); x.restore(); return; }
  x.save(); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  const T = x.getTransform();
  l.forEach((f) => {
    const a = Math.max(r[0], f.lon), b = Math.min(r[2], f.lon + f.w), giu = Math.max(r[1], f.lat - f.h), su = Math.min(r[3], f.lat);
    if (a >= b || giu >= su) return;
    const passo = limita(48 / (k * Math.PI), 0.2, 6), nx = Math.max(1, Math.ceil((b - a) / passo)), ny = Math.max(1, Math.ceil((su - giu) / (passo * 0.6))), dl = (b - a) / nx, dp = (su - giu) / ny, W = f.im.width || f.im.naturalWidth, H = f.im.height || f.im.naturalHeight;
    for (let j = 0; j < ny; j++) {
      const la = su - j * dp;
      for (let i = 0; i < nx; i++) {
        const lo = a + i * dl, p = proj.p(lo, la), q = proj.p(lo + dl, la), s = proj.p(lo, la - dp), z = proj.p(lo + dl, la - dp);
        if (!isFinite(p[0] + q[0] + s[0] + z[0])) continue;
        // lati medi del quadretto: gli errori restano sotto il pixel
        const ux = (q[0] - p[0] + z[0] - s[0]) / 2, uy = (q[1] - p[1] + z[1] - s[1]) / 2, vx = (s[0] - p[0] + z[0] - q[0]) / 2, vy = (s[1] - p[1] + z[1] - q[1]) / 2;
        if (Math.hypot(ux, uy) > 400) continue; // a cavallo del cambio di data
        const ox = (p[0] + q[0] + s[0] + z[0]) / 4 - (ux + vx) / 2, oy = (p[1] + q[1] + s[1] + z[1]) / 4 - (uy + vy) / 2, eu = 1.2 * pp / Math.max(1e-9, Math.hypot(ux, uy)), ev = 1.2 * pp / Math.max(1e-9, Math.hypot(vx, vy));
        x.setTransform(T); x.transform(ux, uy, vx, vy, ox, oy);
        const sx = ((lo - f.lon) / f.w) * W, sy = ((f.lat - la) / f.h) * H, sw = (dl / f.w) * W, sh = (dp / f.h) * H;
        x.drawImage(f.im, sx, sy, sw, sh, -eu, -ev, 1 + 2 * eu, 1 + 2 * ev);
      }
    }
  });
  x.restore();
}
