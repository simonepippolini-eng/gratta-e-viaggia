// Il terreno vero in tre dimensioni: le montagne attorno a un'uscita, con sopra le foto dall'aereo (o dal satellite), la luce del sole di quell'ora, le ombre delle creste e il tempo che faceva.
// Quote: Mapterhorn (rilievi pubblici, anche col laser), se manca Terrain Tiles. Foto: gli enti pubblici di foto-aeree.js, se mancano Sentinel-2 cloudless 2016 di EOX. A tutti arrivano solo i riquadri di mappa, mai il percorso.
import { limita } from './base.js';
import { riquadro } from './quote.js';
import { RIQUADRI } from './terra3d.js';
import { fontiQui, prendi } from './foto-aeree.js';
import { atmosfera, NA, NE } from './atmosfera.js';
import { meno, punto, croce, unita } from './vettori.js';
import { Cinema } from './cinema.js';

const RAD = Math.PI / 180, MONDO = 40075016.686;
const merc = (lat) => (1 - Math.log(Math.tan(lat * RAD) + 1 / Math.cos(lat * RAD)) / Math.PI) / 2;
export const CAMPO = 50 * RAD; // il campo visivo in altezza
// ---------- Matrici ----------
export { meno, punto, croce, unita };
function matrice(C, R, U, F, tx, ty, n, f) { const A = (f + n) / (f - n), B = (-2 * f * n) / (f - n); return new Float32Array([R[0] / tx, U[0] / ty, F[0] * A, F[0], R[1] / tx, U[1] / ty, F[1] * A, F[1], R[2] / tx, U[2] / ty, F[2] * A, F[2], -punto(R, C) / tx, -punto(U, C) / ty, -punto(F, C) * A + B, -punto(F, C)]); }
// Da dove si guarda (C) e cosa (T): torna la matrice e come passare dal terreno allo schermo
export function guarda(C, T, W, H, vicino, lontano) {
  const F = unita(meno(T, C)), R = unita(croce(F, [0, 0, 1])), U = croce(R, F), ty = Math.tan(CAMPO / 2), tx = (ty * W) / H, m = matrice(C, R, U, F, tx, ty, vicino, lontano);
  return { m, C, F, R, U, tx, ty, W, H, vicino, lontano, su: (p) => { const d = meno(p, C), z = punto(d, F); return z <= vicino ? null : [(W / 2) * (1 + punto(d, R) / z / tx), (H / 2) * (1 - punto(d, U) / z / ty), z]; } };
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
const ARIA = `vec3 pellicola(vec3 o) { o *= 0.86; o = clamp((o * (2.51 * o + 0.03)) / (o * (2.43 * o + 0.59) + 0.14), 0.0, 1.0); float l = dot(o, vec3(0.3, 0.55, 0.15)); return clamp(l + (o - l) * 1.14, 0.0, 1.0); }
uniform vec3 uC, uS, uCaldo, uGrigio; uniform float uNebbia, uChiuso, uGrezzo; uniform sampler2D uCielo;
// per i riflessi si tiene la luce com'è, senza comprimerla
vec4 esce(vec3 o) { return vec4(uGrezzo > 0.5 ? sqrt(min(o, vec3(4.0)) * 0.25) : pellicola(o), 1.0); }
// il cielo calcolato da atmosfera.js; quando è coperto diventa grigio, più chiaro in alto
vec3 cielo(vec3 d) { float h = max(d.z, 0.0), ca = dot(normalize(d.xy + 1e-4), normalize(uS.xy + 1e-4)); vec3 c = texture(uCielo, vec2(sqrt(max(0.0, 0.5 - 0.5 * ca)) * ${((NA - 1) / NA).toFixed(4)} + ${(0.5 / NA).toFixed(5)}, sqrt(h) * ${((NE - 1) / NE).toFixed(4)} + ${(0.5 / NE).toFixed(5)})).rgb; return mix(c, uGrigio * (0.82 + 0.30 * h), uChiuso * 0.94); }
vec3 colSole(vec3 d) { float s = max(dot(d, uS), 0.0); return uCaldo * (pow(s, 90.0) * 0.22 + pow(s, 1400.0) * 1.6 + smoothstep(0.99988, 0.99996, s) * 9.0) * (1.0 - uChiuso); }`;
// Il rumore sta in una figura piccola che si ripete: costa una lettura sola, e i telefoni ringraziano
const RUMORE = `uniform sampler2D uCaso; float rum(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return textureLod(uCaso, (i + f + 0.5) / 256.0, 0.0).r; }`;
const NUVOLE = `uniform float uT, uNuv, uCop; uniform vec2 uVento;
// da dove passa il sole fra le nuvole: la stessa figura fa le ombre sul terreno e i raggi nell'aria. uCop: quanto cielo era coperto
float nuvole(vec3 p) { vec2 q = (p.xy - uS.xy / max(uS.z, 0.2) * p.z) / uNuv + uVento * uT; float so = mix(0.20, 0.74, uCop); return smoothstep(so - 0.09, so + 0.11, rum(q) * 0.62 + rum(q * 2.7 + 5.3) * 0.38); }`;
const TF = `#version 300 es
precision highp float; precision highp sampler2DArray; precision highp usampler2D; in vec3 vP; in vec2 vT; uniform sampler2D uFoto, uNorm; uniform sampler2DArray uFini; uniform usampler2D uIndice; uniform vec4 uGriglia; uniform vec3 uGuad, uLuce, uOmbra; uniform vec2 uManto; uniform float uHaFoto, uDentro, uVerde, uZ0, uDett, uEspo; out vec4 col;
${ARIA}
${RUMORE}
${NUVOLE}
float strati(vec2 q) { return rum(q) * 0.5 + rum(q * 2.13 + 7.1) * 0.27 + rum(q * 4.31 + 3.7) * 0.15 + rum(q * 9.1 + 1.3) * 0.08; }
float ce(ivec2 c) { return all(greaterThanEqual(c, ivec2(0))) && all(lessThan(c, ivec2(uGriglia.w))) && texelFetch(uIndice, c, 0).r > 0u ? 1.0 : 0.0; }
void main() {
  if (uDentro > 0.0 && max(abs(vP.x), abs(vP.y)) < uDentro) discard;
  vec2 gq = vec2(vP.x, -vP.y) * uGriglia.x + uGriglia.yz, gx = dFdx(gq), gy = dFdy(gq);
  vec4 q = texture(uNorm, vT); vec2 nx = q.xy * 2.0 - 1.0; vec3 N = vec3(nx, sqrt(max(0.02, 1.0 - dot(nx, nx)))); float ripido = 1.0 - N.z;
  vec3 D = vP - uC; float d = length(D); D /= d; float alt = vP.z + uZ0, fine = 0.0; vec3 b = vec3(0.0);
  // le foto fini stanno solo lungo il percorso; al bordo sfumano in quella larga
  if (uGriglia.w > 0.0) { ivec2 c = ivec2(floor(gq)); if (ce(c) > 0.5) { vec2 f = fract(gq); fine = mix(smoothstep(0.0, 0.5, f.x), 1.0, ce(c - ivec2(1, 0))) * mix(smoothstep(1.0, 0.5, f.x), 1.0, ce(c + ivec2(1, 0))) * mix(smoothstep(0.0, 0.5, f.y), 1.0, ce(c - ivec2(0, 1))) * mix(smoothstep(1.0, 0.5, f.y), 1.0, ce(c + ivec2(0, 1))); b = textureGrad(uFini, vec3(clamp(f, 0.002, 0.998), float(texelFetch(uIndice, c, 0).r - 1u)), gx, gy).rgb; } }
  float vicino = uDett * (1.0 - smoothstep(900.0, 5200.0, d)) * mix(1.0, 0.30, fine), g = 0.0;
  if (vicino > 0.01) { // il dettaglio che la foto non ha, visto da tre lati: sulle pareti non si stira
    vec3 e = vP * 0.045, w = pow(abs(vec3(N.xy * 1.3, N.z)), vec3(4.0)); w /= w.x + w.y + w.z; float a = strati(e.xy) * w.z + strati(e.yz + 9.0) * w.x + strati(e.xz + 17.0) * w.y; vec2 k = vec2(strati(e.xy + vec2(0.35, 0.0) + e.z * 0.6), strati(e.xy + vec2(0.0, 0.35) + e.z * 0.6)) - strati(e.xy + e.z * 0.6); N = normalize(vec3(N.xy - k * vicino * (0.35 + ripido * 2.0), N.z)); g = (a - 0.5) * vicino * (1.0 + ripido * 0.9); }
  if (uHaFoto > 0.5) { vec3 larga = texture(uFoto, vT, 0.0).rgb; b = mix(larga, b, fine); b = mix(b, texture(uFoto, vT, 3.5).rgb, smoothstep(0.42, 0.66, ripido) * uDett * 0.85); b = pow(b * uGuad, vec3(1.45)) * uEspo; float l = dot(b, vec3(0.3, 0.55, 0.15)); b = max(vec3(0.0), l + (b - l) * 1.10) / (0.80 + 0.55 * l); float blu = clamp((b.b - max(b.r, b.g)) / (b.b + 0.015), 0.0, 1.0); b = mix(b, vec3(0.97, 1.0, 1.05) * l, min(1.0, blu * 2.2) * 0.72); } // le ombre nelle foto sono blu: la terra no
  // frena rocce e neve
  else { vec3 prato = vec3(0.30, 0.37, 0.19), bosco = vec3(0.16, 0.24, 0.14), roccia = vec3(0.47, 0.44, 0.40), neve = vec3(0.90, 0.93, 0.97); b = mix(prato, bosco, smoothstep(0.25, 0.75, rum(vP.xy * 0.004) + 0.2)); b = mix(b, prato * 1.2, smoothstep(uVerde - 300.0, uVerde + 100.0, alt)); b = mix(b, roccia, max(smoothstep(0.18, 0.42, ripido), smoothstep(uVerde + 200.0, uVerde + 800.0, alt))); b = mix(b, neve, smoothstep(uVerde + 900.0, uVerde + 1400.0, alt + rum(vP.xy * 0.01) * 300.0) * (1.0 - smoothstep(0.35, 0.6, ripido))); }
  b *= 1.0 + g * 0.8;
  // la neve che c'era a terra quel giorno: non sta sulle pareti, e nei boschi si vede a metà
  if (uManto.x > 0.0) { float l = dot(b, vec3(0.3, 0.55, 0.15)), sn = smoothstep(uManto.y - 170.0, uManto.y + 170.0, alt + (rum(vP.xy * 0.006) - 0.5) * 280.0 + (rum(vP.xy * 0.045) - 0.5) * 90.0) * (1.0 - smoothstep(0.24, 0.46, ripido + (rum(vP.xy * 0.03) - 0.5) * 0.14)) * mix(0.42, 1.0, smoothstep(0.03, 0.13, l)) * uManto.x; b = mix(b, vec3(0.80, 0.84, 0.90) * (0.86 + 0.30 * l), sn); }
  float s = max(dot(N, uS), 0.0) * q.z * mix(0.30, 1.0, nuvole(vP)), c = q.w;
  vec3 o = b * (uOmbra * c * (0.70 + 0.30 * N.z) + uLuce * s);
  o += b * b * uLuce * 0.10 * c; // un po' di luce rimbalzata dai versanti
  float neb = 1.0 - exp(-pow(d / uNebbia, 1.35)); neb *= mix(1.0, 0.55, smoothstep(0.0, 2600.0, vP.z)); vec3 a = cielo(normalize(vec3(D.xy, max(D.z, 0.03)))) * 0.92;
  o = mix(o, a, clamp(neb, 0.0, 1.0)); col = esce(o);
}`;
const CV = `#version 300 es
layout(location=0) in vec2 p; out vec2 v; void main() { v = p; gl_Position = vec4(p, 0.9999, 1.0); }`;
const CF = `#version 300 es
precision highp float; in vec2 v; uniform vec3 uR, uU, uF, uLuce; uniform vec2 uCampo; out vec4 col;
${ARIA}
${RUMORE}
${NUVOLE}
float batuffoli(vec2 q) { return rum(q) * 0.46 + rum(q * 2.17 + 4.0) * 0.27 + rum(q * 4.6 + 1.7) * 0.15 + rum(q * 9.7 + 8.2) * 0.08 + rum(q * 21.0) * 0.04; }
void main() { vec3 d = normalize(uF + uR * v.x * uCampo.x + uU * v.y * uCampo.y); vec3 o = cielo(d) + colSole(d);
  // le nuvole: un manto piatto in alto, più chiare dalla parte del sole
  if (d.z > 0.012) { vec2 q = d.xy / (d.z + 0.09) * 1.25 + uVento * uT * 2.5; float so = mix(0.70, 0.22, uCop), n = batuffoli(q), k = smoothstep(so, so + 0.26, n); if (k > 0.0) { float n2 = batuffoli(q + normalize(uS.xy + 1e-4) * 0.16), lit = clamp(0.58 + (n - n2) * 3.2 - k * 0.30, 0.0, 1.0); float verso = pow(max(dot(d, uS), 0.0), 8.0); vec3 nu = mix(uGrigio * 0.62, uGrigio * 0.80 + uLuce * (0.26 + 0.5 * verso * (1.0 - k)), lit); nu = mix(nu, uGrigio * (0.70 + 0.25 * lit), uChiuso); o = mix(o, nu, k * smoothstep(0.012, 0.14, d.z) * 0.92); } }
  col = esce(o); }`;
// La luce nell'aria: si cammina dall'occhio al terreno e a ogni passo si guarda se lì arriva il sole. uBuio dice, per ogni posto, fino a che altezza l'aria è all'ombra delle creste: sopra è luce, sotto no, e fra una cima e l'altra vengono fuori i raggi
const RAGGI = (n) => `uniform sampler2D uBuioA, uBuioB; uniform vec3 uSole, uAzzurro; uniform vec2 uLati; uniform float uAria, uAlta;
float buio(vec2 p) { vec2 a = abs(p); return max(a.x, a.y) < uLati.x * 0.49 ? texture(uBuioA, vec2(p.x / uLati.x + 0.5, 0.5 - p.y / uLati.x)).r : texture(uBuioB, clamp(vec2(p.x / uLati.y + 0.5, 0.5 - p.y / uLati.y), 0.002, 0.998)).r; }
vec4 raggi(vec3 fine) {
  vec3 D = fine - uC; float d = length(D); D /= d; d = min(d, uLati.y * 0.7); float mu = dot(D, uS), fase = 0.30 + 1.4 * pow(max(0.0, 0.5 + 0.5 * mu), 4.0) + 1.7 * pow(max(mu, 0.0), 20.0), g = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), tau = 0.0, somma = 0.0, prima = 0.0;
  for (int i = 0; i < ${n}; i++) { float u = (float(i) + g) / ${n}.0, t = d * pow(u, 1.7), dt = t - prima; prima = t; vec3 p = uC + D * t; float den = exp(-max(p.z, 0.0) / uAlta) * (0.45 + 1.1 * rum(p.xy / (uAlta * 2.6) + vec2(uT * 0.012, p.z / uAlta * 0.8))); float dens = uAria * den * dt; tau += dens; float l = smoothstep(-0.02, 0.09, (p.z - buio(p.xy)) / uAlta) * mix(0.03, 1.2, pow(nuvole(p), 1.7)); somma += dens * l * exp(-tau * 0.8); }
  float passa = exp(-tau * 0.46), L = somma * fase * 1.15; L = L / (1.0 + 0.85 * L); return vec4(uSole * L * 0.92 + uAzzurro * (1.0 - passa), passa); // il colore del sole resta oro anche dove la luce è tanta
}`;
const VOL = `#version 300 es
precision highp float; uniform vec3 uC, uS; out vec4 col;
${RUMORE}
${NUVOLE}
${RAGGI(30)}
`;
export const GLSL = { ARIA, RUMORE, NUVOLE, RAGGI };
// Quello che si muove nell'aria vicino all'occhio: gocce, fiocchi, pulviscolo in controluce. uTipo: 0 pioggia, 1 neve, 2 pulviscolo
const PV = `#version 300 es
precision highp float; layout(location=0) in vec2 k; layout(location=1) in vec4 s; uniform mat4 uM; uniform vec3 uC, uDir, uR, uU; uniform float uT, uTipo, uQuanti, uLato; uniform vec2 uSpinta; out vec2 vK; out float vA;
void main() { vK = k; float n = float(gl_InstanceID); vec3 vel = uTipo < 0.5 ? vec3(uSpinta, -9.0 - s.w * 2.0) : uTipo < 1.5 ? vec3(uSpinta * 0.8, -1.1 - s.w * 0.9) : vec3(uSpinta * 0.12, 0.05 - s.w * 0.1); vec3 p = s.xyz * uLato + vel * uT; if (uTipo > 0.5) p += vec3(sin(uT * (0.7 + s.w) + s.x * 40.0), cos(uT * (0.6 + s.w) + s.y * 40.0), 0.0) * 0.45;
  p = mod(p - uC, uLato) - uLato * 0.5; float d = length(p); vA = n < uQuanti ? smoothstep(uLato * 0.5, uLato * 0.32, d) * smoothstep(1.2, 4.0, d) : 0.0; vec3 w = uC + p;
  if (uTipo < 0.5) { vec3 v = normalize(vel), l = normalize(cross(v, p)); w += v * k.y * (0.7 + s.w * 0.6) + l * k.x * (0.008 + d * 0.0009); } else { float r = uTipo < 1.5 ? 0.030 + s.w * 0.045 + d * 0.0006 : (0.02 + s.w * 0.05) * (1.0 + 2.5 * smoothstep(7.0, 2.0, d)); w += (uR * k.x + uU * k.y) * r; }
  gl_Position = vA > 0.0 ? uM * vec4(w, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`;
const PVF = `#version 300 es
precision highp float; in vec2 vK; in float vA; uniform float uTipo; uniform vec4 uTinta; out vec4 col;
void main() { float a = uTipo < 0.5 ? (1.0 - abs(vK.x)) * (1.0 - vK.y * vK.y) : 1.0 - smoothstep(uTipo < 1.5 ? 0.25 : 0.55, 1.0, length(vK)); a *= vA * uTinta.a; if (a < 0.004) discard; col = vec4(uTinta.rgb * a, a); }`;
// Gli alberi: uno per uno, dove la foto dall'aereo mostra il bosco, col colore che hanno nella foto
const BV = `#version 300 es
precision highp float; layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 dove; layout(location=3) in vec4 tinta; uniform mat4 uM; uniform vec3 uC; uniform float uL; uniform sampler2D uNorm; out vec3 vN, vP, vB; out float vO, vS;
void main() { float r = tinta.a * 6.283, c = cos(r), s = sin(r); vec3 q = vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z), m = vec3(n.x * c - n.y * s, n.x * s + n.y * c, n.z); float d = distance(dove.xyz, uC), v = smoothstep(5200.0, 3600.0, d); vP = dove.xyz + q * dove.w * v; vN = m; vB = tinta.rgb; vO = 0.55 + 0.45 * p.z; vS = texture(uNorm, vec2(dove.x / uL + 0.5, 0.5 - dove.y / uL)).b; gl_Position = v > 0.0 ? uM * vec4(vP, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`;
const BF = `#version 300 es
precision highp float; in vec3 vN, vP, vB; in float vO, vS; uniform vec3 uLuce, uOmbra; uniform vec2 uManto; uniform float uZ0, uEspo; out vec4 col;
${ARIA}
${RUMORE}
${NUVOLE}
void main() { vec3 N = normalize(vN), b = pow(vB, vec3(1.45)) * uEspo * 1.7; float d = distance(vP, uC); if (uManto.x > 0.0) b = mix(b, vec3(0.80, 0.84, 0.90), smoothstep(0.15, 0.8, N.z) * 0.75 * uManto.x * smoothstep(uManto.y - 170.0, uManto.y + 170.0, vP.z + uZ0));
  float s = max(0.0, dot(N, uS) * 0.75 + 0.25) * vS * mix(0.30, 1.0, nuvole(vP)); vec3 V = (vP - uC) / d; float contro = pow(max(dot(V, uS), 0.0), 6.0) * vS; vec3 o = b * (uOmbra * vO * (0.6 + 0.4 * N.z) + uLuce * (s * vO + contro * 0.35)); float neb = 1.0 - exp(-pow(d / uNebbia, 1.35)); o = mix(o, cielo(normalize(vec3(V.xy, max(V.z, 0.03)))) * 0.92, neb); col = vec4(pellicola(o), 1.0); }`;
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

// Un riquadro di quote di Mapterhorn: 512 punti per lato. null se lì non c'è
const FINI = 'https://tiles.mapterhorn.com/';
async function quoteFini(x, y, z) {
  const q = await fetch(`${FINI}${z}/${x}/${y}.webp`, { signal: AbortSignal.timeout ? AbortSignal.timeout(12000) : undefined }); if (q.status === 404) return null; if (!q.ok) throw new Error('quote');
  const im = await createImageBitmap(await q.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = document.createElement('canvas'); c.width = c.height = 512; const t = c.getContext('2d', { willReadFrequently: true }); t.drawImage(im, 0, 0, 512, 512); im.close(); const d = t.getImageData(0, 0, 512, 512).data, o = new Float32Array(262144); for (let i = 0; i < 262144; i++) o[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768; return o;
}
// Dove il rilievo fine finisce si ingrandisce quello di sotto
const ingrandisci = (p, dz, x, y) => { const k = 2 ** dz, s = 512 / k, ox = (x % k) * s, oy = (y % k) * s, o = new Float32Array(262144); for (let j = 0; j < 512; j++) { const v = limita(oy + (j + 0.5) / k - 0.5, 0, 510.99), b = Math.floor(v), fy = v - b; for (let i = 0; i < 512; i++) { const u = limita(ox + (i + 0.5) / k - 0.5, 0, 510.99), a = Math.floor(u), fx = u - a, q = b * 512 + a; o[j * 512 + i] = (p[q] * (1 - fx) + p[q + 1] * fx) * (1 - fy) + (p[q + 512] * (1 - fx) + p[q + 513] * fx) * fy; } } return o; };
const piccolo = () => typeof navigator !== 'undefined' && navigator.deviceMemory > 0 && navigator.deviceMemory < 5; // un telefono con poca memoria: meno foto e meno alberi

const MB = 256; // quanti quadretti per lato ha il terreno lontano
export class Rilievo {
  constructor(W, H) {
    this.canvas = document.createElement('canvas'); this.canvas.width = W; this.canvas.height = H; const g = this.g = this.canvas.getContext('webgl2', { alpha: false, antialias: false, stencil: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); if (!g) throw new Error('webgl');
    const sh = (t, s) => { const q = g.createShader(t); g.shaderSource(q, s); g.compileShader(q); if (!g.getShaderParameter(q, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error('shader ' + g.getShaderInfoLog(q)); return q; };
    const prog = this.prog = (v, f) => { const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, v)); g.attachShader(p, sh(g.FRAGMENT_SHADER, f)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error('programma ' + g.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name; u[n] = g.getUniformLocation(p, n); } return { p, u }; };
    this.pT = prog(TV, TF); this.pC = prog(CV, CF); this.pL = prog(LV, LF); this.pV = prog(VT, VF); this.pVC = prog(CV, VCF); this.pP = prog(CV, PF); this.pS = prog(PV, PVF); this.pB = prog(BV, BF); this.maxT = g.getParameter(g.MAX_TEXTURE_SIZE); this.cinema = null; this.base = null; this.livello = 0; this.lembi = []; this.chiuso = false; this.crediti = []; this.fini = null; this.boschi = []; this.guad = [1, 1, 1]; this.espo = 1.5;
    const seme = new Uint8Array(65536); let x = 7; const caso = () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; }; this.sorte = caso; for (let i = 0; i < 65536; i++) seme[i] = caso() * 256; this.caso = g.createTexture(); g.bindTexture(g.TEXTURE_2D, this.caso); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.texImage2D(g.TEXTURE_2D, 0, g.R8, 256, 256, 0, g.RED, g.UNSIGNED_BYTE, seme); g.pixelStorei(g.UNPACK_ALIGNMENT, 4); this.liscia(g.TEXTURE_2D, false, false);
    this.vC = g.createVertexArray(); g.bindVertexArray(this.vC); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); this.cinema = new Cinema(g, prog, this.vC);
    // gocce e fiocchi: un quadratino solo, ripetuto
    this.vS = g.createVertexArray(); g.bindVertexArray(this.vS); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); this.nS = 2600; g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, Float32Array.from({ length: this.nS * 4 }, caso), g.STATIC_DRAW); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 4, g.FLOAT, false, 0, 0); g.vertexAttribDivisor(1, 1); g.bindVertexArray(null);
  }
  // Come si legge una figura: morbida, con le copie piccole per la lontananza, e nitida anche di striscio
  liscia(dove, mappe, stretta = true) { const { g } = this; if (mappe) g.generateMipmap(dove); g.texParameteri(dove, g.TEXTURE_MIN_FILTER, mappe ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR); g.texParameteri(dove, g.TEXTURE_MAG_FILTER, g.LINEAR); if (stretta) { g.texParameteri(dove, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(dove, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); } const an = mappe && g.getExtension('EXT_texture_filter_anisotropic'); if (an) g.texParameterf(dove, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, g.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); }
  misura(W, H) { this.canvas.width = W; this.canvas.height = H; }
  // Quanto si può chiedere a questo dispositivo: 0 tutto, poi meno punti, poi senza mosso e con bordi più semplici
  qualita(n) { this.livello = n; this.cinema.campioni = n > 1 ? 2 : 4; this.cinema.spento = n > 1; this.misura(...(n > 2 ? [540, 960] : n ? [720, 1280] : [1080, 1920])); }
  // punti: [lon, lat]; quando: il momento, per la luce. passo(0..1)
  async prepara({ punti, quando, leggera = false }, passo = () => {}, via = () => false) {
    const U = punti.map((p) => p[0] / 360 + 0.5), V = punti.map((p) => merc(p[1])), u0 = (Math.min(...U) + Math.max(...U)) / 2, v0 = (Math.min(...V) + Math.max(...V)) / 2, lat0 = Math.atan(Math.sinh(Math.PI * (1 - 2 * v0))) / RAD, K = MONDO * Math.cos(lat0 * RAD); Object.assign(this, { u0, v0, K, lat0, lon0: (u0 - 0.5) * 360 });
    this.locale = ([lon, lat]) => [(lon / 360 + 0.5 - u0) * K, (v0 - merc(lat)) * K]; const P = punti.map(this.locale), largo = Math.max(Math.max(...P.map((p) => p[0])) - Math.min(...P.map((p) => p[0])), Math.max(...P.map((p) => p[1])) - Math.min(...P.map((p) => p[1])));
    const L1 = limita(largo * 1.7 + 3400, 5600, 95000), L2 = Math.max(L1 * 3.4, 42000), poca = piccolo() || leggera; this.largo = largo; this.L1 = L1; this.L2 = L2; const risparmia = typeof navigator !== 'undefined' && navigator.connection && navigator.connection.saveData, fonti = risparmia ? [] : fontiQui(this.lon0, this.lat0, L1 / 1000 + 4);
    let fatti = 0, tot = 1; const conta = (n) => { tot += n; }, fatto = () => { fatti++; passo(Math.min(1, fatti / tot)); };
    const [A, B, fa, fb, aer] = await Promise.all([this.campo(L1, 1024, 15, conta, fatto, via), this.campo(L2, 384, 12, conta, fatto, via), this.foto(L1, 2048, 14, conta, fatto, via), this.foto(L2, 2048, 12, conta, fatto, via), fonti.length ? this.aereo(L1, poca ? 1024 : 2048, fonti, conta, fatto, via) : null, fonti.length ? this.corridoio(P, fonti, poca ? 140 : 256, conta, fatto, via) : null]); if (via()) return this;
    // il minimo e il massimo della zona dicono quanto «tirare su» le altezze: in montagna quasi niente, in pianura un po' di più, o non si vede nulla
    let a = 1e9, b = -1e9; for (let i = 0; i < A.h.length; i += 7) { a = Math.min(a, A.h[i]); b = Math.max(b, A.h[i]); } this.z0 = a; this.salto = b - a; this.tira = limita(1.12 + (420 - (b - a)) / 520, 1.12, 1.8);
    for (const c of [A, B]) for (let i = 0; i < c.h.length; i++) c.h[i] = (c.h[i] - a) * this.tira;
    const respira = () => new Promise((ok) => { setTimeout(ok); }); this.A = A; this.B = B; this.bordo(); this.luce(quando); await respira(); if (via()) return this;
    this.aria(); await respira(); if (via()) return this; const larga = this.accorda(fa, aer);
    this.lembi = [this.lembo(B, MB, fb, L1 / 2 - (L1 / 640) * 2, this.guad)]; await respira(); if (via()) return this; this.lembi.push(this.lembo(A, poca ? 448 : 640, larga, 0, this.bianco)); if (aer) this.bosco(P, larga, poca ? 3500 : 9000);
    this.crediti = [...new Set(fonti.filter((f) => f.si > 2).map((f) => f.c)), ...(fa || fb ? ['Sentinel-2 cloudless - https://s2maps.eu by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016 & 2017)'] : [])]; passo(1); return this;
  }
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
  // La foto dal satellite. Prima quella sgranata, poi sopra quella fine: se un riquadro tarda non si aspetta e non resta un buco
  async foto(L, n, zMax, conta, fatto, via) {
    const prendi1 = async (z, i, j, attesa) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.src = `${RIQUADRI}${z}/${j}/${i}.jpg`; await Promise.race([im.decode(), new Promise((_, no) => { setTimeout(() => no(new Error('tardi')), attesa); })]); return im; }, m = this.mosaico(L, n, zMax), sotto = await m.posa(Math.max(4, m.z - 3), (z, i, j) => prendi1(z, i, j, 8000), 11, conta, fatto, via), sopra = await m.posa(m.z, (z, i, j) => prendi1(z, i, j, 6000), 11, conta, fatto, via); return sotto > 0.9 || sopra > 0.6 ? m.c : null;
  }
  // La foto dall'aereo di tutta la zona attorno: trasparente dove non arriva
  async aereo(L, n, fonti, conta, fatto, via) { const m = this.mosaico(L, n, Math.min(17, Math.max(...fonti.map((f) => f.max)))), q = await m.posa(m.z, async (z, i, j) => { const r = await prendi(fonti, z, i, j); if (!r) throw new Error('vuoto'); return r.im; }, 24, conta, fatto, via); return q > 0.25 ? { c: m.c, q } : null; }
  mosaico(L, n0, zMax) {
    const n = Math.min(n0, this.maxT), { u0, v0, K } = this, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true });
    return { c, z: limita(Math.round(Math.log2(K / (256 * (L / n)))), 4, zMax), posa: async (z1, chi, molla, conta, fatto, via) => {
      const N = 2 ** z1, s = (n * K) / L / N, ox = n / 2 - u0 * N * s, oy = n / 2 - v0 * N * s, coda = []; for (let j = Math.max(0, Math.floor(-oy / s)); j <= Math.min(N - 1, Math.floor((n - oy) / s)); j++) for (let i = Math.floor(-ox / s); i <= Math.floor((n - ox) / s); i++) coda.push([i, j]); coda.sort((a, b) => Math.hypot(a[0] + 0.5 - u0 * N, a[1] + 0.5 - v0 * N) - Math.hypot(b[0] + 0.5 - u0 * N, b[1] + 0.5 - v0 * N)); conta(coda.length); let buoni = 0, persi = 0; const tot = coda.length;
      const uno = async () => { while (coda.length && !via()) { const [i, j] = coda.shift(); try { const im = await chi(z1, ((i % N) + N) % N, j); x.drawImage(im, ox + i * s, oy + j * s, s + 0.6, s + 0.6); if (im.close) im.close(); buoni++; } catch (e) { persi++; if (!buoni && persi > molla) { for (let k = coda.length; k; k--) fatto(); coda.length = 0; } } fatto(); } }; await Promise.all(Array.from({ length: 10 }, uno)); return buoni / tot;
    } };
  }
  // Le foto più fini, solo lungo il percorso: ognuna in uno strato, e una tabellina dice quale sta dove
  async corridoio(P, fonti, quante, conta, fatto, via) {
    const { g, u0, v0, K } = this, raggio = 340, scegli = (z) => { const N = 2 ** z, lato = K / N, s = new Set(), r = Math.ceil(raggio / lato); let px = null; P.forEach((p) => { if (px && Math.hypot(p[0] - px[0], p[1] - px[1]) < lato * 0.3) return; const da = px || p, n = Math.max(1, Math.ceil(Math.hypot(p[0] - da[0], p[1] - da[1]) / (lato * 0.5))); for (let k = 1; k <= n; k++) { const X = (u0 + (da[0] + (p[0] - da[0]) * (k / n)) / K) * N, Y = (v0 - (da[1] + (p[1] - da[1]) * (k / n)) / K) * N; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const a = Math.floor(X) + i, b = Math.floor(Y) + j; if (Math.hypot(Math.max(a - X, 0, X - a - 1), Math.max(b - Y, 0, Y - b - 1)) * lato < raggio) s.add(a * 1e7 + b); } } px = p; }); return s; };
    let z = Math.max(...fonti.map((f) => f.max)), s = scegli(z); while (s.size > quante && z > 13) s = scegli(--z); if (!s.size || s.size > quante) return;
    const l = [...s].map((k) => [Math.floor(k / 1e7), k % 1e7]), x0 = Math.min(...l.map((q) => q[0])), y0 = Math.min(...l.map((q) => q[1])), lato = Math.max(...l.map((q) => Math.max(q[0] - x0, q[1] - y0))) + 1, N = 2 ** z, tab = new Uint16Array(lato * lato), t = g.createTexture(), coda = l.map((q, k) => [...q, k]); if (lato > 2000) return; conta(coda.length); let buoni = 0, persi = 0;
    g.bindTexture(g.TEXTURE_2D_ARRAY, t); g.texStorage3D(g.TEXTURE_2D_ARRAY, 9, g.RGBA8, 256, 256, l.length);
    const uno = async () => { while (coda.length && !via()) { const [x, y, k] = coda.shift(), r = await prendi(fonti, z, ((x % N) + N) % N, y); if (via()) return; if (r) { g.bindTexture(g.TEXTURE_2D_ARRAY, t); g.texSubImage3D(g.TEXTURE_2D_ARRAY, 0, 0, 0, k, 256, 256, 1, g.RGBA, g.UNSIGNED_BYTE, r.im); r.im.close(); tab[(y - y0) * lato + x - x0] = k + 1; buoni++; } else if (++persi > 40 && !buoni) { for (let i = coda.length; i; i--) fatto(); coda.length = 0; } fatto(); } }; await Promise.all(Array.from({ length: 12 }, uno)); if (via()) return; if (!buoni) { g.deleteTexture(t); return; }
    g.bindTexture(g.TEXTURE_2D_ARRAY, t); this.liscia(g.TEXTURE_2D_ARRAY, true); const i = g.createTexture(); g.bindTexture(g.TEXTURE_2D, i); g.pixelStorei(g.UNPACK_ALIGNMENT, 2); g.texImage2D(g.TEXTURE_2D, 0, g.R16UI, lato, lato, 0, g.RED_INTEGER, g.UNSIGNED_SHORT, tab); g.pixelStorei(g.UNPACK_ALIGNMENT, 4); [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER].forEach((q) => g.texParameteri(g.TEXTURE_2D, q, g.NEAREST)); this.fini = { t, i, q: [N / K, u0 * N - x0, v0 * N - y0, lato], z, buoni };
  }
  // Satellite e aereo hanno colori diversi: si misura di quanto, così il paesaggio lontano si accorda a quello vicino. Restituisce la foto larga da usare
  accorda(sat, aer) {
    const M = 48, media = (c) => { const q = document.createElement('canvas'); q.width = q.height = M; const x = q.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0, M, M); return x.getImageData(0, 0, M, M).data; }, base = aer ? aer.c : sat; if (!base) return null; const a = media(base);
    if (aer && sat) { const s = media(sat), A = [0, 0, 0], S = [0, 0, 0]; for (let i = 0; i < a.length; i += 4) if (a[i + 3] > 250) for (let k = 0; k < 3; k++) { A[k] += a[i + k]; S[k] += s[i + k]; } this.guad = A.map((v, k) => limita((v / Math.max(1, S[k])) ** 0.8, 0.7, 1.4)); if (aer.q < 0.995) { const n = aer.c.width, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(sat, 0, 0, n, n); const d = x.getImageData(0, 0, n, n), v = d.data; for (let i = 0; i < v.length; i += 4) { v[i] *= this.guad[0]; v[i + 1] *= this.guad[1]; v[i + 2] *= this.guad[2]; } x.putImageData(d, 0, 0); x.drawImage(aer.c, 0, 0); aer.c = c; } }
    // quanto è chiara la zona: i boschi si aprono, le rocce si frenano
    const f = media(aer ? aer.c : sat); let l = 0; for (let i = 0; i < f.length; i += 4) l += (f[i] / 255) ** 1.45 * 0.3 + (f[i + 1] / 255) ** 1.45 * 0.55 + (f[i + 2] / 255) ** 1.45 * 0.15; this.espo = limita(0.19 / (l / (M * M)), 0.85, 2.1); 
    // le foto dall'aereo hanno spesso un velo azzurro: si toglie a metà
    const m = [0, 0, 0]; for (let i = 0; i < f.length; i += 4) for (let k = 0; k < 3; k++) m[k] += f[i + k]; const med = (m[0] + m[1] + m[2]) / 3; this.bianco = aer ? m.map((v, k) => limita((med / Math.max(1, v)) ** [0.55, 0.45, 0.55][k], 0.82, 1.22)) : [1, 1, 1]; this.guad = this.guad.map((v, k) => v * this.bianco[k]); return aer ? aer.c : sat;
  }
  // Ai margini il quadrato fine prende le quote di quello grande, così non si vede il gradino
  bordo() { const { A, B } = this, V = new Float32Array((MB + 1) ** 2), grezzo = (x, y) => { const u = limita((x / B.L + 0.5) * MB, 0, MB - 0.001), v = limita((0.5 - y / B.L) * MB, 0, MB - 0.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * (MB + 1) + i; return (V[k] * (1 - a) + V[k + 1] * a) * (1 - b) + (V[k + MB + 1] * (1 - a) + V[k + MB + 2] * a) * b; }; for (let j = 0; j <= MB; j++) for (let i = 0; i <= MB; i++) V[j * (MB + 1) + i] = this.dalCampo(B, (i / MB - 0.5) * B.L, (0.5 - j / MB) * B.L); const n = A.n, f = Math.round(n * 0.05); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const d = Math.min(i, j, n - 1 - i, n - 1 - j); if (d >= f) continue; const x = ((i + 0.5) / n - 0.5) * A.L, y = (0.5 - (j + 0.5) / n) * A.L, u = d / f, s = u * u * (3 - 2 * u); A.h[j * n + i] = A.h[j * n + i] * s + grezzo(x, y) * (1 - s); } }
  dalCampo({ L, n, h }, x, y) { const u = limita((x / L + 0.5) * n - 0.5, 0, n - 1.001), v = limita((0.5 - y / L) * n - 0.5, 0, n - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * n + i; return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + n] * (1 - a) + h[k + n + 1] * a) * b; }
  // Quanto è alto il terreno in quel punto, nelle misure della scena
  terra(x, y) { return Math.max(Math.abs(x), Math.abs(y)) < this.A.L / 2 ? this.dalCampo(this.A, x, y) : this.dalCampo(this.B, x, y); }
  // La luce: il sole vero di quel momento, ma mai troppo basso né a picco; di notte si tiene l'ora d'oro. I colori li dà l'aria che il sole attraversa
  luce(quando) {
    const s = quando ? sole(quando, this.lat0, this.lon0) : { alto: 0.6, verso: 2.4 }, notte = s.alto < -0.02, alto = notte ? 0.26 : limita(s.alto, 0.2, 0.82), verso = notte ? 4.6 : s.verso, c = Math.cos(alto), { g } = this, A = atmosfera(alto, this.z0 + 600), T = A.sole, lum = T[0] * 0.3 + T[1] * 0.55 + T[2] * 0.15, k = 1.98 * (0.86 / lum) ** 0.55, piu = Math.max(...T);
    this.S = [c * Math.sin(verso), c * Math.cos(verso), Math.sin(alto)]; const t = this.cielo = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA16F, NA, NE, 0, g.RGBA, g.FLOAT, A.tab); this.liscia(g.TEXTURE_2D, false);
    const chiaro = 0.62 + 0.42 * Math.sin(alto); this.colori = { luce: T.map((v) => v * k), ombra: A.alto.map((v) => (v * 0.48 + 0.52) * 0.50), caldo: T.map((v) => v / piu), raggi: T.map((v) => (v / piu) * 0.92 + 0.08), azzurro: A.alto.map((v) => v * 0.105 + 0.02), grigio: [0.86 * chiaro, 0.90 * chiaro, 0.96 * chiaro] };
  }
  // Che tempo fa in questo momento (tempo-allora.js), messo in numeri per il disegno
  fa(q, quota) {
    const c = this.colori, nuv = q ? q.nuv : 0.3, chiuso = limita((nuv - 0.72) / 0.26, 0, 1), cade = q ? q.mm + q.cm : 0, freddo = q ? q.t - (quota - q.z) * 0.0065 : 15, nebbia = q && (q.c === 45 || q.c === 48) ? 1 : 0, manto = q && q.manto > 0.02 ? limita(q.manto * 7, 0.35, 1) : 0, v = q ? q.vento : [2, 1];
    return { cop: limita(nuv, 0.06, 0.94), chiuso: Math.max(chiuso, limita(cade * 0.8, 0, 0.85)), luce: c.luce.map((x) => x * (1 - 0.88 * chiuso)), ombra: c.ombra.map((x, i) => x * (1 + 0.55 * chiuso) + (c.grigio[i] * 0.62 - x) * chiuso * 0.5), nebbia: Math.max(26000, this.L1 * 2.4) * (1 - 0.50 * limita(cade * 0.6, 0, 1)) * (1 - 0.86 * nebbia) * (q ? 1 - 0.35 * limita((q.um - 0.75) / 0.25, 0, 1) : 1), aria: 1 + (q ? 1.1 * limita((q.um - 0.6) / 0.4, 0, 1) : 0.3) + nebbia * 2, manto: [manto, q ? q.z - limita(q.manto * 1500, 60, 1000) : 0], vento: [v[0] * 0.0011 + 0.004, v[1] * 0.0011], cade, neve: q ? q.cm > 0 && freddo < 2.5 ? true : freddo < 0.6 : false, spinta: [v[0] * 0.8, v[1] * 0.8] };
  }
  // Fino a che altezza l'aria è in ombra, posto per posto: la cresta più alta verso il sole, abbassata di quanto scende il raggio per strada
  aria() {
    const { g, S, A, B } = this, q = 320, pia = Math.hypot(S[0], S[1]), tg = S[2] / pia, sx = S[0] / pia, sy = S[1] / pia, giu = (c, altro) => { const d = c.L / q, o = new Float32Array(q * q), h = new Float32Array(q * q); for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) h[j * q + i] = this.dalCampo(c, ((i + 0.5) / q - 0.5) * c.L, (0.5 - (j + 0.5) / q) * c.L);
      const max = this.salto * this.tira * 1.6 + 200; for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) { let m = h[j * q + i] - 30; for (let s = 1; s < q; s = s * 1.05 + 0.5) { const x = i + sx * s, y = j - sy * s; if (x < 0 || y < 0 || x >= q - 1 || y >= q - 1 || tg * s * d > max * 2) break; const a = Math.floor(x), b = Math.floor(y), fx = x - a, fy = y - b, k = b * q + a, z = (h[k] * (1 - fx) + h[k + 1] * fx) * (1 - fy) + (h[k + q] * (1 - fx) + h[k + q + 1] * fx) * fy - tg * s * d; if (z > m) m = z; } if (altro) m = Math.max(m, altro(((i + 0.5) / q - 0.5) * c.L, (0.5 - (j + 0.5) / q) * c.L)); o[j * q + i] = m; } return o; };
    const b = giu(B), a = giu(A, (x, y) => this.dalCampo({ L: B.L, n: q, h: b }, x, y)), tex = (v) => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.R16F, q, q, 0, g.RED, g.FLOAT, v); [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]].forEach(([k, w]) => g.texParameteri(g.TEXTURE_2D, k, w)); return t; }; this.buio = [tex(a), tex(b)]; this.alta = limita(this.salto * this.tira * 0.42, 130, 1000); this.nuv = limita(this.L1 * 0.12, 650, 3200);
  }
  quadretto(W, H) {
    const { g } = this, w = Math.max(2, Math.round(W / 4.5)), h = Math.max(2, Math.round(H / 4.5)); if (this.qr && this.qr.w === w && this.qr.h === h) return this.qr; if (this.qr) { g.deleteTexture(this.qr.t); g.deleteRenderbuffer(this.qr.z); g.deleteFramebuffer(this.qr.f); }
    const t = g.createTexture(), z = g.createRenderbuffer(), f = g.createFramebuffer(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null); [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]].forEach(([k, v]) => g.texParameteri(g.TEXTURE_2D, k, v)); g.bindRenderbuffer(g.RENDERBUFFER, z); g.renderbufferStorage(g.RENDERBUFFER, g.DEPTH_COMPONENT16, w, h); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, z); g.bindFramebuffer(g.FRAMEBUFFER, this.base); return (this.qr = { t, z, f, w, h });
  }
  // I numeri della luce nell'aria. dove: da che posto si leggono le due figure dell'ombra
  luceInAria(u, C, t, F, dove = 0) { const { g, colori: c } = this; g.uniform1i(u.uCaso, 2); g.uniform1f(u.uCop, F.cop); g.uniform2fv(u.uVento, F.vento); g.uniform3fv(u.uAzzurro, c.azzurro.map((v, i) => v + (c.grigio[i] * 0.34 - v) * F.chiuso)); g.uniform3fv(u.uC, C); g.uniform3fv(u.uS, this.S); g.uniform3fv(u.uSole, c.raggi.map((v) => v * (1 - 0.92 * F.chiuso))); g.uniform2f(u.uLati, this.A.L, this.B.L); g.uniform1f(u.uAria, (1.75 * F.aria) / this.L1); g.uniform1f(u.uAlta, this.alta); g.uniform1f(u.uT, t); g.uniform1f(u.uNuv, this.nuv); g.uniform1i(u.uBuioA, dove); g.uniform1i(u.uBuioB, dove + 1); }
  // I raggi: prima nel quadretto, poi sopra l'immagine. Dove c'è sole l'aria si accende, dove c'è ombra si spegne appena
  raggi(C, vista, W, H, t, F) {
    const { g } = this; if (!this.buio || this.forza === 0) return; const q = this.quadretto(W, H), dai = (u) => this.luceInAria(u, C, t, F);
    g.bindFramebuffer(g.FRAMEBUFFER, q.f); g.viewport(0, 0, q.w, q.h); g.depthMask(true); g.clearColor(0, 0, 0, 1); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.buio[0]); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, this.buio[1]);
    g.disable(g.DEPTH_TEST); let u = this.pVC.u; g.useProgram(this.pVC.p); dai(u); g.uniform3fv(u.uR, vista.R); g.uniform3fv(u.uU, vista.U); g.uniform3fv(u.uF, vista.F); g.uniform2f(u.uT2, vista.tx, vista.ty); g.bindVertexArray(this.vC); g.drawArrays(g.TRIANGLES, 0, 3);
    g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); u = this.pV.u; g.useProgram(this.pV.p); dai(u); g.uniformMatrix4fv(u.uM, false, vista.m); this.lembi.slice().reverse().forEach((l) => { g.uniform1f(u.uDentro, l.dentro); g.bindVertexArray(l.rada); g.drawElements(g.TRIANGLES, l.n4, g.UNSIGNED_INT, 0); });
    g.bindFramebuffer(g.FRAMEBUFFER, this.base); g.viewport(0, 0, W, H); g.disable(g.DEPTH_TEST); g.depthMask(false); g.enable(g.BLEND); g.blendFunc(g.ONE, g.SRC_ALPHA); u = this.pP.u; g.useProgram(this.pP.p); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, q.t); g.uniform1i(u.uRaggi, 0); g.uniform2f(u.uPasso, 1 / q.w, 1 / q.h); g.uniform1f(u.uForza, this.forza ?? 1); g.bindVertexArray(this.vC); g.drawArrays(g.TRIANGLES, 0, 3); g.disable(g.BLEND); g.enable(g.DEPTH_TEST);
  }
  // Un pezzo di terreno: griglia, direzioni, ombre e foto. dentro: metà lato del buco in mezzo
  lembo(c, m, foto, dentro, guad) {
    const { g, S } = this, { L, n, h } = c, d = L / n, v = new Float32Array((m + 1) ** 2 * 3 + (m + 1) * 4 * 3), ix = new Uint32Array(m * m * 6 + m * 4 * 6); let k = 0, w = 0; for (let j = 0; j <= m; j++) for (let i = 0; i <= m; i++) { const x = (i / m - 0.5) * L, y = (0.5 - j / m) * L; v[k++] = x; v[k++] = y; v[k++] = this.dalCampo(c, x, y); }
    for (let col = 0; col < m; col += 12) for (let j = 0; j < m; j++) for (let i = col; i < Math.min(m, col + 12); i++) { const a = j * (m + 1) + i, z = (i + j) & 1; ix[w++] = a; ix[w++] = a + m + 1; ix[w++] = z ? a + 1 : a + m + 2; ix[w++] = z ? a + 1 : a; ix[w++] = z ? a + m + 1 : a + m + 2; ix[w++] = z ? a + m + 2 : a + 1; }
    // la gonna: chiude le fessure fra i due terreni
    const giu = L / 40; [(i) => i, (i) => m * (m + 1) + i, (i) => i * (m + 1), (i) => i * (m + 1) + m].forEach((f) => { const base = k / 3; for (let i = 0; i <= m; i++) { const a = f(i) * 3; v[k++] = v[a]; v[k++] = v[a + 1]; v[k++] = v[a + 2] - giu; if (i < m) { ix.set([f(i), base + i, f(i + 1), f(i + 1), base + i, base + i + 1], w); w += 6; } } });
    // ombre delle creste: da ogni punto si cammina verso il sole; quanto si è infossati, dalla quota media attorno
    const q = n >= 1000 ? 640 : 384, om = new Float32Array(q * q), dq = L / q, pia = Math.hypot(S[0], S[1]), tg = S[2] / pia, sx = S[0] / pia, sy = S[1] / pia, max = this.salto * this.tira * 1.4 + 50, hq = new Float32Array(q * q); for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) hq[j * q + i] = h[Math.min(n - 1, Math.floor(((j + 0.5) / q) * n)) * n + Math.min(n - 1, Math.floor(((i + 0.5) / q) * n))]; const H = (i, j) => hq[j * q + i];
    for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) { const z = hq[j * q + i]; let buio = 0; for (let s = 1.5; s < 150; s = s * 1.11 + 0.4) { const a = Math.round(i + sx * s), b = Math.round(j - sy * s); if (a < 0 || b < 0 || a >= q || b >= q) break; const su = tg * s * dq; if (su > max) break; const sopra = (hq[b * q + a] - z - su) / (s * dq * 0.05 + 3); if (sopra > buio) buio = sopra; if (buio >= 1) break; } om[j * q + i] = 1 - Math.min(1, Math.max(0, buio)); }
    const media = (r) => { const t = new Float32Array(q * q), o = new Float32Array(q * q); for (let j = 0; j < q; j++) { let s = 0; for (let i = -r; i < q; i++) { s += H(Math.min(q - 1, i + r), j); if (i - r - 1 >= -r) s -= H(Math.max(0, i - r - 1), j); if (i >= 0) t[j * q + i] = s / Math.min(2 * r + 1, i + r + 1 + r); } } for (let i = 0; i < q; i++) for (let j = 0; j < q; j++) { let s = 0, z = 0; for (let b = -r; b <= r; b += Math.max(1, r >> 1)) { const y = j + b; if (y < 0 || y >= q) continue; s += t[y * q + i]; z++; } o[j * q + i] = s / z; } return o; }, r = Math.max(2, Math.round(Math.max(180, L / 60) / dq)), me = media(r), W = r * dq * 0.55;
    const tn = new Uint8Array(n * n * 4), cam = (a, i, j) => { const u = limita(((i + 0.5) / n) * q - 0.5, 0, q - 1.001), z = limita(((j + 0.5) / n) * q - 0.5, 0, q - 1.001), x = Math.floor(u), y = Math.floor(z), fx = u - x, fy = z - y, p = y * q + x; return (a[p] * (1 - fx) + a[p + 1] * fx) * (1 - fy) + (a[p + q] * (1 - fx) + a[p + q + 1] * fx) * fy; };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * n, e = h[a + Math.min(n - 1, i + 1)] - h[a + Math.max(0, i - 1)], s = h[Math.max(0, j - 1) * n + i] - h[Math.min(n - 1, j + 1) * n + i], N = 1 / Math.hypot(e, s, 2 * d), p = (a + i) * 4; tn[p] = (0.5 - e * N * 0.5) * 255; tn[p + 1] = (0.5 - s * N * 0.5) * 255; tn[p + 2] = cam(om, i, j) * 255; tn[p + 3] = limita(1 - Math.max(0, (cam(me, i, j) - h[a + i]) / W) * 0.75, 0.38, 1) * 255; }
    const tex = (dati, foto1) => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); if (foto1) g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, foto1); else g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, n, n, 0, g.RGBA, g.UNSIGNED_BYTE, dati); this.liscia(g.TEXTURE_2D, true); return t; };
    const va = g.createVertexArray(), vb = g.createBuffer(); g.bindVertexArray(va); g.bindBuffer(g.ARRAY_BUFFER, vb); g.bufferData(g.ARRAY_BUFFER, v, g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 3, g.FLOAT, false, 0, 0); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, ix, g.STATIC_DRAW);
    // per la luce nell'aria basta una griglia quattro volte più larga
    const m4 = m / 4, i4 = new Uint32Array(m4 * m4 * 6); w = 0; for (let j = 0; j < m; j += 4) for (let i = 0; i < m; i += 4) { const a = j * (m + 1) + i, b = a + 4 * (m + 1); i4.set([a, b, a + 4, a + 4, b, b + 4], w); w += 6; } const rada = g.createVertexArray(); g.bindVertexArray(rada); g.bindBuffer(g.ARRAY_BUFFER, vb); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 3, g.FLOAT, false, 0, 0); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, i4, g.STATIC_DRAW); g.bindVertexArray(null);
    return { va, n: ix.length, rada, n4: i4.length, L, dentro, guad, norm: tex(tn), foto: foto ? tex(null, foto) : null };
  }
  // Gli alberi: si cercano a caso attorno al percorso i punti dove la foto è verde scuro, e lì se ne pianta uno
  bosco(P, foto, quanti) {
    const { g } = this, n = foto.width, M = 384, pic = document.createElement('canvas'); pic.width = pic.height = M; const px = pic.getContext('2d', { willReadFrequently: true }); px.imageSmoothingQuality = 'high'; px.drawImage(foto, 0, 0, M, M); const larghi = px.getImageData(0, 0, M, M).data, wb = this.bianco, dati = foto.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, n, n).data, L = this.L1, tipi = [[], []], verde = 2500 - Math.abs(Math.abs(this.lat0) - 10) * 18, s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const tot = s[s.length - 1]; let messi = 0;
    for (let k = 0; k < quanti * 9 && messi < quanti; k++) {
      const q = this.sorte() * tot; let a = 1, b = P.length - 1; while (a < b) { const m = (a + b) >> 1; if (s[m] < q) a = m + 1; else b = m; } const an = this.sorte() * 6.283, r = 10 + 640 * this.sorte() ** 0.8, x = P[a][0] + Math.cos(an) * r, y = P[a][1] + Math.sin(an) * r, i = Math.floor((x / L + 0.5) * n), j = Math.floor((0.5 - y / L) * n); if (i < 1 || j < 1 || i >= n - 1 || j >= n - 1) continue;
      const p = (j * n + i) * 4, R = dati[p], G = dati[p + 1], B = dati[p + 2], lu = R * 0.3 + G * 0.55 + B * 0.15; const w = (Math.floor((j / n) * M) * M + Math.floor((i / n) * M)) * 4, r1 = larghi[w] * wb[0], g1 = larghi[w + 1] * wb[1], b1 = larghi[w + 2] * wb[2], l1 = r1 * 0.3 + g1 * 0.55 + b1 * 0.15; if (!(g1 > r1 * 1.04 && g1 > b1 * 0.98 && l1 < 98 && l1 > 16 && lu < l1 * 1.15)) continue; const z = this.terra(x, y), pend = Math.hypot(this.terra(x + 8, y) - z, this.terra(x, y + 8) - z) / 8; if (pend > 1.1) continue; const quota = z / this.tira + this.z0; if (quota > verde + 120) continue;
      if (P.some((w) => Math.abs(w[0] - x) < 7 && Math.abs(w[1] - y) < 7)) continue; const alt = (8 + 9 * this.sorte()) * (quota > verde - 250 ? 0.6 : 1) * Math.min(1.25, this.tira), c = 0.88 + 0.24 * this.sorte(); tipi[quota > 1050 || g1 < r1 * 1.10 ? 0 : 1].push(x, y, z - 0.6, alt, Math.min(255, r1 * c * wb[0]), Math.min(255, g1 * c), Math.min(255, b1 * c * 0.92), this.sorte() * 255); messi++;
    }
    const cono = () => { const v = []; [[0.02, 0.62, 0.27], [0.36, 1, 0.17]].forEach(([da, a, l]) => { for (let i = 0; i < 6; i++) { const u = (i / 6) * 6.2832, w = ((i + 1) / 6) * 6.2832, m = (u + w) / 2; [[Math.cos(u) * l, Math.sin(u) * l, da, u], [Math.cos(w) * l, Math.sin(w) * l, da, w], [0, 0, a, m]].forEach(([x, y, z, q]) => v.push(x, y, z, Math.cos(q) * 0.85, Math.sin(q) * 0.85, 0.5)); } }); return v; };
    const chioma = () => { const v = [], R = [[0.10, 0.10], [0.34, 0.34], [0.72, 0.36], [1.0, 0.02]]; for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { const f = (k, q) => { const [z, l] = R[k], u = ((q + k * 0.5) / 6) * 6.2832, nz = (z - 0.5) * 1.7, m = Math.hypot(1, nz); return [Math.cos(u) * l, Math.sin(u) * l, z, Math.cos(u) / m, Math.sin(u) / m, nz / m]; }, a = f(r, i), b = f(r, i + 1), c = f(r + 1, i), d = f(r + 1, i + 1); v.push(...a, ...b, ...c, ...b, ...d, ...c); } return v; };
    this.boschi = tipi.map((l, i) => { if (!l.length) return null; const forma = new Float32Array(i ? chioma() : cono()), m = l.length / 8, buf = new ArrayBuffer(m * 20), F = new Float32Array(buf), C = new Uint8Array(buf); for (let k = 0; k < m; k++) { F.set(l.slice(k * 8, k * 8 + 4), k * 5); C.set(l.slice(k * 8 + 4, k * 8 + 8), k * 20 + 16); } const va = g.createVertexArray(); g.bindVertexArray(va); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, forma, g.STATIC_DRAW); [0, 1].forEach((k) => { g.enableVertexAttribArray(k); g.vertexAttribPointer(k, 3, g.FLOAT, false, 24, k * 12); }); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, buf, g.STATIC_DRAW); g.enableVertexAttribArray(2); g.vertexAttribPointer(2, 4, g.FLOAT, false, 20, 0); g.vertexAttribDivisor(2, 1); g.enableVertexAttribArray(3); g.vertexAttribPointer(3, 4, g.UNSIGNED_BYTE, true, 20, 16); g.vertexAttribDivisor(3, 1); g.bindVertexArray(null); return { va, n: forma.length / 6, m }; }).filter(Boolean); this.alberi = messi;
  }
  // La traccia da disegnare: punti [x, y, z] nelle misure della scena e, per ognuno, a che frazione di strada è
  traccia(P, U) {
    const { g } = this, v = new Float32Array(P.length * 2 * 11), ix = new Uint32Array((P.length - 1) * 6); let k = 0; P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; for (const s of [-1, 1]) { v.set(p, k); v.set(a, k + 3); v.set(b, k + 6); v[k + 9] = s; v[k + 10] = U[i]; k += 11; } if (i) { const q = (i - 1) * 2; ix.set([q, q + 1, q + 2, q + 2, q + 1, q + 3], (i - 1) * 6); } });
    const va = g.createVertexArray(); g.bindVertexArray(va); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, v, g.STATIC_DRAW); [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 2, 36]].forEach(([i, n, o]) => { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, g.FLOAT, false, 44, o); }); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, ix, g.STATIC_DRAW); g.bindVertexArray(null); this.linea = { va, n: ix.length };
  }
  // C: dov'è la camera; T: cosa guarda; u: quanta strada è già fatta; tutto: quanto si vede il resto della traccia; tempo: che tempo fa (tempo-allora.js)
  disegna(C, T, { u = 1, tutto = 1, spesso = 13, t = 0, tempo = null, quota = null, chi = null, prima = null } = {}) {
    const { g, colori: c } = this, W = this.canvas.width, H = this.canvas.height, dist = Math.hypot(...meno(C, T)), vista = guarda(C, T, W, H, limita(dist * 0.02, 4, 200), this.L2 * 1.6), F = this.fa(tempo, quota == null ? this.z0 : quota), lega = (n, dove, tx1) => { g.activeTexture(g.TEXTURE0 + n); g.bindTexture(dove, tx1); };
    const cielo = (q, C1 = C) => { lega(2, g.TEXTURE_2D, this.caso); lega(3, g.TEXTURE_2D, this.cielo); g.uniform1i(q.uCaso, 2); g.uniform1i(q.uCielo, 3); g.uniform3fv(q.uC, C1); g.uniform3fv(q.uS, this.S); g.uniform3fv(q.uCaldo, c.caldo); g.uniform3fv(q.uGrigio, c.grigio); g.uniform1f(q.uChiuso, F.chiuso); g.uniform1f(q.uCop, F.cop); g.uniform1f(q.uT, t); g.uniform1f(q.uNuv, this.nuv); g.uniform2fv(q.uVento, F.vento); g.uniform1f(q.uNebbia, F.nebbia); g.uniform3fv(q.uLuce, F.luce); g.uniform3fv(q.uOmbra, F.ombra); g.uniform2fv(q.uManto, F.manto); g.uniform1f(q.uZ0, this.z0); g.uniform1f(q.uEspo, this.espo); };
    const f = chi && this.figura ? chi(vista) : null; if (f && this.figura.specchia) this.ambiente(this.figura.specchia(f), t, cielo, lega);
    this.base = this.cinema.inizio(W, H); g.viewport(0, 0, W, H); g.disable(g.BLEND); g.depthMask(true); g.clearColor(...c.grigio, 1); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT | g.STENCIL_BUFFER_BIT); g.disable(g.CULL_FACE);
    g.disable(g.DEPTH_TEST); g.useProgram(this.pC.p); cielo(this.pC.u); g.uniform3fv(this.pC.u.uR, vista.R); g.uniform3fv(this.pC.u.uU, vista.U); g.uniform3fv(this.pC.u.uF, vista.F); g.uniform2f(this.pC.u.uCampo, vista.tx, vista.ty); g.bindVertexArray(this.vC); g.drawArrays(g.TRIANGLES, 0, 3);
    const q = this.pT.u; g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); g.useProgram(this.pT.p); cielo(q); g.uniformMatrix4fv(q.uM, false, vista.m); this.terreno(lega);
    if (this.boschi.length) { const b = this.pB.u, l = this.lembi[1]; g.useProgram(this.pB.p); cielo(b); g.uniformMatrix4fv(b.uM, false, vista.m); g.uniform1f(b.uL, l.L); lega(1, g.TEXTURE_2D, l.norm); g.uniform1i(b.uNorm, 1); this.boschi.forEach((x) => { g.bindVertexArray(x.va); g.drawArraysInstanced(g.TRIANGLES, 0, x.n, x.m); }); }
    this.raggi(C, vista, W, H, t, F);
    if (this.linea) { const p = this.pL.u; g.useProgram(this.pL.p); g.uniformMatrix4fv(p.uM, false, vista.m); g.uniform3fv(p.uC, C); g.uniform2f(p.uV, W / 2, H / 2); g.uniform1f(p.uW, (spesso * W) / 1080 * 2); g.uniform1f(p.uU, u); g.uniform1f(p.uTutto, tutto); g.uniform3f(p.uCol, 1.0, 0.45, 0.12); g.uniform3f(p.uCuore, 1.0, 0.93, 0.72); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.depthMask(false); g.bindVertexArray(this.linea.va);
      const tira = (dietro) => { g.depthFunc(dietro ? g.GREATER : g.LEQUAL); g.uniform1f(p.uVelo, dietro ? 0.22 : 1); g.drawElements(g.TRIANGLES, this.linea.n, g.UNSIGNED_INT, 0); };
      // la strada che manca: ogni punto dello schermo si colora una volta sola, così nei tornanti non si formano macchie
      if (u < 1 && tutto > 0) { g.uniform1f(p.uFase, 0); g.enable(g.STENCIL_TEST); g.stencilFunc(g.EQUAL, 0, 255); g.stencilOp(g.KEEP, g.KEEP, g.INCR); tira(false); tira(true); g.disable(g.STENCIL_TEST); }
      g.uniform1f(p.uFase, 1); tira(true); tira(false); g.depthFunc(g.LEQUAL); g.depthMask(true); g.disable(g.BLEND); }
    this.cinema.fondo(); if (f) this.figura.disegna({ vista, F, cielo, lega, C, t }, f);
    this.particelle(C, T, W, H, t, F, vista); this.cinema.fine(vista, prima && guarda(prima[0], prima[1], W, H, vista.vicino, vista.lontano), t); this.base = null; g.bindVertexArray(null); return vista;
  }
  // Il paesaggio visto dalla carrozzeria, in tutte le direzioni: serve ai riflessi. Un paio di facce per quadro; tutte se si salta in un altro punto
  ambiente(P, t, cielo, lega) {
    const { g } = this, N = 160; let a = this.amb; if (!a) { const x = g.createTexture(), z = g.createRenderbuffer(), f = g.createFramebuffer(); g.bindTexture(g.TEXTURE_CUBE_MAP, x); g.texStorage2D(g.TEXTURE_CUBE_MAP, 8, g.RGBA8, N, N); [[g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]].forEach(([k, v]) => g.texParameteri(g.TEXTURE_CUBE_MAP, k, v)); g.bindRenderbuffer(g.RENDERBUFFER, z); g.renderbufferStorage(g.RENDERBUFFER, g.DEPTH_COMPONENT16, N, N); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, z); a = this.amb = { x, f, t: -99, k: 0 }; }
    const FACCE = [[[1, 0, 0], [0, 0, -1], [0, -1, 0]], [[-1, 0, 0], [0, 0, 1], [0, -1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, 1]], [[0, -1, 0], [1, 0, 0], [0, 0, -1]], [[0, 0, 1], [1, 0, 0], [0, -1, 0]], [[0, 0, -1], [-1, 0, 0], [0, -1, 0]]], quali = Math.abs(t - a.t) < 0.25 ? (this.livello > 1 ? [a.k % 6] : [a.k % 6, (a.k + 1) % 6]) : [0, 1, 2, 3, 4, 5], pC = this.pC.u, q = this.pT.u; a.t = t; a.k = (a.k + quali.length) % 6; g.bindFramebuffer(g.FRAMEBUFFER, a.f); g.viewport(0, 0, N, N); g.disable(g.BLEND); g.depthMask(true); g.depthFunc(g.LEQUAL);
    quali.forEach((i) => { const [F, R, U] = FACCE[i]; g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_CUBE_MAP_POSITIVE_X + i, a.x, 0); g.clear(g.DEPTH_BUFFER_BIT); g.disable(g.DEPTH_TEST); g.useProgram(this.pC.p); cielo(pC, P); g.uniform1f(pC.uGrezzo, 1); g.uniform3fv(pC.uR, R); g.uniform3fv(pC.uU, U); g.uniform3fv(pC.uF, F); g.uniform2f(pC.uCampo, 1, 1); g.bindVertexArray(this.vC); g.drawArrays(g.TRIANGLES, 0, 3); g.enable(g.DEPTH_TEST); g.useProgram(this.pT.p); cielo(q, P); g.uniform1f(q.uGrezzo, 1); g.uniformMatrix4fv(q.uM, false, matrice(P, R, U, F, 1, 1, 3, this.L2 * 1.2)); this.terreno(lega, true); });
    g.uniform1f(q.uGrezzo, 0); g.useProgram(this.pC.p); g.uniform1f(pC.uGrezzo, 0); g.bindTexture(g.TEXTURE_CUBE_MAP, a.x); g.generateMipmap(g.TEXTURE_CUBE_MAP); g.bindFramebuffer(g.FRAMEBUFFER, null);
  }
  // I due pezzi di terreno. rada: con la griglia larga, per quello che si vede piccolo
  terreno(lega, rada = false) {
    const { g } = this, q = this.pT.u, fi = this.fini; g.uniform1f(q.uVerde, 2500 - Math.abs(Math.abs(this.lat0) - 10) * 18); g.uniform1i(q.uFoto, 0); g.uniform1i(q.uNorm, 1); g.uniform1i(q.uFini, 4); g.uniform1i(q.uIndice, 5); if (fi) { lega(4, g.TEXTURE_2D_ARRAY, fi.t); lega(5, g.TEXTURE_2D, fi.i); }
    this.lembi.forEach((l) => { g.uniform1f(q.uL, l.L); g.uniform1f(q.uDentro, l.dentro); g.uniform1f(q.uHaFoto, l.foto ? 1 : 0); g.uniform1f(q.uDett, l.dentro ? 0 : 1); g.uniform3fv(q.uGuad, l.guad); if (fi && !l.dentro) g.uniform4fv(q.uGriglia, fi.q); else g.uniform4f(q.uGriglia, 0, 0, 0, 0); lega(0, g.TEXTURE_2D, l.foto || l.norm); lega(1, g.TEXTURE_2D, l.norm); g.bindVertexArray(rada ? l.rada : l.va); g.drawElements(g.TRIANGLES, rada ? l.n4 : l.n, g.UNSIGNED_INT, 0); });
  }
  // Pioggia, neve o pulviscolo, a pochi metri dall'occhio
  particelle(C, T, W, H, t, F, vista) {
    const { g, colori: c } = this, p = this.pS.u, m = guarda(C, T, W, H, 0.5, 200).m, tipo = F.cade > 0.04 ? (F.neve ? 1 : 0) : 2, contro = Math.max(0, punto(vista.F, this.S)), quante = tipo === 2 ? 130 * (1 - F.chiuso) : tipo ? limita(500 + F.cade * 1500, 0, this.nS) : limita(900 + F.cade * 600, 0, this.nS); if (quante < 1) return; const l = tipo === 2 ? 0.10 + 0.55 * contro ** 3 : tipo ? 0.9 : 0.62;
    g.useProgram(this.pS.p); g.uniformMatrix4fv(p.uM, false, m); g.uniform3fv(p.uC, C); g.uniform3fv(p.uR, vista.R); g.uniform3fv(p.uU, vista.U); g.uniform1f(p.uT, t); g.uniform1f(p.uTipo, tipo); g.uniform1f(p.uQuanti, quante); g.uniform1f(p.uLato, [46, 30, 24][tipo]); g.uniform2fv(p.uSpinta, F.spinta); g.uniform4f(p.uTinta, ...(tipo === 2 ? c.caldo : tipo ? [0.96, 0.98, 1] : c.grigio.map((v) => v * 0.9 + 0.12)), l);
    g.disable(g.DEPTH_TEST); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.bindVertexArray(this.vS); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, this.nS); g.disable(g.BLEND); g.enable(g.DEPTH_TEST);
  }
  // Fra la camera e quel punto c'è una montagna in mezzo?
  libero(C, p) { for (let i = 1; i < 48; i++) { const u = i / 48, x = p[0] + (C[0] - p[0]) * u, y = p[1] + (C[1] - p[1]) * u, z = p[2] + (C[2] - p[2]) * u; if (this.terra(x, y) > z + 4) return false; } return true; }
  chiudi() { this.chiuso = true; const e = this.g.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); this.lembi = []; this.A = this.B = null; }
}
