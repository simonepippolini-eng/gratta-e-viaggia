// Quello che fa una macchina da presa, a quadro finito: il mosso di chi si muove, l'alone attorno alle luci forti, il colore da film.
// La scena si disegna qui dentro, con i bordi lisci, e poi si posa sullo schermo.
const CV = `#version 300 es
layout(location=0) in vec2 p; out vec2 v; void main() { v = p; gl_Position = vec4(p, 0.0, 1.0); }`;
const GIU = `#version 300 es
precision highp float; in vec2 v; uniform sampler2D uDa; uniform vec2 uPx; uniform float uSoglia; out vec4 col;
void main() { vec2 q = v * 0.5 + 0.5; vec3 c = vec3(0.0); for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) { vec4 k = texture(uDa, q + (vec2(i, j) * 2.0 - 1.0) * uPx); if (uSoglia > 0.0) { float m = dot(k.rgb, vec3(0.32, 0.48, 0.20)); k.rgb *= smoothstep(uSoglia, 1.0, m); } c += k.rgb; } col = vec4(c * 0.25, 1.0); }`;
const SU = `#version 300 es
precision highp float; in vec2 v; uniform sampler2D uDa; uniform vec2 uPx; out vec4 col;
void main() { vec2 q = v * 0.5 + 0.5; vec3 c = texture(uDa, q).rgb * 4.0; for (int i = 0; i < 4; i++) { vec2 d = vec2(i < 2 ? -1.0 : 1.0, i % 2 == 0 ? -1.0 : 1.0); c += texture(uDa, q + d * uPx).rgb + texture(uDa, q + vec2(d.x * (i % 2 == 0 ? 1.0 : 0.0), d.y * (i % 2 == 0 ? 0.0 : 1.0)) * uPx * 2.0).rgb * 2.0; } col = vec4(c / 16.0, 1.0); }`;
const FINE = `#version 300 es
precision highp float; in vec2 v; uniform sampler2D uQuadro, uFondo, uAlone; uniform vec3 uC, uR, uU, uF, uC0, uR0, uU0, uF0; uniform vec2 uCampo, uPiani; uniform float uMosso, uT; out vec4 col;
void main() {
  vec2 q = v * 0.5 + 0.5; vec4 c0 = texture(uQuadro, q); vec3 c = c0.rgb; float caso = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  // il mosso: dov'era questo punto un attimo prima? Chi sta sulla traccia resta nitido, scorre quello che ha attorno
  if (uMosso > 0.0 && c0.a > 0.5) {
    float d = texture(uFondo, q).r * 2.0 - 1.0, z = 2.0 * uPiani.x * uPiani.y / (uPiani.y + uPiani.x - d * (uPiani.y - uPiani.x)); vec3 w = uC - uC0 + (uF + uR * v.x * uCampo.x + uU * v.y * uCampo.y) * z; float z0 = max(dot(w, uF0), 1.0); vec2 p = vec2(dot(w, uR0) / uCampo.x, dot(w, uU0) / uCampo.y) / z0, dv = (v - p) * 0.5 * uMosso; float l = length(dv); dv *= min(1.0, 0.05 / max(l, 1e-5));
    if (l > 0.0007) { vec3 s = c; float n = 1.0; for (int i = 0; i < 7; i++) { vec4 k = texture(uQuadro, q + dv * ((float(i) + caso) / 7.0 - 0.5)); s += k.rgb * k.a; n += k.a; } c = s / n; }
  }
  c += texture(uAlone, q).rgb * 0.17;
  // il colore: un po' di contrasto, ombre appena fredde, luci appena calde, angoli più scuri
  float l = dot(c, vec3(0.3, 0.55, 0.15)); c = mix(c, c * c * (3.0 - 2.0 * c), 0.22); c = mix(vec3(l), c, 1.07); c *= mix(vec3(0.955, 0.995, 1.045), vec3(1.030, 1.0, 0.955), smoothstep(0.10, 0.78, l)); c = c * 0.985 + vec3(0.006, 0.008, 0.012) * (1.0 - l);
  c *= 1.0 - 0.20 * smoothstep(0.62, 1.42, length(v * vec2(0.92, 1.0))); c += (caso - 0.5) / 255.0; col = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;
export class Cinema {
  constructor(g, prog, vC) { this.g = g; this.vC = vC; this.pG = prog(CV, GIU); this.pS = prog(CV, SU); this.pF = prog(CV, FINE); this.q = null; this.senza = false; this.mosso = 1; this.campioni = 4; this.spento = false; }
  tela(w, h, fondo) { const { g } = this, t = g.createTexture(), f = g.createFramebuffer(); g.bindTexture(g.TEXTURE_2D, t); g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA8, w, h); [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]].forEach(([k, v]) => g.texParameteri(g.TEXTURE_2D, k, v)); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); let z = null; if (fondo) { z = g.createTexture(); g.bindTexture(g.TEXTURE_2D, z); g.texStorage2D(g.TEXTURE_2D, 1, g.DEPTH24_STENCIL8, w, h); [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER].forEach((k) => g.texParameteri(g.TEXTURE_2D, k, g.NEAREST)); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_STENCIL_ATTACHMENT, g.TEXTURE_2D, z, 0); } return { t, f, z, w, h }; }
  butta() { const { g, q } = this; if (!q) return; [q.piano, ...q.aloni].forEach((x) => { g.deleteTexture(x.t); if (x.z) g.deleteTexture(x.z); g.deleteFramebuffer(x.f); }); g.deleteRenderbuffer(q.c); g.deleteRenderbuffer(q.d); g.deleteFramebuffer(q.f); this.q = null; }
  // Prepara i quadri e torna quello su cui disegnare; null se questo dispositivo non li regge: allora si disegna dritti sullo schermo
  inizio(W, H) {
    const { g } = this; if (this.senza) { g.bindFramebuffer(g.FRAMEBUFFER, null); return null; }
    if (!this.q || this.q.W !== W || this.q.H !== H || this.q.n0 !== this.campioni) {
      this.butta(); const n = Math.min(this.campioni, g.getParameter(g.MAX_SAMPLES)), c = g.createRenderbuffer(), d = g.createRenderbuffer(), f = g.createFramebuffer(); g.bindRenderbuffer(g.RENDERBUFFER, c); g.renderbufferStorageMultisample(g.RENDERBUFFER, n, g.RGBA8, W, H); g.bindRenderbuffer(g.RENDERBUFFER, d); g.renderbufferStorageMultisample(g.RENDERBUFFER, n, g.DEPTH24_STENCIL8, W, H); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.RENDERBUFFER, c); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_STENCIL_ATTACHMENT, g.RENDERBUFFER, d); const buono = g.checkFramebufferStatus(g.FRAMEBUFFER) === g.FRAMEBUFFER_COMPLETE;
      this.q = { W, H, n0: this.campioni, c, d, f, piano: this.tela(W, H, true), aloni: [4, 8, 16, 32].map((k) => this.tela(Math.max(2, Math.round(W / k)), Math.max(2, Math.round(H / k)))) }; if (!buono) { this.butta(); this.senza = true; g.bindFramebuffer(g.FRAMEBUFFER, null); return null; }
    } g.bindFramebuffer(g.FRAMEBUFFER, this.q.f); return this.q.f;
  }
  // Prima delle figure: si mette da parte la profondità del paesaggio, e da qui la quarta componente dice «paesaggio» (1) o «figura» (0)
  fondo() {
    const { g, q } = this; if (!q) return; const { W, H } = q; while (!this.visto && g.getError()) { /* errori vecchi */ } g.bindFramebuffer(g.READ_FRAMEBUFFER, q.f); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, q.piano.f); g.blitFramebuffer(0, 0, W, H, 0, 0, W, H, g.DEPTH_BUFFER_BIT, g.NEAREST); if (!this.visto) { this.visto = true; if (g.getError()) this.mosso = 0; } g.bindFramebuffer(g.FRAMEBUFFER, q.f); g.colorMask(false, false, false, true); g.clearColor(0, 0, 0, 1); g.clear(g.COLOR_BUFFER_BIT); g.colorMask(true, true, true, true);
  }
  fine(vista, prima, t) {
    const { g, q } = this; if (!q) return; const { W, H, piano, aloni } = q, posa = (dove, w, h) => { g.bindFramebuffer(g.FRAMEBUFFER, dove); g.viewport(0, 0, w, h); }, leggi = (n, x) => { g.activeTexture(g.TEXTURE0 + n); g.bindTexture(g.TEXTURE_2D, x); }; g.bindFramebuffer(g.READ_FRAMEBUFFER, q.f); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, piano.f); g.blitFramebuffer(0, 0, W, H, 0, 0, W, H, g.COLOR_BUFFER_BIT, g.NEAREST); g.disable(g.DEPTH_TEST); g.disable(g.BLEND); g.depthMask(false); g.bindVertexArray(this.vC);
    let u = this.pG.u; g.useProgram(this.pG.p); g.uniform1i(u.uDa, 0); aloni.forEach((a, i) => { const da = i ? aloni[i - 1] : piano; posa(a.f, a.w, a.h); leggi(0, da.t); g.uniform2f(u.uPx, (i ? 0.75 : 1.2) / da.w, (i ? 0.75 : 1.2) / da.h); g.uniform1f(u.uSoglia, i ? 0 : 0.93); g.drawArrays(g.TRIANGLES, 0, 3); });
    u = this.pS.u; g.useProgram(this.pS.p); g.uniform1i(u.uDa, 0); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); for (let i = aloni.length - 1; i > 0; i--) { const a = aloni[i], b = aloni[i - 1]; posa(b.f, b.w, b.h); leggi(0, a.t); g.uniform2f(u.uPx, 1 / a.w, 1 / a.h); g.drawArrays(g.TRIANGLES, 0, 3); } g.disable(g.BLEND);
    posa(null, W, H); u = this.pF.u; g.useProgram(this.pF.p); leggi(0, piano.t); leggi(1, piano.z); leggi(2, aloni[0].t); g.uniform1i(u.uQuadro, 0); g.uniform1i(u.uFondo, 1); g.uniform1i(u.uAlone, 2); const p = prima || vista; [['uC', vista.C], ['uR', vista.R], ['uU', vista.U], ['uF', vista.F], ['uC0', p.C], ['uR0', p.R], ['uU0', p.U], ['uF0', p.F]].forEach(([k, x]) => g.uniform3fv(u[k], x)); g.uniform2f(u.uCampo, vista.tx, vista.ty); g.uniform2f(u.uPiani, vista.vicino, vista.lontano); g.uniform1f(u.uMosso, prima && !this.spento ? this.mosso : 0); if (u.uT) g.uniform1f(u.uT, t); g.drawArrays(g.TRIANGLES, 0, 3); g.enable(g.DEPTH_TEST); g.depthMask(true);
  }
}
