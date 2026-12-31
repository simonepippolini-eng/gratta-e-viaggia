// Come prende la luce l'auto del 3D: materiali fisici (metallo, ruvidezza, trasparente sopra la vernice), il paesaggio che si riflette, vetri veri, fari e stop accesi, la luce dei fari nell'aria, il fumo.
import { GLSL } from './rilievo.js';
import { M, PASSO, RAGGIO, FARI, STOP } from './auto3d.js';

const n = (v) => v.toFixed(3);
// Il materiale fisico, uguale per tutti i mezzi: dichiarazioni, riflessi e luce. Lo usa anche mezzi-luce.js
export const FISICO = `#version 300 es
precision highp float; precision highp samplerCube; in vec3 vP, vN, vB, vNb; flat in int vM; uniform vec3 uLuce, uOmbra, uVernice, uTerra; uniform float uPiatto, uL, uFari, uStop, uFreccia, uNebK, uBagna, uSporco, uVetri, uForzaR; uniform sampler2D uNorm; uniform samplerCube uAmb; uniform vec4 uQui; out vec4 col;
${GLSL.ARIA}
${GLSL.RUMORE}
${GLSL.NUVOLE}
${GLSL.RAGGI(12)}
vec3 amb(vec3 d, float l) { vec3 c = textureLod(uAmb, d, l).rgb; return c * c * 4.0; }
// Un materiale solo per tutto: base, metallo, ruvidezza, trasparente sopra (cc), quanto è infossato (ao)
vec3 luce(vec3 N, vec3 Nc, vec3 V, vec3 b, float met, float ru, float cc, float ao, float s, out float vela) {
  float nv = max(dot(N, V), 0.02), nl = max(dot(N, uS), 0.0), a2 = pow(max(ru, 0.05), 4.0); vec3 H = normalize(V + uS); float nh = max(dot(N, H), 0.0), vh = max(dot(V, H), 0.0), d = nh * nh * (a2 - 1.0) + 1.0, D = min(a2 / (3.1416 * d * d), 60.0), k = (ru + 1.0) * (ru + 1.0) * 0.125, G = 1.0 / ((nl * (1.0 - k) + k) * (nv * (1.0 - k) + k)); vec3 f0 = mix(vec3(0.04), b, met), F = f0 + (1.0 - f0) * pow(1.0 - vh, 5.0);
  vec3 o = ((1.0 - F) * (1.0 - met) * b + D * G * F * 0.25 * 3.1416 * 0.35) * uLuce * nl * s, irr = amb(N, 6.0) * 0.75 + uOmbra * (0.62 + 0.38 * N.z) * 0.90, sp = amb(reflect(-V, N), ru * 6.0);
  vec4 r = ru * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04); float q = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y; vec2 AB = vec2(-1.04, 1.04) * q + r.zw; o += ((1.0 - met) * b * irr + sp * (f0 * AB.x + AB.y)) * ao; vela = 0.0;
  if (cc > 0.0) { float nc = max(dot(Nc, V), 0.0), f = (0.045 + 0.955 * pow(1.0 - nc, 5.0)) * cc, hc = max(dot(Nc, H), 0.0), e = hc * hc * (0.00002 - 1.0) + 1.0; vela = f; o = o * (1.0 - f) + (amb(reflect(-V, Nc), 0.4) * mix(0.55, 1.0, ao) + uLuce * s * min(0.00002 / (3.1416 * e * e), 55.0) * step(0.0, dot(Nc, uS))) * f; }
  return o;
}
`;
export const AF = `${FISICO}void main() {
  if (uPiatto > 0.5) { col = vec4(0.0, 0.0, 0.0, uQui.w); return; }
  vec3 q = vB, nb = normalize(vNb), V = normalize(uC - vP), N = normalize(vN); if (dot(N, V) < 0.0) N = -N; vec3 Nc = N, b = uVernice, em = vec3(0.0); float ay = abs(q.y), met = 0.48, ru = 0.34, cc = 1.0, ao = 1.0, vetro = 0.0; vec2 rq = vec2(q.x - (q.x > 0.0 ? ${n(PASSO[0])} : ${n(PASSO[1])}), q.z - ${n(RAGGIO)}); float rr = length(rq);
  float sotto = smoothstep(0.05, 0.62, q.z);
  if (vM == ${M.vernice}) {
    if (rr < 0.390 && ay > 0.50 && q.z < 0.80 && abs(q.x) < 1.80) discard; ao = 0.42 + 0.58 * sotto;
    // le fughe fra le lamiere: cofano, porte, cofano motore
    float f = 1.0; if (ay > 0.70 && q.z > 0.27) { f = min(abs(q.x - 0.80 - (q.z - 0.5) * 0.22), abs(q.x + 0.44 + (q.z - 0.5) * 0.30)); f = min(f, q.x < 0.78 && q.x > -0.42 ? abs(q.z - 0.285) : 1.0); }
    if (nb.z > 0.30 && q.x > 1.10 && q.x < 2.02) f = min(f, min(abs(ay - 0.60 + (q.x - 1.1) * 0.10), abs(q.x - 1.96 + ay * ay * 0.16))); if (nb.z > 0.30 && q.x < -1.72 && q.x > -2.08) f = min(f, abs(ay - 0.70)); if (q.x < -2.0 && ay < 0.80) f = min(f, abs(q.z - 0.50)); f = smoothstep(0.003, 0.009, f); b *= mix(0.06, 1.0, f); ao *= mix(0.35, 1.0, f); cc *= f;
    // scaglie nella vernice: brillano solo da vicino
    N = normalize(N + (vec3(rum(q.xy * 310.0), rum(q.yz * 310.0 + 3.0), rum(q.zx * 310.0 + 7.0)) - 0.5) * 0.10);
    // sfoghi sul cofano e sopra le ruote, presa davanti alle ruote dietro: carbonio e buio
    float nero = 0.0; if (nb.z > 0.45 && q.x > 1.30 && q.x < 1.78 && ay > 0.17 + (q.x - 1.30) * 0.10 && ay < 0.46 - (q.x - 1.30) * 0.12) nero = 1.0 + step(0.45, fract(q.x * 11.0)); if (ay > 0.86 && q.z > 0.40 - (q.x + 0.44) * 0.20 && q.z < 0.72 && q.x < -0.47 && q.x > -0.76 - (q.z - 0.5) * 0.15) nero = 2.0; if (q.x < -2.02 && q.z > 0.52 && q.z < 0.665 && ay < 0.80) nero = 1.0 + step(0.30, fract(q.z * 34.0)) * step(0.14, fract(ay * 24.0 + 0.5 * floor(q.z * 34.0))); if (nero > 0.5) { b = vec3(nero > 1.5 ? 0.004 : 0.03); met = 0.0; ru = 0.45; cc = nero > 1.5 ? 0.0 : 0.5; ao = nero > 1.5 ? 0.15 : 0.8; }
    // una striscia oro lungo il centro
    if (nero < 0.5 && nb.z > 0.25 && (abs(ay - 0.105) < 0.012 || ay < 0.082) && q.x < 2.16) { b = ay < 0.082 ? vec3(0.018) : vec3(0.80, 0.52, 0.16); met = ay < 0.082 ? 0.2 : 0.8; }
    // la firma: tre graffi di luce per lato, sotto un vetro liscio
    if (q.x > 1.72 && ay > 0.50 && ay < 0.90 && q.z > 0.45 && q.z < 0.64 && nb.x + nb.z > 0.55 && ay > 0.52 + (2.16 - q.x) * 0.10) { float g = (ay - 0.52) + (q.x - 1.9) * 0.42, u = g * 10.0, i = floor(u), w = abs(fract(u) - 0.5), lama = i >= 0.0 && i < 3.0 ? 1.0 - smoothstep(0.10, 0.22, w) : 0.0; b = vec3(0.012); met = 0.0; ru = 0.2; ao = 1.0; em = vec3(1.0, 0.95, 0.86) * lama * (1.8 + 3.6 * uFari); }
    if (q.x < -1.99 && q.z > 0.685 && q.z < 0.80 && ay > 0.36) { b = vec3(0.06, 0.003, 0.005); met = 0.0; ru = 0.2; ao = 1.0; float u = (ay - 0.47 + (q.z - 0.74) * 0.55) * 8.6, i = floor(u), w = abs(fract(u) - 0.5), lama = i >= 0.0 && i < 3.0 ? 1.0 - smoothstep(0.13, 0.24, w) : 0.0; em = vec3(1.0, 0.035, 0.02) * (lama * (0.9 + 1.4 * uFari + 4.2 * uStop)); if (uFreccia != 0.0 && q.y * uFreccia > 0.0 && i == 2.0) em = vec3(1.0, 0.42, 0.04) * lama * 3.2; }
    if (q.x < -1.99 && ay < 0.262 && abs(q.z - 0.595) < 0.062) { float t = smoothstep(0.250, 0.256, ay) + smoothstep(0.050, 0.056, abs(q.z - 0.595)); b = ay > 0.215 ? vec3(0.03, 0.09, 0.45) : vec3(0.80); if (ay < 0.20 && abs(q.z - 0.595) < 0.032 && fract(ay * 15.0 + 0.2) > 0.42) b = vec3(0.05); b = mix(b, vec3(0.02), min(1.0, t)); met = 0.0; ru = 0.45; cc = 0.2; ao = 0.9; }
  } else if (vM == ${M.cabina}) {
    // vetro o lamiera: lo dicono la posizione e da che parte guarda la superficie
    float nf = abs(nb.y); bool fianco = nf > 0.50 && q.x < 1.02, tetto = q.x < 0.16 && q.x > -0.60 && nb.z > 0.60; float cin = 0.752 + max(0.0, -q.x + 0.9) * 0.062, su = 1.150 - max(0.0, q.x - 0.10) * 0.46 - max(0.0, -q.x - 0.45) * 0.30;
    if (!tetto && q.z > cin - 0.03) { if (fianco) { vetro = q.z > cin + 0.012 && q.z < su && q.x < 0.86 && q.x > -0.72 + (q.z - cin) * 0.35 ? 1.0 : 0.0; if (vetro < 0.5 && q.x > -0.76 + (q.z - cin) * 0.35 && q.x < 0.98) { b = vec3(0.012); met = 0.0; ru = 0.22; cc = 0.6; } } else if (q.x > 0.10) vetro = nf < 0.40 && q.x < 1.12 ? 1.0 : 0.0; else if (q.x < -0.60) { if (nf < 0.45 && q.x > -1.02) vetro = 1.0; else if (nf < 0.42 && q.x < -1.06 && q.x > -1.74) { float w = fract(q.x * 9.0); b = vec3(w > 0.42 ? 0.004 : 0.03); met = 0.0; ru = 0.4; cc = w > 0.42 ? 0.0 : 0.6; ao = w > 0.42 ? 0.15 : 0.9; } } }
    if (tetto && (abs(ay - 0.105) < 0.012 || ay < 0.082)) { b = ay < 0.082 ? vec3(0.018) : vec3(0.80, 0.52, 0.16); met = ay < 0.082 ? 0.2 : 0.8; }
    if (vetro > 0.5 != uVetri > 0.5) discard; if (vetro > 0.5) b = vec3(0.01, 0.014, 0.016); else if (uVetri < 0.5 && dot(normalize(vN), V) < 0.0) { b = vec3(0.045); met = 0.0; ru = 0.9; cc = 0.0; }
  } else { if (uVetri > 0.5) discard; cc = 0.0; met = 0.0; ru = 0.5; b = vec3(0.02);
    if (vM == ${M.gomma}) { float g = atan(rq.y, rq.x); b = vec3(0.020); ru = 0.82; if (rr > 0.328) { float d = abs(fract(g * 13.0 + ay * 9.0) - 0.5); b *= 0.55 + 0.9 * step(0.12, d) * step(0.006, abs(ay - 0.80)); } else if (rr > 0.278 && rr < 0.308 && fract(g * 4.1) < 0.30) b = vec3(0.045); }
    else if (vM == ${M.specchio}) { b = uVernice; met = 0.62; ru = 0.36; cc = 1.0; if (q.x < 0.718) { b = vec3(0.9); met = 1.0; ru = 0.03; } if (uFreccia * q.y > 0.0 && q.x > 0.80 && abs(q.z - 0.932) < 0.009) em = vec3(1.0, 0.42, 0.04) * 3.0; }
    else if (vM == ${M.nero}) { ru = 0.42; cc = 0.5; float t = step(0.5, fract(q.x * 38.0 + q.y * 38.0)) * 0.5 + step(0.5, fract(q.x * 38.0 - q.y * 38.0 + q.z * 38.0)) * 0.5; b = vec3(0.020 + 0.022 * t); if (q.x > 2.0 && q.z > 0.17 && q.z < 0.35 && nb.x > 0.5) { b = vec3(0.004); cc = 0.0; ao = 0.3; } if (q.z > 1.19 && ay > 0.60 && ay < 0.90 && q.x < -1.95 && nb.z > 0.4 && abs(fract((ay - 0.62) * 11.0 + (q.x + 2.0) * 3.0) - 0.5) < 0.16) { b = vec3(0.80, 0.52, 0.16); met = 0.8; } }
    else if (vM == ${M.cerchio}) { b = vec3(0.72, 0.46, 0.15); met = 0.95; ru = 0.30; cc = 0.5; ao = smoothstep(0.74, 0.90, ay) * 0.75 + 0.25; } else if (vM == ${M.disco}) { b = vec3(0.42); met = 1.0; ru = 0.34 + 0.1 * rum(vec2(rr * 190.0, 1.0)); ao = 0.55; if (rr < 0.075) b *= 0.35; } else if (vM == ${M.pinza}) { b = vec3(0.70, 0.40, 0.02); ru = 0.35; cc = 0.6; ao = 0.7; }
    else if (vM == ${M.cromo}) { b = vec3(0.86, 0.87, 0.89); met = 1.0; ru = 0.10; } else if (vM == ${M.scarico}) { b = vec3(0.5); met = 1.0; ru = 0.22; if (dot(nb.yz, vec2(q.y - sign(q.y) * 0.078, q.z - 0.385)) < 0.0) b = vec3(0.01); }
    else if (vM == ${M.dentro}) { b = vec3(0.028); ru = 0.7; ao = 0.55; if (q.x > 0.47 && q.x < 0.56 && q.z > 0.67 && q.z < 0.76 && abs(q.y - 0.34) < 0.13) em = vec3(0.10, 0.22, 0.36); } else if (vM == ${M.pelle}) { b = vec3(0.20, 0.105, 0.055); ru = 0.55; ao = 0.6; if (abs(fract(q.y * 14.0) - 0.5) < 0.05) b *= 0.5; } else if (vM == ${M.viso}) { b = vec3(0.62, 0.40, 0.28); ru = 0.6; ao = 0.8; } else if (vM == ${M.capelli}) { b = vec3(0.075, 0.05, 0.035); ru = 0.7; } else if (vM == ${M.giacca}) { b = vec3(0.05, 0.30, 0.62); ru = 0.8; ao = 0.8; } else if (vM == ${M.fondo}) { b = vec3(0.008); ru = 0.95; ao = 0.12; }
  }
  // sporco e bagnato
  float sp = uSporco * (1.0 - vetro) * smoothstep(0.80, 0.22, q.z + (rum(q.xz * 7.0) * 0.6 + rum(q.xz * 21.0) * 0.4 - 0.5) * 0.45); if (vM < ${M.dentro} && sp > 0.0) { b = mix(b, uTerra * 1.9, sp * 0.75); met *= 1.0 - sp; ru = mix(ru, 0.92, sp * 0.8); cc *= 1.0 - sp * 0.9; }
  if (uBagna > 0.0 && vM < ${M.dentro}) { vec2 g = vec2(rum(q.xy * 46.0 + q.z * 31.0), rum(q.zx * 46.0 + q.y * 29.0 + 5.0)); float w = smoothstep(0.66, 0.80, g.x) * uBagna; Nc = normalize(Nc + (vec3(g.x, g.y, 0.5) - 0.5) * w * 0.8); ru = mix(ru, 0.10, uBagna * 0.5); cc = max(cc, uBagna * 0.6); }
  float s = texture(uNorm, vec2(uQui.y / uL + 0.5, 0.5 - uQui.z / uL)).b * mix(0.40, 1.0, nuvole(vP)), vela; if (vM >= ${M.dentro} && vM <= ${M.giacca}) s *= 0.55; vec3 o = luce(N, Nc, V, b, met, ru, cc, ao, s, vela);
  float a = 1.0; if (vetro > 0.5) { float f = 0.06 + 0.94 * pow(1.0 - max(dot(Nc, V), 0.0), 5.0); vec3 H = normalize(V + uS); o = amb(reflect(-V, Nc), 0.2) * (0.9 + 0.5 * f) * f + uLuce * s * pow(max(dot(Nc, H), 0.0), 1500.0) * 9.0; a = 0.50 + 0.50 * f; }
  o += em; float neb = (1.0 - exp(-pow(distance(vP, uC) / uNebbia, 1.35))) * uNebK; o = mix(o, cielo(normalize(vec3(-V.xy, max(-V.z, 0.03)))) * 0.92 * a, neb); vec3 c = pellicola(o); vec4 r = raggi(vP); c = c * mix(1.0, r.a, uForzaR) + r.rgb * uForzaR * a; col = vec4(c, uVetri > 0.5 ? a : 0.0);
}`;
// Quanta luce manda un faro in un punto: un cono morbido, più forte al centro, tagliato in alto
const CONO = `float faro(vec3 p, float y0) { vec3 v = p - vec3(${n(FARI[0][0])}, y0, ${n(FARI[0][2])}); if (v.x < 0.01) return 0.0; float d = length(v), r = length(vec2(v.y - sign(y0) * v.x * 0.035, v.z + v.x * 0.070)) / (0.045 + v.x * 0.30), c = exp(-r * r * 2.4) + 0.55 * exp(-r * r * 12.0); c *= 1.0 - smoothstep(-0.02, 0.10, v.z / v.x + 0.005) * 0.75; return c / (1.0 + 0.16 * d * d) * smoothstep(0.0, 0.12, v.x) * (1.0 - smoothstep(9.0, 13.0, d)); }`;
// Per terra: l'ombra morbida, un filo di luce attorno, la luce dei fari e il rosso degli stop. In metri della figura
export const SF = `#version 300 es
precision highp float; in vec2 vQ; uniform vec4 uSotto; uniform float uFari, uStop, uAuto, uK; out vec4 col;
${CONO}
void main() { vec2 q = vQ / uSotto.xy; float d = length(pow(abs(q), vec2(uAuto > 0.5 ? 2.6 : 2.0))), buio = 0.66 * exp(-d * d * 1.5), an = length(vQ / uSotto.zw), ring = exp(-pow((an - 1.0) * 7.0, 2.0)) * 0.26 + exp(-an * an * 1.1) * 0.10; vec3 luce = vec3(1.0, 0.46, 0.14) * ring * (uAuto > 0.5 ? 0.22 : 1.0);
  if (uAuto > 0.5) { vec3 p = vec3(vQ, 0.0); luce += vec3(1.0, 0.92, 0.76) * (faro(p, ${n(FARI[0][1])}) + faro(p, -${n(FARI[0][1])})) * uFari * 0.62; float x = -vQ.x - 2.1; if (x > 0.0) luce += vec3(1.0, 0.05, 0.02) * exp(-x * 1.5) * exp(-vQ.y * vQ.y * 0.9) * (0.10 * uFari + 0.55 * uStop); }
  float bordo = 1.0 - smoothstep(0.80, 1.0, max(abs(vQ.y) / 5.2, max(vQ.x / 12.0, -vQ.x / 5.0))); col = vec4(luce, buio) * uK * bordo; }`;
// La luce dei fari nell'aria: si cammina lungo lo sguardo e si somma quella che polvere, pioggia e umidità rimandano indietro
export const LV = `#version 300 es
precision highp float; layout(location=0) in vec2 p; uniform mat4 uM; uniform vec3 uMez, uR, uU; uniform float uGr; out vec3 vP; void main() { vP = uMez + (uR * p.x + uU * p.y) * uGr; gl_Position = uM * vec4(vP, 1.0); }`;
export const LF = `#version 300 es
precision highp float; in vec3 vP; uniform vec3 uC1, uPos, uA, uB, uZ; uniform float uG, uFari, uT, uDensa; out vec4 col;
${GLSL.RUMORE}
${CONO}
float rum3(vec3 p) { float i = floor(p.z), f = fract(p.z); f = f * f * (3.0 - 2.0 * f); return mix(rum(p.xy + i * 17.3), rum(p.xy + (i + 1.0) * 17.3), f); }
void main() { vec3 da = uC1 - uPos, g = normalize(vP - uC1), o = vec3(dot(da, uA), dot(da, uB), dot(da, uZ)) / uG, r = vec3(dot(g, uA), dot(g, uB), dot(g, uZ)), c = vec3(6.2, 0.0, 0.5); float b = dot(o - c, r), h = b * b - dot(o - c, o - c) + 36.0; if (h < 0.0) discard; h = sqrt(h); float t0 = max(0.0, -b - h), t1 = -b + h; if (r.z < 0.0) t1 = min(t1, (0.02 - o.z) / r.z); if (t1 <= t0) discard; float dt = (t1 - t0) / 22.0, k = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), s = 0.0;
  for (int i = 0; i < 22; i++) { vec3 p = o + r * (t0 + (float(i) + k) * dt); if (p.x < 1.95) continue; float n = rum3(vec3(p.xy * 0.9 + vec2(uT * 1.6, 0.0), p.z * 1.4)) * 0.6 + rum3(vec3(p.xy * 2.3 + vec2(uT * 2.6, 3.0), p.z * 3.1)) * 0.4; s += (faro(p, ${n(FARI[0][1])}) + faro(p, -${n(FARI[0][1])})) * (0.35 + 1.3 * n) * dt; }
  float fase = 0.75 + 1.8 * pow(max(-r.x, 0.0), 5.0); s *= uFari * uDensa * fase * 0.55; s = s / (1.0 + 1.1 * s); col = vec4(vec3(1.0, 0.93, 0.79) * s, 0.0); }`;
// L'alone delle luci accese, visto di fronte
export const GV = `#version 300 es
precision highp float; layout(location=0) in vec2 p; uniform mat4 uM; uniform vec3 uMez, uR, uU; uniform float uGr; out vec2 vK; void main() { vK = p; gl_Position = uM * vec4(uMez + (uR * p.x + uU * p.y) * uGr, 1.0); }`;
export const GF = `#version 300 es
precision highp float; in vec2 vK; uniform vec4 uTinta; out vec4 col; void main() { float r = length(vK), a = exp(-r * r * 9.0) * 0.8 + exp(-r * 5.0) * 0.35 + exp(-abs(vK.y) * 26.0) * exp(-abs(vK.x) * 3.2) * 0.30; a *= 1.0 - smoothstep(0.75, 1.0, r); col = vec4(uTinta.rgb * a * uTinta.a, 0.0); }`;
// Polvere, spruzzi, neve, fumo: ogni sbuffo è una palla di fumo vera, attraversata un passo alla volta e illuminata dal sole. Le gocce di fango restano gocce
export const OV = `#version 300 es
precision highp float; layout(location=0) in vec2 k; layout(location=1) in vec4 q; layout(location=2) in vec4 a; uniform mat4 uM; uniform vec3 uR, uU; out vec2 vK; out vec4 vA; void main() { vK = k; vA = a; gl_Position = a.x > 0.001 ? uM * vec4(q.xyz + (uR * k.x + uU * k.y) * q.w, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`;
export const OF = `#version 300 es
precision highp float; in vec2 vK; in vec4 vA; uniform vec3 uTinta, uGoccia, uSoleC, uOmbraC, uSv; uniform float uStop; out vec4 col;
${GLSL.RUMORE}
float rum3(vec3 p) { float i = floor(p.z), f = fract(p.z); f = f * f * (3.0 - 2.0 * f); return mix(rum(p.xy + i * 17.3), rum(p.xy + (i + 1.0) * 17.3), f); }
float denso(vec3 p) { float r = length(p), n = rum3(p * 1.5 + vA.y * 71.0 + vec3(0.0, -vA.w * 0.9, 0.0)) * 0.52 + rum3(p * 3.6 + vA.y * 43.0 - vec3(0.0, vA.w * 1.6, 0.0)) * 0.31 + rum3(p * 8.0 + vA.y * 19.0) * 0.17; return smoothstep(0.0, 0.42, (1.0 - r) * 0.95 + (n - 0.62) * 1.15); }
void main() { float r2 = dot(vK, vK); if (r2 > 1.0) discard; if (vA.z > 0.5) { float a = (1.0 - smoothstep(0.35, 1.0, r2)) * vA.x; col = vec4(uGoccia * (0.75 + 0.35 * vK.y), 1.0) * a; return; }
  float h = sqrt(1.0 - r2), dt = 2.0 * h / 7.0, k = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), T = 1.0; vec3 L = vec3(0.0); for (int i = 0; i < 7; i++) { vec3 p = vec3(vK, h - (float(i) + k) * dt); float d = denso(p); if (d < 0.01) continue; float ombra = exp(-(denso(p + uSv * 0.28) * 1.5 + denso(p + uSv * 0.60)) * 1.05 * vA.x), a = 1.0 - exp(-d * dt * 3.4 * vA.x); L += T * a * (uSoleC * ombra + uOmbraC * (0.72 + 0.28 * p.y)); T *= 1.0 - a; if (T < 0.03) break; }
  L = L / (1.0 + 0.42 * L); col = vec4(uTinta * L + vec3(1.0, 0.05, 0.02) * uStop * (1.0 - T) * 0.03, 1.0 - T); }`;
export { STOP, FARI };
