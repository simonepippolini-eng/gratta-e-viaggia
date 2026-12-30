// Il mondo come globo: la mappa di qualunque stile, dipinta su una sfera che si gira con le dita.
// La sfera la calcola la scheda grafica pixel per pixel; scritte, spilli e percorsi stanno sopra, su una tela normale.
import { limita, movimentoRidotto } from './base.js';
import { piana, RAGGIO, Tracciati, livelloDettaglio } from './motore.js';
import { ScenaMondo, TEMI, segnoMeta } from './scene.js';
import { DET, elencoScritte, scegliScritte, scrivi, caricaDettagli } from './dettagli.js';
import { finta, disegnaScena } from './tela.js';
import { mondo, paeseDi, corpoPaese, distanzaKm } from './geo.js';
import { lunghezza } from './mosse.js';
import { dati } from './dati.js';

const RAD = Math.PI / 180, PG = Math.PI;
const VERT = `#version 300 es
void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
const FRAG = `#version 300 es
precision highp float; precision highp int;
uniform vec2 uC; uniform float uF, uD, uDD, uPix; uniform vec2 uQui; uniform vec4 uDet; uniform float uDetA;
uniform sampler2D tBase, tDet, tRil;
uniform float uRil, uMetallo, uMare, uOmbra, uStelle, uVetro; uniform vec3 uAria; uniform float uAriaF; uniform vec3 uFondo1, uFondo2;
out vec4 col;
float caso(vec3 p) { p = fract(p * vec3(443.897, 441.423, 437.195)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
vec3 alMondo(vec3 q) { float s = sin(uQui.y), c = cos(uQui.y), y = q.y * c + q.z * s, z = q.z * c - q.y * s, S = sin(uQui.x), C = cos(uQui.x); return vec3(q.x * C + z * S, y, z * C - q.x * S); }
float quota(vec2 uv) { return texture(tRil, uv).r; }
void main() {
  vec2 p = gl_FragCoord.xy - uC;
  vec3 d = normalize(vec3(p, -uF));
  float b = uD * d.z, disc = b * b - uDD;
  // distanza del raggio dal centro: 1 = bordo della sfera
  float imp = sqrt(max(0.0, uD * uD - b * b));
  vec2 schermo = p / uF;
  vec3 fondo = mix(uFondo1, uFondo2, clamp(length(schermo) * 1.5, 0.0, 1.0));
  if (uStelle > 0.0 && imp > 0.98) {
    vec3 w = alMondo(d), g = w * 130.0, c = floor(g); float h = caso(c);
    if (h > 0.978) { vec3 q = fract(g) - 0.5 - (vec3(caso(c + 7.1), caso(c + 3.3), caso(c + 5.7)) - 0.5) * 0.5; float l = smoothstep(0.17, 0.0, length(q)) * (h - 0.978) / 0.022; fondo += uStelle * l * mix(vec3(1.0, 0.86, 0.7), vec3(0.75, 0.85, 1.0), caso(c + 1.7)); }
  }
  float fuori = max(0.0, imp - 1.0);
  fondo += uAria * uAriaF * (exp(-fuori * 26.0) * 0.85 + exp(-fuori * 6.0) * 0.22) * step(1.0, imp) * smoothstep(-1.5, 0.6, dot(normalize(vec2(p) + 0.001), normalize(vec2(-0.5, 0.8))));
  float bordo = smoothstep(1.0 + uPix, 1.0 - uPix, imp);
  if (bordo <= 0.0) { col = vec4(fondo, 1.0); return; }
  float t = -b - sqrt(max(0.0, disc));
  vec3 n = normalize(d * t + vec3(0.0, 0.0, uD));
  float s = sin(uQui.y), c = cos(uQui.y), la = asin(clamp(n.y * c + n.z * s, -1.0, 1.0)), dl = atan(n.x, n.z * c - n.y * s);
  float lo = uQui.x + dl;
  vec2 u1 = vec2(lo / 6.28318530718 + 0.5, 0.5 - la / 3.14159265359), u2 = vec2(fract(u1.x), u1.y), u3 = vec2(fract(u1.x + 0.5) - 0.5, u1.y);
  vec2 uv = fwidth(u2.x) <= fwidth(u3.x) + 1e-6 ? u2 : u3;
  vec3 k = texture(tBase, uv).rgb;
  if (uDetA > 0.0) { vec2 q = vec2((dl - uDet.x) * uDet.z, (uDet.y - la) * uDet.w); if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) { vec2 e = smoothstep(vec2(0.0), vec2(0.02), q) * smoothstep(vec2(1.0), vec2(0.98), q); k = mix(k, texture(tDet, q).rgb, e.x * e.y * uDetA); } }
  // rilievo: la superficie si inclina dove cambia la quota
  vec3 luce = normalize(vec3(-0.62, 0.72, 0.55)), N = n;
  float cl = max(0.12, cos(la));
  if (uRil > 0.0) {
    vec2 e = vec2(1.0 / 2048.0, 1.0 / 1024.0);
    float hx = quota(uv + vec2(e.x, 0.0)) - quota(uv - vec2(e.x, 0.0)), hy = quota(uv - vec2(0.0, e.y)) - quota(uv + vec2(0.0, e.y));
    vec3 est = normalize(cross(vec3(0.0, c, s), n)), nord = cross(n, est);
    N = normalize(n - uRil * (est * hx / cl + nord * hy));
  }
  float lum = dot(k, vec3(0.3, 0.55, 0.15)), dif = max(0.0, dot(N, luce)), piatta = max(0.0, dot(n, luce));
  vec3 v = -d, H = normalize(luce + v);
  float terra = uMetallo > 0.0 ? smoothstep(0.13, 0.3, lum) : 0.0;
  vec3 o = k * mix(1.0, 0.42 + 0.78 * dif, uOmbra) * (1.0 + uRil * 0.9 * (dif - piatta));
  if (uMetallo > 0.0) {
    // riflessi da studio fotografico: due pannelli di luce e il cielo
    vec3 r = reflect(d, N); float a = r.x * 0.55 + r.y * 0.83;
    float ban = smoothstep(0.32, 0.5, a) * (1.0 - smoothstep(0.62, 0.86, a)) * 0.75 + smoothstep(-0.5, -0.3, a) * (1.0 - smoothstep(-0.26, -0.05, a)) * 0.22;
    o = o * mix(1.0, 0.86, terra * uMetallo) + terra * uMetallo * (k * ban * 0.62 + vec3(1.0, 0.93, 0.76) * pow(max(0.0, dot(N, H)), 60.0) * 0.3);
    o = o / (1.0 + max(vec3(0.0), o - 0.86) * 0.8); // i riflessi non bruciano il colore
    o = mix(o, o * 0.86, terra * uMetallo * (1.0 - dif) * 0.8);
  }
  if (uMare > 0.0) { float acqua = smoothstep(0.02, 0.12, k.b - max(k.r, k.g * 0.98)); o += acqua * uMare * vec3(0.85, 0.93, 1.0) * (pow(max(0.0, dot(n, H)), 90.0) * 0.26 + pow(max(0.0, dot(n, H)), 9.0) * 0.08); }
  if (uVetro > 0.0) o += uVetro * vec3(1.0, 0.96, 0.86) * (pow(max(0.0, dot(n, H)), 40.0) * 0.4);
  float orlo = pow(1.0 - max(0.0, dot(n, v)), 3.0);
  o += uAria * uAriaF * orlo * 0.75;
  o *= mix(1.0, 0.72, orlo * uOmbra);
  col = vec4(mix(fondo, o, bordo), 1.0);
}`;
// come si illumina ogni stile
const LUCI = {
  lamina: { ril: 2.6, metallo: 1, mare: 0, ombra: 0.55, stelle: 0.55, vetro: 0, aria: [0.95, 0.72, 0.35], ariaF: 0.28, f1: [0.035, 0.035, 0.042], f2: [0.008, 0.008, 0.011] },
  terra: { ril: 2.6, metallo: 0, mare: 1, ombra: 0.45, stelle: 1, vetro: 0, aria: [0.36, 0.62, 1], ariaF: 0.95, f1: [0.006, 0.01, 0.024], f2: [0.002, 0.004, 0.01] },
  notte: { ril: 0.8, metallo: 0, mare: 0, ombra: 0.15, stelle: 1, vetro: 0, aria: [0.2, 0.42, 1], ariaF: 0.75, f1: [0.004, 0.009, 0.026], f2: [0.001, 0.003, 0.011] },
  atlante: { ril: 1.2, metallo: 0, mare: 0, ombra: 0.42, stelle: 0, vetro: 0.55, aria: [1, 1, 1], ariaF: 0.12, f1: [0.72, 0.83, 0.88], f2: [0.42, 0.58, 0.67], anello: 'ottone' },
  antica: { ril: 0.6, metallo: 0, mare: 0, ombra: 0.62, stelle: 0, vetro: 0.3, aria: [1, 0.78, 0.45], ariaF: 0.12, f1: [0.235, 0.15, 0.085], f2: [0.055, 0.032, 0.018], anello: 'ottone' },
};
export function webgl() { try { const c = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: false }); if (!c) return false; const e = c.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); return true; } catch (e) { return false; } }

export class Globo {
  constructor(el, opz) {
    this.el = el; this.opz = opz; this.attivo = false;
    this.c = document.createElement('canvas'); this.s = document.createElement('canvas'); el.append(this.c, this.s);
    this.xs = this.s.getContext('2d');
    this.v = { lon: 12, lat: 38, k: 1 }; this.margini = { a: 0, d: 0, b: 0, s: 0 }; this.maxK = 60;
    this.dita = matchMedia('(pointer: coarse)').matches; this.W = this.H = 0; this.muove = false; this.anim = 0; this.lampi = [];
    this.scena = new ScenaMondo(piana); this.scena.muta = true; this.scena.tacciPosti = true;
    this.stileId = 'lamina'; this.scelte = []; this.confronto = null;
    this.supporto = false; this.arredi = {};
    this.prepara();
    this.c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.persa = true; });
    this.c.addEventListener('webglcontextrestored', () => { this.persa = false; this.prepara(); this.ridipingi(); });
    this.gesti();
    this.oss = new ResizeObserver(() => { clearTimeout(this.tMis); this.tMis = setTimeout(() => this.misura(), this.W ? 120 : 0); }); this.oss.observe(el);
  }
  // ---------- scheda grafica ----------
  prepara() {
    const g = this.g = this.c.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'default', preserveDrawingBuffer: false });
    if (!g) throw new Error('webgl');
    const sh = (t, s) => { const q = g.createShader(t); g.shaderSource(q, s); g.compileShader(q); if (!g.getShaderParameter(q, g.COMPILE_STATUS)) throw new Error('shader ' + g.getShaderInfoLog(q)); return q; };
    const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, VERT)); g.attachShader(p, sh(g.FRAGMENT_SHADER, FRAG)); g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error('programma ' + g.getProgramInfoLog(p));
    this.p = p; this.u = {}; const n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const q = g.getActiveUniform(p, i).name; this.u[q] = g.getUniformLocation(p, q); }
    g.bindVertexArray(g.createVertexArray());
    const an = g.getExtension('EXT_texture_filter_anisotropic');
    const tex = (mip, rip) => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, rip ? g.REPEAT : g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, mip ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR); if (an && mip) g.texParameterf(g.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array([10, 12, 16, 255])); if (mip) g.generateMipmap(g.TEXTURE_2D); return t; };
    this.tBase = tex(true, true); this.tDet = tex(true, false); this.tRil = tex(false, true); this.det = null; this.rilievo = false;
    const im = new Image(); im.onload = () => { if (this.persa) return; g.bindTexture(g.TEXTURE_2D, this.tRil); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im); this.rilievo = true; this.chiedi(); }; im.src = 'arte/rilievo.webp';
    this.lato = Math.min(g.getParameter(g.MAX_TEXTURE_SIZE), this.dita ? 3072 : 4096);
  }
  misura() {
    const r = this.el.getBoundingClientRect(), W = Math.round(r.width), H = Math.round(r.height), dpr = Math.min(this.dita ? 1.6 : 2, devicePixelRatio || 1);
    if (!W || !H || (W === this.W && H === this.H && dpr === this.dpr)) return;
    if (this.W && this.opz.bloccaMisura && this.opz.bloccaMisura(W, H, this)) return;
    const prima = this.W; this.W = W; this.H = H; this.dpr = dpr;
    [this.c, this.s].forEach((c) => { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); c.style.cssText = `width:${W}px;height:${H}px`; });
    const eraMin = prima && this.v.k <= this.minK * 1.02; this.calcolaMinimo(); if (eraMin || this.v.k < this.minK) this.v.k = this.minK;
    this.assesta(0);
  }
  // il pannello laterale sposta il centro: il globo ci scivola, senza salti
  mettiMargini(m) {
    const a = { ...this.margini }; if (['a', 'd', 'b', 's'].every((q) => a[q] === m[q])) return; const T = this.attivo && this.W && !movimentoRidotto() ? 320 : 0, t0 = performance.now(); cancelAnimationFrame(this.animM);
    const eraMin = this.v.k <= (this.minK || 0) * 1.02, passo = () => { const t = T ? Math.min(1, (performance.now() - t0) / T) : 1, e = 1 - (1 - t) ** 3; for (const q of ['a', 'd', 'b', 's']) this.margini[q] = a[q] + (m[q] - a[q]) * e; if (this.W) { this.calcolaMinimo(); if (eraMin || this.v.k < this.minK) this.v.k = this.minK; } if (t < 1) { this.disegna(); this.animM = requestAnimationFrame(passo); } else if (this.attivo && this.W && !this.anim) this.assesta(0); };
    passo();
  }
  mettiConfronto(c) { if (this.confronto === c) return; this.confronto = c; this.scena.confronto = c; if (this.attivo) this.ridipingi(); else this.sporco = true; }
  zonaLibera() { const g = this.margini; return [g.s, g.a, this.W - g.d, this.H - g.b]; }
  // il piede di legno sta sotto e la base può finire dietro la barra: il globo resta grande e sale appena
  conSupporto() { return this.supporto && this.stileId === 'antica' && !this.confronto; }
  mettiSupporto(si) { const eraMin = this.v.k <= this.minK * 1.02; this.supporto = si; if (!this.W) return; this.calcolaMinimo(); if (eraMin || this.v.k < this.minK) this.v.k = this.minK; if (this.attivo) this.assesta(0); }
  arredo(n) { if (!this.arredi[n]) { const i = new Image(); this.arredi[n] = i; i.onload = () => this.chiedi(); i.src = `arte/${n}.webp`; } const i = this.arredi[n]; return i.complete && i.naturalWidth ? i : null; }
  calcolaMinimo() { const z = this.zonaLibera(); this.f = Math.max(this.W, this.H) * 1.25; const w = z[2] - z[0], h = z[3] - z[1], R = this.conSupporto() ? Math.min(w / 2.25, h / 2.56) : (Math.min(w, h) / 2) * ((LUCI[this.stileId] || {}).anello ? 0.85 : 0.93), D = Math.sqrt(1 + (this.f / R) ** 2); this.minK = this.f / ((D - 1) * RAGGIO); }
  get D() { return 1 + this.f / (this.v.k * RAGGIO); }
  // ---------- geometria: dalla vista ai gradi e ritorno ----------
  camera() {
    const z = this.zonaLibera(), D = this.D; let cy = (z[1] + z[3]) / 2;
    if (this.conSupporto()) { const R = this.f / Math.sqrt(D * D - 1), t = limita((this.v.k / this.minK - 1) / 1.3, 0, 1); cy = Math.min(cy, Math.max(z[1] + 1.24 * R, cy - 0.27 * R)) * (1 - t) + cy * t; }
    return { cx: (z[0] + z[2]) / 2, cy, D, s: Math.sin(this.v.lat * RAD), c: Math.cos(this.v.lat * RAD), f: this.f, l0: this.v.lon * RAD };
  }
  // alto: quanto sta sopra la superficie (0 = a terra). Ritorna [x, y, davanti]
  punto(lon, lat, alto = 0, q = this.camera()) {
    const a = lat * RAD, l = lon * RAD - q.l0, ca = Math.cos(a), sa = Math.sin(a), r = 1 + alto, x = ca * Math.sin(l), w = ca * Math.cos(l), y = q.c * sa - q.s * w, z = q.s * sa + q.c * w, d = q.D - z * r;
    // nascosto se sta dietro l'orizzonte e dentro il disco
    const X = (q.f * x * r) / d, Y = (q.f * y * r) / d, R = q.f / Math.sqrt(q.D * q.D - 1);
    return [q.cx + X, q.cy - Y, z * r > 1 / q.D || Math.hypot(X, Y) > R];
  }
  gradiA(px, py) {
    const q = this.camera(), X = (px - q.cx) / q.f, Y = (q.cy - py) / q.f, n = 1 / Math.hypot(X, Y, 1), b = -q.D * n, disc = b * b - (q.D * q.D - 1);
    if (disc < 0) return null;
    const t = -b - Math.sqrt(disc), x = X * n * t, y = Y * n * t, z = q.D - n * t, la = Math.asin(limita(y * q.c + z * q.s, -1, 1)) / RAD; let lo = this.v.lon + Math.atan2(x, z * q.c - y * q.s) / RAD;
    if (lo > 180) lo -= 360; if (lo < -180) lo += 360; return [lo, la];
  }
  // ---------- dipingere ----------
  mettiStile(id, stile) { const eraMin = this.v.k <= (this.minK || 0) * 1.02; this.stileId = id; if (this.W) { this.calcolaMinimo(); if (eraMin) this.v.k = this.minK; } this.scena.mettiStile(stile); this.scena.tema = id === 'lamina' ? TEMI.nero : undefined; this.versS = -1; this.ridipingi(); }
  tela(w, h) { if (!this.pennello) this.pennello = document.createElement('canvas'); const c = this.pennello; c.width = w; c.height = h; return c; }
  carica(t, c) { const g = this.g; g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, c); g.generateMipmap(g.TEXTURE_2D); }
  // tutto il mondo su un'immagine sola
  ridipingi() {
    if (this.persa || !this.W) { this.sporco = true; return; }
    this.sporco = false; this.scena.confronto = this.confronto;
    const w = this.lato, h = w / 2, c = this.tela(w, h), x = c.getContext('2d', { alpha: false }), sc = this.dita ? 2.1 : 2.2, area = { x: 0, y: 0, w, h }, k = w / sc / (360 * PG);
    x.fillStyle = '#0a0c10'; x.fillRect(0, 0, w, h);
    disegnaScena(x, this.scena, finta(area, sc, { k, x: w / sc / 2, y: h / sc / 2 }), area);
    this.carica(this.tBase, c); this.det = null;
    if (!DET.m) caricaDettagli().then((ok) => ok && this.rinfresca());
    this.assesta(0);
  }
  rinfresca() { clearTimeout(this.tRif); this.tRif = setTimeout(() => { if (this.attivo) this.ridipingi(); else this.sporco = true; }, 60); }
  // da vicino serve più nitidezza: si ridipinge solo la zona che si vede
  dettaglio(forza = false) {
    const { W, H, v, dpr } = this, serve = v.k * PG * dpr, haBase = this.lato / 360;
    if (serve < haBase * 1.25) { this.det = null; return; }
    // riquadro in gradi di ciò che si vede, relativo al centro
    let w = 0, s = 90, n = -90, tutto = false;
    for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) { const q = this.gradiA((W * i) / 10, (H * j) / 10); if (!q) { tutto = true; continue; } let dl = q[0] - v.lon; if (dl > 180) dl -= 360; if (dl < -180) dl += 360; w = Math.max(w, Math.abs(dl)); s = Math.min(s, q[1]); n = Math.max(n, q[1]); }
    const orizz = Math.acos(1 / this.D) / RAD; if (tutto) { w = Math.min(180, orizz / Math.max(0.2, Math.cos(v.lat * RAD))); s = Math.max(-90, v.lat - orizz); n = Math.min(90, v.lat + orizz); }
    if (n > 88 || s < -88 || w > 110) w = 180; else w = Math.min(180, w * 1.12 + 0.4); const m = (n - s) * 0.06 + 0.3; s = Math.max(-90, s - m); n = Math.min(90, n + m);
    const d0 = this.det;
    if (!forza && d0 && d0.w >= w * 0.94 && Math.abs(v.lon - d0.lon) + w * 0.9 <= d0.w && s * 1 >= d0.s - 0.01 && n <= d0.n + 0.01 && serve < d0.serve * 1.35) return;
    const max = this.dita ? 2048 : 3072; let px = serve; px = Math.min(px, max / (2 * w), max / (n - s)); if (px < haBase * 1.15) { this.det = null; return; }
    const tw = Math.max(64, Math.round(2 * w * px)), th = Math.max(64, Math.round((n - s) * px)), c = this.tela(tw, th), x = c.getContext('2d', { alpha: false }), sc = (px / (v.k * PG)) || 1, k = px / PG / sc;
    x.fillStyle = '#0a0c10'; x.fillRect(0, 0, tw, th);
    // a cavallo del cambio di data si dipinge due volte, spostando il mondo
    for (const giro of [0, 360, -360]) { const a = v.lon - w + giro, b = v.lon + w + giro; if (b < -180 || a > 180) continue; const area = { x: 0, y: 0, w: tw, h: th }, X0 = Math.max(0, (-180 - a) * px), X1 = Math.min(tw, (180 - a) * px); if (X1 - X0 < 1) continue; x.save(); x.beginPath(); x.rect(X0, 0, X1 - X0, th); x.clip(); const f = finta(area, sc, { k, x: -a * PG * k, y: n * PG * k }); f.rinfresca = () => this.rinfrescaDettaglio(); disegnaScena(x, this.scena, f, area); x.restore(); }
    this.carica(this.tDet, c); this.det = { lon: v.lon, w, s, n, serve: px };
  }
  rinfrescaDettaglio() { clearTimeout(this.tDett); this.tDett = setTimeout(() => { if (this.attivo && !this.muove) { this.dettaglio(true); this.scritte(); this.chiedi(); } }, 160); }
  // ---------- scritte sopra ----------
  scritte() {
    if (!DET.m || this.confronto) { this.scelte = []; return; }
    const vers = DET.versione; if (vers !== this.versS) { this.versS = vers; this.tutte = elencoScritte(piana); this.tutte.forEach((e) => { const q = piana.inv(e.xy[0], e.xy[1]); e.g = [q[0], q[1]]; e.b0 = [e.bw, e.bh]; }); }
    const q = this.camera(), k = this.v.k, p = k * PG, { W, H } = this, orizzonte = 1 / q.D + (1 - 1 / q.D) * 0.2, R = q.f / Math.sqrt(q.D * q.D - 1), buone = [];
    for (const e of this.tutte) {
      if (p < e.f[0] || p >= e.f[1]) continue;
      const a = e.g[1] * RAD, l = e.g[0] * RAD - q.l0, z = q.s * Math.sin(a) + q.c * Math.cos(a) * Math.cos(l); if (z < orizzonte) continue;
      const s = this.punto(e.g[0], e.g[1], 0, q); if (s[0] < 0 || s[0] > W || s[1] < 0 || s[1] > H) continue;
      e.xy = [s[0], s[1]]; e.z = z; if (e.b0[0]) { const r = (k * (z - 1 / q.D)) / (1 - 1 / q.D); e.bw = e.b0[0] * r * Math.cos(a); e.bh = e.b0[1] * r; } buone.push(e);
    }
    const inv = { inv: (x, y) => this.gradiA(x, y) || [NaN, NaN] };
    // le scritte non escono dal disco
    const st = this.scena.stile, osta = st && st.ostacoliGlobo ? st.ostacoliGlobo(k, (l) => { const s = this.punto(l.lon, l.lat, 0, q); return s[2] && Math.hypot(s[0] - q.cx, s[1] - q.cy) < R - 13 ? s : null; }, W, H) : [];
    this.scelte = scegliScritte(buone, p, 1, [4, 4, W - 4, H - 4], inv, osta, 15000, null, this.scena.stile && this.scena.stile.font).filter((e) => { const lar = e.punto ? e.w + 6 : e.w / 2, X = e.xy[0] - q.cx, Y = e.xy[1] - q.cy; return Math.hypot(Math.abs(X) + ((e.punto && e.sinistra) === (X < 0) || !e.punto ? lar : 0), Y) < R - 4; });
  }
  // ---------- un fotogramma ----------
  chiedi() { if (!this.coda && this.attivo !== false) this.coda = requestAnimationFrame(() => { this.coda = 0; this.disegna(); }); }
  disegna() {
    if (!this.attivo || this.persa || !this.W) return;
    const { g, u, v, dpr, c } = this, q = this.camera(), L = LUCI[this.confronto ? 'lamina' : this.stileId] || LUCI.lamina, D = q.D, R = q.f / Math.sqrt(D * D - 1);
    g.viewport(0, 0, c.width, c.height); g.useProgram(this.p);
    const f1 = (n, x) => u[n] && g.uniform1f(u[n], x), f3 = (n, a) => u[n] && g.uniform3fv(u[n], a);
    g.uniform2f(u.uC, q.cx * dpr, c.height - q.cy * dpr); f1('uF', q.f * dpr); f1('uD', D); f1('uDD', (D - 1) * (D + 1)); f1('uPix', Math.min(0.02, 0.8 / (R * dpr))); g.uniform2f(u.uQui, v.lon * RAD, v.lat * RAD);
    const dd = this.det; let rel = 0; if (dd) { rel = dd.lon - dd.w - v.lon; if (rel < -360) rel += 360; if (rel + dd.w > 180) rel -= 360; if (rel + dd.w < -180) rel += 360; g.uniform4f(u.uDet, rel * RAD, dd.n * RAD, 1 / (2 * dd.w * RAD), 1 / ((dd.n - dd.s) * RAD)); }
    f1('uDetA', dd ? 1 : 0); const vicino = limita((v.k - 6) / 14, 0, 1); // da vicino la luce si fa piatta: conta leggere
    f1('uRil', this.rilievo && !this.confronto ? L.ril * (1 - vicino * 0.75) : 0); f1('uMetallo', this.confronto ? 0 : L.metallo * (1 - vicino * 0.8)); f1('uMare', L.mare * (1 - vicino)); f1('uOmbra', L.ombra * (1 - vicino * 0.8)); f1('uStelle', L.stelle); f1('uVetro', L.vetro * (1 - vicino)); f3('uAria', L.aria); f1('uAriaF', L.ariaF); f3('uFondo1', L.f1); f3('uFondo2', L.f2);
    [[this.tBase, 'tBase'], [this.tDet, 'tDet'], [this.tRil, 'tRil']].forEach(([t, n], i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, t); if (u[n]) g.uniform1i(u[n], i); }); g.activeTexture(g.TEXTURE0);
    g.drawArrays(g.TRIANGLES, 0, 3);
    if (this.sopra(q, R, L)) this.chiedi();
  }
  // contorno di un paese proiettato sul globo
  profilo(x, k, q) {
    const cp = corpoPaese(k); if (!cp) return; if (!this.trS) this.trS = new Tracciati(mondo.archi, piana);
    const L = Math.min(1, livelloDettaglio(this.v.k)); x.beginPath();
    cp.poli.forEach((p) => { let dentro = false, primo = true; p.anelli[0].forEach((i) => { const a = this.trS.arcoLod(i < 0 ? ~i : i, L), n = a.length / 2; for (let j = 0; j < n; j++) { const z = (i < 0 ? n - 1 - j : j) * 2, lo = a[z] / PG, la = -a[z + 1] / PG, s = this.punto(lo, la, 0, q); if (!s[2] || Math.abs(lo) > 179.99 || Math.abs(la) > 89.9) { // il taglio a 180° e il polo non sono coste
          dentro = false; continue; } if (dentro && !primo) x.lineTo(s[0], s[1]); else x.moveTo(s[0], s[1]); dentro = true; primo = false; } }); });
  }
  sopra(q, R, L) {
    const { xs: x, dpr, W, H, v } = this, ora = performance.now(); let vivo = false;
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
    if (this.sorvolo) { this.profilo(x, this.sorvolo, q); x.lineWidth = 2; x.strokeStyle = this.stileId === 'atlante' || this.stileId === 'antica' ? '#5b2b12' : '#fff3cf'; x.stroke(); }
    this.lampi = this.lampi.filter((l) => ora - l.t0 < 1500);
    this.lampi.forEach((l) => { const t = (ora - l.t0) / 1500; this.profilo(x, l.k, q); x.globalAlpha = (1 - t) ** 2 * 0.85; x.fillStyle = '#fff'; x.fill(); x.globalAlpha = 1 - t; x.lineWidth = 2 + 10 * t; x.strokeStyle = '#f7e2ab'; x.stroke(); x.globalAlpha = 1; vivo = true; });
    const st = this.scena.stile;
    this.scelte.forEach((e) => { const s = this.punto(e.g[0], e.g[1], 0, q); e.xy = [s[0], s[1]]; e.su = s[2]; });
    if (!this.confronto) { const l = dati.posti.map((p) => this.punto(p.lon, p.lat, 0, q)); this.scelte.forEach((e) => { e.spillo = !!e.punto && l.some((s) => s[2] && Math.abs(s[0] - e.xy[0]) < 8 && Math.abs(s[1] - e.xy[1]) < 8); }); scrivi(x, this.scelte.filter((e) => e.su), (p) => p, 1, (e) => this.scena.colore(e), st && st.font); }
    if (st && st.sopraGlobo && !this.confronto) st.sopraGlobo(x, v.k, (l) => { const s = this.punto(l.lon, l.lat, 0, q); return s[2] && Math.hypot(s[0] - q.cx, s[1] - q.cy) < R - 13 ? s : null; }, W, H);
    if (this.percorso) vivo = this.disegnaPercorso(x, q, ora) || vivo;
    this.spilli = [];
    if (!this.confronto) {
      const r = Math.min(1, 0.78 + v.k * 0.04), l = []; dati.posti.forEach((p) => { const s = this.punto(p.lon, p.lat, 0, q); if (s[2]) { l.push(s); this.spilli.push({ p, x: s[0], y: s[1] }); } });
      if (st && st.posto) l.forEach((s) => st.posto(x, s[0], s[1], r)); else {
      l.forEach((s) => { x.beginPath(); x.arc(s[0], s[1] + 0.6, 6.2 * r, 0, 7); x.fillStyle = 'rgba(6,7,10,.45)'; x.fill(); }); x.lineWidth = 2; x.strokeStyle = '#0b0c0f'; x.fillStyle = '#ffd76f'; l.forEach((s) => { x.beginPath(); x.arc(s[0], s[1], 4.2 * r, 0, 7); x.fill(); x.stroke(); });
      }
    }
    if (!this.confronto) dati.mete.forEach((p) => { const s = this.punto(p.lon, p.lat, 0, q); if (s[2]) { segnoMeta(x, s[0], s[1], Math.min(1, 0.78 + v.k * 0.04), st && st.meta); this.spilli.push({ p, x: s[0], y: s[1] }); } });
    // meridiano d'ottone, da solo o con il supporto in legno: immagini calcolate intorno a una sfera di raggio noto. Sta davanti a tutto
    if (L.anello && v.k < this.minK * 3) { const su = this.conSupporto(), i = this.arredo(su ? 'supporto' : 'anello'), g = su ? [1.2, 1.3, 1.72] : [1.22, 1.36, 1.22]; if (i) { x.globalAlpha = limita(2 - (v.k / this.minK - 1) / (su ? 1 : 0.7), 0, 1); x.drawImage(i, q.cx - g[0] * R, q.cy - g[1] * R, 2 * g[0] * R, (g[1] + g[2]) * R); x.globalAlpha = 1; } }
    return vivo;
  }
  // ---------- percorso di un viaggio: archi nel cielo ----------
  mettiPercorso(punti, tratte = null) { const a = tratte ? tratte.flatMap((q) => (q.volo && q.vera ? [{ p: q.punti.map((p, i) => [p[0], p[1], 0.002 + 0.035 * Math.sin((Math.PI * i) / (q.punti.length - 1))]), km: Math.max(0.01, lunghezza(q.punti)) }] : q.volo ? archi(q.punti) : [{ p: q.punti.map((p) => [p[0], p[1], 0.0015]), km: Math.max(0.01, lunghezza(q.punti)), terra: true }])) : punti && punti.length > 1 ? archi(punti) : []; this.percorso = a.length ? { a, t0: performance.now() } : null; this.chiedi(); }
  disegnaPercorso(x, q, ora) {
    const { a, t0 } = this.percorso, tot = a.reduce((s, r) => s + r.km, 0), dur = Math.min(5200, 1000 + a.length * 520), t = movimentoRidotto() ? 1 : Math.min(1, (ora - t0) / dur); let resta = tot * (1 - (1 - t) ** 2), testa = null;
    const aria = new Path2D(), terra = new Path2D(), tratto = (g, col, l, tratti) => { x.lineWidth = l; x.strokeStyle = col; x.setLineDash(tratti || []); x.stroke(g); x.setLineDash([]); };
    x.lineCap = 'round'; x.lineJoin = 'round';
    a.forEach((r) => { if (resta <= 0) return; const n = resta >= r.km ? r.p.length : Math.max(2, Math.ceil((r.p.length * resta) / r.km)); const w = r.terra ? terra : aria; let su = false; for (let i = 0; i < n; i++) { const s = this.punto(r.p[i][0], r.p[i][1], r.p[i][2], q); if (s[2]) { if (su) w.lineTo(s[0], s[1]); else w.moveTo(s[0], s[1]); testa = s; } su = s[2]; } resta -= r.km; });
    const T = (this.scena.stile && this.scena.stile.percorso) || { c: '#ffd76f', alone: 'rgba(8,9,12,.55)', testa: '#fff' };
    tratto(aria, T.alone, 5); tratto(terra, T.alone, 5); tratto(terra, T.c, 2.4); tratto(aria, T.c, 2.4, [7, 6]);
    if (t < 1 && testa) { x.beginPath(); x.arc(testa[0], testa[1], 5.5, 0, 7); x.fillStyle = T.testa; x.fill(); }
    return t < 1;
  }
  lampo(k) { this.lampi.push({ k, t0: performance.now() }); this.chiedi(); }
  passa(k) { if ((this.sorvolo || '') === (k || '')) return; this.sorvolo = k || ''; this.chiedi(); }
  spilloA(pt, raggio) { let b = null, d = raggio; (this.spilli || []).forEach((s) => { const q = Math.hypot(s.x - pt[0], s.y - pt[1]); if (q < d) { d = q; b = s.p; } }); return b; }
  paeseA(pt) { const q = this.gradiA(pt[0], pt[1]); return q ? paeseDi(q[0], q[1], (16 / (this.v.k * PG)) * 111) : ''; }
  // ---------- muoversi ----------
  vincola(v) { v.k = limita(v.k, this.minK, this.maxK); v.lat = limita(v.lat, -86, 86); if (v.lon > 180) v.lon -= 360; if (v.lon < -180) v.lon += 360; return v; }
  accendi(si) { this.attivo = si; this.el.hidden = !si; if (!si) { this.annulla(); this.lampi = []; return; } this.misura(); if (this.sporco || !this.W) this.ridipingi(); this.assesta(0); }
  annulla() { if (this.anim) cancelAnimationFrame(this.anim); this.anim = 0; clearTimeout(this.tAss); if (this.fineVolo) { const f = this.fineVolo; this.fineVolo = null; f(); } }
  assesta(ms = 90) { clearTimeout(this.tAss); const fai = () => { this.muove = false; if (!this.attivo || !this.W) return; this.dettaglio(); this.scritte(); this.chiedi(); if (this.opz.suVista) this.opz.suVista(); }; if (ms) this.tAss = setTimeout(fai, ms); else fai(); }
  // punti [lon, lat] da inquadrare tutti insieme
  veduta(punti, { maxK = 5.5, aria = 0.82 } = {}) {
    let x = 0, y = 0, z = 0; punti.forEach(([lo, la]) => { const c = Math.cos(la * RAD); x += c * Math.cos(lo * RAD); y += c * Math.sin(lo * RAD); z += Math.sin(la * RAD); });
    const m = Math.hypot(x, y, z) || 1, lon = Math.atan2(y, x) / RAD, lat = Math.asin(limita(z / m, -1, 1)) / RAD, zo = this.zonaLibera(), prova = { lon, lat, k: Math.min(maxK, this.maxK) }, prima = this.v;
    // stringo finché ci stanno tutti
    for (let i = 0; i < 40; i++) { this.v = this.vincola({ ...prova }); const q = this.camera(), w = (zo[2] - zo[0]) * aria / 2, h = (zo[3] - zo[1]) * aria / 2; if (prova.k <= this.minK || punti.every(([lo, la]) => { const s = this.punto(lo, la, 0, q); return s[2] && Math.abs(s[0] - q.cx) <= w && Math.abs(s[1] - q.cy) <= h; })) break; prova.k *= 0.86; }
    const r = this.v; this.v = prima; return r;
  }
  vai(v, durata = null) {
    this.annulla(); v = this.vincola({ ...this.v, ...v });
    if (!this.W || durata === 0 || movimentoRidotto() || !this.attivo) { Object.assign(this.v, v); this.assesta(0); return Promise.resolve(); }
    const a = { ...this.v }, km = distanzaKm([a.lon, a.lat], [v.lon, v.lat]), la0 = Math.log(a.k), la1 = Math.log(v.k), T = durata || limita(500 + km * 0.09 + Math.abs(la1 - la0) * 260, 420, 2000), t0 = performance.now(); let dl = v.lon - a.lon; if (dl > 180) dl -= 360; if (dl < -180) dl += 360;
    const salto = Math.min(Math.max(0, Math.min(la0, la1) - Math.log(this.minK)), (km / 9000) * 1.6); this.muove = true;
    return new Promise((ok) => { this.fineVolo = ok; const passo = () => { const t = limita((performance.now() - t0) / T, 0, 1), e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; Object.assign(this.v, { lon: a.lon + dl * e, lat: a.lat + (v.lat - a.lat) * e, k: Math.exp(la0 + (la1 - la0) * e - salto * Math.sin(Math.PI * e)) }); this.vincola(this.v); if (t < 1) { this.disegna(); this.anim = requestAnimationFrame(passo); } else { Object.assign(this.v, v); this.anim = 0; this.fineVolo = null; this.assesta(0); ok(); } }; this.anim = requestAnimationFrame(passo); });
  }
  zoomDi(f, durata = 280) { return this.vai({ k: this.v.k * f }, durata); }
  // sposta tenendo il punto toccato sotto il dito
  trascina(dx, dy) { const v = this.v, g = 1 / (v.k * RAGGIO * RAD); v.lon -= (dx * g) / Math.max(0.25, Math.cos(v.lat * RAD)); v.lat += dy * g; this.vincola(v); }
  gesti() {
    const e = this.el, dita = new Map(); let mosso = false, multi = false, t0 = 0, giu = null, storia = [], tocco = false;
    const loc = (ev) => { const r = e.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
    e.addEventListener('pointerdown', (ev) => { if (ev.pointerType === 'mouse' && ev.button) return; const p = loc(ev); if (!dita.size) { mosso = false; multi = false; t0 = performance.now(); giu = p; storia = []; tocco = this.muove && !!this.anim; } dita.set(ev.pointerId, p); if (dita.size > 1) multi = true; try { e.setPointerCapture(ev.pointerId); } catch (er) { /* già finito */ } this.annulla(); this.muove = true; });
    e.addEventListener('pointermove', (ev) => {
      const q = dita.get(ev.pointerId); if (!q) { if (ev.pointerType === 'mouse' && this.opz.suPassaggio && !this.muove) this.opz.suPassaggio(loc(ev)); return; }
      const p = loc(ev);
      if (dita.size === 1) { if (!mosso) { if (Math.hypot(p[0] - giu[0], p[1] - giu[1]) < (ev.pointerType === 'mouse' ? 4 : 9)) return; mosso = true; this.toccata = true; dita.set(ev.pointerId, p); storia = [[performance.now(), ...p]]; e.classList.add('presa'); return; } this.trascina(p[0] - q[0], p[1] - q[1]); storia.push([performance.now(), ...p]); if (storia.length > 12) storia.shift(); }
      else if (dita.size === 2) { const altro = [...dita.entries()].find(([id]) => id !== ev.pointerId)[1], d0 = Math.hypot(q[0] - altro[0], q[1] - altro[1]), d1 = Math.hypot(p[0] - altro[0], p[1] - altro[1]), m0 = [(q[0] + altro[0]) / 2, (q[1] + altro[1]) / 2], m1 = [(p[0] + altro[0]) / 2, (p[1] + altro[1]) / 2]; this.zoomSu(m1, d0 > 8 ? d1 / d0 : 1); this.trascina(m1[0] - m0[0], m1[1] - m0[1]); mosso = true; this.toccata = true; storia = []; }
      dita.set(ev.pointerId, p); this.chiedi();
    });
    const fine = (ev) => {
      if (!dita.delete(ev.pointerId)) return; if (dita.size) { storia = []; return; } e.classList.remove('presa');
      if (!mosso) { this.muove = false; if (ev.type === 'pointerup' && !multi && !tocco && performance.now() - t0 < 600) this.opz.suTocco(loc(ev)); else this.assesta(0); return; }
      const ora = performance.now(), da = storia.find((s) => ora - s[0] < 110), a = storia[storia.length - 1], dt = da && a ? a[0] - da[0] : 0; let vx = dt > 12 ? (a[1] - da[1]) / dt : 0, vy = dt > 12 ? (a[2] - da[2]) / dt : 0;
      if (ev.type === 'pointercancel' || Math.hypot(vx, vy) < 0.1 || movimentoRidotto()) { this.assesta(70); return; }
      const lim = 3 / Math.max(3, Math.hypot(vx, vy)); vx *= lim; vy *= lim; let prima = ora;
      const passo = () => { const t = performance.now(), d = Math.min(40, t - prima); prima = t; this.trascina(vx * d, vy * d); const f = Math.exp(-d / 520); vx *= f; vy *= f; this.disegna(); if (Math.hypot(vx, vy) > 0.02) this.anim = requestAnimationFrame(passo); else { this.anim = 0; this.assesta(30); } };
      this.anim = requestAnimationFrame(passo);
    };
    e.addEventListener('pointerup', fine); e.addEventListener('pointercancel', fine); e.addEventListener('pointerleave', () => this.opz.suPassaggio && this.opz.suPassaggio(null));
    e.addEventListener('wheel', (ev) => { ev.preventDefault(); this.toccata = true; if (this.anim) this.annulla(); this.muove = true; const d = ev.deltaY * (ev.deltaMode === 1 ? 18 : ev.deltaMode === 2 ? 300 : 1) * (ev.ctrlKey ? 4 : 1); this.zoomSu(loc(ev), Math.exp(-limita(d, -240, 240) * 0.0022)); this.chiedi(); this.assesta(170); }, { passive: false });
    e.addEventListener('keydown', (ev) => { const m = { ArrowLeft: [90, 0], ArrowRight: [-90, 0], ArrowUp: [0, 90], ArrowDown: [0, -90] }[ev.key]; if (ev.target !== e) return; if (m) { ev.preventDefault(); this.toccata = true; const v0 = { ...this.v }; this.trascina(m[0], m[1]); const v1 = { ...this.v }; Object.assign(this.v, v0); this.vai(v1, 220); } else if (ev.key === '+' || ev.key === '=') this.zoomDi(1.7); else if (ev.key === '-') this.zoomDi(1 / 1.7); else if (ev.key === 'Enter') { const q = this.camera(); this.opz.suTocco([q.cx, q.cy]); } });
  }
  // zoom verso un punto dello schermo
  zoomSu(pt, f) { const a = this.gradiA(pt[0], pt[1]); this.v.k *= f; this.vincola(this.v); if (!a || f === 1) return; const b = this.gradiA(pt[0], pt[1]); if (!b) return; let dl = a[0] - b[0]; if (dl > 180) dl -= 360; if (dl < -180) dl += 360; if (Math.abs(dl) > 40) return; this.v.lon += dl; this.v.lat += a[1] - b[1]; this.vincola(this.v); }
}
// archi di cerchio massimo, più alti quanto più sono lunghi: [lon, lat, quota]
export function archi(pt) {
  const o = [], xyz = ([lo, la]) => [Math.cos(la * RAD) * Math.cos(lo * RAD), Math.cos(la * RAD) * Math.sin(lo * RAD), Math.sin(la * RAD)];
  for (let i = 1; i < pt.length; i++) { const a = xyz(pt[i - 1]), b = xyz(pt[i]), w = Math.acos(limita(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1)); if (w < 1e-4) continue; const n = Math.max(24, Math.ceil(w / RAD / 1.5)), h = Math.min(0.22, w * 0.16), p = []; for (let j = 0; j <= n; j++) { const t = j / n, s = Math.sin(w), A = Math.sin((1 - t) * w) / s, B = Math.sin(t * w) / s, q = [0, 1, 2].map((z) => a[z] * A + b[z] * B); p.push([Math.atan2(q[1], q[0]) / RAD, Math.asin(limita(q[2], -1, 1)) / RAD, Math.sin(Math.PI * t) * h]); } o.push({ p, km: w * 6371 }); }
  return o;
}
