// Il terreno vero in tre dimensioni: le montagne attorno a un'uscita, con sopra la foto dal satellite, la luce del sole di quell'ora e le ombre delle creste.
// Quote: Terrain Tiles (dati pubblici su AWS). Foto: Sentinel-2 cloudless 2016 di EOX. Ai due servizi arrivano solo i riquadri di mappa, mai il percorso.
import { limita } from './base.js';
import { riquadro } from './quote.js';
import { RIQUADRI } from './terra3d.js';

const RAD = Math.PI / 180, MONDO = 40075016.686;
const merc = (lat) => (1 - Math.log(Math.tan(lat * RAD) + 1 / Math.cos(lat * RAD)) / Math.PI) / 2;
export const CAMPO = 50 * RAD; // il campo visivo in altezza
// ---------- Matrici ----------
export const meno = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], croce = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unita = (a) => { const m = Math.hypot(...a) || 1; return [a[0] / m, a[1] / m, a[2] / m]; };
// Da dove si guarda (C) e cosa (T): torna la matrice e come passare dal terreno allo schermo
export function guarda(C, T, W, H, vicino, lontano) {
  const F = unita(meno(T, C)), R = unita(croce(F, [0, 0, 1])), U = croce(R, F), ty = Math.tan(CAMPO / 2), tx = (ty * W) / H, A = (lontano + vicino) / (lontano - vicino), B = (-2 * lontano * vicino) / (lontano - vicino);
  const m = new Float32Array([R[0] / tx, U[0] / ty, F[0] * A, F[0], R[1] / tx, U[1] / ty, F[1] * A, F[1], R[2] / tx, U[2] / ty, F[2] * A, F[2], -punto(R, C) / tx, -punto(U, C) / ty, -punto(F, C) * A + B, -punto(F, C)]);
  return { m, C, F, R, U, tx, ty, W, H, su: (p) => { const d = meno(p, C), z = punto(d, F); return z <= vicino ? null : [(W / 2) * (1 + punto(d, R) / z / tx), (H / 2) * (1 - punto(d, U) / z / ty), z]; } };
}
// Dov'è il sole: { alto, verso } in radianti, verso contato da nord in senso orario
export function sole(t, lat, lon) {
  const d = t / 864e5 + 2440587.5 - 2451545, g = (357.529 + 0.98560028 * d) * RAD, q = 280.459 + 0.98564736 * d, L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD, e = 23.439 * RAD, ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), de = Math.asin(Math.sin(e) * Math.sin(L)), st = (((18.697374558 + 24.06570982441908 * d) % 24) * 15 + lon) * RAD, h = st - ra, f = lat * RAD;
  return { alto: Math.asin(Math.sin(f) * Math.sin(de) + Math.cos(f) * Math.cos(de) * Math.cos(h)), verso: Math.atan2(-Math.cos(de) * Math.sin(h), Math.sin(de) * Math.cos(f) - Math.cos(de) * Math.sin(f) * Math.cos(h)) };
}

// ---------- Ombreggiatori ----------
const TV = `#version 300 es
precision highp float; layout(location=0) in vec3 p; uniform mat4 uM; uniform float uL; out vec3 vP; out vec2 vT;
void main() { vP = p; vT = vec2(p.x / uL + 0.5, 0.5 - p.y / uL); gl_Position = uM * vec4(p, 1.0); }`;
// pellicola(): comprime le luci come fa una macchina fotografica, così la neve resta neve e non diventa un buco bianco
const ARIA = `vec3 pellicola(vec3 o) { o *= 0.80; return clamp((o * (2.51 * o + 0.03)) / (o * (2.43 * o + 0.59) + 0.14), 0.0, 1.0); }
uniform vec3 uC, uS, uCaldo, uOriz, uAlto; uniform float uNebbia;
vec3 cielo(vec3 d) { float h = max(d.z, 0.0), s = max(dot(d, uS), 0.0); float davanti = 0.5 + 0.5 * dot(normalize(d.xy + 1e-4), normalize(uS.xy + 1e-4)); vec3 c = mix(mix(mix(uOriz, uAlto, 0.45) * 1.12, uOriz, davanti * davanti), uAlto, 1.0 - exp(-h * 3.8)); return c + uCaldo * (pow(s, 6.0) * 0.16 + pow(s, 64.0) * 0.35 + pow(s, 1800.0) * 5.0); }`;
// Il rumore sta in una figura piccola che si ripete: costa una lettura sola, e i telefoni ringraziano
const RUMORE = `uniform sampler2D uCaso; float rum(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return textureLod(uCaso, (i + f + 0.5) / 256.0, 0.0).r; }`;
const TF = `#version 300 es
precision highp float; in vec3 vP; in vec2 vT; uniform sampler2D uFoto, uNorm; uniform float uHaFoto, uDentro, uVerde, uZ0, uDett, uT, uNuv; uniform vec3 uLuce, uOmbra; out vec4 col;
${ARIA}
${RUMORE}
// da dove passa il sole fra le nuvole: la stessa figura fa le ombre sul terreno e i raggi nell'aria
float nuvole(vec3 p) { vec2 q = (p.xy - uS.xy / max(uS.z, 0.2) * p.z) / uNuv + vec2(uT * 0.013, uT * 0.004); return smoothstep(0.36, 0.58, rum(q) * 0.62 + rum(q * 2.7 + 5.3) * 0.38); }
float strati(vec2 q) { return rum(q) * 0.5 + rum(q * 2.13 + 7.1) * 0.27 + rum(q * 4.31 + 3.7) * 0.15 + rum(q * 9.1 + 1.3) * 0.08; }
void main() {
  if (uDentro > 0.0 && max(abs(vP.x), abs(vP.y)) < uDentro) discard;
  vec4 q = texture(uNorm, vT); vec2 nx = q.xy * 2.0 - 1.0; vec3 N = vec3(nx, sqrt(max(0.02, 1.0 - dot(nx, nx)))); float ripido = 1.0 - N.z;
  vec3 D = vP - uC; float d = length(D); D /= d; float vicino = uDett * (1.0 - smoothstep(900.0, 5200.0, d)), g = 0.0;
  if (vicino > 0.01) { // il dettaglio che la foto non ha, visto da tre lati: sulle pareti non si stira
    vec3 e = vP * 0.045, w = pow(abs(vec3(N.xy * 1.3, N.z)), vec3(4.0)); w /= w.x + w.y + w.z; float a = strati(e.xy) * w.z + strati(e.yz + 9.0) * w.x + strati(e.xz + 17.0) * w.y; vec2 k = vec2(strati(e.xy + vec2(0.35, 0.0) + e.z * 0.6), strati(e.xy + vec2(0.0, 0.35) + e.z * 0.6)) - strati(e.xy + e.z * 0.6); N = normalize(vec3(N.xy - k * vicino * (0.35 + ripido * 2.0), N.z)); g = (a - 0.5) * vicino * (1.0 + ripido * 0.9); }
  vec3 b; float alt = vP.z + uZ0;
  if (uHaFoto > 0.5) { b = pow(texture(uFoto, vT).rgb, vec3(1.22)); float l = dot(b, vec3(0.3, 0.55, 0.15)); b = max(vec3(0.0), l + (b - l) * 1.12) * 1.45 / (1.0 + 0.95 * l); b *= vec3(1.02, 1.0, 0.95); } // schiarisce i boschi, che visti dal satellite sono quasi neri, e frena rocce e neve
  else { vec3 prato = vec3(0.30, 0.37, 0.19), bosco = vec3(0.16, 0.24, 0.14), roccia = vec3(0.47, 0.44, 0.40), neve = vec3(0.90, 0.93, 0.97); b = mix(prato, bosco, smoothstep(0.25, 0.75, rum(vP.xy * 0.004) + 0.2)); b = mix(b, prato * 1.2, smoothstep(uVerde - 300.0, uVerde + 100.0, alt)); b = mix(b, roccia, max(smoothstep(0.18, 0.42, ripido), smoothstep(uVerde + 200.0, uVerde + 800.0, alt))); b = mix(b, neve, smoothstep(uVerde + 900.0, uVerde + 1400.0, alt + rum(vP.xy * 0.01) * 300.0) * (1.0 - smoothstep(0.35, 0.6, ripido))); }
  b *= 1.0 + g * 0.8;
  float s = max(dot(N, uS), 0.0) * q.z * mix(0.42, 1.06, nuvole(vP)), c = q.w;
  vec3 o = b * (uOmbra * c * (0.72 + 0.28 * N.z) + uLuce * s);
  o += b * uLuce * 0.05 * c; // un po' di luce rimbalzata dai versanti
  float neb = 1.0 - exp(-pow(d / uNebbia, 1.45)); neb *= mix(1.0, 0.55, smoothstep(0.0, 2600.0, vP.z)); vec3 a = cielo(normalize(vec3(D.xy, max(D.z, 0.02))));
  o = mix(o, a, clamp(neb, 0.0, 1.0)); col = vec4(pellicola(o), 1.0);
}`;
const CV = `#version 300 es
layout(location=0) in vec2 p; out vec2 v; void main() { v = p; gl_Position = vec4(p, 0.9999, 1.0); }`;
const CF = `#version 300 es
precision highp float; in vec2 v; uniform vec3 uR, uU, uF; uniform vec2 uT; out vec4 col;
${ARIA}
${RUMORE}
void main() { vec3 d = normalize(uF + uR * v.x * uT.x + uU * v.y * uT.y); vec3 o = cielo(d);
  if (d.z > 0.015) { vec2 q = d.xy / (d.z + 0.12) * 1.7; float n = rum(q) * 0.5 + rum(q * 2.3 + 4.0) * 0.28 + rum(q * vec2(5.1, 9.0)) * 0.22; float k = smoothstep(0.52, 0.86, n) * smoothstep(0.015, 0.16, d.z) * 0.42; o = mix(o, mix(uOriz, vec3(1.0), 0.45) + uCaldo * 0.12, k); }
  col = vec4(pellicola(o), 1.0); }`;
// La luce nell'aria: si cammina dall'occhio al terreno e a ogni passo si guarda se lì arriva il sole. uBuio dice, per ogni posto, fino a che altezza l'aria è all'ombra delle creste: sopra è luce, sotto no, e fra una cima e l'altra vengono fuori i raggi
const VOL = `#version 300 es
precision highp float; uniform sampler2D uBuioA, uBuioB; uniform vec3 uC, uS, uSole; uniform vec2 uLati; uniform float uAria, uAlta, uT, uNuv; out vec4 col;
${RUMORE}
float nuvole(vec3 p) { vec2 q = (p.xy - uS.xy / max(uS.z, 0.2) * p.z) / uNuv + vec2(uT * 0.013, uT * 0.004); return smoothstep(0.36, 0.58, rum(q) * 0.62 + rum(q * 2.7 + 5.3) * 0.38); }
float buio(vec2 p) { vec2 a = abs(p); return max(a.x, a.y) < uLati.x * 0.49 ? texture(uBuioA, vec2(p.x / uLati.x + 0.5, 0.5 - p.y / uLati.x)).r : texture(uBuioB, clamp(vec2(p.x / uLati.y + 0.5, 0.5 - p.y / uLati.y), 0.002, 0.998)).r; }
vec4 raggi(vec3 fine) {
  vec3 D = fine - uC; float d = length(D); D /= d; d = min(d, uLati.y * 0.7); float mu = dot(D, uS), fase = 0.34 + 1.5 * pow(max(0.0, 0.5 + 0.5 * mu), 4.0) + 1.6 * pow(max(mu, 0.0), 20.0), g = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), tau = 0.0, somma = 0.0, prima = 0.0;
  for (int i = 0; i < 30; i++) { float u = (float(i) + g) / 30.0, t = d * pow(u, 1.7), dt = t - prima; prima = t; vec3 p = uC + D * t; float den = exp(-max(p.z, 0.0) / uAlta) * (0.55 + 0.9 * rum(p.xy / (uAlta * 2.6) + vec2(uT * 0.012, p.z / uAlta * 0.8))); float dens = uAria * den * dt; tau += dens; float l = smoothstep(-0.02, 0.09, (p.z - buio(p.xy)) / uAlta) * mix(0.03, 1.25, pow(nuvole(p), 1.7)); somma += dens * l * exp(-tau * 0.8); }
  float passa = exp(-tau * 0.40), L = somma * fase * 1.25; L = L / (1.0 + 0.85 * L); return vec4(uSole * L * 0.95 + vec3(0.14, 0.21, 0.34) * (1.0 - passa) * 0.6, passa); // il colore del sole resta oro anche dove la luce è tanta
}
`;
const VT = `#version 300 es
precision highp float; layout(location=0) in vec3 p; uniform mat4 uM; out vec3 vP; void main() { vP = p; gl_Position = uM * vec4(p, 1.0); }`;
const VF = VOL + `in vec3 vP; uniform float uDentro; void main() { if (uDentro > 0.0 && max(abs(vP.x), abs(vP.y)) < uDentro) discard; col = raggi(vP); }`;
const VCF = VOL + `in vec2 v; uniform vec3 uR, uU, uF; uniform vec2 uT2; void main() { vec3 d = normalize(uF + uR * v.x * uT2.x + uU * v.y * uT2.y); col = raggi(uC + d * uLati.y); }`;
// Si calcola su un quadro piccolo e si posa morbido sopra l'immagine
const PF = `#version 300 es
precision highp float; in vec2 v; uniform sampler2D uRaggi; uniform vec2 uPasso; uniform float uForza; out vec4 col;
void main() { vec2 q = v * 0.5 + 0.5; vec4 s = vec4(0.0); for (int j = -1; j <= 2; j++) for (int i = -1; i <= 2; i++) s += texture(uRaggi, q + (vec2(i, j) - 0.5) * uPasso); s /= 16.0; col = vec4(s.rgb * uForza, mix(1.0, s.a, uForza)); }`;
// La traccia: un nastro largo sempre uguale sullo schermo, appoggiato al terreno
const LV = `#version 300 es
precision highp float; layout(location=0) in vec3 p; layout(location=1) in vec3 a; layout(location=2) in vec3 b; layout(location=3) in vec2 k; uniform mat4 uM; uniform vec3 uC; uniform vec2 uV; uniform float uW; out float vK, vU;
vec4 su(vec3 q) { float d = distance(q, uC); return uM * vec4(q + normalize(uC - q) * min(d * 0.3, 14.0 + d * 0.012), 1.0); }
void main() { vec4 P = su(p), A = su(a), B = su(b); vec2 x = A.xy / max(A.w, 1.0) * uV, y = B.xy / max(B.w, 1.0) * uV, d = y - x; d = length(d) > 0.001 ? normalize(d) : vec2(1, 0); vec2 n = vec2(-d.y, d.x) * k.x * uW; P.xy += n / uV * P.w; gl_Position = P; vK = k.x; vU = k.y; }`;
const LF = `#version 300 es
precision highp float; in float vK, vU; uniform float uU, uVelo, uTutto, uFase; uniform vec3 uCol, uCuore; out vec4 col;
void main() { float k = abs(vK), fatto = step(vU, uU); if (abs(fatto - uFase) > 0.5 || (fatto < 0.5 && k > 0.30)) discard; if (fatto < 0.5) { float a = (1.0 - smoothstep(0.22, 0.36, k)) * 0.5 * uTutto * uVelo; col = vec4(a); return; }
  float corpo = 1.0 - smoothstep(0.40, 0.50, k), cuore = 1.0 - smoothstep(0.10, 0.24, k), alone = pow(1.0 - k, 2.2) * 0.55, testa = exp(-max(0.0, uU - vU) * 26.0);
  vec3 c = mix(uCol, uCuore, cuore * (0.45 + 0.55 * testa)); float a = max(corpo, alone * (0.55 + testa)) * uVelo; if (a < 0.01) discard; col = vec4(c * a, a); }`;

export class Rilievo {
  constructor(W, H) {
    this.canvas = document.createElement('canvas'); this.canvas.width = W; this.canvas.height = H; const g = this.g = this.canvas.getContext('webgl2', { alpha: false, antialias: true, stencil: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); if (!g) throw new Error('webgl');
    const sh = (t, s) => { const q = g.createShader(t); g.shaderSource(q, s); g.compileShader(q); if (!g.getShaderParameter(q, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error('shader ' + g.getShaderInfoLog(q)); return q; };
    const prog = (v, f) => { const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, v)); g.attachShader(p, sh(g.FRAGMENT_SHADER, f)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error('programma ' + g.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name; u[n] = g.getUniformLocation(p, n); } return { p, u }; };
    this.pT = prog(TV, TF); this.pC = prog(CV, CF); this.pL = prog(LV, LF); this.pV = prog(VT, VF); this.pVC = prog(CV, VCF); this.pP = prog(CV, PF); this.maxT = g.getParameter(g.MAX_TEXTURE_SIZE); this.lembi = []; this.chiuso = false;
    const seme = new Uint8Array(65536); let x = 7; for (let i = 0; i < 65536; i++) { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; seme[i] = x >>> 24; } this.caso = g.createTexture(); g.bindTexture(g.TEXTURE_2D, this.caso); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.texImage2D(g.TEXTURE_2D, 0, g.R8, 256, 256, 0, g.RED, g.UNSIGNED_BYTE, seme); g.pixelStorei(g.UNPACK_ALIGNMENT, 4); [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]].forEach(([k, v]) => g.texParameteri(g.TEXTURE_2D, k, v));
    this.vC = g.createVertexArray(); g.bindVertexArray(this.vC); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.bindVertexArray(null);
  }
  misura(W, H) { this.canvas.width = W; this.canvas.height = H; }
  // punti: [lon, lat]; quando: il momento, per la luce. passo(0..1)
  async prepara({ punti, quando }, passo = () => {}, via = () => false) {
    const U = punti.map((p) => p[0] / 360 + 0.5), V = punti.map((p) => merc(p[1])), u0 = (Math.min(...U) + Math.max(...U)) / 2, v0 = (Math.min(...V) + Math.max(...V)) / 2, lat0 = Math.atan(Math.sinh(Math.PI * (1 - 2 * v0))) / RAD, K = MONDO * Math.cos(lat0 * RAD); Object.assign(this, { u0, v0, K, lat0, lon0: (u0 - 0.5) * 360 });
    this.locale = ([lon, lat]) => [(lon / 360 + 0.5 - u0) * K, (v0 - merc(lat)) * K]; const P = punti.map(this.locale), largo = Math.max(Math.max(...P.map((p) => p[0])) - Math.min(...P.map((p) => p[0])), Math.max(...P.map((p) => p[1])) - Math.min(...P.map((p) => p[1])));
    const L1 = limita(largo * 1.7 + 3400, 5600, 95000), L2 = Math.max(L1 * 3.4, 42000); this.largo = largo; this.L1 = L1; this.L2 = L2;
    let fatti = 0, tot = 1; const conta = (n) => { tot += n; }, fatto = () => { fatti++; passo(Math.min(1, fatti / tot)); };
    const [A, B, fa, fb] = await Promise.all([this.campo(L1, 768, 14, conta, fatto, via), this.campo(L2, 384, 11, conta, fatto, via), this.foto(L1, 2048, 14, conta, fatto, via), this.foto(L2, 2048, 12, conta, fatto, via)]); if (via()) return this;
    // il minimo e il massimo della zona dicono quanto «tirare su» le altezze: in montagna quasi niente, in pianura un po' di più, o non si vede nulla
    let a = 1e9, b = -1e9; for (let i = 0; i < A.h.length; i += 7) { a = Math.min(a, A.h[i]); b = Math.max(b, A.h[i]); } this.z0 = a; this.salto = b - a; this.tira = limita(1.12 + (420 - (b - a)) / 520, 1.12, 1.8);
    for (const c of [A, B]) for (let i = 0; i < c.h.length; i++) c.h[i] = (c.h[i] - a) * this.tira;
    this.A = A; this.B = B; this.bordo(); this.luce(quando); await new Promise((ok) => { setTimeout(ok); }); if (via()) return this;
    this.aria();
    this.lembi = [this.lembo(B, 224, fb, L1 / 2 - (L1 / 384) * 2), this.lembo(A, 384, fa, 0)]; passo(1); return this;
  }
  // Le quote di un quadrato largo L metri, n per lato; la prima riga è a nord
  async campo(L, n, zMax, conta, fatto, via) {
    const { u0, v0, K } = this, z = limita(Math.round(Math.log2(K / (256 * (L / n)))), 4, zMax), N = 2 ** z, x0 = Math.floor((u0 - L / 2 / K) * N), x1 = Math.floor((u0 + L / 2 / K) * N), y0 = Math.max(0, Math.floor((v0 - L / 2 / K) * N)), y1 = Math.min(N - 1, Math.floor((v0 + L / 2 / K) * N)), T = new Map(), coda = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) coda.push([x, y]); conta(coda.length); let buoni = 0;
    const uno = async () => { while (coda.length && !via()) { const [x, y] = coda.shift(); try { T.set(`${x}/${y}`, await riquadro(((x % N) + N) % N, y, z)); buoni++; } catch (e) { /* un buco si riempie coi vicini */ } fatto(); } }; await Promise.all(Array.from({ length: 8 }, uno)); if (!buoni) throw new Error('quote');
    const h = new Float32Array(n * n), px = (i, j) => { const X = Math.floor(i / 256), Y = Math.floor(j / 256), t = T.get(`${X}/${Y}`); return t ? t[(j - Y * 256) * 256 + (i - X * 256)] : NaN; }; let ultimo = 0;
    for (let j = 0; j < n; j++) { const v = (v0 + ((j + 0.5) / n - 0.5) * (L / K)) * N * 256 - 0.5, jy = Math.floor(v), fy = v - jy; for (let i = 0; i < n; i++) { const u = (u0 + ((i + 0.5) / n - 0.5) * (L / K)) * N * 256 - 0.5, ix = Math.floor(u), fx = u - ix, a = px(ix, jy), b = px(ix + 1, jy), c = px(ix, jy + 1), d = px(ix + 1, jy + 1); let q = (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy; if (!(q > -500)) q = [a, b, c, d].find((w) => w > -500) ?? ultimo; h[j * n + i] = ultimo = q; } }
    // il modello ha un po' di rumore: una passata leggera lo spiana senza mangiare le creste
    const o = new Float32Array(h), I = (i, j) => Math.max(0, Math.min(n - 1, j)) * n + Math.max(0, Math.min(n - 1, i)); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) o[j * n + i] = h[j * n + i] * 0.4 + (h[I(i - 1, j)] + h[I(i + 1, j)] + h[I(i, j - 1)] + h[I(i, j + 1)]) * 0.11 + (h[I(i - 1, j - 1)] + h[I(i + 1, j - 1)] + h[I(i - 1, j + 1)] + h[I(i + 1, j + 1)]) * 0.04; return { L, n, h: o };
  }
  // La foto dall'alto. Prima quella sgranata, poi sopra quella fine: se un riquadro tarda non si aspetta e non resta un buco
  async foto(L, n, zMax, conta, fatto, via) {
    n = Math.min(n, this.maxT); const { u0, v0, K } = this, z = limita(Math.round(Math.log2(K / (256 * (L / n)))), 4, zMax), c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d');
    const posa = async (z1, attesa) => {
      const N = 2 ** z1, s = (n * K) / L / N, ox = n / 2 - u0 * N * s, oy = n / 2 - v0 * N * s, coda = []; for (let j = Math.max(0, Math.floor(-oy / s)); j <= Math.min(N - 1, Math.floor((n - oy) / s)); j++) for (let i = Math.floor(-ox / s); i <= Math.floor((n - ox) / s); i++) coda.push([i, j]); conta(coda.length); let buoni = 0, persi = 0; const tot = coda.length;
      const uno = async () => { while (coda.length && !via()) { const [i, j] = coda.shift(), im = new Image(); im.crossOrigin = 'anonymous'; im.src = `${RIQUADRI}${z1}/${j}/${((i % N) + N) % N}.jpg`; try { await Promise.race([im.decode(), new Promise((_, no) => { setTimeout(() => no(new Error('tardi')), attesa); })]); x.drawImage(im, ox + i * s, oy + j * s, s + 0.6, s + 0.6); buoni++; } catch (e) { persi++; if (!buoni && persi > 11) coda.length = 0; } fatto(); } }; await Promise.all(Array.from({ length: 10 }, uno)); return buoni / tot;
    };
    const sotto = await posa(Math.max(4, z - 3), 8000), sopra = await posa(z, 6000); return sotto > 0.9 || sopra > 0.6 ? c : null;
  }
  // Ai margini il quadrato fine prende le quote di quello grande, così non si vede il gradino
  bordo() { const { A, B } = this, n = A.n, f = Math.round(n * 0.05); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const d = Math.min(i, j, n - 1 - i, n - 1 - j); if (d >= f) continue; const x = ((i + 0.5) / n - 0.5) * A.L, y = (0.5 - (j + 0.5) / n) * A.L, u = d / f, s = u * u * (3 - 2 * u); A.h[j * n + i] = A.h[j * n + i] * s + this.dalCampo(B, x, y) * (1 - s); } }
  dalCampo({ L, n, h }, x, y) { const u = limita((x / L + 0.5) * n - 0.5, 0, n - 1.001), v = limita((0.5 - y / L) * n - 0.5, 0, n - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * n + i; return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + n] * (1 - a) + h[k + n + 1] * a) * b; }
  // Quanto è alto il terreno in quel punto, nelle misure della scena
  terra(x, y) { return Math.max(Math.abs(x), Math.abs(y)) < this.A.L / 2 ? this.dalCampo(this.A, x, y) : this.dalCampo(this.B, x, y); }
  // La luce: il sole vero di quel momento, ma mai troppo basso né a picco; di notte si tiene l'ora d'oro
  luce(quando) {
    const s = quando ? sole(quando, this.lat0, this.lon0) : { alto: 0.6, verso: 2.4 }, notte = s.alto < -0.02, alto = notte ? 0.3 : limita(s.alto, 0.25, 0.78), verso = notte ? 4.6 : s.verso, c = Math.cos(alto), d = limita((alto - 0.24) / 0.5, 0, 1), m = (a, b) => a.map((v, i) => v + (b[i] - v) * d);
    this.S = [c * Math.sin(verso), c * Math.cos(verso), Math.sin(alto)]; this.colori = { luce: m([2.05, 1.42, 0.90], [1.72, 1.60, 1.42]), ombra: m([0.42, 0.50, 0.70], [0.48, 0.55, 0.68]), caldo: m([1.0, 0.62, 0.30], [0.9, 0.82, 0.62]), raggi: m([1.0, 0.66, 0.34], [0.95, 0.84, 0.62]), oriz: m([0.98, 0.72, 0.52], [0.62, 0.76, 0.92]), alto: m([0.15, 0.32, 0.70], [0.10, 0.30, 0.74]) };
  }
  // Fino a che altezza l'aria è in ombra, posto per posto: la cresta più alta verso il sole, abbassata di quanto scende il raggio per strada
  aria() {
    const { g, S, A, B } = this, q = 320, pia = Math.hypot(S[0], S[1]), tg = S[2] / pia, sx = S[0] / pia, sy = S[1] / pia, giu = (c, altro) => { const d = c.L / q, o = new Float32Array(q * q), h = new Float32Array(q * q); for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) h[j * q + i] = this.dalCampo(c, ((i + 0.5) / q - 0.5) * c.L, (0.5 - (j + 0.5) / q) * c.L);
      const max = this.salto * this.tira * 1.6 + 200; for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) { let m = h[j * q + i] - 30; for (let s = 1; s < q; s = s * 1.05 + 0.5) { const x = i + sx * s, y = j - sy * s; if (x < 0 || y < 0 || x >= q - 1 || y >= q - 1 || tg * s * d > max * 2) break; const a = Math.floor(x), b = Math.floor(y), fx = x - a, fy = y - b, k = b * q + a, z = (h[k] * (1 - fx) + h[k + 1] * fx) * (1 - fy) + (h[k + q] * (1 - fx) + h[k + q + 1] * fx) * fy - tg * s * d; if (z > m) m = z; } if (altro) m = Math.max(m, altro(((i + 0.5) / q - 0.5) * c.L, (0.5 - (j + 0.5) / q) * c.L)); o[j * q + i] = m; } return o; };
    const b = giu(B), a = giu(A, (x, y) => this.dalCampo({ L: B.L, n: q, h: b }, x, y)), tex = (v) => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.R16F, q, q, 0, g.RED, g.FLOAT, v); [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]].forEach(([k, w]) => g.texParameteri(g.TEXTURE_2D, k, w)); return t; }; this.buio = [tex(a), tex(b)]; this.alta = limita(this.salto * this.tira * 0.42, 130, 1000); this.nuv = limita(this.L1 * 0.12, 650, 3200);
  }
  quadretto(W, H) {
    const { g } = this, w = Math.max(2, Math.round(W / 4.5)), h = Math.max(2, Math.round(H / 4.5)); if (this.qr && this.qr.w === w && this.qr.h === h) return this.qr; if (this.qr) { g.deleteTexture(this.qr.t); g.deleteRenderbuffer(this.qr.z); g.deleteFramebuffer(this.qr.f); }
    const t = g.createTexture(), z = g.createRenderbuffer(), f = g.createFramebuffer(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null); [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]].forEach(([k, v]) => g.texParameteri(g.TEXTURE_2D, k, v)); g.bindRenderbuffer(g.RENDERBUFFER, z); g.renderbufferStorage(g.RENDERBUFFER, g.DEPTH_COMPONENT16, w, h); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, z); g.bindFramebuffer(g.FRAMEBUFFER, null); return (this.qr = { t, z, f, w, h });
  }
  // I raggi: prima nel quadretto, poi sopra l'immagine. Dove c'è sole l'aria si accende, dove c'è ombra si spegne appena
  raggi(C, vista, W, H, t) {
    const { g, colori: c } = this; if (!this.buio || this.forza === 0) return; const q = this.quadretto(W, H), dai = (u) => { g.uniform1i(u.uCaso, 2); g.uniform3fv(u.uC, C); g.uniform3fv(u.uS, this.S); g.uniform3fv(u.uSole, c.raggi); g.uniform2f(u.uLati, this.A.L, this.B.L); g.uniform1f(u.uAria, 3.4 / this.L1); g.uniform1f(u.uAlta, this.alta); g.uniform1f(u.uT, t); g.uniform1f(u.uNuv, this.nuv); g.uniform1i(u.uBuioA, 0); g.uniform1i(u.uBuioB, 1); };
    g.bindFramebuffer(g.FRAMEBUFFER, q.f); g.viewport(0, 0, q.w, q.h); g.depthMask(true); g.clearColor(0, 0, 0, 1); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.buio[0]); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, this.buio[1]);
    g.disable(g.DEPTH_TEST); let u = this.pVC.u; g.useProgram(this.pVC.p); dai(u); g.uniform3fv(u.uR, vista.R); g.uniform3fv(u.uU, vista.U); g.uniform3fv(u.uF, vista.F); g.uniform2f(u.uT2, vista.tx, vista.ty); g.bindVertexArray(this.vC); g.drawArrays(g.TRIANGLES, 0, 3);
    g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); u = this.pV.u; g.useProgram(this.pV.p); dai(u); g.uniformMatrix4fv(u.uM, false, vista.m); this.lembi.slice().reverse().forEach((l) => { g.uniform1f(u.uDentro, l.dentro); g.bindVertexArray(l.va); g.drawElements(g.TRIANGLES, l.n, g.UNSIGNED_INT, 0); });
    g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, W, H); g.disable(g.DEPTH_TEST); g.depthMask(false); g.enable(g.BLEND); g.blendFunc(g.ONE, g.SRC_ALPHA); u = this.pP.u; g.useProgram(this.pP.p); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, q.t); g.uniform1i(u.uRaggi, 0); g.uniform2f(u.uPasso, 1 / q.w, 1 / q.h); g.uniform1f(u.uForza, this.forza ?? 1); g.bindVertexArray(this.vC); g.drawArrays(g.TRIANGLES, 0, 3); g.disable(g.BLEND); g.enable(g.DEPTH_TEST);
  }
  // Un pezzo di terreno: griglia, direzioni, ombre e foto. dentro: metà lato del buco in mezzo
  lembo(c, m, foto, dentro) {
    const { g, S } = this, { L, n, h } = c, d = L / n, v = new Float32Array((m + 1) ** 2 * 3 + (m + 1) * 4 * 3); let k = 0; for (let j = 0; j <= m; j++) for (let i = 0; i <= m; i++) { const x = (i / m - 0.5) * L, y = (0.5 - j / m) * L; v[k++] = x; v[k++] = y; v[k++] = this.dalCampo(c, x, y); }
    const ix = []; for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const a = j * (m + 1) + i; if ((i + j) & 1) ix.push(a, a + m + 1, a + 1, a + 1, a + m + 1, a + m + 2); else ix.push(a, a + m + 1, a + m + 2, a, a + m + 2, a + 1); }
    // la gonna: chiude le fessure fra i due terreni
    const giu = L / 40; [(i) => i, (i) => m * (m + 1) + i, (i) => i * (m + 1), (i) => i * (m + 1) + m].forEach((f) => { const base = k / 3; for (let i = 0; i <= m; i++) { const a = f(i) * 3; v[k++] = v[a]; v[k++] = v[a + 1]; v[k++] = v[a + 2] - giu; if (i < m) ix.push(f(i), base + i, f(i + 1), f(i + 1), base + i, base + i + 1); } });
    // ombre delle creste: da ogni punto si cammina verso il sole; quanto si è infossati, dalla quota media attorno
    const q = 384, om = new Float32Array(q * q), dq = L / q, tg = S[2] / Math.hypot(S[0], S[1]), sx = S[0] / Math.hypot(S[0], S[1]), sy = S[1] / Math.hypot(S[0], S[1]), max = this.salto * this.tira * 1.4 + 50, H = (i, j) => h[Math.min(n - 1, Math.floor(((j + 0.5) / q) * n)) * n + Math.min(n - 1, Math.floor(((i + 0.5) / q) * n))];
    for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) { const z = H(i, j); let buio = 0; for (let s = 1.5; s < 90; s *= 1.13, s += 0.4) { const a = Math.round(i + sx * s), b = Math.round(j - sy * s); if (a < 0 || b < 0 || a >= q || b >= q) break; const raggio = z + tg * s * dq; if (raggio - z > max) break; const sopra = (H(a, b) - raggio) / (s * dq * 0.05 + 3); if (sopra > buio) buio = sopra; if (buio >= 1) break; } om[j * q + i] = 1 - Math.min(1, Math.max(0, buio)); }
    const media = (r) => { const t = new Float32Array(q * q), o = new Float32Array(q * q); for (let j = 0; j < q; j++) { let s = 0; for (let i = -r; i < q; i++) { s += H(Math.min(q - 1, i + r), j); if (i - r - 1 >= -r) s -= H(Math.max(0, i - r - 1), j); if (i >= 0) t[j * q + i] = s / Math.min(2 * r + 1, i + r + 1 + r); } } for (let i = 0; i < q; i++) for (let j = 0; j < q; j++) { let s = 0, w = 0; for (let b = -r; b <= r; b += Math.max(1, r >> 1)) { const y = j + b; if (y < 0 || y >= q) continue; s += t[y * q + i]; w++; } o[j * q + i] = s / w; } return o; }, r = Math.max(2, Math.round(Math.max(180, L / 60) / dq)), me = media(r), W = r * dq * 0.55;
    const tn = new Uint8Array(n * n * 4), cam = (a, i, j) => { const u = limita(((i + 0.5) / n) * q - 0.5, 0, q - 1.001), w = limita(((j + 0.5) / n) * q - 0.5, 0, q - 1.001), x = Math.floor(u), y = Math.floor(w), fx = u - x, fy = w - y, p = y * q + x; return (a[p] * (1 - fx) + a[p + 1] * fx) * (1 - fy) + (a[p + q] * (1 - fx) + a[p + q + 1] * fx) * fy; };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * n, e = h[a + Math.min(n - 1, i + 1)] - h[a + Math.max(0, i - 1)], s = h[Math.max(0, j - 1) * n + i] - h[Math.min(n - 1, j + 1) * n + i], N = 1 / Math.hypot(e, s, 2 * d), p = (a + i) * 4; tn[p] = (0.5 - e * N * 0.5) * 255; tn[p + 1] = (0.5 - s * N * 0.5) * 255; tn[p + 2] = cam(om, i, j) * 255; tn[p + 3] = limita(1 - Math.max(0, (cam(me, i, j) - h[a + i]) / W) * 0.75, 0.38, 1) * 255; }
    const tex = (s, dati, w) => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); if (dati) g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, w, w, 0, g.RGBA, g.UNSIGNED_BYTE, dati); else g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, s); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR); [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T].forEach((q1) => g.texParameteri(g.TEXTURE_2D, q1, g.CLAMP_TO_EDGE)); const an = g.getExtension('EXT_texture_filter_anisotropic'); if (an) g.texParameterf(g.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, g.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); return t; };
    const va = g.createVertexArray(); g.bindVertexArray(va); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, v, g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 3, g.FLOAT, false, 0, 0); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint32Array(ix), g.STATIC_DRAW); g.bindVertexArray(null);
    return { va, n: ix.length, L, dentro, norm: tex(null, tn, n), foto: foto ? tex(foto) : null };
  }
  // La traccia da disegnare: punti [x, y, z] nelle misure della scena e, per ognuno, a che frazione di strada è
  traccia(P, U) {
    const { g } = this, v = new Float32Array(P.length * 2 * 11), ix = new Uint32Array((P.length - 1) * 6); let k = 0; P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; for (const s of [-1, 1]) { v.set(p, k); v.set(a, k + 3); v.set(b, k + 6); v[k + 9] = s; v[k + 10] = U[i]; k += 11; } if (i) { const q = (i - 1) * 2; ix.set([q, q + 1, q + 2, q + 2, q + 1, q + 3], (i - 1) * 6); } });
    const va = g.createVertexArray(); g.bindVertexArray(va); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, v, g.STATIC_DRAW); [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 2, 36]].forEach(([i, n, o]) => { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, g.FLOAT, false, 44, o); }); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, ix, g.STATIC_DRAW); g.bindVertexArray(null); this.linea = { va, n: ix.length };
  }
  // C: dov'è la camera; T: cosa guarda; u: quanta strada è già fatta; tutto: quanto si vede il resto della traccia
  disegna(C, T, { u = 1, tutto = 1, spesso = 13, t = 0 } = {}) {
    const { g, colori: c } = this, W = this.canvas.width, H = this.canvas.height, dist = Math.hypot(...meno(C, T)), vista = guarda(C, T, W, H, limita(dist * 0.02, 4, 200), this.L2 * 1.6), aria = (q) => { g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D, this.caso); g.uniform1i(q.uCaso, 2); g.uniform3fv(q.uC, C); g.uniform3fv(q.uS, this.S); g.uniform3fv(q.uCaldo, c.caldo); g.uniform3fv(q.uOriz, c.oriz); g.uniform3fv(q.uAlto, c.alto); };
    g.viewport(0, 0, W, H); g.disable(g.BLEND); g.depthMask(true); g.clearColor(...c.oriz, 1); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT | g.STENCIL_BUFFER_BIT); g.disable(g.CULL_FACE);
    g.disable(g.DEPTH_TEST); g.useProgram(this.pC.p); aria(this.pC.u); g.uniform3fv(this.pC.u.uR, vista.R); g.uniform3fv(this.pC.u.uU, vista.U); g.uniform3fv(this.pC.u.uF, vista.F); g.uniform2f(this.pC.u.uT, vista.tx, vista.ty); g.bindVertexArray(this.vC); g.drawArrays(g.TRIANGLES, 0, 3);
    const q = this.pT.u; g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); g.useProgram(this.pT.p); aria(q); g.uniformMatrix4fv(q.uM, false, vista.m); g.uniform3fv(q.uLuce, c.luce); g.uniform3fv(q.uOmbra, c.ombra); g.uniform1f(q.uNebbia, Math.max(26000, this.L1 * 2.4)); g.uniform1f(q.uVerde, 2500 - Math.abs(Math.abs(this.lat0) - 10) * 18); g.uniform1f(q.uZ0, this.z0); g.uniform1f(q.uT, t); g.uniform1f(q.uNuv, this.nuv); g.uniform1i(q.uFoto, 0); g.uniform1i(q.uNorm, 1);
    this.lembi.forEach((l) => { g.uniform1f(q.uL, l.L); g.uniform1f(q.uDentro, l.dentro); g.uniform1f(q.uHaFoto, l.foto ? 1 : 0); g.uniform1f(q.uDett, l.dentro ? 0 : 1); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, l.foto || l.norm); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, l.norm); g.bindVertexArray(l.va); g.drawElements(g.TRIANGLES, l.n, g.UNSIGNED_INT, 0); });
    this.raggi(C, vista, W, H, t);
    if (this.linea) { const p = this.pL.u; g.useProgram(this.pL.p); g.uniformMatrix4fv(p.uM, false, vista.m); g.uniform3fv(p.uC, C); g.uniform2f(p.uV, W / 2, H / 2); g.uniform1f(p.uW, (spesso * W) / 1080 * 2); g.uniform1f(p.uU, u); g.uniform1f(p.uTutto, tutto); g.uniform3f(p.uCol, 1.0, 0.45, 0.12); g.uniform3f(p.uCuore, 1.0, 0.93, 0.72); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.depthMask(false); g.bindVertexArray(this.linea.va);
      const tira = (dietro) => { g.depthFunc(dietro ? g.GREATER : g.LEQUAL); g.uniform1f(p.uVelo, dietro ? 0.22 : 1); g.drawElements(g.TRIANGLES, this.linea.n, g.UNSIGNED_INT, 0); };
      // la strada che manca: ogni punto dello schermo si colora una volta sola, così nei tornanti non si formano macchie
      if (u < 1 && tutto > 0) { g.uniform1f(p.uFase, 0); g.enable(g.STENCIL_TEST); g.stencilFunc(g.EQUAL, 0, 255); g.stencilOp(g.KEEP, g.KEEP, g.INCR); tira(false); tira(true); g.disable(g.STENCIL_TEST); }
      g.uniform1f(p.uFase, 1); tira(true); tira(false); g.depthFunc(g.LEQUAL); g.depthMask(true); g.disable(g.BLEND); }
    g.bindVertexArray(null); return vista;
  }
  // Fra la camera e quel punto c'è una montagna in mezzo?
  libero(C, p) { for (let i = 1; i < 48; i++) { const u = i / 48, x = p[0] + (C[0] - p[0]) * u, y = p[1] + (C[1] - p[1]) * u, z = p[2] + (C[2] - p[2]) * u; if (this.terra(x, y) > z + 4) return false; } return true; }
  chiudi() { this.chiuso = true; const e = this.g.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); this.lembi = []; this.A = this.B = null; }
}
