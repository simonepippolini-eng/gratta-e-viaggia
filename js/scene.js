// Cosa si vede sulla mappa: il mondo e la mappa di un singolo paese.
import { mondo, formePaese, corpoPaese, info, REG, regioniDi, caricaContinente, continentePronto, siToccano, paeseDi } from './geo.js';
import { naturalEarth, piana, azimutale, Tracciati, livelloDettaglio, RAGGIO, fabbrica } from './motore.js';
import { DET, LIV, caricaDettagli, caricaDettagliCont, continentiIn, elencoScritte, scegliScritte, scrivi, paeseDellaScritta, poligoniMonti, sentieroMonti } from './dettagli.js';
import { dati, visto, vistaR, aspettoPaese, aspettoRegione } from './dati.js';
import { sfumatura, scuro, tinte, tesseraOro, tesseraRame, tesseraSpazzolata, tesseraPatina, PATINA, PLATINO } from './metalli.js';
import { movimentoRidotto } from './base.js';

const PG = Math.PI; // unità per grado
const LATO = RAGGIO * PG * 0.8707, ALTO = RAGGIO * 1.4224;
const NATURA = { fiume: '#2f6a96', ombra: 'rgba(30,18,4,.2)', monte: 'rgba(44,27,6,.5)', strada: '255,250,235', solco: 'rgba(40,26,6,.24)' };
const INCHIOSTRO = { c: 'rgba(33,20,3,.94)', alone: 'rgba(255,240,205,.42)' };
const INCHIOSTRO_METALLO = { c: 'rgba(12,17,26,.92)', alone: 'rgba(255,255,255,.5)' };
const CHIARO = { c: '#f4f6f9', alone: 'rgba(14,18,26,.72)', punto: '#f4f6f9' };
const SUL_MARE = { c: 'rgba(250,240,214,.95)', alone: 'rgba(8,9,12,.75)' };

// Aspetto del mare e della lamina: quello dell'app e quelli dei poster
export const TEMI = {
  nero: { mare: ['#1a1d22', '#0a0b0e'], lago: '#0e1013', ret: 'rgba(255,255,255,.055)', lamina: tesseraOro, nomiMare: '224,193,126' },
  notte: { mare: ['#12335a', '#081a30'], lago: '#0c2340', ret: 'rgba(255,255,255,.07)', lamina: tesseraOro, nomiMare: '224,193,126' },
  carta: { mare: ['#f1e6cd', '#dcc9a3'], lago: '#e6d7b6', ret: 'rgba(80,60,30,.13)', lamina: tesseraRame, nomiMare: '120,74,36' },
};
const sfere = new Map();
export function contornoSfera() {
  let sfera = sfere.get(fabbrica.nuovo);
  if (!sfera) {
    sfera = fabbrica.nuovo(); sfere.set(fabbrica.nuovo, sfera);
    for (let la = -90; la <= 90; la += 3) { const q = naturalEarth.p(180, la); if (la === -90) sfera.moveTo(q[0], q[1]); else sfera.lineTo(q[0], q[1]); }
    for (let la = 90; la >= -90; la -= 3) { const q = naturalEarth.p(-180, la); sfera.lineTo(q[0], q[1]); }
    sfera.closePath();
  }
  return sfera;
}
// Il motivo della lamina segue lo zoom a scatti: così non «nuota» mentre trascini
const passoZoom = (k) => 2 ** Math.round(Math.log2(k));
export function motivo(x, tessera, scala) { const p = x.createPattern(tessera, 'repeat'); p.setTransform(new DOMMatrix().scale(scala)); return p; }

class Scena {
  constructor(proj) { this.proj = proj; this.vers = -1; this.scritte = []; this.scelte = []; this.monti = null; this.lampi = []; this.sorvolo = null; this.percorso = null; this.grad = new Map(); }
  gradiente(x, ch, r, a) {
    const c = `${ch}|${a.liv}|${a.oss}`;
    if (!this.grad.has(c)) this.grad.set(c, sfumatura(x, r, a));
    return this.grad.get(c);
  }
  // riquadro in gradi di ciò che si vede
  gradi(v) {
    const r = [Infinity, Infinity, -Infinity, -Infinity];
    let fuori = false; const n = 8;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      const q = this.proj.inv(v[0] + ((v[2] - v[0]) * i) / n, v[1] + ((v[3] - v[1]) * j) / n);
      if (!isFinite(q[0]) || Math.abs(q[0]) > 180.01 || Math.abs(q[1]) > 90.01) { fuori = true; continue; }
      if (q[0] < r[0]) r[0] = q[0]; if (q[1] < r[1]) r[1] = q[1]; if (q[0] > r[2]) r[2] = q[0]; if (q[1] > r[3]) r[3] = q[1];
    }
    if (!(r[0] <= r[2])) return null;
    // si vede il bordo del mondo: tra un campione e l'altro può esserci ancora terra
    if (fuori) { const dx = (r[2] - r[0]) / 4 + 4, dy = (r[3] - r[1]) / 4 + 4; return [Math.max(-180, r[0] - dx), Math.max(-90, r[1] - dy), Math.min(180, r[2] + dx), Math.min(90, r[3] + dy)]; }
    return [r[0] - 1, r[1] - 1, r[2] + 1, r[3] + 1];
  }
  tracciatiDettagli() {
    if (DET.m && !this.trD) { this.trD = new Tracciati(DET.m.archi, this.proj); this.poliMonti = null; }
    this.trC = this.trC || {};
    Object.entries(DET.cont).forEach(([c, d]) => { if (!this.trC[c]) this.trC[c] = new Tracciati(d.archi, this.proj); });
  }
  // stile diverso dalla lamina: { disegna(x, C), natura, colore, font, … } (vedi stili.js)
  mettiStile(s) {
    this.stile = s || null; this.vers = -1; this.grad = new Map(); this.scelte = [];
    this.ostacoli = s && s.ostacoli ? (k) => s.ostacoli(this, k) : null;
    if (!this.limiti0) this.limiti0 = this.limiti;
    this.limiti = s && s.limiti && !this.paese && !this.senzaBordo ? s.limiti : this.limiti0; // il foglio può essere più grande del mondo
    return this;
  }
  prepara(m) {
    const k = m.v0.k, p = k * PG, v = m.riquadroVista(), g = this.gradi(v);
    this.geo = g;
    if (!DET.m) { if (!this.chiesti) { this.chiesti = true; caricaDettagli().then((ok) => { this.chiesti = false; if (ok) m.rinfresca(); }); } }
    this.tracciatiDettagli();
    if (DET.m && g) {
      if (LIV.fiumi10(p) >= 0 || LIV.strade1(p) >= 0) this.continenti(g).forEach((c) => { if (!DET.cont[c]) caricaDettagliCont(c).then((ok) => ok && m.rinfresca()); });
      if (p >= 12) this.continenti(g).forEach((c) => { if (!continentePronto(c)) caricaContinente(c).then((ok) => ok && m.rinfresca()); });
      const vers = DET.versione * 100 + REG.topo.size;
      if (this.muta) { this.scelte = []; this.preparaMonti(p, k, v); this.reticolo(p, g); return; }
      if (vers !== this.vers) { this.vers = vers; this.scritte = elencoScritte(this.proj, this.opzScritte || {}); }
      const mg = Math.min(m.m * 0.7, 80);
      this.scelte = scegliScritte(this.scritte, p, k, m.riquadroVista(mg), this.proj, this.ostacoli ? this.ostacoli(k) : [], this.spazioScritte, this.paese ? null : this.limiti0 || this.limiti, this.stile && this.stile.font);
      this.preparaMonti(p, k, v);
    }
    this.reticolo(p, g);
  }
  continenti(g) { return continentiIn(g); }
  preparaMonti(p, k, v) {
    const mr = LIV.monti(p), kq = 2 ** (Math.round(Math.log2(k) * 2) / 2), s = this.monti;
    if (mr < 0) { this.monti = null; return; }
    if (s && s.kq === kq && s.mr === mr && s.v[0] <= v[0] && s.v[1] <= v[1] && s.v[2] >= v[2] && s.v[3] >= v[3]) return;
    if (!this.poliMonti) this.poliMonti = poligoniMonti(this.trD);
    this.monti = { kq, mr, v, ...sentieroMonti(this.trD, this.poliMonti, mr, v, 13 / kq, 3.4 / kq) };
  }
  reticolo(p, g) {
    const passo = LIV.reticolo(p), r = g || [-180, -90, 180, 90];
    const a = [Math.max(-180, Math.floor(r[0] / passo) * passo), Math.max(-90, Math.floor(r[1] / passo) * passo), Math.min(180, Math.ceil(r[2] / passo) * passo), Math.min(90, Math.ceil(r[3] / passo) * passo)];
    const f = passo + ':' + a.join();
    if (f === this.firmaRet) return;
    this.firmaRet = f;
    const s = fabbrica.nuovo(), n = 16;
    for (let lon = a[0]; lon <= a[2]; lon += passo) for (let i = 0; i <= n; i++) { const q = this.proj.p(lon, a[1] + ((a[3] - a[1]) * i) / n); if (i) s.lineTo(q[0], q[1]); else s.moveTo(q[0], q[1]); }
    for (let lat = a[1]; lat <= a[3]; lat += passo) for (let i = 0; i <= n; i++) { const q = this.proj.p(a[0] + ((a[2] - a[0]) * i) / n, lat); if (i) s.lineTo(q[0], q[1]); else s.moveTo(q[0], q[1]); }
    this.ret = s;
  }
  disegnaReticolo(x, px) { if (this.ret) { x.lineWidth = 0.6 * px; x.strokeStyle = (this.tema || TEMI.nero).ret; x.stroke(this.ret); } }
  // laghi, monti, fiumi, strade: solo i gruppi sullo schermo
  disegnaNatura(x, v, p, px, L, veloce) {
    const N = this.stile ? this.stile.natura : NATURA;
    if (!DET.m || !N) return;
    const lv = (n) => LIV[n](p), tratta = (tr, l, max, stile) => l.forEach((g) => { if (g.imp > max) return; if (!g.ru) g.ru = new WeakMap(); let r = g.ru.get(tr); if (!r) { r = tr.riquadro(g.pezzi.flat()); g.ru.set(tr, r); } if (siToccano(r, v)) stile(tr.sentiero(g, L), g); });
    const conts = p >= 22 ? Object.entries(DET.cont).map(([c, d]) => [this.trC[c], d]).filter((q) => q[0]) : [];
    x.fillStyle = this.colMare || '#0f1114';
    const lago = (s) => x.fill(s);
    if (lv('laghi50') >= 0) tratta(this.trD, DET.m.laghi, lv('laghi50'), lago); else conts.forEach(([tr, d]) => tratta(tr, d.laghi, lv('laghi10'), lago));
    if (this.monti && !veloce && N.monte) {
      x.fillStyle = N.ombra; x.fill(this.monti.ombra);
      x.lineWidth = 0.8 * px; x.strokeStyle = N.monte; x.stroke(this.monti.linea);
    }
    x.strokeStyle = N.fiume;
    const fine = p < 9 ? 0.6 : 1, fiume = (s, g) => { x.lineWidth = fine * (g.imp <= 2 ? 1.5 : g.imp <= 4 ? 1.1 : g.imp <= 6 ? 0.8 : 0.6) * px; x.stroke(s); };
    if (lv('fiumi50') >= 0) tratta(this.trD, DET.m.fiumi, lv('fiumi50'), fiume); else conts.forEach(([tr, d]) => tratta(tr, d.fiumi, lv('fiumi10'), fiume));
    if (lv('strade1') >= 0 && !veloce && N.strada) conts.forEach(([tr, d]) => {
      const grandi = d.strade.filter((g) => g.t === 1), piccole = d.strade.filter((g) => g.t !== 1);
      x.lineWidth = 0.6 * px; x.strokeStyle = `rgba(${N.strada},.5)`; tratta(tr, piccole, lv('strade2'), (s) => x.stroke(s));
      x.lineWidth = 2 * px; x.strokeStyle = N.solco; tratta(tr, grandi, lv('strade1'), (s) => x.stroke(s));
      x.lineWidth = 0.9 * px; x.strokeStyle = `rgba(${N.strada},.72)`; tratta(tr, grandi, lv('strade1'), (s) => x.stroke(s));
    });
  }
  // confini incisi nel metallo: solco scuro e filo di luce accanto
  incidi(x, s, px, forza = 1) {
    x.lineWidth = 1.2 * px * forza; x.strokeStyle = 'rgba(16,10,2,.72)'; x.stroke(s);
    if (forza > 0.7) { x.save(); x.translate(0.8 * px, 0.8 * px); x.lineWidth = 0.6 * px; x.strokeStyle = 'rgba(255,244,214,.3)'; x.stroke(s); x.restore(); }
  }
  // superfici sopra i colori: spazzolatura e patina
  superfici(x, l, kq, L, tr) {
    if (!l.length) return;
    x.fillStyle = motivo(x, tesseraSpazzolata(), 1 / kq);
    l.forEach((q) => x.fill(tr.sentiero(q.o, L)));
    const oss = l.filter((q) => q.a.oss);
    if (oss.length) { x.fillStyle = motivo(x, tesseraPatina(), 0.8 / kq); oss.forEach((q) => { x.globalAlpha = PATINA[q.a.oss]; x.fill(tr.sentiero(q.o, L)); }); x.globalAlpha = 1; }
  }
  disegnaScritte(x, m) {
    if (this.muta) return;
    const k = m.v0.k, { x: ox, y: oy } = m.v0;
    m.aPixelTela(x);
    scrivi(x, this.scelte, (q) => [q[0] * k + ox, q[1] * k + oy], 1, (e) => this.colore(e), this.stile && this.stile.font);
  }
  colore(e) {
    if (this.stile && !this.confronto) return this.stile.colore(e, this);
    const nm = (this.tema || TEMI.nero).nomiMare;
    if (e.t === 'oceano') return { c: `rgba(${nm},.55)` };
    if (e.t === 'mare') return { c: `rgba(${nm},.78)` };
    if (e.t === 'fiume') return { c: '#1f4f73', alone: 'rgba(255,250,235,.45)' };
    if (e.punto && e.mare) return { ...SUL_MARE, punto: 'rgba(33,20,3,.9)' };
    if (e.reg && vistaR(e.reg) && this.paese) return scuro(aspettoRegione(e.reg)) ? CHIARO : INCHIOSTRO_METALLO;
    const pk = paeseDellaScritta(e);
    if (this.confronto) return visto(pk) || this.confronto[pk] ? INCHIOSTRO_METALLO : { c: 'rgba(240,232,214,.6)' };
    if (this.paese && pk === this.paese) return INCHIOSTRO;
    if (this.paese) return { c: 'rgba(240,228,200,.55)', alone: 'rgba(8,9,12,.4)' };
    return pk && visto(pk) ? (scuro(aspettoPaese(pk)) ? CHIARO : INCHIOSTRO_METALLO) : INCHIOSTRO;
  }
  // il nome di una città si scosta se lì c'è già un tuo posto
  scosta(posti, k) { const l = posti.map((p) => this.proj.p(p.lon, p.lat)); this.scelte.forEach((e) => { e.spillo = !!e.punto && l.some((q) => Math.abs(q[0] - e.xy[0]) * k < 8 && Math.abs(q[1] - e.xy[1]) * k < 8); }); }
  disegnaPosti(x, m, posti) {
    const k = m.v0.k, { x: ox, y: oy } = m.v0, r = Math.min(1, 0.72 + k * 0.04);
    m.aPixelTela(x);
    this.spilli = posti.map((p) => { const q = this.proj.p(p.lon, p.lat); return { p, x: q[0] * k + ox, y: q[1] * k + oy, u: q }; });
    if (this.stile && this.stile.posto) { this.spilli.forEach((q) => this.stile.posto(x, q.x, q.y, r)); return; }
    this.spilli.forEach(({ x: X, y: Y }) => { x.beginPath(); x.arc(X, Y + 0.6, 6.2 * r, 0, 7); x.fillStyle = 'rgba(6,7,10,.45)'; x.fill(); });
    x.lineWidth = 2; x.strokeStyle = '#0b0c0f'; x.fillStyle = '#ffd76f';
    this.spilli.forEach(({ x: X, y: Y }) => { x.beginPath(); x.arc(X, Y, 4.2 * r, 0, 7); x.fill(); x.stroke(); });
  }
  // le città dove si vuole andare: un cerchio vuoto, di rame
  disegnaMete(x, m, mete) {
    if (!this.conMete || !mete.length) return; const k = m.v0.k, { x: ox, y: oy } = m.v0, r = Math.min(1, 0.72 + k * 0.04); m.aPixelTela(x);
    mete.forEach((p) => { const q = this.proj.p(p.lon, p.lat), X = q[0] * k + ox, Y = q[1] * k + oy; segnoMeta(x, X, Y, r, this.stile && this.stile.meta); this.spilli.push({ p, x: X, y: Y, u: q }); });
  }
  // spillo sotto il dito (in pixel)
  spilloA([px, py], m, raggio) {
    let best = null, d = raggio;
    (this.spilli || []).forEach((s) => { const [X, Y] = m.aSchermo(s.u), q = Math.hypot(X - px, Y - py); if (q < d) { d = q; best = s.p; } });
    return best;
  }
  lampeggia(m, o, tr) { if (!o) return; this.lampi.push({ o, tr, t0: performance.now() }); m.disegnaSopra(); }
  qualcosaSopra() { return !!(this.sorvolo || this.percorso || this.lampi.some((l) => performance.now() - l.t0 < 1500)); }
  // sopra la mappa: riflesso dopo una grattata, contorno sotto il mouse, percorso di un viaggio
  sopra(x, m, t) {
    let vivo = false;
    const px = 1 / m.v0.k, L = livelloDettaglio(m.v0.k);
    if (this.sorvolo) { x.lineWidth = 2.2 * px; x.strokeStyle = '#fff3cf'; x.stroke(this.sorvolo.tr.contorno(this.sorvolo.o, L)); }
    this.lampi = this.lampi.filter((l) => t - l.t0 < 1500);
    this.lampi.forEach((l) => {
      const v = (t - l.t0) / 1500, s = l.tr.sentiero(l.o, L), r = l.o.r;
      x.save(); x.globalAlpha = (1 - v) ** 2 * 0.85; x.fillStyle = '#fff'; x.fill(s);
      x.globalAlpha = 1 - v; x.lineWidth = (2 + 10 * v) * px; x.strokeStyle = '#f7e2ab'; x.stroke(s); x.restore();
      if (r) { x.save(); x.clip(s); const w = r[2] - r[0], X = r[0] - w * 0.4 + w * 1.8 * v, g = x.createLinearGradient(X - w * 0.25, r[1], X + w * 0.25, r[3]); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(r[0], r[1], w, r[3] - r[1]); x.restore(); }
      vivo = true;
    });
    if (this.percorso) { vivo = this.disegnaPercorso(x, m, t) || vivo; }
    return vivo;
  }
  mettiPercorso(m, punti, tratte = null) { const a = tratte ? trattePiatte(tratte, this.proj) : punti && punti.length > 1 ? archiPiatti(punti, this.proj) : []; this.percorso = a.length ? { archi: a, t0: performance.now() } : null; m.disegnaSopra(); }
  disegnaPercorso(x, m, t) {
    const { archi, t0 } = this.percorso, px = 1 / m.v0.k, tot = archi.reduce((s, a) => s + a.lun, 0), dur = Math.min(4200, 900 + archi.length * 420);
    const v = movimentoRidotto() ? 1 : Math.min(1, (t - t0) / dur);
    let resta = tot * (1 - (1 - v) ** 2);
    x.lineCap = 'round'; x.lineJoin = 'round';
    let testa = null;
    const s = new Path2D(), terra = new Path2D(); // tratteggio in volo, linea piena a terra
    archi.forEach((a) => {
      if (resta <= 0) return;
      const n = resta >= a.lun ? a.p.length : Math.max(2, Math.ceil((a.p.length * resta) / a.lun));
      const w = a.terra ? terra : s; a.p.slice(0, n).forEach((q, i) => (i ? w.lineTo(q[0], q[1]) : w.moveTo(q[0], q[1])));
      testa = a.p[n - 1]; resta -= a.lun;
    });
    const T = (this.stile && this.stile.percorso) || { c: '#ffd76f', alone: 'rgba(8,9,12,.55)', testa: '#fff' };
    x.lineWidth = 5 * px; x.strokeStyle = T.alone; x.stroke(s); x.stroke(terra);
    x.lineWidth = 2.4 * px; x.strokeStyle = T.c; x.stroke(terra); x.setLineDash([7 * px, 6 * px]); x.stroke(s); x.setLineDash([]);
    if (testa && v < 1) { x.beginPath(); x.arc(testa[0], testa[1], 6 * px, 0, 7); x.fillStyle = T.testa; x.fill(); }
    return v < 1;
  }
}
// Un volo sopra il Pacifico esce da un bordo della mappa e rientra dall'altro
export function archiPiatti(punti, proj) {
  const pezzi = [[punti[0]]];
  for (let i = 1; i < punti.length; i++) {
    const a = punti[i - 1], b = punti[i], d = b[0] - a[0];
    if (Math.abs(d) > 180) { const g = d > 0 ? -1 : 1, t = (180 - g * a[0]) / Math.max(1e-6, 360 - Math.abs(d)), la = a[1] + (b[1] - a[1]) * t; pezzi[pezzi.length - 1].push([180 * g, la]); pezzi.push([[-180 * g, la]]); }
    pezzi[pezzi.length - 1].push(b);
  }
  return pezzi.flatMap((l) => percorsoCurvo(l.map((q) => proj.p(q[0], q[1]))));
}
// Le tratte vere di un viaggio: i voli sono archi, il resto segue la strada
export function trattePiatte(tratte, proj) {
  return tratte.flatMap((q) => {
    if (q.volo && !q.vera) return archiPiatti(q.punti, proj);
    const pezzi = [[]]; q.punti.forEach((p, i) => { if (i && Math.abs(p[0] - q.punti[i - 1][0]) > 180) pezzi.push([]); pezzi[pezzi.length - 1].push(proj.p(p[0], p[1])); });
    return pezzi.filter((l) => l.length > 1).map((l) => ({ p: l, ...(q.vera ? {} : { terra: true }), lun: Math.max(1e-6, l.reduce((s, b, i) => s + (i ? Math.hypot(b[0] - l[i - 1][0], b[1] - l[i - 1][1]) : 0), 0)) }));
  });
}
export function percorsoCurvo(pt) {
  const o = [];
  for (let i = 1; i < pt.length; i++) {
    const a = pt[i - 1], b = pt[i], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy);
    if (d < 1e-4) continue;
    const s = i % 2 ? 1 : -1, c = [(a[0] + b[0]) / 2 + dy * 0.16 * s, (a[1] + b[1]) / 2 - Math.abs(dx) * 0.16 * s], p = [], n = 28;
    for (let j = 0; j <= n; j++) { const t = j / n, u = 1 - t; p.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]); }
    o.push({ p, lun: d * 1.04 });
  }
  return o;
}
// Confini raccolti per zona: si disegnano solo quelli sullo schermo
function confiniPerZona(topo, tr, indici) {
  const m = new Map();
  indici.forEach((i) => {
    const r = topo.riquadri[i], ch = `${Math.floor((r[0] + r[2] + 360) / 40)}|${Math.floor((r[1] + r[3] + 180) / 40)}`;
    if (!m.has(ch)) m.set(ch, []); m.get(ch).push([i]);
  });
  return [...m.values()].map((linee) => ({ linee, r: tr.riquadro(linee.flat()) }));
}

export function segnoMeta(x, X, Y, r, colori) { const [c, alone] = colori || ['#ec9a72', 'rgba(8,9,12,.8)']; x.beginPath(); x.arc(X, Y, 5 * r, 0, 7); x.lineWidth = 5 * r; x.strokeStyle = alone; x.stroke(); x.lineWidth = 2.4 * r; x.strokeStyle = c; x.stroke(); x.beginPath(); x.arc(X, Y, 1.3 * r, 0, 7); x.fillStyle = c; x.fill(); }
export class ScenaMondo extends Scena {
  constructor(proj = naturalEarth) {
    super(proj);
    this.limiti = proj === piana ? [-180 * PG, -90 * PG, 180 * PG, 90 * PG] : [-LATO, -ALTO, LATO, ALTO];
    if (proj === piana) this.senzaBordo = true;
    this.tr = new Tracciati(mondo.archi, proj);
    this.paesi = new Map();
    formePaese.forEach((fs, k) => { const anelli = fs.flatMap((f) => f.poli.flatMap((p) => p.anelli)), corpo = corpoPaese(k); this.paesi.set(k, { anelli, r: this.tr.riquadro(anelli.flat()), rc: this.tr.riquadro(corpo.poli.flatMap((p) => p.anelli[0])), corpo }); });
    this.confini = confiniPerZona(mondo, this.tr, mondo.confini());
    this.confR = new Map();
    this.colMare = '#0e1013';
  }
  sfera() { return contornoSfera(); }
  // riquadro di un paese, solo la parte principale
  riquadro(k) { const p = this.paesi.get(k); return p ? p.rc : null; }
  // quello che serve a uno stile per disegnarsi: i corpi (paesi o regioni), i confini, la veduta
  modello(x, m, veloce) {
    const k = m.v0.k, L = Math.max(0, livelloDettaglio(k) - (veloce ? 1 : 0)), v = m.riquadroVista(), corpi = [];
    this.paesi.forEach((q, c) => { if (!siToccano(q.r, v)) return; const si = visto(c); corpi.push({ c, k: c, o: q, r: q.rc, tr: this.tr, visto: si, a: si ? aspettoPaese(c) : null }); });
    const confini = this.confini.filter((z) => siToccano(z.r, v)).map((z) => this.tr.sentiero(z, L));
    const costa = (l) => { if (!this.coste) this.coste = confiniPerZona(mondo, this.tr, mondo.coste()); return this.coste.filter((z) => siToccano(z.r, v)).map((z) => this.tr.sentiero(z, l)); };
    return { s: this, m, veloce, k, p: k * PG, px: 1 / k, L, v, kq: passoZoom(k), corpi, confini, costa, interni: k * PG >= 14 ? this.confiniRegioni(v, L) : [], mondo: true };
  }
  confiniRegioni(v, L) {
    const o = [];
    REG.topo.forEach((t, c) => {
      if (!this.confR.has(c)) { const tr = new Tracciati(t.archi, this.proj); this.confR.set(c, { tr, l: confiniPerZona(t, tr, t.confini((a, b) => a.ck === b.ck)) }); }
      const { tr, l } = this.confR.get(c);
      l.forEach((z) => { if (siToccano(z.r, v)) o.push(tr.sentiero(z, L)); });
    });
    return o;
  }
  disegna(x, m, veloce) {
    if (this.stile && !this.confronto) {
      const C = this.modello(x, m, veloce);
      this.stile.disegna(x, C); m.aUnitaTela(x);
      if (this.muta) return;
      this.scosta(dati.posti, C.k); this.disegnaScritte(x, m); this.disegnaPosti(x, m, dati.posti); this.disegnaMete(x, m, dati.mete);
      return;
    }
    const k = m.v0.k, p = k * PG, px = 1 / k, L = Math.max(0, livelloDettaglio(k) - (veloce ? 1 : 0)), v = m.riquadroVista(), kq = passoZoom(k), tm = this.tema || TEMI.nero;
    const g = x.createRadialGradient(0, -40, 0, 0, 0, LATO); g.addColorStop(0, tm.mare[0]); g.addColorStop(1, tm.mare[1]); this.colMare = tm.lago;
    x.fillStyle = g; if (this.senzaBordo) { x.fillStyle = tm.mare[0]; x.fillRect(v[0], v[1], v[2] - v[0], v[3] - v[1]); } else x.fill(contornoSfera());
    this.disegnaReticolo(x, px);
    const oro = motivo(x, tm.lamina(), 0.5 / kq), visti = [], scuri = Object.keys(dati.paesi).length;
    x.fillStyle = oro;
    if (L === 0 && !this.confronto) {
      if (!this.tutti || this.tuttiN !== scuri + '|' + Object.keys(dati.paesi).join()) { this.tutti = { anelli: [...this.paesi].filter(([c]) => !visto(c)).flatMap(([, q]) => q.anelli) }; this.tuttiN = scuri + '|' + Object.keys(dati.paesi).join(); }
      x.fill(this.tr.sentiero(this.tutti, 0));
    }
    if (this.confronto) { this.disegnaConfronto(x, m, v, px, L); return; }
    this.paesi.forEach((q, c) => {
      if (!siToccano(q.r, v)) return;
      if (visto(c)) visti.push({ o: q, a: aspettoPaese(c), c }); else if (L) x.fill(this.tr.sentiero(q, L));
    });
    visti.forEach((q) => { x.fillStyle = this.gradiente(x, q.c, q.o.rc, q.a); x.fill(this.tr.sentiero(q.o, L)); });
    if (!veloce && !m.leggera) this.superfici(x, visti, kq, L, this.tr);
    this.disegnaNatura(x, v, p, px, L, veloce);
    if (p >= 14) {
      x.lineWidth = 0.6 * px; x.strokeStyle = 'rgba(40,24,6,.42)'; x.setLineDash([2.5 * px, 2 * px]);
      this.confiniRegioni(v, L).forEach((q) => x.stroke(q));
      x.setLineDash([]);
    }
    x.lineJoin = 'round';
    this.confini.forEach((z) => { if (siToccano(z.r, v)) this.incidi(x, this.tr.sentiero(z, L), px, k < 1.3 ? 0.55 : 1); });
    visti.forEach((q) => {
      const s = this.tr.contorno(q.o, L);
      if (q.a.liv === PLATINO) { x.lineWidth = 2.6 * px; x.strokeStyle = 'rgba(210,232,255,.5)'; x.stroke(s); }
      x.lineWidth = 0.9 * px; x.strokeStyle = 'rgba(255,255,255,.7)'; x.stroke(s);
    });
    // desideri: contorno di rame
    dati.desideri.forEach((c) => { const q = this.paesi.get(c); if (!q || visto(c) || !siToccano(q.r, v)) return; const s = this.tr.contorno(q, L); x.lineWidth = 3 * px; x.strokeStyle = 'rgba(20,10,4,.6)'; x.stroke(s); x.lineWidth = 1.7 * px; x.strokeStyle = '#ff9c6b'; x.setLineDash([5 * px, 3.5 * px]); x.stroke(s); x.setLineDash([]); });
    if (!this.senzaBordo) { x.lineWidth = px; x.strokeStyle = 'rgba(224,193,126,.35)'; x.stroke(contornoSfera()); }
    if (this.muta) { if (!this.tacciPosti) { this.disegnaPosti(x, m, dati.posti); this.disegnaMete(x, m, dati.mete); } return; }
    this.scosta(dati.posti, k); this.disegnaScritte(x, m);
    this.disegnaPosti(x, m, dati.posti); this.disegnaMete(x, m, dati.mete);
  }
  // tu, l'altra persona, tutti e due
  disegnaConfronto(x, m, v, px, L) {
    this.spilli = []; // i posti non si vedono: niente da toccare
    this.paesi.forEach((q, c) => {
      if (!siToccano(q.r, v)) return;
      const io = visto(c), lui = !!this.confronto[c];
      x.fillStyle = io && lui ? '#f3f1ec' : io ? '#d9b05c' : lui ? '#5fa896' : '#24262b'; x.fill(this.tr.sentiero(q, L));
    });
    x.lineJoin = 'round'; x.lineWidth = 0.8 * px; x.strokeStyle = 'rgba(6,7,10,.7)';
    this.confini.forEach((z) => { if (siToccano(z.r, v)) x.stroke(this.tr.sentiero(z, L)); });
    const prima = this.scelte; this.scelte = prima.filter((e) => e.t === 'paese' || e.t === 'oceano'); this.disegnaScritte(x, m); this.scelte = prima;
  }
  paeseA(pt, m) { const [ux, uy] = m.aUnita(pt[0], pt[1]), q = this.proj.inv(ux, uy); if (!isFinite(q[0]) || Math.abs(q[0]) > 180) return ''; return paeseDi(q[0], q[1], (16 / (m.v.k * PG)) * 111); }
  passa(k, m) { const o = k && this.paesi.get(k); if ((this.sorvolo && this.sorvolo.o) === (o || null)) return; this.sorvolo = o ? { o, tr: this.tr } : null; m.disegnaSopra(); }
  lampo(k, m) { const q = this.paesi.get(k); if (q) this.lampeggia(m, { anelli: q.anelli, r: q.rc }, this.tr); }
}

export class ScenaPaese extends Scena {
  constructor(k) {
    const corpo = corpoPaese(k);
    super(azimutale(corpo.centro));
    this.paese = k; this.corpo = corpo; this.libero = 0.4; this.minimo = 0.86; this.spazioScritte = 9000;
    this.tr = new Tracciati(mondo.archi, this.proj);
    const rc = corpo.r, mx = Math.max(12, (rc[2] - rc[0]) * 0.8), my = Math.max(9, (rc[3] - rc[1]) * 0.8);
    this.zona = [rc[0] - mx, rc[1] - my, rc[2] + mx, rc[3] + my];
    const vicina = (r) => siToccano(r, this.zona) || siToccano([r[0] - 360, r[1], r[2] - 360, r[3]], this.zona) || siToccano([r[0] + 360, r[1], r[2] + 360, r[3]], this.zona);
    this.vicini = [];
    formePaese.forEach((fs, c) => { if (c === k) return; const anelli = fs.flatMap((f) => f.poli.filter((p) => vicina(p.r)).flatMap((p) => p.anelli)); if (anelli.length) this.vicini.push({ c, o: { anelli, r: this.tr.riquadro(anelli.flat()) } }); });
    this.limiti = this.tr.riquadro(corpo.poli.flatMap((p) => p.anelli[0]));
    const usati = new Set([k, ...this.vicini.map((q) => q.c)]);
    this.confini = { linee: mondo.confini((a, b) => usati.has(a.key) && usati.has(b.key)).filter((i) => vicina(mondo.riquadri[i])).map((i) => [i]) };
    this.bordo = { anelli: corpo.poli.flatMap((p) => p.anelli) };
    this.opzScritte = { soloPaese: k, limiti: this.zona };
    this.regioni = (regioniDi(k) || []).map((f) => ({ f, o: { anelli: f.poli.flatMap((p) => p.anelli) } }));
    this.topoR = this.regioni.length ? this.regioni[0].f.topo : null;
    if (this.topoR) {
      this.trR = new Tracciati(this.topoR.archi, this.proj);
      const quiVicino = [rc[0] - 1, rc[1] - 1, rc[2] + 1, rc[3] + 1];
      this.regioni.forEach((q) => { const z = q.f.r; q.fuori = !(siToccano(z, quiVicino) || rc[2] - rc[0] > 300); });
      this.regioni.filter((q) => !q.fuori).forEach((q) => { q.o.r = this.trR.riquadro(q.o.anelli.flat()); });
      this.confR = { linee: this.topoR.confini((a, b) => a.ck === k && b.ck === k).map((i) => [i]) };
    }
    this.colMare = '#101317';
  }
  // territori troppo lontani per entrare nella mappa (Guadalupa, Riunione, Canarie…)
  lontane() { return this.regioni.filter((q) => q.fuori).map((q) => q.f); }
  continenti() { return [info(this.paese).c].filter(Boolean); }
  modello(x, m, veloce) {
    const k = m.v0.k, L = Math.max(0, livelloDettaglio(k) - (veloce ? 1 : 0)), v = m.riquadroVista(), corpi = [];
    this.vicini.forEach(({ c, o }) => { if (siToccano(o.r, v)) corpi.push({ c, k: c, o, r: o.r, tr: this.tr, vicino: true, visto: visto(c), a: visto(c) ? aspettoPaese(c) : null }); });
    if (!this.regioni.length) corpi.push({ c: this.paese, k: this.paese, o: this.bordo, r: this.limiti, tr: this.tr, visto: true, a: aspettoPaese(this.paese) });
    this.regioni.forEach((q) => { if (q.fuori || !siToccano(q.o.r, v)) return; const si = vistaR(q.f.key); corpi.push({ c: q.f.key, k: this.paese, o: q.o, r: q.o.r, tr: this.trR, visto: si, a: si ? aspettoRegione(q.f.key) : null }); });
    return { s: this, m, veloce, k, p: k * PG, px: 1 / k, L, v, kq: passoZoom(k), corpi, costa: (l) => corpi.map((q) => q.tr.contorno(q.o, l)), confini: [this.tr.sentiero(this.confini, L)], interni: this.confR ? [this.trR.sentiero(this.confR, L)] : [], bordo: this.tr.contorno(this.bordo, L), mondo: false };
  }
  disegna(x, m, veloce) {
    if (this.stile) {
      const C = this.modello(x, m, veloce), posti = dati.posti.filter((q) => q.paese === this.paese);
      this.stile.disegna(x, C); m.aUnitaTela(x);
      this.scosta(posti, C.k); this.disegnaScritte(x, m); this.disegnaPosti(x, m, posti); this.disegnaMete(x, m, dati.mete.filter((q) => q.paese === this.paese));
      return;
    }
    const k = m.v0.k, p = k * PG, px = 1 / k, L = Math.max(0, livelloDettaglio(k) - (veloce ? 1 : 0)), v = m.riquadroVista(), kq = passoZoom(k);
    x.fillStyle = this.colMare; x.fillRect(v[0], v[1], v[2] - v[0], v[3] - v[1]);
    this.disegnaReticolo(x, px);
    this.vicini.forEach(({ c, o }) => { if (!siToccano(o.r, v)) return; x.fillStyle = visto(c) ? tinte(aspettoPaese(c))[0] : '#a98341'; x.globalAlpha = visto(c) ? 0.3 : 0.2; x.fill(this.tr.sentiero(o, L)); });
    x.globalAlpha = 1;
    const viste = [], qui = this.regioni.filter((q) => !q.fuori && siToccano(q.o.r, v));
    x.fillStyle = motivo(x, tesseraOro(), 0.5 / kq);
    if (!this.regioni.length) x.fill(this.tr.sentiero(this.bordo, L));
    qui.forEach((q) => { if (vistaR(q.f.key)) viste.push({ o: q.o, a: aspettoRegione(q.f.key), c: q.f.key }); else x.fill(this.trR.sentiero(q.o, L)); });
    viste.forEach((q) => { x.fillStyle = this.gradiente(x, q.c, q.o.r, q.a); x.fill(this.trR.sentiero(q.o, L)); });
    if (!veloce && viste.length && !m.leggera) this.superfici(x, viste, kq, L, this.trR);
    this.disegnaNatura(x, v, p, px, L, veloce);
    x.lineJoin = 'round';
    if (this.confR) this.incidi(x, this.trR.sentiero(this.confR, L), px);
    viste.forEach((q) => { x.lineWidth = px; x.strokeStyle = 'rgba(255,255,255,.75)'; x.stroke(this.trR.contorno(q.o, L)); });
    x.lineWidth = 0.7 * px; x.strokeStyle = 'rgba(240,226,190,.3)'; x.stroke(this.tr.sentiero(this.confini, L));
    x.lineWidth = 1.8 * px; x.strokeStyle = 'rgba(255,236,190,.9)'; x.stroke(this.tr.contorno(this.bordo, L));
    const posti = dati.posti.filter((q) => q.paese === this.paese);
    this.scosta(posti, k); this.disegnaScritte(x, m);
    this.disegnaPosti(x, m, posti); this.disegnaMete(x, m, dati.mete.filter((q) => q.paese === this.paese));
  }
  // cosa c'è sotto il dito: una regione, oppure un paese vicino
  sotto(pt, m) {
    const [ux, uy] = m.aUnita(pt[0], pt[1]), q = this.proj.inv(ux, uy);
    if (!isFinite(q[0])) return null;
    const f = this.regioni.find((r) => !r.fuori && this.topoR.contiene(r.f, q[0], q[1]));
    if (f) return { r: f.f.key };
    const c = paeseDi(q[0], q[1]);
    if (c && c !== this.paese) return { k: c };
    // isolette e coste: la regione più vicina entro 14 pixel
    let best = null, d = (14 / (m.v.k * PG)) * 111;
    this.regioni.forEach((r) => { if (r.fuori || !siToccano(r.f.r, [q[0] - 2, q[1] - 2, q[0] + 2, q[1] + 2])) return; const e = this.topoR.distanza(r.f, q[0], q[1]); if (e < d) { d = e; best = r; } });
    return best ? { r: best.f.key } : c ? { k: c } : null;
  }
  passa(r, m) { const q = r && this.regioni.find((z) => z.f.key === r), o = q ? q.o : null; if ((this.sorvolo && this.sorvolo.o) === o || (!this.sorvolo && !o)) return; this.sorvolo = o ? { o, tr: this.trR } : null; m.disegnaSopra(); }
  lampo(r, m) { const q = this.regioni.find((z) => z.f.key === r); if (q && !q.fuori) this.lampeggia(m, q.o, this.trR); }
  riquadroRegione(r) { const q = this.regioni.find((z) => z.f.key === r); return q && !q.fuori ? q.o.r : null; }
}
