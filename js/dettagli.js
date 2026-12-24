// Fiumi, laghi, monti, strade, città e scritte: pochi guardando il mondo, sempre di più avvicinandosi.
// La «densità» p è in pixel per grado.
import { NOMI } from './lingua.js';
import { riquadroDi, unisciRiquadri, siToccano, info, formePaese, corpoPaese, REG, mondo, paeseDi, misuraPoli } from './geo.js';
import { fabbrica } from './motore.js';

const OCEANI = [['Oceano Atlantico', -40, 31], ['Oceano Atlantico', -17, -24], ['Oceano Pacifico', -148, 16], ['Oceano Pacifico', -122, -30], ['Oceano Indiano', 80, -22], ['Mar Glaciale Artico', 150, 80]];
const CORREZIONI = { 'Appennino ligure': 'Appennini', 'Cordillera Blanca': 'Cordigliera Centrale', 'Monte Libano': 'Monti del Libano' };
export const DET = { m: null, cont: {}, versione: 0 };
const inCorso = new Map();
const json = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.json(); });

function apriTopo(t) {
  const { scale: [sx, sy], translate: [tx, ty] } = t.transform;
  const archi = t.arcs.map((a) => { const o = new Float32Array(a.length * 2); let x = 0, y = 0; a.forEach((q, i) => { x += q[0]; y += q[1]; o[i * 2] = x * sx + tx; o[i * 2 + 1] = y * sy + ty; }); return o; });
  const rq = archi.map(riquadroDi);
  const linee = (n) => (t.objects[n] ? t.objects[n].geometries : []).filter((g) => g.arcs).map((g) => {
    const area = /Polygon/.test(g.type);
    const pezzi = g.type === 'LineString' ? [g.arcs] : g.type === 'MultiPolygon' ? g.arcs.flat() : g.arcs;
    return { prop: g.properties || {}, area, pezzi, r: unisciRiquadri(pezzi.flat().map((k) => rq[k < 0 ? ~k : k])) };
  });
  const punti = (n) => (t.objects[n] ? t.objects[n].geometries : []).filter((g) => g.coordinates).map((g) => ({ prop: g.properties || {}, ll: [g.coordinates[0] * sx + tx, g.coordinates[1] * sy + ty] }));
  return { archi, linee, punti };
}
// Raggruppa per importanza e per zona (12°): si disegnano solo i gruppi sullo schermo
function gruppi(lista) {
  const m = new Map();
  lista.forEach((f) => {
    const ch = `${f.prop.t || 0}|${f.prop.r || 0}|${Math.floor((f.r[0] + f.r[2] + 360) / 24)}|${Math.floor((f.r[1] + f.r[3] + 180) / 24)}`;
    if (!m.has(ch)) m.set(ch, { t: f.prop.t || 0, imp: f.prop.r || 0, r: f.r.slice(), pezzi: [] });
    const g = m.get(ch); g.pezzi.push(...f.pezzi); g.r = unisciRiquadri([g.r, f.r]);
  });
  return [...m.values()].sort((a, b) => b.imp - a.imp).map((g) => ({ ...g, anelli: g.pezzi, linee: g.pezzi }));
}
const soloLinee = (l) => l.map(({ anelli, ...g }) => g);
export function caricaDettagli() {
  if (!inCorso.has('')) inCorso.set('', json('dati/dettagli.json').then((t) => {
    const a = apriTopo(t);
    DET.m = {
      archi: a.archi, fiumi: soloLinee(gruppi(a.linee('fiumi'))), laghi: gruppi(a.linee('laghi')), fusi: soloLinee(gruppi(a.linee('fusi_linee'))),
      monti: a.linee('monti'), vette: a.punti('vette').filter((v) => v.prop.n),
      mari: a.punti('mari_p').filter((v) => v.prop.n && !v.prop.o),
      catene: a.punti('monti_p').filter((v) => v.prop.n && v.prop.r <= 5).map((v) => ({ ...v, n: CORREZIONI[v.prop.n] || v.prop.n })),
      citta: t.citta || [], fiumiEt: t.fiumi_et || [], paesiP: t.paesi_p || {}, continenti: t.continenti || {},
      terra: t.terra ? Uint8Array.from(atob(t.terra), (c) => c.charCodeAt(0)) : null,
    };
    if (NOMI) {
      const g = (n) => NOMI.g[n] || n; [DET.m.mari, DET.m.vette].forEach((l) => l.forEach((v) => { v.prop.n = g(v.prop.n); })); DET.m.catene.forEach((v) => { v.n = g(v.n); });
      DET.m.fiumiEt.forEach((v) => { v[4] = g(v[4]); }); DET.m.citta.forEach((v) => { v[2] = NOMI.c[v[2]] || v[2]; });
    }
    DET.versione++;
    return DET.m;
  }).catch(() => { inCorso.delete(''); return null; }));
  return inCorso.get('');
}
export function caricaDettagliCont(c) {
  if (!inCorso.has(c)) inCorso.set(c, json(`dati/dettagli-${c}.json`).then((t) => {
    const a = apriTopo(t), g = (n) => gruppi(a.linee(n)), s = g('strade');
    DET.cont[c] = { archi: a.archi, strade: soloLinee(s), fiumi: soloLinee(g('fiumi')), laghi: g('laghi'), fiumiEt: t.fiumi_et || [] };
    DET.versione++;
    return true;
  }).catch(() => { inCorso.delete(c); return false; }));
  return inCorso.get(c);
}
export const continentiIn = (r) => (DET.m ? Object.entries(DET.m.continenti).filter(([, [[x0, y0], [x1, y1]]]) => siToccano([x0, y0, x1, y1], r)).map(([c]) => c) : []);

// Quanti dettagli mostrare: importanza massima (-1 = niente)
export const LIV = {
  reticolo: (p) => (p < 3 ? 30 : p < 12 ? 10 : p < 40 ? 5 : 2),
  fiumi50: (p) => (p >= 24 || p < 2.4 ? -1 : p < 4 ? 2 : p < 8 ? 4 : p < 14 ? 5 : 6),
  fiumi10: (p) => (p < 24 ? -1 : p < 50 ? 7 : p < 100 ? 8 : 12),
  laghi50: (p) => (p >= 24 ? -1 : p < 3 ? 1 : p < 8 ? 3 : 4),
  laghi10: (p) => (p < 24 ? -1 : p < 60 ? 6 : 8),
  monti: (p) => (p < 1.6 || p >= 140 ? -1 : p < 4 ? 2 : p < 8 ? 3 : p < 16 ? 4 : 5),
  vette: (p) => (p < 10 ? -1 : p < 25 ? 3 : 5),
  strade1: (p) => (p < 22 ? -1 : p < 40 ? 3 : p < 70 ? 5 : p < 120 ? 7 : 12),
  strade2: (p) => (p < 45 ? -1 : p < 90 ? 6 : 12),
};
const finestraMare = (r) => [[6, 60], [10, 90], [16, 160], [26, 300], [42, 600]][Math.min(5, Math.max(1, r)) - 1];
const finestraCatena = (r) => [[7, 40], [12, 60], [20, 90], [30, 160], [45, 220]][Math.min(5, Math.max(1, r)) - 1];
const finestraVetta = (r) => [r <= 2 ? 20 : r <= 3 ? 30 : 50, 1e9];
const CITTA_P = [7, 10, 13, 18, 26, 38, 55, 80];
const finestraCitta = (lv, cap) => [cap === 2 ? Math.min(CITTA_P[lv], lv <= 2 ? 6 : 9) : cap === 1 ? CITTA_P[lv] * 0.8 : CITTA_P[lv], 1e9];
const finestraFiume = (r) => [r <= 2 ? 10 : r <= 4 ? 16 : r <= 6 ? 26 : r <= 8 ? 45 : 70, 1e9];

// ---------- Scritte ----------
const SANS = '"Onest", "Bandiere GEV", system-ui, sans-serif';
const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';
export const STILE = {
  oceano: { fs: 12, sp: 0.02, peso: 0, serif: 1, it: 1 }, paese: { fs: 11, sp: 0.01, peso: 1, b: 1 }, mare: { fs: 11, sp: 0.02, peso: 1.5, serif: 1, it: 1 },
  capitale: { fs: 10.5, sp: 0, peso: 2, b: 1 }, catena: { fs: 9, sp: 0.14, peso: 2.5 }, citta: { fs: 10, sp: 0, peso: 3 },
  regione: { fs: 9.5, sp: 0.02, peso: 3.5 }, fiume: { fs: 9.5, sp: 0.02, peso: 4, serif: 1, it: 1 }, vetta: { fs: 9, sp: 0, peso: 6 },
};
export const fontDi = (t, fs, serif = SERIF, sans = SANS) => { const s = STILE[t]; return `${s.it ? 'italic ' : ''}${s.b ? '600 ' : '400 '}${fs}px ${s.serif ? serif : sans}`; };
let righello = null;
let larghezze = new Map();
export const scordaLarghezze = () => { larghezze = new Map(); }; // quando arrivano i caratteri veri
function larghezza(n, t, font) {
  const ch = t + '|' + n + (font ? '|' + font.serif : '');
  if (!larghezze.has(ch)) {
    if (!righello) righello = document.createElement('canvas').getContext('2d');
    const s = STILE[t]; righello.font = font ? fontDi(t, s.fs * (font.s || 1), font.serif, font.sans) : fontDi(t, s.fs);
    larghezze.set(ch, righello.measureText(n).width + s.sp * s.fs * (n.length - 1));
  }
  return larghezze.get(ch);
}
// Elenco delle scritte possibili per una proiezione. opz: { soloPaese, regioni, mari, limiti }
export function elencoScritte(proj, opz = {}) {
  const m = DET.m, l = [];
  if (!m) return l;
  const add = (e) => { const xy = e.xy || proj.p(e.ll[0], e.ll[1]); if (!isFinite(xy[0])) return; e.xy = xy; e.fs = STILE[e.t].fs; if (e.peso == null) e.peso = STILE[e.t].peso; l.push(e); };
  const vicino = (ll) => !opz.limiti || (ll[0] >= opz.limiti[0] && ll[0] <= opz.limiti[2] && ll[1] >= opz.limiti[1] && ll[1] <= opz.limiti[3]);
  const misura = (topoR) => { const a = proj.p(topoR[0], topoR[3]), b = proj.p(topoR[2], topoR[1]); return [Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])]; };
  if (!opz.soloPaese) OCEANI.forEach(([n, lon, lat], i) => add({ id: 'o' + i, t: 'oceano', n: (NOMI && NOMI.g[n]) || n, ll: [lon, lat], f: [0, 9] }));
  m.mari.forEach((v, i) => vicino(v.ll) && add({ id: 'm' + i, t: 'mare', n: v.prop.n, ll: v.ll, f: finestraMare(v.prop.r), peso: 1.5 + v.prop.r * 0.3 }));
  if (!opz.soloPaese) m.catene.forEach((v, i) => add({ id: 'k' + i, t: 'catena', n: v.n, ll: v.ll, f: finestraCatena(v.prop.r), peso: 2.5 + v.prop.r * 0.3 }));
  m.vette.forEach((v, i) => vicino(v.ll) && add({ id: 'v' + i, t: 'vetta', n: v.prop.n, ll: v.ll, f: finestraVetta(v.prop.r), peso: 6 + v.prop.r * 0.2, sopra: 1 }));
  formePaese.forEach((_, k) => {
    if (k === opz.soloPaese) return;
    const c = corpoPaese(k);
    const ll = m.paesiP[k] || c.centro;
    if (!vicino(ll)) return;
    const [bw, bh] = misura(c.r);
    add({ id: 'p' + k, t: 'paese', n: info(k).n, ll, k, f: [4.5, 1e9], bw, bh });
  });
  const dentro = (ll) => { const fs = formePaese.get(opz.soloPaese) || []; return fs.some((f) => mondo.contiene(f, ll[0], ll[1])); };
  m.citta.forEach(([lon, lat, n, lv, cap], i) => {
    if (!vicino([lon, lat]) || (opz.soloPaese && !dentro([lon, lat]))) return;
    add({ id: 'c' + i, t: cap === 2 ? 'capitale' : 'citta', n, ll: [lon, lat], f: finestraCitta(lv, cap), punto: cap === 2 ? 2 : 1, peso: (cap === 2 ? 2 : 3) + lv * 0.25 - (cap === 1 ? 0.3 : 0) });
  });
  const fiumi = m.fiumiEt.concat(...Object.values(DET.cont).map((d) => d.fiumiEt));
  fiumi.forEach(([lon, lat, dx, dy, n, r]) => {
    if (!vicino([lon, lat])) return;
    const a = proj.p(lon, lat), b = proj.p(lon + dx, lat + dy);
    let ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    if (ang > Math.PI / 2) ang -= Math.PI; if (ang < -Math.PI / 2) ang += Math.PI;
    add({ id: 'f' + n + lon, t: 'fiume', n, xy: a, ll: [lon, lat], f: finestraFiume(r), ang, peso: 4 + r * 0.15 });
  });
  REG.perPaese.forEach((rs, ck) => {
    if (rs.length < 2 || (opz.soloPaese && ck !== opz.soloPaese)) return;
    rs.forEach((f) => {
      const g = f.poli.map((p) => misuraPoli(f.topo, p)).reduce((a, b) => (b.a > a.a ? b : a));
      const [bw, bh] = misura(f.r);
      if (opz.soloPaese && !vicino(g.c)) return; // le regioni d'oltremare stanno nell'elenco, non su questa mappa
      add({ id: 'r' + f.key, t: 'regione', n: f.nome, ll: g.c, reg: f.key, k: ck, f: [opz.soloPaese ? 0 : 12, 1e9], bw, bh, peso: opz.soloPaese ? 1 : 3.5 });
    });
  });
  return l;
}
const largo = (e, font) => (e.w === undefined ? (e.w = larghezza(font && font.testo ? font.testo(e) : e.n, e.t, font)) : e.w); // si misura solo ciò che può comparire
const scosto = (e) => [Math.sin(e.ang) * e.fs * 0.75, -Math.cos(e.ang) * e.fs * 0.75];
function rettangolo(e, s) {
  const X = e.xy[0] * s, Y = e.xy[1] * s, w = e.w, h = e.fs, m = 3;
  if (e.punto) return e.sinistra ? [X - 6 - w - m, Y - h * 0.6 - m, X + 3 + m, Y + h * 0.6 + m] : [X - 3 - m, Y - h * 0.6 - m, X + 6 + w + m, Y + h * 0.6 + m];
  if (e.sopra) return [X - w / 2 - m, Y - h * 1.5 - m, X + w / 2 + m, Y + h * 0.5 + m];
  if (e.ang != null) {
    const c = Math.abs(Math.cos(e.ang)), sn = Math.abs(Math.sin(e.ang)), hw = (w / 2) * c + h * 0.6 * sn, hh = (w / 2) * sn + h * 0.6 * c, [ox, oy] = scosto(e);
    return [X + ox - hw - m, Y + oy - hh - m, X + ox + hw + m, Y + oy + hh + m];
  }
  return [X - w / 2 - m, Y - h * 0.55 - m, X + w / 2 + m, Y + h * 0.55 + m];
}
// Terra o mare? Una casella ogni 0,4°, già pronta nel file dei dettagli
export function suTerra(lon, lat) {
  const t = DET.m && DET.m.terra;
  if (!t || !isFinite(lon) || Math.abs(lon) > 180 || Math.abs(lat) > 90) return false;
  const n = Math.min(449, Math.floor((90 - lat) / 0.4)) * 900 + Math.min(899, Math.floor((lon + 180) / 0.4));
  return ((t[n >> 3] >> (n & 7)) & 1) === 1;
}
// Sceglie cosa scrivere: prima le più importanti, mai sovrapposte, e non troppe
export function scegliScritte(tutte, p, s, vista, proj, ostacoli = [], spazio = 12500, limiti = null, font = null) {
  const max = Math.max(6, Math.round(((vista[2] - vista[0]) * s * (vista[3] - vista[1]) * s) / spazio));
  const occ = ostacoli.slice(), scelte = [];
  const cand = tutte.filter((e) => p >= e.f[0] && p < e.f[1] && e.xy[0] >= vista[0] && e.xy[0] <= vista[2] && e.xy[1] >= vista[1] && e.xy[1] <= vista[3]
    && (!e.bw || (e.bh * s >= e.fs * 1.5 && e.bw * s >= largo(e, font) * 1.05)));
  cand.sort((a, b) => a.peso - b.peso || (b.bw || 0) * (b.bh || 0) - (a.bw || 0) * (a.bh || 0));
  const terra = (r, t) => { const q = proj.inv((r[0] + (r[2] - r[0]) * t) / s, (r[1] + r[3]) / 2 / s); return suTerra(q[0], q[1]); };
  const quota = (r) => [0.1, 0.3, 0.5, 0.7, 0.9].filter((t) => terra(r, t)).length / 5;
  for (const e of cand) {
    if (scelte.length >= max) break;
    largo(e, font);
    let r = rettangolo(e, s);
    if (occ.some((q) => siToccano(r, q)) && !e.punto) continue;
    if (e.punto) {
      e.sinistra = false; e.mare = false;
      const qd = quota(r);
      if (qd < 0.99) { e.sinistra = true; const r2 = rettangolo(e, s), qs = quota(r2); if (qs > qd) r = r2; else e.sinistra = false; e.mare = Math.max(qs, qd) < 0.99; }
    }
    if (limiti && (r[0] < limiti[0] * s || r[2] > limiti[2] * s)) continue; // non esce dal mondo
    if (r[0] < vista[0] * s || r[2] > vista[2] * s || r[1] < vista[1] * s || r[3] > vista[3] * s) continue;
    if (occ.some((q) => siToccano(r, q))) continue;
    if ((e.t === 'mare' || e.t === 'oceano') && [0, 0.25, 0.5, 0.75, 1].some((t) => terra(r, t))) continue;
    occ.push(r); scelte.push(e);
  }
  return scelte;
}
export const paeseDellaScritta = (e) => { if (e.k === undefined) e.k = e.ll ? paeseDi(e.ll[0], e.ll[1], 20) : ''; return e.k; };
// Scrive le scritte scelte. u = quanti pixel vale 1 px di stile; colore(e) → { c, alone }
const SPAZI = 'letterSpacing' in CanvasRenderingContext2D.prototype;
// font (facoltativo): { serif, sans, s: grandezza, testo(e): come scriverlo } per gli stili con altri caratteri
export function scrivi(x, scelte, aXY, u, colore, font) {
  font = font || {};
  x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.lineJoin = 'round';
  scelte.forEach((e) => {
    const [X, Y] = aXY(e.xy), fs = e.fs * u * (font.s || 1), st = STILE[e.t], n = font.testo ? font.testo(e) : e.n, { c, alone, punto } = colore(e);
    if (e.punto && !e.spillo) {
      x.beginPath(); x.arc(X, Y, (e.punto === 2 ? 2.8 : 1.9) * u, 0, 7); x.fillStyle = punto || c; x.fill();
      if (e.punto === 2) { x.beginPath(); x.arc(X, Y, 1.1 * u, 0, 7); x.fillStyle = alone || '#fff'; x.fill(); }
    }
    x.font = fontDi(e.t, fs, font.serif, font.sans);
    if (SPAZI) x.letterSpacing = st.sp ? st.sp * fs + 'px' : '0px';
    const w = font.serif ? x.measureText(n).width : e.w * u;
    let tx = X - w / 2, ty = Y + fs * 0.35;
    if (e.punto) { const st2 = (e.spillo ? 9 : 6) * u; tx = e.sinistra ? X - st2 - w : X + st2; }
    if (e.sopra) ty = Y - fs * 0.8;
    const gira = e.ang != null;
    if (gira) { const [ox, oy] = scosto(e); x.save(); x.translate(X + ox * u, Y + oy * u); x.rotate(e.ang); tx = -w / 2; ty = fs * 0.35; }
    if (alone) { x.lineWidth = fs * 0.26; x.strokeStyle = alone; x.strokeText(n, tx, ty); }
    x.fillStyle = c; x.fillText(n, tx, ty);
    if (gira) x.restore();
  });
  if (SPAZI) x.letterSpacing = '0px';
}

// ---------- Monti: piccoli «∧» solo dentro le catene ----------
const casoGriglia = (i, j) => { let h = (i * 374761393 + j * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function poligoniMonti(tr) {
  return DET.m.monti.map((f) => ({ imp: f.prop.r, ind: f.pezzi, r: tr.riquadro(f.pezzi.flat()) })).filter((q) => isFinite(q.r[0]));
}
function dentroMonte(tr, q, x, y) {
  let c = false;
  for (const an of q.ind) for (const k of an) {
    const a = tr.arcoLod(k < 0 ? ~k : k, 1);
    for (let i = 2; i < a.length; i += 2) { const yi = a[i + 1], yj = a[i - 1]; if ((yi > y) !== (yj > y) && x < ((a[i - 2] - a[i]) * (y - yi)) / (yj - yi) + a[i]) c = !c; }
  }
  return c;
}
// Ritorna due sentieri (linea e ombra) nelle unità della mappa
export function sentieroMonti(tr, poli, maxR, vista, passo, dim) {
  const linea = fabbrica.nuovo(), ombra = fabbrica.nuovo(), visti = new Set(), py = passo * 0.8;
  for (const q of poli) {
    if (q.imp > maxR) continue;
    const x0 = Math.max(q.r[0], vista[0]), x1 = Math.min(q.r[2], vista[2]), y0 = Math.max(q.r[1], vista[1]), y1 = Math.min(q.r[3], vista[3]);
    if (x0 > x1 || y0 > y1) continue;
    for (let j = Math.floor(y0 / py) - 1; j <= Math.ceil(y1 / py) + 1; j++) {
      const off = j & 1 ? passo / 2 : 0;
      for (let i = Math.floor((x0 - off) / passo) - 1; i <= Math.ceil((x1 - off) / passo) + 1; i++) {
        const ch = i * 100003 + j;
        if (visti.has(ch)) continue;
        const h = casoGriglia(i, j);
        if (h < 0.16) continue;
        const x = i * passo + off + (casoGriglia(j, i) - 0.5) * passo * 0.5, y = j * py + (h - 0.5) * py * 0.45;
        if (x < x0 || x > x1 || y < y0 || y > y1 || !dentroMonte(tr, q, x, y)) continue;
        visti.add(ch);
        const a = dim * (0.75 + h * 0.55), g = a * 0.45;
        linea.moveTo(x - a, y + g); linea.lineTo(x, y - g); linea.lineTo(x + a, y + g);
        ombra.moveTo(x, y - g); ombra.lineTo(x + a, y + g); ombra.lineTo(x + a * 0.1, y + g); ombra.closePath();
      }
    }
  }
  return { linea, ombra };
}
