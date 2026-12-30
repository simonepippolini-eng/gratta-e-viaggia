// I mezzi del film, in tre dimensioni e fatti tutti di codice: aereo, trenino a vapore, auto, bus, nave, bici e chi va a piedi.
// Ogni modello guarda verso +x, ha la sinistra su +y e il cielo su +z. Si disegnano su una tela piccola, da posare sopra la mappa.
const LATO = 1240;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const BIANCO = '#f6f7f9', BLU = '#1f5fd0', ORO = '#e8bd5c', SCURO = '#20252e', VETRO = '#26415f', ROSSO = '#d8402f', GRIGIO = '#aeb6c2';

// ---------- Pezzi ----------
class Pezzo {
  constructor(perno = [0, 0, 0], moto = null) { this.d = []; this.perno = perno; this.moto = moto; } // moto(t, giri): { asse, angolo } attorno al perno
  tri(a, b, c, col) { for (const p of [a, b, c]) this.d.push(...p, ...col); return this; }
  quad(a, b, c, d, col) { return this.tri(a, b, c, col).tri(a, c, d, col); }
  // scatola: centro, misure, colore; stretto: quanto si restringe in alto [x, y]
  box([x, y, z], [a, b, c], h, [sx, sy] = [1, 1], avanti = 0) {
    const col = rgb(h), v = []; for (const k of [-1, 1]) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) v.push([x + (i * a) / 2 * (k > 0 ? sx : 1) + (k > 0 ? avanti : 0), y + (j * b) / 2 * (k > 0 ? sy : 1), z + (k * c) / 2]);
    this.quad(v[4], v[5], v[6], v[7], col).quad(v[3], v[2], v[1], v[0], col); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(v[i], v[j], v[4 + j], v[4 + i], col); } return this;
  }
  // solido tornito: profilo [[lungo, raggio]…] attorno a un asse (x, y o z)
  tornito([x, y, z], profilo, h, asse = 'x', n = 14, schiaccia = 1) {
    const col = rgb(h), p = (l, r, i) => { const a = (i / n) * Math.PI * 2, u = Math.cos(a) * r, w = Math.sin(a) * r * schiaccia; return asse === 'x' ? [x + l, y + u, z + w] : asse === 'y' ? [x + u, y + l, z + w] : [x + u, y + w, z + l]; };
    for (let k = 1; k < profilo.length; k++) for (let i = 0; i < n; i++) { const [l0, r0] = profilo[k - 1], [l1, r1] = profilo[k]; this.quad(p(l0, r0, i), p(l1, r1, i), p(l1, r1, i + 1), p(l0, r0, i + 1), col); } return this;
  }
  cilindro(c, r, l, h, asse = 'x', n = 14) { return this.tornito(c, [[-l / 2, 0], [-l / 2, r], [l / 2, r], [l / 2, 0]], h, asse, n); }
  // lastra: contorno in due dimensioni, spessore, su che piano sta ('xy' ala, 'xz' deriva)
  lastra(punti, da, a, h, piano = 'xy') {
    const col = rgb(h), p = ([u, v], s) => (piano === 'xy' ? [u, v, s] : [u, s, v]); for (let i = 1; i < punti.length - 1; i++) { this.tri(p(punti[0], a), p(punti[i], a), p(punti[i + 1], a), col); this.tri(p(punti[0], da), p(punti[i + 1], da), p(punti[i], da), col); }
    punti.forEach((q, i) => { const r = punti[(i + 1) % punti.length]; this.quad(p(q, da), p(r, da), p(r, a), p(q, a), col); }); return this;
  }
}
const ruota = (x, y, r, l = 0.12, cerchio = GRIGIO) => new Pezzo([x, y, r], (t, g) => ({ asse: 1, angolo: g / r })).cilindro([0, 0, 0], r, l, SCURO, 'y', 16).cilindro([0, 0, 0], r * 0.55, l * 1.12, cerchio, 'y', 6).box([0, 0, 0], [r * 1.5, l * 1.16, r * 0.22], cerchio);

const MODELLI = {
  aereo() {
    const c = new Pezzo(), z = 0.22;
    c.tornito([0, 0, z], [[-1.02, 0], [-0.98, 0.035], [-0.7, 0.085], [-0.42, 0.125], [0.6, 0.125], [0.8, 0.105], [0.93, 0.065], [1, 0]], BIANCO, 'x', 18);
    for (const s of [-1, 1]) {
      c.lastra([[0.3, s * 0.08], [-0.02, s * 0.08], [-0.42, s * 1], [-0.27, s * 1.02]], z - 0.07, z - 0.035, '#e3e8ef'); c.lastra([[-0.3, s * 0.92], [-0.24, s * 1.03], [-0.42, s * 1.03], [-0.42, s * 0.92]], z - 0.05, z + 0.09, BLU);
      c.lastra([[-0.72, s * 0.05], [-0.93, s * 0.05], [-1.07, s * 0.4], [-0.98, s * 0.41]], z + 0.03, z + 0.055, '#e3e8ef');
      c.tornito([0.13, s * 0.36, z - 0.13], [[-0.17, 0.035], [-0.1, 0.06], [0.1, 0.07], [0.12, 0.055], [0.06, 0]], BLU, 'x', 12);
      for (let i = 0; i < 11; i++) c.box([0.55 - i * 0.095, s * 0.119, z + 0.035], [0.042, 0.02, 0.042], VETRO);
      c.box([-0.05, s * 0.116, z - 0.022], [1.2, 0.018, 0.02], ORO);
    }
    c.lastra([[-0.66, z + 0.08], [-0.92, z + 0.44], [-1.05, z + 0.44], [-0.97, z + 0.06]], -0.018, 0.018, BLU, 'xz'); c.lastra([[-0.86, z + 0.36], [-0.92, z + 0.44], [-1.05, z + 0.44], [-1.03, z + 0.36]], -0.022, 0.022, ORO, 'xz');
    c.box([0.83, 0, z + 0.062], [0.1, 0.13, 0.05], VETRO, [0.5, 0.75], -0.02); return [c];
  },
  treno() { // la locomotiva a vapore
    const c = new Pezzo(); c.box([0, 0, 0.3], [1.86, 0.5, 0.12], SCURO); c.cilindro([0.22, 0, 0.62], 0.27, 1.2, '#1d6b4c', 'x', 18); c.cilindro([0.84, 0, 0.62], 0.285, 0.1, SCURO, 'x', 18); c.tornito([0.89, 0, 0.62], [[0, 0.16], [0.05, 0.12], [0.06, 0]], ORO, 'x', 14);
    for (const x of [-0.1, 0.25, 0.58]) c.cilindro([x, 0, 0.62], 0.28, 0.035, ORO, 'x', 18); c.tornito([0.62, 0, 0.84], [[0, 0.085], [0.24, 0.08], [0.26, 0.13], [0.36, 0.15], [0.36, 0]], SCURO, 'z', 14); c.tornito([0.18, 0, 0.84], [[0, 0.13], [0.1, 0.12], [0.17, 0.06], [0.18, 0]], ORO, 'z', 14);
    c.box([-0.62, 0, 0.72], [0.56, 0.6, 0.74], ROSSO); c.box([-0.62, 0, 1.13], [0.72, 0.74, 0.07], SCURO, [0.9, 0.8]); for (const s of [-1, 1]) c.box([-0.6, s * 0.3, 0.86], [0.3, 0.03, 0.24], '#ffe7a3'); c.box([-0.34, 0, 0.92], [0.03, 0.4, 0.16], '#ffe7a3');
    c.box([1, 0, 0.2], [0.24, 0.56, 0.24], ROSSO, [0.35, 0.9], -0.08); c.cilindro([0.93, 0, 0.98], 0.07, 0.1, '#fff2b8', 'x', 10); const p = [c];
    for (const s of [-1, 1]) { for (const x of [-0.6, -0.12, 0.36]) p.push(ruota(x, s * 0.27, 0.22, 0.07, ROSSO)); p.push(ruota(0.78, s * 0.27, 0.14, 0.07, ROSSO)); p.push(new Pezzo([-0.12, s * 0.33, 0.22], (t, g) => ({ sposta: [Math.cos(g / 0.22) * 0.1, 0, -Math.sin(g / 0.22) * 0.1] })).box([0, 0, 0], [1.02, 0.03, 0.05], GRIGIO)); } return p;
  },
  vagone() {
    const c = new Pezzo(); c.box([0, 0, 0.27], [1.76, 0.5, 0.1], SCURO); c.box([0, 0, 0.5], [1.72, 0.58, 0.38], BLU); c.box([0, 0, 0.82], [1.72, 0.58, 0.28], '#f4e6c6'); c.box([0, 0, 1], [1.8, 0.64, 0.1], SCURO, [0.96, 0.6]); for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) c.box([-0.64 + i * 0.32, s * 0.29, 0.82], [0.2, 0.025, 0.17], VETRO); c.box([0, s * 0.292, 0.665], [1.72, 0.02, 0.035], ORO); } c.box([0.93, 0, 0.27], [0.2, 0.08, 0.05], SCURO);
    const p = [c]; for (const s of [-1, 1]) for (const x of [-0.62, -0.32, 0.32, 0.62]) p.push(ruota(x, s * 0.26, 0.14, 0.06)); return p;
  },
  auto() {
    const c = new Pezzo(); c.box([0, 0, 0.37], [1.86, 0.84, 0.3], ROSSO, [0.97, 0.94]); c.box([0, 0, 0.24], [1.9, 0.86, 0.08], SCURO); c.box([-0.12, 0, 0.68], [1.12, 0.78, 0.34], VETRO, [0.68, 0.82], -0.03); c.box([-0.15, 0, 0.865], [0.76, 0.63, 0.045], ROSSO); for (const s of [-1, 1]) { c.box([-0.13, s * 0.36, 0.69], [0.07, 0.07, 0.34], ROSSO); c.box([0.92, s * 0.29, 0.42], [0.05, 0.18, 0.1], '#fff4c4'); c.box([-0.92, s * 0.3, 0.42], [0.05, 0.16, 0.09], '#ff8a75'); c.box([0.3, s * 0.45, 0.56], [0.1, 0.1, 0.07], ROSSO); }
    c.box([0.94, 0, 0.3], [0.05, 0.4, 0.07], GRIGIO); const p = [c]; for (const s of [-1, 1]) for (const x of [-0.56, 0.58]) p.push(ruota(x, s * 0.41, 0.2, 0.15)); return p;
  },
  bus() {
    const c = new Pezzo(); c.box([0, 0, 0.42], [2.1, 0.7, 0.4], ORO); c.box([0, 0, 0.8], [2.1, 0.7, 0.36], VETRO, [0.98, 0.94]); c.box([0, 0, 1.02], [2.06, 0.66, 0.1], BIANCO, [0.97, 0.9]); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) c.box([-1 + i * 0.4, s * 0.35, 0.8], [0.05, 0.03, 0.36], BIANCO); c.box([-0.3, 0, 1.11], [0.7, 0.4, 0.08], GRIGIO); for (const s of [-1, 1]) c.box([1.05, s * 0.24, 0.4], [0.03, 0.14, 0.1], '#fff4c4'); const p = [c]; for (const s of [-1, 1]) for (const x of [-0.65, 0.68]) p.push(ruota(x, s * 0.33, 0.2, 0.12)); return p;
  },
  nave() {
    const c = new Pezzo(), hull = (k, z0, z1, h) => c.lastra([[1.15 * k, 0], [0.72 * k, 0.33 * k], [-0.95 * k, 0.33 * k], [-1.02 * k, 0], [-0.95 * k, -0.33 * k], [0.72 * k, -0.33 * k]], z0, z1, h); hull(0.92, 0, 0.12, ROSSO); hull(1, 0.12, 0.34, '#17335f'); hull(1.01, 0.34, 0.38, BIANCO);
    c.box([-0.18, 0, 0.5], [1.3, 0.5, 0.24], BIANCO, [0.97, 0.94]); c.box([-0.22, 0, 0.71], [1.02, 0.42, 0.18], BIANCO, [0.95, 0.92]); c.box([0.12, 0, 0.88], [0.3, 0.5, 0.15], BIANCO); c.box([0.27, 0, 0.9], [0.03, 0.44, 0.07], VETRO); for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { c.box([-0.72 + i * 0.15, s * 0.25, 0.5], [0.075, 0.025, 0.08], VETRO); if (i < 6) c.box([-0.64 + i * 0.15, s * 0.21, 0.71], [0.07, 0.025, 0.06], VETRO); }
    c.tornito([-0.4, 0, 0.78], [[0, 0.13], [0.3, 0.11], [0.3, 0]], ORO, 'z', 12); c.tornito([-0.4, 0, 0.98], [[0, 0.125], [0.11, 0.118], [0.11, 0]], SCURO, 'z', 12); return [c];
  },
  bici() { return [...ciclista()]; },
  piedi() {
    const c = new Pezzo(), passo = (s, k) => (t, g) => ({ asse: 1, angolo: Math.sin(g * 3.1) * s * k }), pelle = '#e6b48c'; c.box([0, 0, 1.02], [0.24, 0.42, 0.56], '#2f7fe0', [0.9, 1.12]); c.box([-0.23, 0, 1.08], [0.24, 0.34, 0.46], ORO, [0.8, 0.85]); c.box([-0.36, 0, 0.98], [0.07, 0.22, 0.2], '#b98a2f'); c.tornito([0.02, 0, 1.52], [[-0.17, 0], [-0.13, 0.11], [0, 0.17], [0.12, 0.12], [0.17, 0]], pelle, 'z', 14); c.tornito([0.02, 0, 1.58], [[0, 0.185], [0.08, 0.16], [0.15, 0]], ROSSO, 'z', 14); c.box([0.18, 0, 1.59], [0.18, 0.24, 0.03], ROSSO);
    const p = [c]; for (const s of [-1, 1]) { p.push(new Pezzo([0, s * 0.11, 0.76], passo(s, 0.62)).box([0, 0, -0.34], [0.17, 0.17, 0.72], '#39424f').box([0.06, 0, -0.71], [0.32, 0.17, 0.1], BIANCO)); p.push(new Pezzo([0, s * 0.28, 1.24], passo(-s, 0.7)).box([0, 0, -0.2], [0.13, 0.13, 0.42], '#2f7fe0').box([0, 0, -0.46], [0.11, 0.11, 0.14], pelle)); } return p;
  },
};
function ciclista() {
  const c = new Pezzo(), tubo = (a, b, r, h) => { const d = [b[0] - a[0], b[2] - a[2]], l = Math.hypot(...d), n = [-d[1] / l * r, d[0] / l * r]; c.lastra([[a[0] + n[0], a[2] + n[1]], [b[0] + n[0], b[2] + n[1]], [b[0] - n[0], b[2] - n[1]], [a[0] - n[0], a[2] - n[1]]], a[1] - r, a[1] + r, h, 'xz'); };
  tubo([-0.56, 0, 0.34], [-0.1, 0, 0.34], 0.035, ROSSO); tubo([-0.1, 0, 0.34], [-0.22, 0, 0.86], 0.035, ROSSO); tubo([-0.18, 0, 0.74], [0.42, 0, 0.8], 0.035, ROSSO); tubo([-0.1, 0, 0.34], [0.42, 0, 0.72], 0.035, ROSSO); tubo([0.6, 0, 0.34], [0.38, 0, 0.98], 0.035, SCURO); c.box([-0.23, 0, 0.9], [0.28, 0.16, 0.06], SCURO); c.box([0.4, 0, 0.99], [0.06, 0.5, 0.05], SCURO);
  tubo([-0.2, 0, 0.98], [0.12, 0, 1.46], 0.15, '#2f7fe0'); for (const s of [-1, 1]) tubo([0.1, s * 0.2, 1.38], [0.4, s * 0.2, 1.02], 0.05, '#e6b48c'); c.tornito([0.22, 0, 1.68], [[-0.16, 0], [-0.1, 0.12], [0, 0.16], [0.16, 0]], '#e6b48c', 'z', 12); c.tornito([0.2, 0, 1.72], [[0, 0.19], [0.1, 0.16], [0.17, 0]], ORO, 'z', 12);
  const p = [c]; for (const x of [-0.56, 0.6]) p.push(new Pezzo([x, 0, 0.34], (t, g) => ({ asse: 1, angolo: g / 0.34 })).tornito([0, 0, 0], [[-0.03, 0.3], [-0.03, 0.35], [0.03, 0.35], [0.03, 0.3], [-0.03, 0.3]], SCURO, 'y', 20).box([0, 0, 0], [0.62, 0.02, 0.025], GRIGIO).box([0, 0, 0], [0.025, 0.02, 0.62], GRIGIO));
  for (const s of [-1, 1]) p.push(new Pezzo([-0.16, s * 0.12, 0.96], (t, g) => ({ asse: 1, angolo: -0.45 + Math.sin(g * 2.4 + (s > 0 ? Math.PI : 0)) * 0.42 })).box([0, 0, -0.3], [0.15, 0.13, 0.62], '#39424f').box([0.05, 0, -0.62], [0.26, 0.13, 0.08], BIANCO)); return p;
}
// Quanto è grande ognuno sullo schermo: pixel per unità del modello
export const TAGLIA = { aereo: 150, treno: 70, metro: 62, tram: 62, auto: 84, bus: 82, nave: 104, bici: 92, piedi: 94 };

const VERT = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 c; uniform mat3 uR, uM; uniform vec3 uQ, uD; uniform float uL; out vec3 vP, vC;
void main() { vec3 q = uM * (uR * p + uQ) + uD; vP = q; vC = c; gl_Position = vec4(q.xy / uL, -q.z / 3000.0, 1.0); }`;
const FRAG = `#version 300 es
precision highp float; in vec3 vP, vC; uniform float uO; out vec4 col;
void main() {
  if (uO > 0.5) { col = vec4(0.0, 0.0, 0.0, 1.0); return; }
  vec3 n = normalize(cross(dFdx(vP), dFdy(vP))); if (n.z < 0.0) n = -n;
  vec3 l = normalize(vec3(-0.45, 0.75, 0.62)); float d = max(0.0, dot(n, l)), s = pow(max(0.0, dot(n, normalize(l + vec3(0.0, 0.0, 1.0)))), 40.0);
  col = vec4(vC * (0.5 + 0.62 * d) + s * 0.3, 1.0);
}`;
export class Mezzi {
  constructor() {
    this.canvas = document.createElement('canvas'); this.canvas.width = this.canvas.height = LATO; const g = this.g = this.canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true }); if (!g) throw new Error('webgl');
    const sh = (t, s) => { const q = g.createShader(t); g.shaderSource(q, s); g.compileShader(q); if (!g.getShaderParameter(q, g.COMPILE_STATUS)) throw new Error('shader ' + g.getShaderInfoLog(q)); return q; }, p = this.p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, VERT)); g.attachShader(p, sh(g.FRAGMENT_SHADER, FRAG)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error('programma');
    this.u = Object.fromEntries(['uR', 'uM', 'uQ', 'uD', 'uL', 'uO'].map((n) => [n, g.getUniformLocation(p, n)])); g.enable(g.DEPTH_TEST); this.modelli = new Map();
  }
  modello(n) {
    if (!this.modelli.has(n)) this.modelli.set(n, MODELLI[n]().map((q) => { const g = this.g, v = g.createVertexArray(); g.bindVertexArray(v); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array(q.d), g.STATIC_DRAW); for (const i of [0, 1]) { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, 3, g.FLOAT, false, 24, i * 12); } return { v, n: q.d.length / 6, perno: q.perno, moto: q.moto }; })); return this.modelli.get(n);
  }
  // l: [{ nome, assi: [avanti, sinistra, su] visti dalla camera, x, y (pixel dal centro), k grandezza, giri strada fatta }]
  disegna(l, t, ombra = false) {
    const { g, u } = this; g.viewport(0, 0, LATO, LATO); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.useProgram(this.p); g.uniform1f(u.uL, LATO / 2); g.uniform1f(u.uO, ombra ? 1 : 0);
    l.forEach((q) => { const [a, b, c] = q.assi, k = q.k, s = ombra ? 0 : k; g.uniformMatrix3fv(u.uM, false, [a[0] * k, a[1] * k, a[2] * k, b[0] * k, b[1] * k, b[2] * k, c[0] * s, c[1] * s, c[2] * s]); g.uniform3f(u.uD, q.x, -q.y, 0);
      this.modello(q.nome).forEach((z) => { const m = z.moto ? z.moto(t, q.giri || 0) : {}, w = m.angolo || 0, C = Math.cos(w), S = Math.sin(w), d = m.sposta || [0, 0, 0]; g.uniformMatrix3fv(u.uR, false, [C, 0, -S, 0, 1, 0, S, 0, C]); g.uniform3f(u.uQ, z.perno[0] + d[0], z.perno[1] + d[1], z.perno[2] + d[2]); g.bindVertexArray(z.v); g.drawArrays(g.TRIANGLES, 0, z.n); }); });
    return this.canvas;
  }
  chiudi() { const e = this.g.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); this.modelli.clear(); }
}
export const LATO_MEZZI = LATO;
