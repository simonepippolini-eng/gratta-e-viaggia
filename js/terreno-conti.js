// I conti pesanti del terreno in 3D: scaricare le quote, raccordarle, trovare ombre e direzioni. Girano in un lavorante a parte, così mentre si guarda una scena si prepara la prossima senza scatti.
// Dove il lavorante non c'è, lo stesso codice gira nella pagina. Qui dentro niente schermo: solo numeri.
const limita = (v, a, b) => Math.min(b, Math.max(a, v)), tela = (n) => { if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(n, n); const c = document.createElement('canvas'); c.width = c.height = n; return c; };
const TERRENO = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium', tenuti = new Map();
export const MB = 256; // quanti quadretti per lato ha il terreno lontano
// Un riquadro di quote di Mapterhorn: 512 punti per lato. null se lì non c'è
const FINI = 'https://tiles.mapterhorn.com/';
async function quoteFini(x, y, z) {
  const q = await fetch(`${FINI}${z}/${x}/${y}.webp`, { signal: AbortSignal.timeout ? AbortSignal.timeout(12000) : undefined }); if (q.status === 404) return null; if (!q.ok) throw new Error('quote');
  const im = await createImageBitmap(await q.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = tela(512), t = c.getContext('2d', { willReadFrequently: true }); t.drawImage(im, 0, 0, 512, 512); im.close(); const d = t.getImageData(0, 0, 512, 512).data, o = new Float32Array(262144); for (let i = 0; i < 262144; i++) o[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768; return o;
}
// Dove il rilievo fine finisce si ingrandisce quello di sotto
const ingrandisci = (p, dz, x, y) => { const k = 2 ** dz, s = 512 / k, ox = (x % k) * s, oy = (y % k) * s, o = new Float32Array(262144); for (let j = 0; j < 512; j++) { const v = limita(oy + (j + 0.5) / k - 0.5, 0, 510.99), b = Math.floor(v), fy = v - b; for (let i = 0; i < 512; i++) { const u = limita(ox + (i + 0.5) / k - 0.5, 0, 510.99), a = Math.floor(u), fx = u - a, q = b * 512 + a; o[j * 512 + i] = (p[q] * (1 - fx) + p[q + 1] * fx) * (1 - fy) + (p[q + 512] * (1 - fx) + p[q + 513] * fx) * fy; } } return o; };
// Le quote di sempre (Terrain Tiles), quando quelle fini non rispondono: 256 punti per lato
function riquadro(x, y, z) {
  const ch = `${z}/${x}/${y}`; if (tenuti.has(ch)) return tenuti.get(ch); const p = (async () => { const r = await fetch(`${TERRENO}/${ch}.png`, { signal: AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined }); if (!r.ok) throw new Error('quote'); const im = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), t = tela(256).getContext('2d', { willReadFrequently: true }); t.drawImage(im, 0, 0); im.close(); const d = t.getImageData(0, 0, 256, 256).data, o = new Float32Array(65536); for (let i = 0; i < 65536; i++) o[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768; return o; })();
  p.catch(() => tenuti.delete(ch)); tenuti.set(ch, p); if (tenuti.size > 60) tenuti.delete(tenuti.keys().next().value); return p;
}
export function dalCampo({ L, n, h }, x, y) { const u = limita((x / L + 0.5) * n - 0.5, 0, n - 1.001), v = limita((0.5 - y / L) * n - 0.5, 0, n - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * n + i; return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + n] * (1 - a) + h[k + n + 1] * a) * b; }

class Conti {
  constructor(D) { Object.assign(this, D); }
  dalCampo(c, x, y) { return dalCampo(c, x, y); }
  // Le quote di un quadrato largo L metri, n per lato; la prima riga è a nord. Prima il rilievo fine; se non risponde, quello di sempre
  async campo(L, n, zMax, conta, fatto, via) { try { return await this.campoDa(L, n, zMax, 512, conta, fatto, via); } catch (e) { if (via()) throw e; return this.campoDa(L, n, Math.min(zMax, 14), 256, conta, fatto, via); } }
  async campoDa(L, n, zMax, S, conta, fatto, via) {
    const { u0, v0, K } = this, fine = S === 512; let z = limita(Math.round(Math.log2(K / (S * (L / n)))), 3, zMax); if (fine && z > 12) { const N = 2 ** z; if (!await quoteFini(Math.floor(u0 * N), Math.floor(v0 * N), z)) z = 12; }
    const N = 2 ** z, x0 = Math.floor((u0 - L / 2 / K) * N), x1 = Math.floor((u0 + L / 2 / K) * N), y0 = Math.max(0, Math.floor((v0 - L / 2 / K) * N)), y1 = Math.min(N - 1, Math.floor((v0 + L / 2 / K) * N)), T = new Map(), coda = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) coda.push([x, y]); conta(coda.length); let buoni = 0; const tot = coda.length;
    const leggi = async (x, y) => { if (!fine) return riquadro(x, y, z); const q = await quoteFini(x, y, z); if (q || z <= 12) return q; const p = await quoteFini(x >> (z - 12), y >> (z - 12), 12); return p && ingrandisci(p, z - 12, x, y); };
    const uno = async () => { while (coda.length && !via()) { const [x, y] = coda.shift(); try { const q = await leggi(((x % N) + N) % N, y); if (q) { T.set(x * 1e6 + y, q); buoni++; } } catch (e) { /* un buco si riempie coi vicini */ } fatto(); } }; await Promise.all(Array.from({ length: 8 }, uno)); if (!buoni || (fine && buoni < tot * 0.8)) throw new Error('quote');
    const h = new Float32Array(n * n), px = (i, j) => { const X = Math.floor(i / S), Y = Math.floor(j / S), t = T.get(X * 1e6 + Y); return t ? t[(j - Y * S) * S + (i - X * S)] : NaN; }; let ultimo = 0;
    for (let j = 0; j < n; j++) { const v = (v0 + ((j + 0.5) / n - 0.5) * (L / K)) * N * S - 0.5, jy = Math.floor(v), fy = v - jy; for (let i = 0; i < n; i++) { const u = (u0 + ((i + 0.5) / n - 0.5) * (L / K)) * N * S - 0.5, ix = Math.floor(u), fx = u - ix, a = px(ix, jy), b = px(ix + 1, jy), c = px(ix, jy + 1), d = px(ix + 1, jy + 1); let q = (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy; if (!(q > -500)) q = [a, b, c, d].find((w) => w > -500) ?? ultimo; h[j * n + i] = ultimo = q; } }
    // i modelli hanno un po' di rumore: una passata leggera lo spiana senza mangiare le creste
    const o = new Float32Array(h), w0 = fine ? 0.64 : 0.4, w1 = (1 - w0) * 0.183, w2 = (1 - w0) * 0.067; for (let j = 1; j < n - 1; j++) for (let i = 1, k = j * n + 1; i < n - 1; i++, k++) o[k] = h[k] * w0 + (h[k - 1] + h[k + 1] + h[k - n] + h[k + n]) * w1 + (h[k - n - 1] + h[k - n + 1] + h[k + n - 1] + h[k + n + 1]) * w2; return { L, n, h: o };
  }
  // Ai margini il quadrato fine prende le quote di quello grande, così non si vede il gradino
  bordo() { const { A, B } = this, V = new Float32Array((MB + 1) ** 2), grezzo = (x, y) => { const u = limita((x / B.L + 0.5) * MB, 0, MB - 0.001), v = limita((0.5 - y / B.L) * MB, 0, MB - 0.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * (MB + 1) + i; return (V[k] * (1 - a) + V[k + 1] * a) * (1 - b) + (V[k + MB + 1] * (1 - a) + V[k + MB + 2] * a) * b; }; for (let j = 0; j <= MB; j++) for (let i = 0; i <= MB; i++) V[j * (MB + 1) + i] = this.dalCampo(B, (i / MB - 0.5) * B.L, (0.5 - j / MB) * B.L); const n = A.n, f = Math.round(n * 0.05); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const d = Math.min(i, j, n - 1 - i, n - 1 - j); if (d >= f) continue; const x = ((i + 0.5) / n - 0.5) * A.L, y = (0.5 - (j + 0.5) / n) * A.L, u = d / f, s = u * u * (3 - 2 * u); A.h[j * n + i] = A.h[j * n + i] * s + grezzo(x, y) * (1 - s); } }
  // Fino a che altezza l'aria è in ombra, posto per posto: la cresta più alta verso il sole, abbassata di quanto scende il raggio per strada
  aria() {
    const { S, A, B } = this, q = 320, pia = Math.hypot(S[0], S[1]), tg = S[2] / pia, sx = S[0] / pia, sy = S[1] / pia, giu = (c, altro) => { const d = c.L / q, o = new Float32Array(q * q), h = new Float32Array(q * q); for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) h[j * q + i] = this.dalCampo(c, ((i + 0.5) / q - 0.5) * c.L, (0.5 - (j + 0.5) / q) * c.L);
      const max = this.salto * this.tira * 1.6 + 200; for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) { let m = h[j * q + i] - 30; for (let s = 1; s < q; s = s * 1.05 + 0.5) { const x = i + sx * s, y = j - sy * s; if (x < 0 || y < 0 || x >= q - 1 || y >= q - 1 || tg * s * d > max * 2) break; const a = Math.floor(x), b = Math.floor(y), fx = x - a, fy = y - b, k = b * q + a, z = (h[k] * (1 - fx) + h[k + 1] * fx) * (1 - fy) + (h[k + q] * (1 - fx) + h[k + q + 1] * fx) * fy - tg * s * d; if (z > m) m = z; } if (altro) m = Math.max(m, altro(((i + 0.5) / q - 0.5) * c.L, (0.5 - (j + 0.5) / q) * c.L)); o[j * q + i] = m; } return o; };
    const b = giu(B), a = giu(A, (x, y) => this.dalCampo({ L: B.L, n: q, h: b }, x, y)); return [a, b];
  }
  // Un pezzo di terreno: griglia, direzioni, ombre e foto. dentro: metà lato del buco in mezzo
  lembo(c, m) {
    const { S } = this, { L, n, h } = c, d = L / n, v = new Float32Array((m + 1) ** 2 * 3 + (m + 1) * 4 * 3), ix = new Uint32Array(m * m * 6 + m * 4 * 6); let k = 0, w = 0; for (let j = 0; j <= m; j++) for (let i = 0; i <= m; i++) { const x = (i / m - 0.5) * L, y = (0.5 - j / m) * L; v[k++] = x; v[k++] = y; v[k++] = this.dalCampo(c, x, y); }
    for (let col = 0; col < m; col += 12) for (let j = 0; j < m; j++) for (let i = col; i < Math.min(m, col + 12); i++) { const a = j * (m + 1) + i, z = (i + j) & 1; ix[w++] = a; ix[w++] = a + m + 1; ix[w++] = z ? a + 1 : a + m + 2; ix[w++] = z ? a + 1 : a; ix[w++] = z ? a + m + 1 : a + m + 2; ix[w++] = z ? a + m + 2 : a + 1; }
    // la gonna: chiude le fessure fra i due terreni
    const giu = L / 40; [(i) => i, (i) => m * (m + 1) + i, (i) => i * (m + 1), (i) => i * (m + 1) + m].forEach((f) => { const base = k / 3; for (let i = 0; i <= m; i++) { const a = f(i) * 3; v[k++] = v[a]; v[k++] = v[a + 1]; v[k++] = v[a + 2] - giu; if (i < m) { ix.set([f(i), base + i, f(i + 1), f(i + 1), base + i, base + i + 1], w); w += 6; } } });
    // ombre delle creste: da ogni punto si cammina verso il sole; quanto si è infossati, dalla quota media attorno
    const q = n >= 1000 ? 640 : 384, om = new Float32Array(q * q), dq = L / q, pia = Math.hypot(S[0], S[1]), tg = S[2] / pia, sx = S[0] / pia, sy = S[1] / pia, max = this.salto * this.tira * 1.4 + 50, hq = new Float32Array(q * q); for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) hq[j * q + i] = h[Math.min(n - 1, Math.floor(((j + 0.5) / q) * n)) * n + Math.min(n - 1, Math.floor(((i + 0.5) / q) * n))]; const H = (i, j) => hq[j * q + i];
    for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) { const z = hq[j * q + i]; let buio = 0; for (let s = 1.5; s < 150; s = s * 1.11 + 0.4) { const a = Math.round(i + sx * s), b = Math.round(j - sy * s); if (a < 0 || b < 0 || a >= q || b >= q) break; const su = tg * s * dq; if (su > max) break; const sopra = (hq[b * q + a] - z - su) / (s * dq * 0.05 + 3); if (sopra > buio) buio = sopra; if (buio >= 1) break; } om[j * q + i] = 1 - Math.min(1, Math.max(0, buio)); }
    const media = (r) => { const t = new Float32Array(q * q), o = new Float32Array(q * q); for (let j = 0; j < q; j++) { let s = 0; for (let i = -r; i < q; i++) { s += H(Math.min(q - 1, i + r), j); if (i - r - 1 >= -r) s -= H(Math.max(0, i - r - 1), j); if (i >= 0) t[j * q + i] = s / Math.min(2 * r + 1, i + r + 1 + r); } } for (let i = 0; i < q; i++) for (let j = 0; j < q; j++) { let s = 0, z = 0; for (let b = -r; b <= r; b += Math.max(1, r >> 1)) { const y = j + b; if (y < 0 || y >= q) continue; s += t[y * q + i]; z++; } o[j * q + i] = s / z; } return o; }, r = Math.max(2, Math.round(Math.max(180, L / 60) / dq)), me = media(r), W = r * dq * 0.55;
    const tn = new Uint8Array(n * n * 4), cam = (a, i, j) => { const u = limita(((i + 0.5) / n) * q - 0.5, 0, q - 1.001), z = limita(((j + 0.5) / n) * q - 0.5, 0, q - 1.001), x = Math.floor(u), y = Math.floor(z), fx = u - x, fy = z - y, p = y * q + x; return (a[p] * (1 - fx) + a[p + 1] * fx) * (1 - fy) + (a[p + q] * (1 - fx) + a[p + q + 1] * fx) * fy; };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * n, e = h[a + Math.min(n - 1, i + 1)] - h[a + Math.max(0, i - 1)], s = h[Math.max(0, j - 1) * n + i] - h[Math.min(n - 1, j + 1) * n + i], N = 1 / Math.hypot(e, s, 2 * d), p = (a + i) * 4; tn[p] = (0.5 - e * N * 0.5) * 255; tn[p + 1] = (0.5 - s * N * 0.5) * 255; tn[p + 2] = cam(om, i, j) * 255; tn[p + 3] = limita(1 - Math.max(0, (cam(me, i, j) - h[a + i]) / W) * 0.75, 0.38, 1) * 255; }
    // per la luce nell'aria basta una griglia quattro volte più larga
    const m4 = m / 4, i4 = new Uint32Array(m4 * m4 * 6); w = 0; for (let j = 0; j < m; j += 4) for (let i = 0; i < m; i += 4) { const a = j * (m + 1) + i, b = a + 4 * (m + 1); i4.set([a, b, a + 4, a + 4, b, b + 4], w); w += 6; } return { v, ix, i4, tn };
  }
}
// D: { u0, v0, K, L1, L2, ampia, tira, S, mA }. Torna i due campi di quote, i due pezzi di terreno e le due figure dell'ombra
export async function terreno(D, conta = () => {}, fatto = () => {}, via = () => false) {
  const c = new Conti(D), [A, B] = await Promise.all([c.campo(D.L1, 1024, 15, conta, fatto, via), c.campo(D.L2, 384, 12, conta, fatto, via)]); if (via()) return null; if (D.ampia) for (const q of [A, B]) for (let i = 0; i < q.h.length; i++) if (q.h[i] < 0) q.h[i] = 0; // certe quote contano anche il fondo del mare
  // il minimo e il massimo della zona dicono quanto «tirare su» le altezze: in montagna quasi niente, in pianura un po' di più, o non si vede nulla
  let a = 1e9, b = -1e9; for (let i = 0; i < A.h.length; i += 7) { a = Math.min(a, A.h[i]); b = Math.max(b, A.h[i]); } c.z0 = a; c.salto = b - a; c.tira = D.tira || limita(1.12 + (420 - (b - a)) / 520, 1.12, 1.8); for (const q of [A, B]) for (let i = 0; i < q.h.length; i++) q.h[i] = (q.h[i] - a) * c.tira;
  c.A = A; c.B = B; c.bordo(); const buio = c.aria(), lontano = c.lembo(B, MB), vicino = c.lembo(A, D.mA); return { A, B, z0: c.z0, salto: c.salto, tira: c.tira, buio, lontano, vicino };
}
// ---------- Il lavorante ----------
if (typeof document === 'undefined' && typeof self !== 'undefined') {
  const basta = new Set(); self.onmessage = async ({ data: { id, D, fermo } }) => {
    if (fermo) { basta.add(id); return; } try { const r = await terreno(D, (n) => self.postMessage({ id, conta: n }), () => self.postMessage({ id, fatto: 1 }), () => basta.has(id)); if (!r) self.postMessage({ id, r: null }); else self.postMessage({ id, r }, [r.A.h, r.B.h, ...r.buio, ...Object.values(r.lontano), ...Object.values(r.vicino)].map((x) => x.buffer)); } catch (e) { self.postMessage({ id, e: String((e && e.message) || e) }); } basta.delete(id);
  };
}
