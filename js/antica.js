// La carta antica: pergamena consumata, rilievi ombreggiati, terre scoperte a pigmento, incisioni, i due poli nei medaglioni
// e una cornice con le bandiere di tutti i paesi, che si accendono quando li gratti.
import { tx } from './lingua.js';
import { fabbrica, RAGGIO, azimutale, piana, Tracciati } from './motore.js';
import { ScenaMondo } from './scene.js';
import { riquadro, finta, disegnaScena } from './tela.js';
import { LUOGHI, MOSTRI, FLOTTA, ROSE } from './leggende.js';
import { dati, visto, statistiche, titoloMappa } from './dati.js';
import { mondo, chiaviPaesi, info, distanzaKm } from './geo.js';
import { oggi, plurale } from './base.js';
import { riempi, tutti, desideri } from './stili.js';
import { stendi, liberaStrato } from './satellite.js';

const PG = Math.PI, LATO = RAGGIO * PG * 0.8707, ALTO = RAGGIO * 1.4224;
// il foglio (con il bordo consumato) e la cornice di bandiere, in unità della mappa
// (per i poster cambiano proporzioni: vedi posterAntico)
const FOGLIO0 = [-LATO - 92, -ALTO - 182, LATO + 92, ALTO + 104];
const dentro = (f) => [f[0] + 50, f[1] + 48, f[2] - 50, f[3] - 46];
let FOGLIO = FOGLIO0, FREGIO = dentro(FOGLIO), nomeFoglio = '', soloCarta = false, medaY = ALTO - 26;
export const FELL = '"IM Fell English", "Iowan Old Style", Palatino, Georgia, serif';
const INK = '#2e1b0d';
// un pigmento per ogni numero di visite: più ci torni, più è prezioso. Se non torni, sbiadisce
export const INCHIOSTRI = [['Verderame', '#5f9478'], ['Indaco', '#4f789c'], ['Ocra dorata', '#dd9a1f'], ['Minio', '#d2602c'], ['Cinabro', '#a81f16']];
const forza = (oss) => 0.84 - oss * 0.1;

// ---------- Immagini ----------
const IMG = {}; let pronte = null;
const FIGURE = ['balena', 'serpente', 'kraken', 'narvalo', 'galeone', 'pirata', 'giunca', 'drakkar', 'armillare', 'gorgo', 'titolo', 'medaglione', 'rosa', 'simboli'];
const carica = (n, src) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => { IMG[n] = i; ok(); }; i.onerror = () => ko(new Error(src)); i.src = src; });
export const SIMBOLI = ['piramide', 'tempio', 'arena', 'castello', 'cupola', 'pagoda', 'gradoni', 'pietre', 'moai', 'monte', 'vetta', 'ancora', 'forziere', 'teschio', 'stella'];
const motivo = (x, t, s, dx = 0, dy = 0) => { const p = x.createPattern(t, 'repeat'); p.setTransform(new DOMMatrix().translate(dx, dy).scale(s)); return p; };
// disegna le sfumature su un foglietto a un quarto della misura e le stende ingrandite. trama: riempie la sfumatura con un disegno
const foglietti = [];
function sfuma(x, n, fai, trama = null, al = 1) {
  const Q = 1 / 4, W = x.canvas.width, H = x.canvas.height, prendi = (i, w, h) => { const c = foglietti[i] || (foglietti[i] = document.createElement('canvas')); c.width = w; c.height = h; return c.getContext('2d'); };
  const z = prendi(n, Math.ceil(W * Q), Math.ceil(H * Q)), t = x.getTransform(); z.setTransform(t.a * Q, t.b * Q, t.c * Q, t.d * Q, t.e * Q, t.f * Q); z.lineJoin = 'round'; fai(z);
  let c = z.canvas; if (trama) { const y = prendi(2, W, H); y.drawImage(c, 0, 0, c.width / Q, c.height / Q); y.globalCompositeOperation = 'source-in'; trama(y); c = y.canvas; }
  x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha *= al; x.drawImage(c, 0, 0, trama ? W : c.width / Q, trama ? H : c.height / Q); x.restore();
}
let righe = null; // trattini orizzontali dell'acqua lungo le coste
function acqua() { if (righe) return righe; const c = document.createElement('canvas'); c.width = 64; c.height = 12; const x = c.getContext('2d'); x.strokeStyle = 'rgba(46,27,13,.9)'; x.lineWidth = 1; [[1.5, 0, 40], [1.5, 47, 60], [4.5, 9, 64], [7.5, 0, 26], [7.5, 32, 58], [10.5, 5, 45], [10.5, 52, 64]].forEach(([y, a, b]) => { x.beginPath(); x.moveTo(a, y); x.lineTo(b, y); x.stroke(); }); return (righe = c); }

// ---------- Cornice di bandiere ----------
let bandiere = null; // { a: a colori, s: spente } , una casella per paese
const CB = [44, 32];
function atlanteBandiere() {
  if (bandiere) return bandiere; const n = chiaviPaesi.length, col = 20, fa = () => { const c = document.createElement('canvas'); c.width = col * CB[0]; c.height = Math.ceil(n / col) * CB[1]; return c; }, a = fa(), s = fa(), x = a.getContext('2d', { willReadFrequently: true });
  x.font = '38px "Bandiere GEV"'; x.textAlign = 'center'; x.textBaseline = 'middle';
  chiaviPaesi.forEach((k, i) => { const f = info(k).f; if (f && /\p{Regional_Indicator}|\u{1F3F4}/u.test(f)) x.fillText(f, ((i % col) + 0.5) * CB[0], (Math.floor(i / col) + 0.54) * CB[1]); });
  const im = x.getImageData(0, 0, a.width, a.height), d = im.data; for (let i = 0; i < d.length; i += 4) { const l = (d[i] * 0.3 + d[i + 1] * 0.55 + d[i + 2] * 0.15) / 255; d[i] = 74 + l * 142; d[i + 1] = 48 + l * 134; d[i + 2] = 24 + l * 104; }
  s.getContext('2d').putImageData(im, 0, 0); bandiere = { a, s, col, n }; return bandiere;
}
function posti() { // dove va ogni bandiera: giro in senso orario dall'angolo in alto a sinistra
  const [a, b, c, d] = FREGIO, n = chiaviPaesi.length, w = c - a, h = d - b, per = 2 * (w + h), o = [], nx = Math.round((n * w) / per), ny = Math.round(n / 2 - nx);
  for (let i = 0; i < nx; i++) o.push([a + ((i + 0.5) * w) / nx, b]); for (let i = 0; i < ny; i++) o.push([c, b + ((i + 1) * h) / (ny + 1)]); for (let i = 0; i < nx; i++) o.push([c - ((i + 0.5) * w) / nx, d]); for (let i = 0; i < n - 2 * nx - ny; i++) o.push([a, d - ((i + 1) * h) / (n - 2 * nx - ny + 1)]);
  return { o, w: (w / nx) * 0.86 };
}
let giro = null;
function fregio(x) {
  const B = atlanteBandiere(), [a, b, c, d] = FREGIO; if (!giro) giro = posti(); const s = 9.6;
  x.strokeStyle = INK; for (const [e, w] of [[-s, 1.3], [-s - 2.4, 0.5], [s, 0.5], [s + 2.4, 1.5]]) { x.lineWidth = w; x.strokeRect(a - e, b - e, c - a + 2 * e, d - b + 2 * e); }
  const w = giro.w, h = (w * (CB[1] - 6)) / (CB[0] - 4);
  giro.o.forEach(([X, Y], i) => { const k = chiaviPaesi[i], si = visto(k); x.globalAlpha = si ? 1 : 0.66; x.drawImage(si ? B.a : B.s, (i % B.col) * CB[0] + 2, Math.floor(i / B.col) * CB[1] + 3, CB[0] - 4, CB[1] - 6, X - w / 2, Y - h / 2, w, h); }); x.globalAlpha = 1;
}

// ---------- I due poli ----------
let poli = null;
function polo(sud) { // proiettato dal polo, fino a 58 gradi di latitudine
  const pr = azimutale([0, sud ? -90 : 90]), tr = new Tracciati(mondo.archi, pr), R = Math.abs(pr.p(0, sud ? -58 : 58)[1]);
  const corpi = mondo.forme.filter((f) => (sud ? f.r[1] < -58 : f.r[3] > 57)).map((f) => ({ k: f.key, o: { anelli: f.poli.filter((p) => (sud ? p.r[1] < -56 : p.r[3] > 55)).flatMap((p) => p.anelli) } }));
  return { pr, tr, R, corpi };
}
function medaglione(x, cx, cy, r, sud, C) {
  if (!poli) poli = [polo(false), polo(true)]; const P = poli[sud ? 1 : 0], s = r / P.R, px = C.px / s;
  x.save(); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fillStyle = 'rgba(206,170,112,.55)'; x.fill(); x.clip(); x.translate(cx, cy); x.scale(s, s); x.lineJoin = 'round';
  x.strokeStyle = 'rgba(58,32,12,.4)'; x.lineWidth = 0.5 * px; for (const la of [66.56, 75, 82]) { x.beginPath(); x.arc(0, 0, Math.abs(P.pr.p(0, sud ? -la : la)[1]), 0, 7); x.stroke(); } for (let i = 0; i < 12; i++) { x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos((i * PG) / 6) * P.R, Math.sin((i * PG) / 6) * P.R); x.stroke(); }
  P.corpi.forEach((q) => { const S = P.tr.contorno(q.o, 1); x.lineWidth = 4 * px; x.strokeStyle = 'rgba(60,32,10,.05)'; x.stroke(S); });
  P.corpi.forEach((q) => { const S = P.tr.sentiero(q.o, 1), si = visto(q.k); x.fillStyle = 'rgba(244,224,180,.72)'; x.fill(S); if (si) { x.globalAlpha = 0.6; x.fillStyle = INCHIOSTRI[0][1]; x.fill(S); x.globalAlpha = 1; } x.lineWidth = 0.9 * px; x.strokeStyle = INK; x.stroke(P.tr.contorno(q.o, 1)); });
  x.restore(); immagine(x, 'medaglione', cx, cy + r * 0.12, r * 2.88);
}

// ---------- Figure ----------
function immagine(x, n, cx, cy, w, { specchio = false, al = 1, stira = 1 } = {}) { const i = IMG[n]; if (!i) return; const h = (w * i.height) / i.width; x.save(); x.translate(cx, cy); if (specchio || stira !== 1) x.scale((specchio ? -1 : 1) * stira, 1); x.globalAlpha *= al; x.drawImage(i, -w / 2, -h / 2, w, h); if (w < 90) { x.globalAlpha *= 0.75; x.drawImage(i, -w / 2, -h / 2, w, h); } x.restore(); } // le figure piccole si ripassano: il tratto sottile da lontano si perde
const alt = (n) => (IMG[n] ? IMG[n].height / IMG[n].width : 0.7);
function titolo(x) {
  const y = FREGIO[1] + 68, w = 218; immagine(x, 'titolo', 0, y, w); const t = (nomeFoglio || titoloMappa()).replace(/\p{Regional_Indicator}{2}|\p{Extended_Pictographic}/gu, '').trim(), s = statistiche(), max = 132;
  x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = INK; const parole = t.split(' '); let l = [t]; let fs = 19; x.font = `400 ${fs}px ${FELL}`;
  if (x.measureText(t).width > max && parole.length > 1) { const m = parole.length > 3 ? 2 : 1; l = [parole.slice(0, parole.length - m).join(' '), parole.slice(-m).join(' ')]; if (parole[parole.length - 2] === 'di') l = [parole.slice(0, -2).join(' '), parole.slice(-2).join(' ')]; }
  while (Math.max(...l.map((q) => x.measureText(q).width)) > max && fs > 7) { fs -= 0.5; x.font = `400 ${fs}px ${FELL}`; }
  l.forEach((q, i) => x.fillText(q, 0, y - 13 + (l.length === 1 ? 5 : i * fs * 1.0 - 8))); x.font = `italic 400 7.4px ${FELL}`; x.fillText(tx`${plurale(s.paesi, 'terra scoperta', 'terre scoperte')}, anno ${oggi().slice(0, 4)}`, 0, y + (l.length === 1 ? 9 : 13));
}
const linee = new Map(); // forme fisse per ogni tipo di sentiero e proiezione
function rombi(s) { const f = fabbrica.nuovo; if (!linee.has(f)) linee.set(f, new Map()); const m = linee.get(f), ch = s.senzaBordo ? 'g' : 'p'; if (!m.has(ch)) { const p = f(); ROSE.forEach(([lo, la]) => { const c = s.proj.p(lo, la); for (let i = 0; i < 32; i++) { const a = (i * PG) / 16; p.moveTo(c[0], c[1]); p.lineTo(c[0] + Math.cos(a) * 1500, c[1] + Math.sin(a) * 1500); } }); m.set(ch, p); } return m.get(ch); }

// ---------- Luoghi ----------
const soglia = (l, k) => k >= [0, 0.62, 1.8, 3.4][l.imp];
const grande = (k) => Math.min(40, 22 + Math.log2(1 + k) * 5); // lato del simbolo in pixel
export const trovato = (l) => dati.posti.some((p) => distanzaKm([p.lon, p.lat], [l.lon, l.lat]) < 30);
function scegliLuoghi(k, xy, W = Infinity, H = Infinity) {
  const s = grande(k), o = []; for (const l of [...LUOGHI].sort((a, b) => a.imp - b.imp)) { if (!soglia(l, k)) continue; const q = xy(l); if (!q || q[0] < -s || q[1] < -s || q[0] > W + s || q[1] > H + s) continue; if (o.some((z) => Math.abs(z.x - q[0]) < s * 0.95 && Math.abs(z.y - q[1]) < s * 0.95)) continue; o.push({ l, x: q[0], y: q[1] }); } return o;
}
function disegnaLuoghi(x, scelti, k) {
  const s = grande(k), im = IMG.simboli; if (!im) return; const c = im.width / 5;
  scelti.forEach(({ l, x: X, y: Y }) => { const i = Math.max(0, SIMBOLI.indexOf(l.segno)); x.drawImage(im, (i % 5) * c, Math.floor(i / 5) * c, c, c, X - s / 2, Y - s * 0.62, s, s); if (trovato(l)) croce(x, X + s * 0.32, Y + s * 0.16, s * 0.17); });
}
export function croce(x, X, Y, r) { x.save(); x.lineCap = 'round'; for (const [c, w] of [['rgba(240,220,176,.85)', r * 0.95], ['#9c1d12', r * 0.46]]) { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(X - r, Y - r * 0.9); x.lineTo(X + r, Y + r * 0.9); x.moveTo(X + r * 0.9, Y - r); x.lineTo(X - r * 0.9, Y + r); x.stroke(); } x.restore(); }

export const antica = {
  id: 'antica', nome: 'Carta antica', globo: false, sfondo: '#150c06', retro: true, limiti: FOGLIO0,
  natura: { fiume: 'rgba(58,72,72,.62)', ombra: 'rgba(0,0,0,0)', monte: null, strada: null, solco: '' },
  font: { serif: FELL, sans: FELL, s: 1.16, testo: (e) => (e.t === 'paese' || e.t === 'oceano' ? e.n.toUpperCase() : e.n) },
  percorso: { c: '#9c1d12', alone: 'rgba(240,220,176,.7)', testa: '#9c1d12' },
  carica() {
    if (!pronte) pronte = Promise.all([carica('pergamena', 'arte/pergamena.webp'), carica('carta', 'arte/carta.webp'), carica('grana', 'arte/grana.webp'), carica('rilievo', 'arte/antica.webp'), ...FIGURE.map((n) => carica(n, `arte/inc/${n}.webp`)), ...(document.fonts ? [document.fonts.load('20px "IM Fell English"'), document.fonts.load('italic 20px "IM Fell English"'), document.fonts.load('20px "Bandiere GEV"', '🇮🇹')].map((p) => p.catch(() => null)) : [])]).then(() => true).catch((e) => { pronte = null; throw e; });
    return pronte;
  },
  disegna(x, C) {
    const { s, px, v, k, m, kq } = C, piatta = C.mondo && !s.senzaBordo, tonda = s.proj === piana, W = v[2] - v[0], H = v[3] - v[1]; s.colMare = 'rgba(74,58,34,.5)';
    if (piatta) {
      x.fillStyle = '#150c06'; x.fillRect(v[0], v[1], W, H);
      x.drawImage(IMG.pergamena, FOGLIO[0], FOGLIO[1], FOGLIO[2] - FOGLIO[0], FOGLIO[3] - FOGLIO[1]);
    } else { x.fillStyle = C.mondo ? motivo(x, IMG.carta, 0.62) : motivo(x, IMG.carta, (0.9 * Math.max(W, H)) / 1520, v[0], v[1]); x.fillRect(v[0], v[1], W, H); }
    x.save(); if (piatta) { x.beginPath(); x.rect(FREGIO[0] + 13, FREGIO[1] + 13, FREGIO[2] - FREGIO[0] - 26, FREGIO[3] - FREGIO[1] - 26); x.clip(); }
    x.fillStyle = 'rgba(96,62,26,.16)'; x.fillRect(v[0], v[1], W, H); // il mare, un tono sotto
    if (!(piatta && soloCarta)) this.mondo(x, C, piatta, tonda, W, H);
    x.restore();
    if (piatta) {
      if (v[1] < -ALTO + 60) { titolo(x); immagine(x, 'armillare', FREGIO[0] + 80, FREGIO[1] + 72, 76); immagine(x, 'galeone', FREGIO[2] - 88, FREGIO[1] + 74, 112); }
      if (v[3] > ALTO - 130 && !soloCarta) { medaglione(x, FREGIO[0] + 68, medaY, 47, true, C); medaglione(x, FREGIO[2] - 68, medaY, 47, false, C); }
      if (v[0] < FREGIO[0] + 14 || v[1] < FREGIO[1] + 14 || v[2] > FREGIO[2] - 14 || v[3] > FREGIO[3] - 14) fregio(x);
    }
    if (!C.veloce) { x.save(); x.globalCompositeOperation = 'overlay'; x.globalAlpha = piatta && k < 1 ? 0.35 : 0.6; x.fillStyle = motivo(x, IMG.grana, 0.8 / kq); if (piatta) x.fillRect(FOGLIO[0], FOGLIO[1], FOGLIO[2] - FOGLIO[0], FOGLIO[3] - FOGLIO[1]); else x.fillRect(v[0], v[1], W, H); x.restore(); }
    if (s.muta) return;
    m.aPixelTela(x); if (piatta && soloCarta) { s.scelte = []; return; }
    this.luoghi = scegliLuoghi(k, (l) => { const q = s.proj.p(l.lon, l.lat), z = [q[0] * m.v0.k + m.v0.x, q[1] * m.v0.k + m.v0.y]; return isFinite(z[0]) ? z : null; }, m.W, m.H); disegnaLuoghi(x, this.luoghi, k);
  },
  // mare, terre e figure
  mondo(x, C, piatta, tonda, W, H) {
    const { s, px, v, k, m, kq } = C;
    if (C.mondo) {
      x.lineWidth = 0.5 * px; x.strokeStyle = 'rgba(62,34,12,.2)'; x.stroke(rombi(s));
      // sul globo i poli si stringono in un punto: lì la carta diventa liscia, o farebbe una stella
      if (tonda) for (const g of [-1, 1]) { const y0 = g * 90 * PG, y1 = g * 62 * PG, d = x.createLinearGradient(0, y0, 0, y1); d.addColorStop(0, 'rgb(184,146,90)'); d.addColorStop(0.35, 'rgba(184,146,90,.9)'); d.addColorStop(1, 'rgba(184,146,90,0)'); x.fillStyle = d; x.fillRect(v[0], Math.min(y0, y1), W, 28 * PG); }
      x.lineWidth = 0.5 * px; x.strokeStyle = 'rgba(62,34,12,.3)'; if (s.ret) x.stroke(s.ret);
      const L = tonda ? 180 * PG : LATO; for (const [la, w, a] of [[0, 1.5, 0.62], [23.44, 0.8, 0.45], [-23.44, 0.8, 0.45], [66.56, 0.7, 0.35], [-66.56, 0.7, 0.35]]) { const q = s.proj.p(180, la), X = Math.min(L, q[0]); x.lineWidth = w * px; x.strokeStyle = `rgba(98,34,14,${a})`; x.setLineDash(la ? [5 * px, 4 * px] : []); x.beginPath(); x.moveTo(-X, q[1]); x.lineTo(X, q[1]); x.stroke(); } x.setLineDash([]);
    }
    // ombra e trattini d'acqua lungo le coste
    const costa = C.costa(Math.min(C.L, 1)), g = k < 1 ? 0.55 : 1; x.lineJoin = 'round';
    if (!C.veloce) {
      // sfumature: disegnate in piccolo e ingrandite, costano un decimo
      const r = C.L ? C.costa(C.L - 1) : costa;
      sfuma(x, 0, (z) => [[28, 0.08], [15, 0.12], [6.5, 0.17], [3, 0.24]].forEach(([w, a]) => { z.lineWidth = w * px * g; z.strokeStyle = `rgba(52,27,8,${a})`; tutti(z, w > 5 ? r : costa); }));
      sfuma(x, 1, (z) => { z.lineWidth = 15 * px * g; z.strokeStyle = '#000'; tutti(z, r); }, (z) => { z.fillStyle = motivo(z, acqua(), (0.6 + Math.min(0.2, Math.max(0, k - 1))) * m.dpr); z.fillRect(0, 0, z.canvas.width, z.canvas.height); }, 0.34);
    }
    // terre: più chiare del mare, con il rilievo a tratti d'ombra
    x.fillStyle = tonda ? 'rgba(240,198,124,.66)' : 'rgba(240,206,142,.56)'; C.corpi.forEach((q) => riempi(x, C, q));
    // il colore è solo per le terre scoperte: le altre restano pergamena
    x.save(); x.globalCompositeOperation = 'multiply';
    C.corpi.forEach((q) => { if (!q.visto || q.vicino) return; x.globalAlpha = forza(q.a.oss); x.fillStyle = INCHIOSTRI[q.a.liv][1]; riempi(x, C, q); }); x.restore();
    if (!C.veloce) stendi(x, m, s.proj, this.gradi(s, v), { im: IMG.rilievo, modo: 'hard-light', al: k > 9 ? 0.5 : 0.66 });
    // confini: una fascia di colore all'interno e il tratto di penna
    if (!C.veloce && k > 1.6) {
      x.save(); x.globalCompositeOperation = 'multiply'; sfuma(x, 0, (z) => { z.strokeStyle = '#a8743c'; for (const [w, a] of [[22, 0.22], [10, 0.34]]) { z.lineWidth = w * px; z.globalAlpha = a; tutti(z, C.confini); } z.globalAlpha = 1; }); x.restore();
      if (C.corpi.length < 90) C.corpi.forEach((q) => { if (q.vicino || !q.visto) return; x.save(); x.clip(q.tr.sentiero(q.o, C.L)); x.globalCompositeOperation = 'multiply'; x.strokeStyle = INCHIOSTRI[q.a.liv][1]; for (const [w, a] of [[11, 0.22], [5, 0.34]]) { x.lineWidth = w * px; x.globalAlpha = a; x.stroke(q.tr.contorno(q.o, C.L)); } x.restore(); });
    }
    s.disegnaNatura(x, v, C.p, px, C.L, C.veloce);
    if (C.interni.length) { x.lineWidth = 0.7 * px; x.strokeStyle = 'rgba(66,34,14,.6)'; x.setLineDash([1.4 * px, 2.4 * px]); tutti(x, C.interni); x.setLineDash([]); }
    x.lineWidth = (k < 1.3 ? 0.55 : 0.9) * px; x.strokeStyle = 'rgba(64,26,12,.86)'; if (k > 1.6) x.setLineDash([5 * px, 1.8 * px, 1 * px, 1.8 * px]); tutti(x, C.confini); x.setLineDash([]);
    x.lineWidth = (k < 1.3 ? 0.6 : 1) * px; x.strokeStyle = 'rgba(38,20,8,.92)'; tutti(x, C.mondo ? C.costa(C.L) : C.corpi.filter((q) => q.vicino || !C.bordo).map((q) => q.tr.contorno(q.o, C.L)));
    if (C.bordo) { x.lineWidth = 2 * px; x.strokeStyle = INK; x.stroke(C.bordo); }
    desideri(x, C, '#9c1d12', 'rgba(240,220,176,.75)');
    if (C.mondo) {
      const st = (la) => (!tonda ? 1 : 1 / Math.max(0.3, Math.cos((la * PG) / 180))), fuori = (p, r) => p[0] + r < v[0] || p[0] - r > v[2] || p[1] + r < v[1] || p[1] - r > v[3];
      ROSE.forEach(([lo, la, w]) => { if (!w) return; const q = s.proj.p(lo, la); immagine(x, 'rosa', q[0], q[1], w * (tonda ? 0.8 : 1), { stira: st(la), al: 0.92 }); });
      FLOTTA.forEach(([lo, la, w]) => { const q = s.proj.p(lo, la); if (!fuori(q, w)) immagine(x, 'galeone', q[0], q[1], w, { specchio: true, stira: st(la), al: 0.9 }); });
      MOSTRI.forEach((q) => { const p = s.proj.p(q.lon, q.lat); if (!fuori(p, q.w * st(q.lat))) immagine(x, q.fig, p[0], p[1], q.w, { specchio: q.specchio, stira: st(q.lat), al: 0.92 * q.al }); });
    }
  },
  gradi(s, v) { const g = s.gradi(v) || [-180, -90, 180, 90]; return [Math.max(-180, g[0]), Math.max(-90, g[1]), Math.min(180, g[2]), Math.min(90, g[3])]; },
  // le scritte girano al largo di simboli e figure
  ostacoli(s, k) {
    const o = [], g = grande(k) / 2, agg = (lo, la, w, h) => { const p = s.proj.p(lo, la); o.push([(p[0] - w / 2) * k, (p[1] - h / 2) * k, (p[0] + w / 2) * k, (p[1] + h / 2) * k]); };
    LUOGHI.forEach((l) => { if (!soglia(l, k)) return; const q = s.proj.p(l.lon, l.lat); o.push([q[0] * k - g * 0.9, q[1] * k - g * 1.1, q[0] * k + g * 0.9, q[1] * k + g * 0.7]); });
    if (!s.paese) { MOSTRI.forEach((q) => agg(q.lon, q.lat, q.w * 0.94, q.w * alt(q.fig) * 0.9)); FLOTTA.forEach(([lo, la, w]) => agg(lo, la, w, w * 0.8)); ROSE.forEach(([lo, la, w]) => w && agg(lo, la, w * 0.86, w * 0.9)); }
    return o;
  },
  colore(e) {
    if (e.t === 'oceano') return { c: 'rgba(46,26,10,.74)' }; if (e.t === 'mare') return { c: 'rgba(46,28,12,.84)' };
    if (e.t === 'fiume') return { c: '#33484a', alone: 'rgba(232,206,152,.6)' }; if (e.t === 'catena' || e.t === 'vetta') return { c: '#5a3214', alone: 'rgba(232,206,152,.45)' };
    return { c: '#231206', alone: 'rgba(238,214,162,.6)', punto: '#231206' };
  },
  // i tuoi posti: una croce rossa
  posto: (x, X, Y, r) => croce(x, X, Y, 4.6 * r), meta: ['#7a2f1b', 'rgba(243,228,192,.75)'],
  // sul globo i simboli stanno sulla tela di sopra
  sopraGlobo(x, k, xy, W, H) { this.luoghi = scegliLuoghi(k, xy, W, H); disegnaLuoghi(x, this.luoghi, k); },
  ostacoliGlobo(k, xy, W, H) { const g = grande(k) / 2; return scegliLuoghi(k, xy, W, H).map((q) => [q.x - g * 0.9, q.y - g * 1.1, q.x + g * 0.9, q.y + g * 0.7]); },
  // cosa c'è sotto il dito: un luogo o una figura. gradi: [lon, lat] toccati
  tocco(pt, k, gradi, inPaese) {
    let b = null, d = Math.max(17, grande(k) * 0.6); (this.luoghi || []).forEach((q) => { const z = Math.hypot(q.x - pt[0], q.y - pt[1]); if (z < d) { d = z; b = q.l; } }); if (b) return { luogo: b };
    if (inPaese || !gradi) return null;
    const q = MOSTRI.find((z) => { let dl = gradi[0] - z.lon; if (dl > 180) dl -= 360; if (dl < -180) dl += 360; return Math.abs(dl * Math.cos((z.lat * PG) / 180)) * PG < z.w * 0.46 && Math.abs(gradi[1] - z.lat) * PG < z.w * alt(z.fig) * 0.46; });
    return q ? { mostro: q } : null;
  },
};

// ---------- Il foglio da stampare ----------
// Prende le proporzioni del formato. In verticale, o con vista «casa», una finestra mostra da vicino dove sei stato.
export function posterAntico(x, w, h, { titolo: t = '', vista = 'mondo', viaggi = null } = {}) {
  const W0 = FOGLIO0[2] - FOGLIO0[0], H0 = FOGLIO0[3] - FOGLIO0[1], a = w / h, vert = a < 1.15, solo = vista === 'casa' && viaggi; let f;
  if (a >= W0 / H0) { const e = (H0 * a - W0) / 2; f = [FOGLIO0[0] - e, FOGLIO0[1], FOGLIO0[2] + e, FOGLIO0[3]]; } else { const e = W0 / a - H0; f = vert ? [FOGLIO0[0], FOGLIO0[1], FOGLIO0[2], FOGLIO0[3] + e] : [FOGLIO0[0], FOGLIO0[1] - e / 2, FOGLIO0[2], FOGLIO0[3] + e / 2]; }
  try {
    FOGLIO = f; FREGIO = dentro(f); giro = null; nomeFoglio = t; soloCarta = !!solo; medaY = vert ? ALTO - 26 : FREGIO[3] - 84;
    const U = w / (f[2] - f[0]), scala = Math.min(w, h) / (vert ? 1250 : 1150), area = { x: 0, y: 0, w, h }, s = new ScenaMondo(); s.limiti = f; s.spazioScritte = 5200; s.mettiStile(antica); s.limiti = f;
    disegnaScena(x, s, finta(area, scala, { k: U / scala, x: (-f[0] * U) / scala, y: (-f[1] * U) / scala }), area);
    const r = solo ? [FREGIO[0] + 26, FREGIO[1] + 150, FREGIO[2] - 26, FREGIO[3] - 26] : vert && viaggi && f[3] - ALTO > 330 ? [FREGIO[0] + 26, ALTO + 66, FREGIO[2] - 26, FREGIO[3] - 26] : null;
    if (r) {
      const q = { x: (r[0] - f[0]) * U, y: (r[1] - f[1]) * U, w: (r[2] - r[0]) * U, h: (r[3] - r[1]) * U }, z = new ScenaMondo(); z.senzaBordo = true; z.spazioScritte = 5200; z.mettiStile(antica);
      disegnaScena(x, z, riquadro(q, viaggi, scala, { aria: 0.86, maxK: 40 }), q);
      x.save(); x.strokeStyle = INK; for (const [e, l] of [[0, 1.6], [3.4, 0.6]]) { x.lineWidth = l * U; x.strokeRect(q.x - e * U, q.y - e * U, q.w + 2 * e * U, q.h + 2 * e * U); } x.restore();
    }
  } finally { FOGLIO = FOGLIO0; FREGIO = dentro(FOGLIO0); giro = null; nomeFoglio = ''; soloCarta = false; medaY = ALTO - 26; liberaStrato(); foglietti.forEach((c) => { c.width = c.height = 1; }); } // i fogli grandi non restano in memoria
}
