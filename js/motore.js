// Motore della mappa: proiezioni, livelli di dettaglio, gesti e disegno su tela.
// Durante i gesti si sposta l'immagine già disegnata (lo fa la scheda grafica); la mappa si ridisegna quando serve.
import { limita, movimentoRidotto } from './base.js';
import { riquadroDi, unisciRiquadri } from './geo.js';

const RAD = Math.PI / 180;
// Per i file vettoriali il poster mette qui un registratore al posto di Path2D
export const fabbrica = { nuovo: () => new Path2D() };
export const RAGGIO = 180; // unità della mappa per radiante: 1 grado ≈ π unità
export const naturalEarth = {
  p(lon, lat) {
    const f = lat * RAD, f2 = f * f, f4 = f2 * f2;
    return [RAGGIO * lon * RAD * (0.8707 - 0.131979 * f2 + f4 * (-0.013791 + f4 * (0.003971 * f2 - 0.001529 * f4))),
      -RAGGIO * f * (1.007226 + f2 * (0.015085 + f4 * (-0.044475 + 0.028874 * f2 - 0.005916 * f4)))];
  },
  inv(x, y) {
    const v = -y / RAGGIO;
    let f = v, f2, f4, d, i = 25;
    do {
      f2 = f * f; f4 = f2 * f2;
      d = (f * (1.007226 + f2 * (0.015085 + f4 * (-0.044475 + 0.028874 * f2 - 0.005916 * f4))) - v)
        / (1.007226 + f2 * (0.015085 * 3 + f4 * (-0.044475 * 7 + 0.028874 * 9 * f2 - 0.005916 * 11 * f4)));
      f -= d;
    } while (Math.abs(d) > 1e-6 && --i > 0);
    f2 = f * f; f4 = f2 * f2;
    const l = x / RAGGIO / (0.8707 + f2 * (-0.131979 + f2 * (-0.013791 + f2 * f4 * (0.003971 - 0.001529 * f2))));
    return [l / RAD, f / RAD];
  },
};
// Per il globo: gradi e basta. L'immagine si avvolge poi sulla sfera
export const piana = { p: (lon, lat) => [lon * RAGGIO * RAD, -lat * RAGGIO * RAD], inv: (x, y) => [x / RAGGIO / RAD, -y / RAGGIO / RAD] };
// Per la mappa di un paese: piana, centrata su di lui, senza deformazioni
export function azimutale([lon0, lat0]) {
  const s0 = Math.sin(lat0 * RAD), c0 = Math.cos(lat0 * RAD);
  return {
    centro: [lon0, lat0],
    p(lon, lat) {
      const l = (lon - lon0) * RAD, f = lat * RAD, cl = Math.cos(l), cf = Math.cos(f), sf = Math.sin(f);
      const k = Math.sqrt(2 / Math.max(1e-6, 1 + s0 * sf + c0 * cf * cl));
      return [RAGGIO * k * cf * Math.sin(l), -RAGGIO * k * (c0 * sf - s0 * cf * cl)];
    },
    inv(x, y) {
      x /= RAGGIO; y /= -RAGGIO;
      const r = Math.hypot(x, y);
      if (!r) return [lon0, lat0];
      if (r > 2) return [NaN, NaN];
      const c = 2 * Math.asin(r / 2), sc = Math.sin(c), cc = Math.cos(c);
      let lon = lon0 + Math.atan2(x * sc, r * c0 * cc - y * s0 * sc) / RAD;
      if (lon > 180) lon -= 360; if (lon < -180) lon += 360;
      return [lon, Math.asin(limita(cc * s0 + (y * sc * c0) / r, -1, 1)) / RAD];
    },
  };
}

// Toglie i punti che non cambiano la forma oltre la tolleranza (Douglas-Peucker), estremi esclusi
function semplificaLinea(a, tol) {
  const n = a.length / 2;
  if (n < 3) return a;
  const tieni = new Uint8Array(n), t2 = tol * tol, pila = [0, n - 1];
  tieni[0] = tieni[n - 1] = 1;
  while (pila.length) {
    const j = pila.pop(), i = pila.pop();
    const x0 = a[i * 2], y0 = a[i * 2 + 1], dx = a[j * 2] - x0, dy = a[j * 2 + 1] - y0, l2 = dx * dx + dy * dy;
    let m = -1, q = t2;
    for (let k = i + 1; k < j; k++) {
      const px = a[k * 2] - x0, py = a[k * 2 + 1] - y0;
      const t = l2 ? limita((px * dx + py * dy) / l2, 0, 1) : 0;
      const ex = px - t * dx, ey = py - t * dy, d = ex * ex + ey * ey;
      if (d > q) { q = d; m = k; }
    }
    if (m > 0) { tieni[m] = 1; pila.push(i, m, m, j); }
  }
  let c = 0;
  for (let i = 0; i < n; i++) c += tieni[i];
  if (c === n) return a;
  const o = new Float32Array(c * 2);
  for (let i = 0, w = 0; i < n; i++) if (tieni[i]) { o[w++] = a[i * 2]; o[w++] = a[i * 2 + 1]; }
  return o;
}
const TOLLERANZE = [0.32, 0.075, 0];
export const livelloDettaglio = (k) => (k < 1.3 ? 0 : k < 5.5 ? 1 : 2);

// Le linee di un file (archi in gradi) proiettate e pronte da disegnare
export class Tracciati {
  constructor(archi, proj) {
    this.ll = archi; this.proj = proj;
    this.pr = new Array(archi.length); this.rq = new Array(archi.length);
    this.lod = TOLLERANZE.map(() => new Array(archi.length));
    this.memo = new WeakMap();
  }
  arco(i) {
    if (!this.pr[i]) {
      const a = this.ll[i], o = new Float32Array(a.length);
      for (let j = 0; j < a.length; j += 2) { const q = this.proj.p(a[j], a[j + 1]); o[j] = q[0]; o[j + 1] = q[1]; }
      this.pr[i] = o; this.rq[i] = riquadroDi(o);
    }
    return this.pr[i];
  }
  arcoLod(i, L) { return this.lod[L][i] || (this.lod[L][i] = TOLLERANZE[L] ? semplificaLinea(this.arco(i), TOLLERANZE[L]) : this.arco(i)); }
  riquadro(ind) { return unisciRiquadri(ind.map((k) => { const i = k < 0 ? ~k : k; this.arco(i); return this.rq[i]; })); }
  aggiungi(p, ind, L, chiudi) {
    ind.forEach((k, n) => {
      const a = this.arcoLod(k < 0 ? ~k : k, L), m = a.length;
      if (k >= 0) { if (!n) p.moveTo(a[0], a[1]); for (let j = 2; j < m; j += 2) p.lineTo(a[j], a[j + 1]); }
      else { if (!n) p.moveTo(a[m - 2], a[m - 1]); for (let j = m - 4; j >= 0; j -= 2) p.lineTo(a[j], a[j + 1]); }
    });
    if (chiudi) p.closePath();
  }
  // o = { anelli: [[archi…]…] } per le aree, { linee: [[archi…]…] } per le linee
  // Per i bordi: le chiusure lungo il cambio di data (±180°) e il polo non sono coste, non si disegnano
  contorno(o, L) {
    if (o.linee) return this.sentiero(o, L);
    if (!this.bordi) this.bordi = new WeakMap();
    let b = this.bordi.get(o);
    if (!b) {
      const finto = (k) => { const a = this.ll[k < 0 ? ~k : k]; for (let i = 0; i < a.length; i += 2) if (Math.abs(a[i]) < 179.995 && a[i + 1] > -89.99) return false; return true; };
      if (!o.anelli.some((l) => l.some(finto))) b = o;
      else { const linee = []; o.anelli.forEach((l) => { let c = []; l.forEach((k) => { if (finto(k)) { if (c.length) linee.push(c); c = []; } else c.push(k); }); if (c.length) linee.push(c); }); b = { linee }; }
      this.bordi.set(o, b);
    }
    return this.sentiero(b, L);
  }
  sentiero(o, L) {
    let m = this.memo.get(o);
    if (!m) { m = []; this.memo.set(o, m); }
    if (!m[L]) { const p = fabbrica.nuovo(); (o.anelli || o.linee).forEach((l) => this.aggiungi(p, l, L, !!o.anelli)); m[L] = p; }
    return m[L];
  }
}

// Volo morbido tra due vedute (van Wijk e Nuij)
function volo(p0, p1) {
  const [ux0, uy0, w0] = p0, [ux1, uy1, w1] = p1, dx = ux1 - ux0, dy = uy1 - uy0, d2 = dx * dx + dy * dy, rho = 1.42, rho2 = rho * rho;
  if (d2 < 1e-9) { const S = Math.log(w1 / w0) / rho; return { durata: Math.abs(S) * 1000, in: (t) => [ux0 + t * dx, uy0 + t * dy, w0 * Math.exp(rho * t * S)] }; }
  const d1 = Math.sqrt(d2), b0 = (w1 * w1 - w0 * w0 + rho2 * rho2 * d2) / (2 * w0 * rho2 * d1), b1 = (w1 * w1 - w0 * w0 - rho2 * rho2 * d2) / (2 * w1 * rho2 * d1);
  const r0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0), r1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1), S = (r1 - r0) / rho;
  return { durata: S * 700, in: (t) => { const s = t * S, c = Math.cosh(r0), u = (w0 / (rho2 * d1)) * (c * Math.tanh(rho * s + r0) - Math.sinh(r0)); return [ux0 + u * dx, uy0 + u * dy, (w0 * c) / Math.cosh(rho * s + r0)]; } };
}

export class Mappa {
  // scena: { proj, limiti, prepara(m), disegna(x, m, veloce), sopra(x, m, t) → true se deve continuare, qualcosaSopra() }
  constructor(contenitore, opz = {}) {
    this.el = contenitore;
    this.foglio = document.createElement('div'); this.foglio.className = 'mappa-foglio';
    this.c = document.createElement('canvas'); this.s = document.createElement('canvas');
    this.foglio.append(this.c, this.s); this.el.append(this.foglio);
    this.x = this.c.getContext('2d'); this.xs = this.s.getContext('2d');
    this.v = { x: 0, y: 0, k: 1 }; this.v0 = { x: 0, y: 0, k: 1 };
    this.margini = { a: 0, d: 0, b: 0, s: 0 };
    this.maxK = opz.maxK || 80;
    this.costo = 0; this.W = 0; this.H = 0;
    this.muove = false; this.ferma = false; this.toccata = false;
    // con il mouse e un disegno rapido si ridisegna a ogni fotogramma; con le dita si sposta l'immagine
    this.dita = matchMedia('(pointer: coarse)').matches;
    this.suTocco = opz.suTocco || (() => {}); this.suPassaggio = opz.suPassaggio || null; this.suVista = opz.suVista || null;
    this.gesti();
    this.misura();
    // si rimisura solo se la mappa cambia davvero grandezza, e non mentre la tastiera è aperta
    this.oss = new ResizeObserver(() => { clearTimeout(this.tMis); this.tMis = setTimeout(() => this.misura(), this.W ? 120 : 0); });
    this.oss.observe(this.el);
  }
  misura() {
    const r = this.el.getBoundingClientRect(), dpr = Math.min(this.tetto || 2, window.devicePixelRatio || 1);
    const W = Math.round(r.width), H = Math.round(r.height);
    if (!W || !H || (W === this.W && H === this.H && dpr === this.dpr)) return;
    if (this.W && this.bloccaMisura && this.bloccaMisura(W, H)) return;
    const centro = this.W ? this.centro() : null, kPrima = this.v.k, minPrima = this.minK;
    this.W = W; this.H = H; this.dpr = dpr;
    this.m = Math.round(Math.min(W, H) * (this.dita ? 0.22 : 0.12));
    this.c.width = Math.round((W + 2 * this.m) * dpr); this.c.height = Math.round((H + 2 * this.m) * dpr);
    const css = `left:${-this.m}px;top:${-this.m}px;width:${W + 2 * this.m}px;height:${H + 2 * this.m}px`;
    this.c.style.cssText = css; this.s.style.cssText = css + ';display:none'; this.s.width = this.s.height = 0; this.accesa = false; // la tela di sopra occupa memoria solo quando serve
    if (!this.scena) return;
    this.calcolaMinimo();
    if (centro) { this.v.k = minPrima ? Math.max(this.minK, kPrima <= minPrima * 1.02 ? this.minK : kPrima) : kPrima; this.centraSu(centro); }
    if (this.suMisura) this.suMisura();
    this.assesta(0);
  }
  metti(scena) {
    this.scena = scena; this.annulla();
    if (!this.W) this.misura();
    if (!this.W) return;
    this.calcolaMinimo();
  }
  zonaLibera() { const g = this.margini; return [g.s, g.a, this.W - g.d, this.H - g.b]; }
  calcolaMinimo() {
    const [x0, y0, x1, y1] = this.scena.limiti, z = this.zonaLibera();
    this.minK = Math.min((z[2] - z[0]) / (x1 - x0), (z[3] - z[1]) / (y1 - y0)) * (this.scena.minimo || 0.98);
  }
  centro() { const z = this.zonaLibera(); return this.aUnita((z[0] + z[2]) / 2, (z[1] + z[3]) / 2); }
  centraSu([ux, uy]) { const z = this.zonaLibera(); this.v.x = (z[0] + z[2]) / 2 - ux * this.v.k; this.v.y = (z[1] + z[3]) / 2 - uy * this.v.k; this.vincola(this.v); }
  aUnita(px, py) { return [(px - this.v.x) / this.v.k, (py - this.v.y) / this.v.k]; }
  aSchermo([ux, uy]) { return [ux * this.v.k + this.v.x, uy * this.v.k + this.v.y]; }
  // riquadro disegnato (con il margine), in unità
  riquadroVista(m = this.m) { const { x, y, k } = this.v0; return [(-m - x) / k, (-m - y) / k, (this.W + m - x) / k, (this.H + m - y) / k]; }
  vincola(v) {
    v.k = limita(v.k, this.minK, this.maxK);
    const [x0, y0, x1, y1] = this.scena.limiti, z = this.zonaLibera(), lib = this.scena.libero || 0;
    const asse = (p, a, b, za, zb) => {
      const l = (b - a) * v.k, sp = zb - za, g = sp * lib;
      if (l <= sp) { const c = (za + zb - l) / 2 - a * v.k; return lib ? limita(p, c - g, c + g) : c; }
      return limita(p, zb - b * v.k - g, za - a * v.k + g);
    };
    v.x = asse(v.x, x0, x1, z[0], z[2]); v.y = asse(v.y, y0, y1, z[1], z[3]);
    return v;
  }
  // ---- vedute ----
  vedutaPer([x0, y0, x1, y1], { maxK = 8, aria = 0.84 } = {}) {
    const z = this.zonaLibera(), w = z[2] - z[0], h = z[3] - z[1];
    const k = limita(aria / Math.max((x1 - x0) / w, (y1 - y0) / h, 1e-9), this.minK, Math.min(maxK, this.maxK));
    return this.vincola({ k, x: (z[0] + z[2]) / 2 - ((x0 + x1) / 2) * k, y: (z[1] + z[3]) / 2 - ((y0 + y1) / 2) * k });
  }
  vai(v, durata = null) {
    this.annulla();
    if (!this.W || durata === 0 || movimentoRidotto()) { Object.assign(this.v, v); this.assesta(0); return Promise.resolve(); }
    const z = this.zonaLibera(), cx = (z[0] + z[2]) / 2, cy = (z[1] + z[3]) / 2;
    const st = (q) => [(cx - q.x) / q.k, (cy - q.y) / q.k, this.W / q.k];
    const f = volo(st(this.v), st(v)), T = durata || limita(f.durata, 350, 1300), t0 = performance.now();
    this.muove = true;
    return new Promise((ok) => {
      const passo = () => {
        const t = limita((performance.now() - t0) / T, 0, 1), e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
        const [ux, uy, w] = f.in(e), k = this.W / w;
        Object.assign(this.v, { k, x: cx - ux * k, y: cy - uy * k });
        if (t < 1) { this.mostra(); this.anim = requestAnimationFrame(passo); } else { Object.assign(this.v, v); this.anim = 0; this.assesta(0); ok(); }
      };
      this.fineVolo = ok;
      this.anim = requestAnimationFrame(passo);
    });
  }
  zoomDi(f, durata = 280) {
    const z = this.zonaLibera(), cx = (z[0] + z[2]) / 2, cy = (z[1] + z[3]) / 2, k = limita(this.v.k * f, this.minK, this.maxK), r = k / this.v.k;
    return this.vai(this.vincola({ k, x: cx - (cx - this.v.x) * r, y: cy - (cy - this.v.y) * r }), durata);
  }
  annulla() { if (this.anim) cancelAnimationFrame(this.anim); this.anim = 0; clearTimeout(this.tAss); if (this.fineVolo) { this.fineVolo(); this.fineVolo = null; } }
  // ---- disegno ----
  mostra() {
    // fluido: ridisegno a ogni passo solo se costa poco
    if (!this.dita && this.costo < 9) { this.disegna(true); return; }
    const { v, v0, m } = this, s = v.k / v0.k, tx = v.x + m - s * (v0.x + m), ty = v.y + m - s * (v0.y + m);
    this.foglio.style.transform = `translate(${tx}px,${ty}px) scale(${s})`;
    this.spostata = true;
    const larg = (this.W + 2 * m) * s, alt = (this.H + 2 * m) * s, sx = tx - m, sy = ty - m;
    const buco = sx > 0 || sy > 0 || sx + larg < this.W || sy + alt < this.H;
    const ora = performance.now();
    if ((buco || s > 2 || s < 0.6) && ora - this.quando > Math.max(220, this.costo * 5)) this.disegna(true);
  }
  assesta(ms = 90) {
    clearTimeout(this.tAss);
    const fai = () => { this.muove = false; this.disegna(false); if (this.suVista) this.suVista(); };
    if (ms) this.tAss = setTimeout(fai, ms); else fai();
  }
  // richiesta di ridisegno (dati cambiati, dettagli arrivati): una sola per fotogramma
  rinfresca() { if (this.inCoda || this.muove) return; this.inCoda = requestAnimationFrame(() => { this.inCoda = 0; if (!this.muove) this.disegna(false); }); }
  disegna(veloce) {
    if (!this.scena || !this.W || this.ferma) return;
    const t0 = performance.now(), { x, dpr, m, v } = this;
    Object.assign(this.v0, v);
    if (this.spostata) { this.foglio.style.transform = ''; this.spostata = false; }
    if (!veloce) this.scena.prepara(this);
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.clearRect(0, 0, this.c.width, this.c.height);
    this.aUnitaTela(x);
    this.scena.disegna(x, this, veloce);
    this.disegnaSopra();
    this.quando = performance.now(); this.costo = this.costo * 0.5 + (this.quando - t0) * 0.5;
    if (!veloce) this.valuta(t0);
  }
  // Telefono lento? Se colorare la mappa blocca lo schermo, la prossima volta si usano meno pixel e meno texture.
  valuta(t0) {
    if (this.tetto === 1.25 || document.hidden) return;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const d = performance.now() - t0;
      if (document.hidden || d > 4000) return;
      this.fatica = (this.fatica || 0) * 0.5 + d * 0.5;
      if (this.fatica > 170 && !this.muove) { this.tetto = this.tetto ? 1.25 : 1.6; this.fatica = 0; this.leggera = true; this.misura(); }
    }));
  }
  aUnitaTela(x) { const { dpr, m, v0 } = this; x.setTransform(dpr * v0.k, 0, 0, dpr * v0.k, dpr * (v0.x + m), dpr * (v0.y + m)); }
  aPixelTela(x) { const { dpr, m } = this; x.setTransform(dpr, 0, 0, dpr, dpr * m, dpr * m); }
  disegnaSopra() {
    if (!this.scena.sopra || this.sopraInCoda) return;
    const passo = () => {
      this.sopraInCoda = 0;
      const x = this.xs;
      if (this.scena.qualcosaSopra()) { if (!this.accesa) { this.accesa = true; this.s.width = this.c.width; this.s.height = this.c.height; this.s.style.display = ''; } }
      else { if (this.accesa) { this.accesa = false; this.s.width = this.s.height = 0; this.s.style.display = 'none'; } return; }
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, this.s.width, this.s.height);
      this.aUnitaTela(x);
      const r = this.scena.sopra(x, this, performance.now());
      if (r) this.sopraInCoda = requestAnimationFrame(passo);
    };
    passo();
  }
  // ---- gesti ----
  gesti() {
    const e = this.el, dita = new Map();
    let mosso = false, multi = false, t0 = 0, giu = null, storia = [], raf = 0, tocco = false;
    const loc = (ev) => { const r = this.rett || (this.rett = e.getBoundingClientRect()); return [ev.clientX - r.left, ev.clientY - r.top]; };
    const chiedi = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (this.scena) this.mostra(); }); };
    const inizio = () => { this.annulla(); this.muove = true; };
    e.addEventListener('pointerdown', (ev) => {
      if (ev.target.closest('button,a,input') || (ev.pointerType === 'mouse' && ev.button)) return;
      this.rett = null;
      this.dita = ev.pointerType !== 'mouse';
      const p = loc(ev);
      if (!dita.size) { mosso = false; multi = false; t0 = performance.now(); giu = p; storia = []; tocco = this.muove && !!this.anim; }
      dita.set(ev.pointerId, p);
      if (dita.size > 1) multi = true;
      try { e.setPointerCapture(ev.pointerId); } catch (er) { /* puntatore già finito */ }
      inizio();
    });
    e.addEventListener('pointermove', (ev) => {
      const q = dita.get(ev.pointerId);
      if (!q) { if (ev.pointerType === 'mouse' && this.suPassaggio && !this.muove) { this.rett = null; this.suPassaggio(loc(ev)); } return; }
      const p = loc(ev), v = this.v;
      if (dita.size === 1) {
        if (!mosso) { if (Math.hypot(p[0] - giu[0], p[1] - giu[1]) < (ev.pointerType === 'mouse' ? 4 : 9)) return; mosso = true; this.toccata = true; dita.set(ev.pointerId, p); storia = [[performance.now(), ...p]]; e.classList.add('presa'); return; }
        v.x += p[0] - q[0]; v.y += p[1] - q[1];
        storia.push([performance.now(), ...p]); if (storia.length > 12) storia.shift();
      } else if (dita.size === 2) {
        const altro = [...dita.entries()].find(([id]) => id !== ev.pointerId)[1];
        const d0 = Math.hypot(q[0] - altro[0], q[1] - altro[1]), d1 = Math.hypot(p[0] - altro[0], p[1] - altro[1]);
        const m0 = [(q[0] + altro[0]) / 2, (q[1] + altro[1]) / 2], m1 = [(p[0] + altro[0]) / 2, (p[1] + altro[1]) / 2];
        const k = limita(v.k * (d0 > 8 ? d1 / d0 : 1), this.minK, this.maxK), r = k / v.k;
        v.x = m1[0] - (m0[0] - v.x) * r; v.y = m1[1] - (m0[1] - v.y) * r; v.k = k;
        mosso = true; this.toccata = true; storia = [];
      }
      dita.set(ev.pointerId, p);
      this.vincola(v); chiedi();
    });
    const fine = (ev) => {
      if (!dita.delete(ev.pointerId)) return;
      if (dita.size) { storia = []; return; }
      e.classList.remove('presa');
      if (!mosso) {
        if (this.spostata) this.assesta(0); else { this.muove = false; }
        if (ev.type === 'pointerup' && !multi && !tocco && performance.now() - t0 < 600) this.suTocco(loc(ev), ev);
        return;
      }
      // slancio: la mappa scivola e rallenta
      const ora = performance.now(), da = storia.find((s) => ora - s[0] < 110), a = storia[storia.length - 1];
      const dt = da && a ? a[0] - da[0] : 0;
      let vx = dt > 12 ? (a[1] - da[1]) / dt : 0, vy = dt > 12 ? (a[2] - da[2]) / dt : 0;
      if (ev.type === 'pointercancel' || Math.hypot(vx, vy) < 0.12 || movimentoRidotto()) { this.assesta(70); return; }
      const lim = 3.2 / Math.max(3.2, Math.hypot(vx, vy)); vx *= lim; vy *= lim;
      let prima = ora;
      const passo = () => {
        const t = performance.now(), d = Math.min(40, t - prima); prima = t;
        const px = this.v.x, py = this.v.y;
        this.v.x += vx * d; this.v.y += vy * d; this.vincola(this.v);
        const f = Math.exp(-d / 260); vx *= f; vy *= f;
        this.mostra();
        if (Math.hypot(vx, vy) > 0.025 && (Math.abs(this.v.x - px) > 0.05 || Math.abs(this.v.y - py) > 0.05)) this.anim = requestAnimationFrame(passo);
        else { this.anim = 0; this.assesta(30); }
      };
      this.anim = requestAnimationFrame(passo);
    };
    e.addEventListener('pointerup', fine); e.addEventListener('pointercancel', fine);
    if (this.suPassaggio !== undefined) e.addEventListener('pointerleave', () => { if (this.suPassaggio) this.suPassaggio(null); });
    e.addEventListener('wheel', (ev) => {
      ev.preventDefault();
      if (!this.scena) return;
      this.rett = null; this.dita = false; this.toccata = true;
      if (!this.muove || this.anim) inizio();
      const p = loc(ev), d = ev.deltaY * (ev.deltaMode === 1 ? 18 : ev.deltaMode === 2 ? 300 : 1) * (ev.ctrlKey ? 4 : 1);
      const v = this.v, k = limita(v.k * Math.exp(-limita(d, -240, 240) * 0.0022), this.minK, this.maxK), r = k / v.k;
      v.x = p[0] - (p[0] - v.x) * r; v.y = p[1] - (p[1] - v.y) * r; v.k = k;
      this.vincola(v); chiedi(); this.assesta(170);
    }, { passive: false });
    e.addEventListener('keydown', (ev) => {
      const passi = { ArrowLeft: [90, 0], ArrowRight: [-90, 0], ArrowUp: [0, 90], ArrowDown: [0, -90] };
      if (ev.target !== e || !this.scena) return;
      if (passi[ev.key]) { ev.preventDefault(); this.toccata = true; this.vai(this.vincola({ k: this.v.k, x: this.v.x + passi[ev.key][0], y: this.v.y + passi[ev.key][1] }), 200); }
      else if (ev.key === '+' || ev.key === '=') this.zoomDi(1.7);
      else if (ev.key === '-') this.zoomDi(1 / 1.7);
      else if (ev.key === 'Enter') { const z = this.zonaLibera(); this.suTocco([(z[0] + z[2]) / 2, (z[1] + z[3]) / 2], ev); }
    });
    // Safari: niente zoom della pagina sopra la mappa
    e.addEventListener('gesturestart', (ev) => ev.preventDefault());
  }
}
