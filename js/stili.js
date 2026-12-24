// Le altre facce della mappa. Ogni stile sa disegnare il mondo e un paese a partire dallo stesso modello (vedi scene.js).
import { caricaTerra, stendi, terraPronta } from './satellite.js';
import { DET, paeseDellaScritta } from './dettagli.js';
import { mondo, formePaese } from './geo.js';
import { dati, visto, vistaR } from './dati.js';
import { tinte, PLATINO, caso } from './metalli.js';

const riempi = (x, C, q) => x.fill(q.tr.sentiero(q.o, C.L));
const tutti = (x, l) => l.forEach((s) => x.stroke(s));
// contorno dei desideri, uguale in tutti gli stili
function desideri(x, C, colore, sotto) {
  if (!C.mondo) return;
  C.corpi.forEach((q) => { if (q.visto || !dati.desideri.includes(q.c)) return; const s = q.tr.contorno(q.o, C.L); x.lineWidth = 3 * C.px; x.strokeStyle = sotto; x.stroke(s); x.lineWidth = 1.7 * C.px; x.strokeStyle = colore; x.setLineDash([5 * C.px, 3.5 * C.px]); x.stroke(s); x.setLineDash([]); });
}
// bordo del metallo intorno a ciò che hai grattato
function bordiMetallo(x, C, { forza = 1, fuori = 'rgba(0,0,0,.55)' } = {}) {
  x.lineJoin = 'round';
  C.corpi.forEach((q) => {
    if (!q.visto || q.vicino) return;
    const s = q.tr.contorno(q.o, C.L), t = tinte(q.a), lar = (C.k < 1.3 ? 1.1 : 1.7) * forza * C.px;
    x.lineWidth = lar * 2.6; x.strokeStyle = fuori; x.stroke(s);
    if (q.a.liv === PLATINO && !C.veloce) { x.lineWidth = lar * 4; x.strokeStyle = 'rgba(214,234,255,.32)'; x.stroke(s); }
    x.lineWidth = lar; x.strokeStyle = t[1]; x.stroke(s);
  });
}

// ---------- Terra: la foto dallo spazio. Da grattare è spenta, grattata prende colore ----------
const terra = {
  id: 'terra', nome: 'Terra', sotto: 'La foto dal satellite: i paesi grattati prendono colore', globo: true, sfondo: '#02040a',
  natura: null, credito: 'Immagini NASA Blue Marble, GIBS',
  carica: caricaTerra,
  disegna(x, C) {
    const { s, m, px, v } = C, g = s.gradi(v) || [-180, -90, 180, 90], r = [Math.max(-180, g[0]), Math.max(-90, g[1]), Math.min(180, g[2]), Math.min(90, g[3])];
    x.fillStyle = '#0b2348';
    if (C.mondo && !s.senzaBordo) x.fill(s.sfera()); else x.fillRect(v[0], v[1], v[2] - v[0], v[3] - v[1]);
    if (terraPronta()) stendi(x, m, s.proj, r, { grezzo: C.veloce });
    // il velo su ciò che non hai grattato: senza colore e più scuro
    x.save();
    const l = C.corpi.filter((q) => !q.visto || q.vicino);
    x.globalCompositeOperation = 'saturation'; x.fillStyle = 'hsl(0,0%,50%)'; x.globalAlpha = 0.9; l.forEach((q) => riempi(x, C, q));
    x.globalCompositeOperation = 'multiply'; x.fillStyle = '#b4bac6'; x.globalAlpha = 1; l.forEach((q) => { if (!q.vicino) riempi(x, C, q); });
    x.fillStyle = '#6b707c'; l.forEach((q) => { if (q.vicino) riempi(x, C, q); });
    x.globalCompositeOperation = 'source-over'; x.fillStyle = 'rgba(150,160,182,.17)'; l.forEach((q) => { if (!q.vicino) riempi(x, C, q); });
    x.restore();
    x.lineJoin = 'round';
    if (C.interni.length) { x.lineWidth = 0.7 * px; x.strokeStyle = 'rgba(255,255,255,.4)'; x.setLineDash([3 * px, 2.4 * px]); tutti(x, C.interni); x.setLineDash([]); }
    x.lineWidth = 0.8 * px; x.strokeStyle = 'rgba(236,240,248,.62)'; tutti(x, C.confini);
    if (C.bordo) { x.lineWidth = 1.6 * px; x.strokeStyle = 'rgba(255,246,220,.9)'; x.stroke(C.bordo); }
    bordiMetallo(x, C); desideri(x, C, '#ffab80', 'rgba(0,0,0,.5)');
  },
  colore(e) {
    if (e.t === 'oceano' || e.t === 'mare') return { c: 'rgba(214,232,255,.72)', alone: 'rgba(4,16,40,.35)' };
    if (e.t === 'fiume') return { c: '#cfe6ff', alone: 'rgba(4,16,40,.7)' };
    return { c: '#fff', alone: 'rgba(4,8,16,.72)', punto: '#fff' };
  },
};

// ---------- Notte: le città accese. Dove sei stato la luce è d'oro ----------
const punti = new Map();
function bagliore(col, L = 64) {
  const ch = col + L; if (punti.has(ch)) return punti.get(ch);
  const c = document.createElement('canvas'); c.width = c.height = L; const x = c.getContext('2d'), g = x.createRadialGradient(L / 2, L / 2, 0, L / 2, L / 2, L / 2);
  g.addColorStop(0, `rgba(${col},1)`); g.addColorStop(0.12, `rgba(${col},.75)`); g.addColorStop(0.34, `rgba(${col},.2)`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(0, 0, L, L); punti.set(ch, c); return c;
}
const notte = {
  id: 'notte', nome: 'Notte', sotto: 'Le luci delle città: dorate dove sei stato', globo: true, sfondo: '#01030a',
  natura: { fiume: 'rgba(70,120,190,.32)', ombra: 'rgba(0,0,0,0)', monte: 'rgba(120,150,210,.14)', strada: '255,196,110', solco: 'rgba(255,150,50,.12)' },
  carica: () => Promise.resolve(true),
  disegna(x, C) {
    const { s, m, px, v, k } = C, lar = v[2] - v[0], alt = v[3] - v[1], g = x.createRadialGradient(v[0] + lar / 2, v[1] + alt / 2, 0, v[0] + lar / 2, v[1] + alt / 2, Math.max(lar, alt) * 0.75);
    g.addColorStop(0, '#050d20'); g.addColorStop(1, '#02060f'); x.fillStyle = s.muta ? '#030918' : g; s.colMare = '#040b1b';
    if (C.mondo && !s.senzaBordo) x.fill(s.sfera()); else x.fillRect(v[0], v[1], lar, alt);
    s.disegnaReticolo(x, px);
    x.fillStyle = '#0c1730'; C.corpi.forEach((q) => { if (!q.visto && !q.vicino) riempi(x, C, q); });
    x.fillStyle = '#091125'; C.corpi.forEach((q) => { if (q.vicino) riempi(x, C, q); });
    C.corpi.forEach((q) => { if (!q.visto || q.vicino) return; const t = tinte(q.a); x.fillStyle = '#1c2338'; riempi(x, C, q); x.globalAlpha = 0.17; x.fillStyle = t[0]; riempi(x, C, q); x.globalAlpha = 1; });
    s.disegnaNatura(x, v, C.p, px, C.L, C.veloce);
    x.lineJoin = 'round';
    if (C.interni.length) { x.lineWidth = 0.6 * px; x.strokeStyle = 'rgba(130,160,220,.25)'; tutti(x, C.interni); }
    x.lineWidth = 0.7 * px; x.strokeStyle = 'rgba(130,160,220,.42)'; tutti(x, C.confini);
    if (C.bordo) { x.lineWidth = 1.4 * px; x.strokeStyle = 'rgba(255,214,130,.8)'; x.stroke(C.bordo); }
    // costa accesa appena
    x.lineWidth = 0.7 * px; x.strokeStyle = 'rgba(110,150,230,.3)'; C.corpi.forEach((q) => { if (!q.visto && C.k > 0.8) x.stroke(q.tr.contorno(q.o, Math.min(C.L, 1))); });
    if (DET.m) { // le luci
      const oro = bagliore('255,206,120'), fioca = bagliore('176,190,226'), caldo = bagliore('255,232,186', 48);
      x.save(); x.globalCompositeOperation = 'lighter';
      const f = Math.min(2.4, 0.3 + Math.log2(1 + k) * 0.5), tenue = Math.min(1, 0.34 + k * 0.2); // da lontano le luci sono tante: più piccole e più fioche
      DET.m.citta.forEach((c, i) => {
        if (!c.xyN) c.xyN = new WeakMap(); let q = c.xyN.get(s); if (!q) { q = s.proj.p(c[0], c[1]); c.xyN.set(s, q); }
        if (!(q[0] >= v[0] && q[0] <= v[2] && q[1] >= v[1] && q[1] <= v[3])) return;
        if (c.pk === undefined) c.pk = paeseDellaScritta({ ll: [c[0], c[1]] });
        const si = visto(c.pk), lv = c[3], R = (c[4] === 2 ? 15 : [15, 13, 11, 9, 7.5, 6, 5, 4.4][lv] || 4.4) * f * px * (si ? 1.25 : 0.86);
        x.globalAlpha = (si ? 0.9 : 0.42) * tenue; x.drawImage(si ? oro : fioca, q[0] - R, q[1] - R, 2 * R, 2 * R);
        if (si && (lv < 4 || k > 4) && k > 1) { const z = R * 0.42; x.globalAlpha = 1; x.drawImage(caldo, q[0] - z, q[1] - z, 2 * z, 2 * z); }
        // i quartieri intorno: una manciata di lucine
        if (k > 2.6 && !C.veloce) { const rnd = caso(i * 7 + 3), n = si ? 7 - Math.min(5, lv) + 3 : 3; for (let j = 0; j < n; j++) { const a = rnd() * 6.283, d = (2 + rnd() * (13 - lv)) * f * px * 0.8, z = (0.9 + rnd() * 1.6) * f * px; x.globalAlpha = si ? 0.8 : 0.4; x.drawImage(si ? oro : fioca, q[0] + Math.cos(a) * d - z, q[1] + Math.sin(a) * d * 0.8 - z, 2 * z, 2 * z); } }
      });
      x.restore();
    }
    bordiMetallo(x, C, { forza: 0.75, fuori: 'rgba(255,190,90,.16)' }); desideri(x, C, '#ff9c6b', 'rgba(0,0,0,.5)');
  },
  colore(e) {
    if (e.t === 'oceano' || e.t === 'mare') return { c: 'rgba(130,160,220,.6)' };
    if (e.t === 'fiume') return { c: 'rgba(130,175,235,.8)' };
    const k = paeseDellaScritta(e), si = e.reg ? vistaR(e.reg) : visto(k);
    return si ? { c: '#ffe9bf', alone: 'rgba(6,10,22,.85)', punto: '#fff3d6' } : { c: '#aebbd8', alone: 'rgba(4,8,18,.8)', punto: '#aebbd8' };
  },
};

// ---------- Atlante: la carta politica appesa in classe ----------
const TINTE = [['#f2b6a0', '#e2805f'], ['#f5dc94', '#e8b93f'], ['#b9d7a6', '#79b05c'], ['#c3b7dd', '#8f7cc0'], ['#a9d3cf', '#54a79f'], ['#f3c2d2', '#dc7c9c']];
let colori = null;
// colori diversi tra vicini, scelti una volta per tutte
function tintaDi(c) {
  if (!colori) {
    const vic = new Map(); mondo.confini().forEach((i) => { const l = [...new Set(mondo.uso[i].map((f) => f.key))]; l.forEach((a) => l.forEach((b) => { if (a !== b) { if (!vic.has(a)) vic.set(a, new Set()); vic.get(a).add(b); } })); });
    colori = new Map();
    [...formePaese.keys()].sort((a, b) => ((vic.get(b) || { size: 0 }).size - (vic.get(a) || { size: 0 }).size) || a.localeCompare(b)).forEach((c0) => {
      const usati = new Set([...(vic.get(c0) || [])].map((q) => colori.get(q))), ordine = [0, 1, 2, 3, 4, 5].map((i) => (i + [...c0].reduce((s, z) => s + z.charCodeAt(0), 0)) % 6);
      colori.set(c0, ordine.find((i) => !usati.has(i)) ?? ordine[0]);
    });
  }
  return TINTE[colori.has(c) ? colori.get(c) : [...c].reduce((s, z) => (s * 31 + z.charCodeAt(0)) >>> 0, 7) % 6];
}
const atlante = {
  id: 'atlante', nome: 'Atlante', sotto: 'La carta politica, come quella appesa in classe', globo: false, sfondo: '#8fb9cf', chiaro: true,
  natura: { fiume: '#5a9cc4', ombra: 'rgba(90,60,30,.12)', monte: 'rgba(90,60,30,.34)', strada: '190,90,60', solco: 'rgba(255,255,255,.35)' },
  carica: () => Promise.resolve(true),
  disegna(x, C) {
    const { s, px, v } = C, mare = '#b7dcea'; s.colMare = mare;
    x.fillStyle = mare; if (C.mondo && !s.senzaBordo) x.fill(s.sfera()); else x.fillRect(v[0], v[1], v[2] - v[0], v[3] - v[1]);
    // piattaforma costiera: fasce più chiare
    x.lineJoin = 'round';
    if (!C.veloce) [[11, 'rgba(255,255,255,.2)'], [6.5, 'rgba(255,255,255,.26)'], [3, 'rgba(255,255,255,.4)']].forEach(([l, c]) => { x.lineWidth = l * px * 1.6; x.strokeStyle = c; C.corpi.forEach((q) => x.stroke(q.tr.contorno(q.o, Math.min(C.L, 1)))); });
    x.lineWidth = 0.6 * px; x.strokeStyle = 'rgba(40,100,130,.2)'; if (s.ret) x.stroke(s.ret);
    C.corpi.forEach((q) => { const t = tintaDi(C.mondo || q.vicino ? q.c : 'r' + q.c); x.fillStyle = q.visto && !q.vicino ? t[1] : '#f6efdf'; riempi(x, C, q); if (!q.visto || q.vicino) { x.globalAlpha = q.vicino ? 0.28 : 0.42; x.fillStyle = t[0]; riempi(x, C, q); x.globalAlpha = 1; } });
    s.disegnaNatura(x, v, C.p, px, C.L, C.veloce);
    if (C.interni.length) { x.lineWidth = 0.8 * px; x.strokeStyle = 'rgba(90,60,60,.5)'; x.setLineDash([4 * px, 2 * px, 1 * px, 2 * px]); tutti(x, C.interni); x.setLineDash([]); }
    x.lineWidth = 0.7 * px; x.strokeStyle = 'rgba(50,90,115,.75)'; C.corpi.forEach((q) => x.stroke(q.tr.contorno(q.o, C.L)));
    x.lineWidth = 2.2 * px; x.strokeStyle = 'rgba(150,50,70,.22)'; tutti(x, C.confini);
    x.lineWidth = 0.9 * px; x.strokeStyle = 'rgba(120,40,60,.8)'; tutti(x, C.confini);
    if (C.bordo) { x.lineWidth = 2 * px; x.strokeStyle = '#7a2a3c'; x.stroke(C.bordo); }
    C.corpi.forEach((q) => { if (!q.visto || q.vicino) return; const b = q.tr.contorno(q.o, C.L); x.lineWidth = 2.4 * px; x.strokeStyle = '#fff'; x.stroke(b); x.lineWidth = 0.9 * px; x.strokeStyle = 'rgba(60,40,40,.8)'; x.stroke(b); });
    desideri(x, C, '#b8421e', 'rgba(255,255,255,.8)');
    if (C.mondo && !s.senzaBordo) { x.lineWidth = 2 * px; x.strokeStyle = '#3f7690'; x.stroke(s.sfera()); }
  },
  colore(e) {
    if (e.t === 'oceano' || e.t === 'mare') return { c: '#2f7396', alone: 'rgba(255,255,255,.3)' };
    if (e.t === 'fiume') return { c: '#2f78a6', alone: 'rgba(255,255,255,.7)' };
    if (e.t === 'catena' || e.t === 'vetta') return { c: '#6b4a2c', alone: 'rgba(255,255,255,.6)' };
    return { c: '#1d1a1f', alone: 'rgba(255,255,255,.72)', punto: '#1d1a1f' };
  },
};

export const STILI = { terra, notte, atlante };
export const pronto = (id) => (id === 'antica' ? import('./antica.js').then((m) => { STILI.antica = m.antica; return m.antica.carica(); }) : STILI[id] ? STILI[id].carica() : Promise.resolve(true)).then(() => STILI[id] || null);
export { riempi, tutti, desideri };
