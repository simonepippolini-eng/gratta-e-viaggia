// La Terra vera in tre dimensioni per i film degli spostamenti: dal globo intero fino alla provincia, senza stacchi.
// Da lontano vale la foto di base (NASA Blue Marble); da vicino i riquadri di Sentinel-2 cloudless 2016 (EOX, CC BY 4.0).
import { limita } from './base.js';

const RAD = Math.PI / 180, N = 8, ZMAX = 14;
export const RIQUADRI = 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/';
export const vett = (lon, lat) => { const c = Math.cos(lat * RAD); return [c * Math.cos(lon * RAD), c * Math.sin(lon * RAD), Math.sin(lat * RAD)]; };
export const gradi = (v) => [Math.atan2(v[1], v[0]) / RAD, Math.asin(limita(v[2] / Math.hypot(...v), -1, 1)) / RAD];
const punto3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const TY = Math.tan(20 * RAD); // metà del campo visivo in altezza
// Quanto sta in alto la camera (in raggi terrestri) per vedere «km» in larghezza
export const altezzaPer = (km, W, H) => km / 6371 / (2 * TY * (W / H));

export class Camera {
  constructor(W, H) { this.W = W; this.H = H; this.tx = (TY * W) / H; }
  // p: punto guardato (vettore), h: distanza in raggi terrestri, inc: inclinazione in radianti, gira: verso dove si guarda (0 = nord in alto)
  metti(p, h, inc, gira = 0) {
    const m = Math.hypot(...p), P = p.map((v) => v / m), [lon] = gradi(P), E0 = [-Math.sin(lon * RAD), Math.cos(lon * RAD), 0], n0 = [P[1] * E0[2] - P[2] * E0[1], P[2] * E0[0] - P[0] * E0[2], P[0] * E0[1] - P[1] * E0[0]], cg = Math.cos(gira), sg = Math.sin(gira), E = E0.map((v, i) => v * cg - n0[i] * sg), n = n0.map((v, i) => v * cg + E0[i] * sg), c = Math.cos(inc), s = Math.sin(inc);
    this.P = P; this.h = h; this.E = E; this.C = P.map((v, i) => v * (1 + h * c) - n[i] * h * s); this.F = P.map((v, i) => -v * c + n[i] * s); this.U = P.map((v, i) => n[i] * c + v * s); this.R = Math.hypot(...this.C);
    // quanto mondo si vede attorno al punto guardato
    let a = 0; const oriz = Math.acos(Math.min(1, 1 / this.R));
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1]]) { const d = this.F.map((v, i) => v + E[i] * x * this.tx + this.U[i] * y * TY), l = Math.hypot(...d), u = d.map((v) => v / l), b = punto3(this.C, u), q = b * b - (this.R * this.R - 1); if (q < 0) { a = oriz + 0.05; break; } const t = -b - Math.sqrt(q); a = Math.max(a, Math.acos(limita(punto3(P, this.C.map((v, i) => v + u[i] * t)), -1, 1))); }
    this.vista = Math.min(a, oriz + 0.05) + 0.01; return this;
  }
  // sullo schermo: [x, y, si vede]
  su(q, alto = 0) {
    const r = 1 + alto, d0 = q[0] * r - this.C[0], d1 = q[1] * r - this.C[1], d2 = q[2] * r - this.C[2], z = d0 * this.F[0] + d1 * this.F[1] + d2 * this.F[2];
    if (z <= 1e-6) return [0, 0, false];
    let ok = r * punto3(q, this.C) >= 1; if (!ok && alto > 0) { const dd = d0 * d0 + d1 * d1 + d2 * d2, t = -(this.C[0] * d0 + this.C[1] * d1 + this.C[2] * d2) / dd; ok = Math.hypot(this.C[0] + d0 * t, this.C[1] + d1 * t, this.C[2] + d2 * t) > 1; }
    return [this.W / 2 * (1 + (d0 * this.E[0] + d1 * this.E[1] + d2 * this.E[2]) / z / this.tx), this.H / 2 * (1 - (d0 * this.U[0] + d1 * this.U[1] + d2 * this.U[2]) / z / TY), ok];
  }
  // il disco della Terra sullo schermo, quando si vede tutto: [x, y, raggio]
  disco() { const d = this.C.map((v) => -v), z = punto3(d, this.F); if (z <= 0) return null; return [this.W / 2, this.H / 2 * (1 - punto3(d, this.U) / z / TY), (this.H / 2 / TY) / Math.sqrt(this.R * this.R - 1)]; }
}

// ---------- Riquadri ----------
const VERT = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec2 t; layout(location=2) in vec2 b; uniform vec3 uT; out vec2 vT, vB;
void main() { gl_Position = vec4(p.xy, 0.0, p.z); vT = uT.xy + t * uT.z; vB = b; }`;
const FRAG = `#version 300 es
precision highp float; in vec2 vT, vB; uniform sampler2D tR, tB; uniform float uA; out vec4 col;
void main() {
  vec3 b = texture(tB, vB).rgb; float mb = smoothstep(0.02, 0.12, b.b - max(b.r, b.g)); b = mix(b * 0.8, b * vec3(0.42, 0.44, 0.48), mb);
  vec3 o = b;
  if (uA > 0.0) {
    vec3 r = texture(tR, vT).rgb; float mr = smoothstep(0.02, 0.09, r.b - max(r.r, r.g));
    vec3 g = pow(r, vec3(0.92)) * 1.12; float l = dot(g, vec3(0.3, 0.55, 0.15)); g = l + (g - l) * 1.22;
    g = mix(g, b, mr * mb); // al largo i riquadri hanno una tinta unita: lì si vede il fondale della foto di base
    o = mix(b, g, uA);
  }
  col = vec4(o, 1.0);
}`;
const mercLat = (y) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) / RAD;
export class Terra {
  constructor(W, H) {
    this.W = W; this.H = H; this.canvas = document.createElement('canvas'); this.canvas.width = W; this.canvas.height = H;
    const g = this.g = this.canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: true }); if (!g) throw new Error('webgl');
    const sh = (t, s) => { const q = g.createShader(t); g.shaderSource(q, s); g.compileShader(q); if (!g.getShaderParameter(q, g.COMPILE_STATUS)) throw new Error('shader ' + g.getShaderInfoLog(q)); return q; }, p = g.createProgram();
    g.attachShader(p, sh(g.VERTEX_SHADER, VERT)); g.attachShader(p, sh(g.FRAGMENT_SHADER, FRAG)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error('programma');
    this.p = p; this.u = Object.fromEntries(['uT', 'uA', 'tR', 'tB'].map((n) => [n, g.getUniformLocation(p, n)])); g.bindVertexArray(g.createVertexArray());
    this.buf = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, this.buf); [[0, 3, 0], [1, 2, 12], [2, 2, 20]].forEach(([i, n, o]) => { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, g.FLOAT, false, 28, o); });
    const ix = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; ix.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); } this.nIx = ix.length;
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); this.maxT = 700; const tutti = new Uint16Array(ix); g.bufferData(g.ELEMENT_ARRAY_BUFFER, tutti, g.STATIC_DRAW);
    this.nodi = new Map(); this.img = new Map(); this.tex = new Map(); this.guasti = 0; this.base = null; this.chiuso = false;
  }
  async prepara() { const i = new Image(); i.src = 'arte/terra.webp'; await i.decode(); const g = this.g, max = Math.min(4096, g.getParameter(g.MAX_TEXTURE_SIZE)); let s = i; if (i.width > max) { s = document.createElement('canvas'); s.width = max; s.height = max / 2; s.getContext('2d').drawImage(i, 0, 0, max, max / 2); } this.base = this.carica(s, true); return this; }
  carica(im, gira = false) { const g = this.g, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, gira ? g.REPEAT : g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); return t; }
  nodo(z, x, y) {
    const ch = `${z}/${y}/${x}`; let q = this.nodi.get(ch); if (q) return q;
    const n = 2 ** z, v = new Float64Array((N + 1) ** 2 * 3), b = new Float32Array((N + 1) ** 2 * 2); let k = 0;
    for (let j = 0; j <= N; j++) { let la = mercLat((y + j / N) / n); if (y === 0 && j === 0) la = 90; if (y === n - 1 && j === N) la = -90; /* i poli: l'ultima fila si allunga */ for (let i = 0; i <= N; i++) { const lo = ((x + i / N) / n) * 360 - 180, w = vett(lo, la); v.set(w, k * 3); b[k * 2] = lo / 360 + 0.5; b[k * 2 + 1] = 0.5 - la / 180; k++; } }
    const c = vett(((x + 0.5) / n) * 360 - 180, mercLat((y + 0.5) / n)); let r = 0; for (let i = 0; i < v.length; i += 3) r = Math.max(r, Math.acos(limita(v[i] * c[0] + v[i + 1] * c[1] + v[i + 2] * c[2], -1, 1)));
    q = { ch, z, x, y, v, b, c, r, largo: (2 * Math.PI / n) * Math.max(0.08, Math.hypot(c[0], c[1])) }; this.nodi.set(ch, q); return q;
  }
  // i riquadri che servono a questa veduta
  scegli(cam) {
    const o = [], per = this.H / 2 / TY, giu = (z, x, y) => {
      const q = this.nodo(z, x, y), d = Math.acos(limita(punto3(q.c, cam.P), -1, 1)); if (d > q.r + cam.vista) return;
      const dist = Math.max(cam.h * 0.75, Math.hypot(q.c[0] - cam.C[0], q.c[1] - cam.C[1], q.c[2] - cam.C[2]) - q.r);
      if (z < 3 || (z < ZMAX && (q.largo / dist) * per > 600 * (cam.grezzo || 1))) { for (let i = 0; i < 4; i++) giu(z + 1, x * 2 + (i & 1), y * 2 + (i >> 1)); return; }
      if (z > 4) { let a = 9, b = -9, c = 9, e = -9; for (const i of [0, N, (N + 1) * N, (N + 1) ** 2 - 1, ((N + 1) ** 2 - 1) / 2]) { const s = cam.su([q.v[i * 3], q.v[i * 3 + 1], q.v[i * 3 + 2]]); if (!s[0] && !s[1]) { a = c = -9; b = e = 9; break; } const X = s[0] / this.W, Y = s[1] / this.H; a = Math.min(a, X); b = Math.max(b, X); c = Math.min(c, Y); e = Math.max(e, Y); } if (a > 1.02 || b < -0.02 || c > 1.02 || e < -0.02) return; }
      o.push(q);
    };
    giu(0, 0, 0); return o;
  }
  chiedi(q) {
    let i = this.img.get(q.ch); if (i) return i; if (this.guasti > 12 || q.z < 4) return null;
    i = { ok: false }; this.img.set(q.ch, i); const im = new Image(); im.crossOrigin = 'anonymous'; im.decoding = 'async';
    i.fatto = new Promise((ok) => { im.onload = () => { i.ok = true; i.im = im; this.guasti = 0; ok(true); }; im.onerror = () => { this.guasti++; i.no = true; ok(false); }; }); im.src = `${RIQUADRI}${q.ch}.jpg`; return i;
  }
  // aspetta i riquadri di una serie di vedute, pochi alla volta. passo(0..1)
  async scarica(vedute, passo = () => {}, via = () => false) {
    const l = new Map(); vedute.forEach((c) => this.scegli(c).forEach((q) => { if (q.z >= 4) l.set(q.ch, q); })); const coda = [...l.values()], tot = coda.length || 1; let n = 0;
    const uno = async () => { while (coda.length && !via() && !this.chiuso) { const i = this.chiedi(coda.shift()); if (i) await i.fatto; passo(++n / tot); } }; await Promise.all(Array.from({ length: 12 }, uno)); return tot;
  }
  texDi(q) {
    // il riquadro stesso o, mentre arriva, il pezzo giusto di uno più grande
    let { z, x, y } = q, s = 1, ox = 0, oy = 0; this.chiedi(q);
    for (; z >= 4; z--) { const ch = `${z}/${y}/${x}`, i = this.img.get(ch); if (i && i.ok) { let t = this.tex.get(ch); if (t) { this.tex.delete(ch); } else t = this.carica(i.im); this.tex.set(ch, t); return [t, ox, oy, s]; } ox = (ox + (x & 1)) / 2; oy = (oy + (y & 1)) / 2; s /= 2; x >>= 1; y >>= 1; } return null;
  }
  disegna(cam) {
    const { g, u } = this, l = this.scegli(cam), nv = (N + 1) ** 2, d = new Float32Array(l.length * nv * 7), { C, E, U, F, tx } = cam; let k = 0;
    l.forEach((q) => { for (let i = 0; i < nv; i++) { const a = q.v[i * 3] - C[0], b = q.v[i * 3 + 1] - C[1], c = q.v[i * 3 + 2] - C[2]; d[k++] = (a * E[0] + b * E[1] + c * E[2]) / tx; d[k++] = (a * U[0] + b * U[1] + c * U[2]) / TY; d[k++] = a * F[0] + b * F[1] + c * F[2]; d[k++] = (i % (N + 1)) / N; d[k++] = Math.floor(i / (N + 1)) / N; d[k++] = q.b[i * 2]; d[k++] = q.b[i * 2 + 1]; } });
    g.viewport(0, 0, this.W, this.H); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.useProgram(this.p); g.enable(g.CULL_FACE); g.bindBuffer(g.ARRAY_BUFFER, this.buf); g.bufferData(g.ARRAY_BUFFER, d, g.DYNAMIC_DRAW);
    g.uniform1i(u.tR, 0); g.uniform1i(u.tB, 1); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, this.base); g.activeTexture(g.TEXTURE0);
    const al = limita(1.25 - cam.h / 1.1, 0, 1);
    l.forEach((q, i) => { const t = al > 0 ? this.texDi(q) : null; g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t ? t[0] : this.base); g.uniform1f(u.uA, t ? al : 0); g.uniform3f(u.uT, t ? t[1] : 0, t ? t[2] : 0, t ? t[3] : 1); const o = i * nv * 28; g.vertexAttribPointer(0, 3, g.FLOAT, false, 28, o); g.vertexAttribPointer(1, 2, g.FLOAT, false, 28, o + 12); g.vertexAttribPointer(2, 2, g.FLOAT, false, 28, o + 20); g.drawElements(g.TRIANGLES, this.nIx, g.UNSIGNED_SHORT, 0); });
    for (const [ch, t] of this.tex) { if (this.tex.size <= 200) break; g.deleteTexture(t); this.tex.delete(ch); } // le foto restano compresse, sulla scheda grafica solo le ultime
    return this.canvas;
  }
  chiudi() { this.chiuso = true; const e = this.g.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); this.img.clear(); this.nodi.clear(); this.tex.clear(); }
}
