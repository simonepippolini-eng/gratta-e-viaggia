// La mappa sullo schermo: mondo piatto o globo, mappa di un paese, dove si guarda, cosa succede quando si tocca.
import { dico, tx } from './lingua.js';
import { $, ascolta, avvisa, plurale, movimentoRidotto } from './base.js';
import { h, metti, conIndietro, foglioAperto } from './fogli.js';
import { icona } from './icone.js';
import { Mappa } from './motore.js';
import { ScenaMondo, ScenaPaese } from './scene.js';
import { info, caricaRegioni, regioniDi, infoRegione, unisciRiquadri, corpoPaese, mondo } from './geo.js';
import { dati, vistaR, visto, volteDi } from './dati.js';

export let mappa = null;
export let mondoS = null;
let paeseS = null, globo = null, stile = null, vedutaMondo = null, tocchi = {};
const suGlobo = () => !!(globo && globo.attivo);
const largo = () => innerWidth >= 900;
export const toccata = () => (globo && globo.toccata) || mappa.toccata;
const conTastiera = (W, H, m) => W === m.W && !!document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && H < m.H;

export function avviaVista(gestori) {
  tocchi = gestori;
  mondoS = new ScenaMondo(); mondoS.conMete = true;
  mappa = new Mappa($('mappa'), { maxK: 95, suTocco: tocco, suPassaggio: passaggio, suVista });
  margini();
  // la tastiera del telefono non deve far ridisegnare tutto
  mappa.bloccaMisura = (W, H) => conTastiera(W, H, mappa);
  mappa.suMisura = () => { margini(); };
  mappa.metti(mondoS);
  ascolta('vista-globo', mostraLato);
  // una foto più nitida è arrivata: si ridisegna, non a ogni singolo pezzo
  let tFoto = 0; ascolta('piastrella', () => { clearTimeout(tFoto); tFoto = setTimeout(() => { if (suGlobo()) globo.rinfrescaDettaglio(); else mappa.rinfresca(); }, 140); });
  casa(0);
}
const suVista = () => { mostraLato(); avvisa('vista'); };
export function margini() {
  if (!mappa) return;
  const basso = innerHeight <= 520 && !largo(), cornice = document.body.classList.contains('cornice');
  const m = cornice ? { a: 0, d: 0, b: 0, s: 0 } : { a: paeseS ? 84 : 76, b: basso ? 20 : 104, s: 0, d: largo() && foglioAperto() && !foglioAperto().tutto ? 456 : 0 };
  // il pannello delle vedute sul telefono è basso: la mappa si vede intera sopra
  const f = foglioAperto(); if (!largo() && f && f.nome === 'vedute' && f.el.offsetHeight) m.b = Math.min(innerHeight * 0.6, f.el.offsetHeight + 8);
  Object.assign(mappa.margini, m);
  if (mappa.scena) mappa.calcolaMinimo();
  if (globo) globo.mettiMargini(m);
}

// ---------- Stile e forma ----------
// s: uno stile di stili.js (null = lamina). g: il globo, già pronto, oppure null per la mappa piatta
export function mettiVeduta(s, g) {
  const prima = suGlobo(), cambia = stile !== s; stile = s;
  document.body.dataset.stile = s ? s.id : 'lamina';
  $('mappa').style.background = s ? s.sfondo : '';
  mondoS.mettiStile(s); if (paeseS) paeseS.mettiStile(s);
  if (g) { globo = g; margini(); if (cambia || globo.stileId !== (s ? s.id : 'lamina')) globo.mettiStile(s ? s.id : 'lamina', s); }
  if (!paeseS) {
    if (g) { mostraGlobo(true); if (!prima) globo.vai(dallaMappa(), 0); }
    else if (globo) { const v = { ...globo.v }; mostraGlobo(false); if (prima) { const q = mondoS.proj.p(v.lon, v.lat); mappa.calcolaMinimo(); mappa.v.k = Math.max(mappa.minK, v.k); mappa.centraSu(q); } }
    if (!suGlobo()) { mappa.calcolaMinimo(); mappa.vincola(mappa.v); mappa.assesta(0); }
  } else { globoDopo = !!g; mappa.calcolaMinimo(); mappa.assesta(0); }
  if (!g) globoDopo = false;
  mostraLato();
}
export const ilGlobo = () => globo;
let globoDopo = false; // uscendo dalla mappa di un paese si torna sul globo
function mostraGlobo(si) { $('mappa').hidden = si; mappa.ferma = si; if (globo) globo.accendi(si); if (!si) mappa.misura(); }
const dallaMappa = () => { const z = mappa.zonaLibera(), q = mondoS.proj.inv(...mappa.aUnita((z[0] + z[2]) / 2, (z[1] + z[3]) / 2)); return isFinite(q[0]) ? { lon: q[0], lat: q[1], k: mappa.v.k } : { lon: 12, lat: 38, k: 0 }; };
export const zoom = (f) => (suGlobo() ? globo.zoomDi(f) : mappa.zoomDi(f));

// ---------- Vedute ----------
const lontano = 5.5;
// I tuoi viaggi al centro: i posti, o i paesi grattati se di posti ce ne sono pochi
export function riquadroCasa() {
  const l = dati.posti.map((p) => { const q = mondoS.proj.p(p.lon, p.lat); return [q[0], q[1], q[0], q[1]]; });
  if (l.length < 3) Object.keys(dati.paesi).forEach((k) => { const r = mondoS.riquadro(k); if (r) l.push(r); });
  if (!l.length) return mondoS.riquadro('380') ? [-60, -200, 90, -105] : mondoS.limiti;
  const r = unisciRiquadri(l), min = 26;
  const cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2, w = Math.max(min, r[2] - r[0]) / 2, a = Math.max(min, r[3] - r[1]) / 2;
  return [cx - w, cy - a, cx + w, cy + a];
}
// punti del contorno di un paese, per inquadrarlo sul globo
function orlo(k) { const c = corpoPaese(k); if (!c) return []; const l = mondo.punti(c.grande.anelli[0]), n = Math.max(1, Math.floor(l.length / 28)); return l.filter((_, i) => i % n === 0); }
function globoCasa() {
  let l = dati.posti.map((p) => [p.lon, p.lat]); if (l.length < 3) l = l.concat(Object.keys(dati.paesi).flatMap(orlo)); if (!l.length) l = [[-10, 60], [30, 60], [30, 34], [-10, 34]];
  return globo.veduta(l, { maxK: lontano, aria: 0.8 });
}
const mappaCasa = () => mappa.vedutaPer(riquadroCasa(), { maxK: lontano, aria: 0.86 });
export function casa(durata) { return suGlobo() ? globo.vai(globoCasa(), durata) : mappa.vai(mappaCasa(), durata); }
export const tuttoIlMondo = (durata) => (suGlobo() ? globo.vai({ k: 0, lat: Math.max(-35, Math.min(40, globo.v.lat)) }, durata) : mappa.vai(mappa.vedutaPer(mondoS.limiti, { aria: 1 }), durata));
const vicine = (a, b) => Math.abs(a.k / b.k - 1) < 0.02 && (a.lon === undefined ? Math.hypot(a.x - b.x, a.y - b.y) < 6 : Math.hypot(a.lon - b.lon, a.lat - b.lat) * b.k < 4);
const aCasa = () => (suGlobo() ? vicine(globoCasa(), globo.v) : vicine(mappaCasa(), mappa.v));
export function centra() {
  if (paeseS) { mappa.vai(mappa.vedutaPer(paeseS.limiti, { maxK: 95, aria: 0.92 })); return; }
  if (aCasa()) tuttoIlMondo(); else casa();
}
function mostraLato() {
  const b = $('centra'); if (!b) return; const m = !paeseS && aCasa();
  b.setAttribute('aria-label', dico(paeseS ? 'Tutto il paese' : m ? 'Tutto il mondo' : 'I miei viaggi')); b.replaceChildren(icona(paeseS ? 'mappa' : m ? 'mondo' : 'casa'));
}

// ---------- Tocchi ----------
export function tocco(pt) {
  if (suGlobo()) {
    const p = globo.spilloA(pt, 20); if (p) { tocchi.posto(p); return; }
    if (!globo.confronto && stile && stile.tocco) { const q = stile.tocco(pt, globo.v.k, globo.gradiA(pt[0], pt[1]), false); if (q) { tocchi.leggenda(q); return; } }
    const k = globo.paeseA(pt); if (k && globo.confronto) tocchi.confronto(k, globo.confronto); else if (k) tocchi.paese(k); return;
  }
  const s = mappa.scena, p = s.spilloA(pt, mappa, 20);
  if (p) { tocchi.posto(p); return; }
  if (stile && stile.tocco && !mondoS.confronto) { const g = s.proj.inv(...mappa.aUnita(pt[0], pt[1])), q = stile.tocco(pt, mappa.v.k, isFinite(g[0]) ? g : null, !!paeseS); if (q) { tocchi.leggenda(q); return; } }
  if (paeseS) { const q = paeseS.sotto(pt, mappa); if (!q) return; if (q.r) tocchi.regione(q.r); else tocchi.paese(q.k); return; }
  const k = mondoS.paeseA(pt, mappa);
  if (k && mondoS.confronto) tocchi.confronto(k, mondoS.confronto); else if (k) tocchi.paese(k);
}
let tPass = 0;
export function passaggio(pt) {
  cancelAnimationFrame(tPass);
  tPass = requestAnimationFrame(() => {
    if (suGlobo()) {
      const e = $('globo'); if (!pt) { globo.passa(''); return; }
      const s = globo.spilloA(pt, 12) || (stile && stile.tocco && stile.tocco(pt, globo.v.k, globo.gradiA(pt[0], pt[1]), false)), k = s ? '' : globo.paeseA(pt); globo.passa(k); e.classList.toggle('puntata', !!(s || k)); return;
    }
    const e = $('mappa');
    if (!pt) { mappa.scena.passa('', mappa); return; }
    const g = stile && stile.tocco ? mappa.scena.proj.inv(...mappa.aUnita(pt[0], pt[1])) : null;
    if (mappa.scena.spilloA(pt, mappa, 12) || (g && stile.tocco(pt, mappa.v.k, isFinite(g[0]) ? g : null, !!paeseS))) { mappa.scena.passa('', mappa); e.classList.add('puntata'); return; }
    const q = paeseS ? paeseS.sotto(pt, mappa) : { k: mondoS.paeseA(pt, mappa) };
    mappa.scena.passa(paeseS ? (q && q.r) || '' : q.k, mappa);
    e.classList.toggle('puntata', !!(q && (q.r || q.k)));
  });
}

// ---------- Mappa di un paese ----------
let turno = 0;
export async function entraPaese(k, { riquadro = null } = {}) {
  const mio = ++turno;
  if (paeseS && paeseS.paese === k) return true;
  await caricaRegioni(k);
  if (mio !== turno) return false;
  if (!regioniDi(k)) return false; // micro-stati: niente regioni
  if (suGlobo()) { // il globo ci si avvicina, poi lascia il posto alla mappa del paese
    if (!movimentoRidotto()) { await globo.vai(globo.veduta(orlo(k), { maxK: 26, aria: 0.8 }), 620); if (mio !== turno) return false; }
    globoDopo = true; mostraGlobo(false);
  }
  if (!paeseS) vedutaMondo = { ...mappa.v };
  chiudiSopra();
  paeseS = new ScenaPaese(k).mettiStile(stile); paeseS.conMete = true;
  margini();
  cambiaScena(paeseS, riquadro || paeseS.limiti);
  testata();
  conIndietro(() => esciPaese());
  avvisa('paese', k);
  return true;
}
function cambiaScena(s, r) {
  mappa.metti(s);
  mappa.v = mappa.vedutaPer(r, { maxK: 95, aria: s === mondoS ? 0.84 : 0.92 });
  mappa.assesta(0);
  if (mappa.foglio.animate) mappa.foglio.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
}
export function esciPaese({ su = true } = {}) {
  turno++;
  if (!paeseS) return;
  const k = paeseS.paese;
  paeseS = null; conIndietro(null);
  $('testa-paese').hidden = true; $('cima').hidden = false; $('basso').replaceChildren();
  margini();
  mappa.metti(mondoS);
  if (vedutaMondo) mappa.v = mappa.vincola(vedutaMondo); vedutaMondo = null;
  if (globoDopo && globo) {
    globoDopo = false; mostraGlobo(true);
    const v = globo.veduta(orlo(k), { maxK: 26, aria: 0.8 }); globo.vai(v, 0); if (su) globo.vai({ ...v, k: Math.min(v.k, 4) }, 600);
  } else {
    mappa.assesta(0);
    if (su) { const r = mondoS.riquadro(k); if (r) mappa.vai(mappa.vedutaPer(r, { maxK: 5, aria: 0.5 }), 500); }
  }
  avvisa('paese', '');
}
function testata() {
  const k = paeseS.paese, rs = regioniDi(k) || [], fatte = rs.filter((f) => vistaR(f.key)).length, m = info(k);
  const e = $('testa-paese'); e.hidden = false; $('cima').hidden = true;
  e.replaceChildren(h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Torna al mondo', onclick: () => esciPaese() }, icona('indietro')),
    h('div.testi', h('h2', `${m.f} ${m.n}`), h('p.piccolo-testo', visto(k) ? tx`${fatte} su ${plurale(rs.length, 'regione', 'regioni')}, ${k === dati.casa ? 'ci vivi' : volteDi(k) === 1 ? '1 visita' : volteDi(k) + dico(' visite')}` : plurale(rs.length, 'regione', 'regioni'))),
    h('button.secondario', { type: 'button', onclick: () => tocchi.scheda(k), style: 'min-height:44px;padding:8px 18px' }, 'Scheda'));
  // territori troppo lontani per stare sulla mappa
  const l = paeseS.lontane(), b = $('basso');
  b.replaceChildren();
  if (l.length) metti(b, [h('div.lontane', { 'aria-label': 'Territori lontani' }, l.map((f) => h('button.etichetta' + (vistaR(f.key) ? '' : '.oro'), { type: 'button', onclick: () => tocchi.regione(f.key) }, f.nome)))]);
}

// ---------- Dove guardare ----------
// alto: il punto finisce nella parte alta dello schermo, perché sotto si apre una scheda
export async function vaiPunto(lon, lat, k = 9, { durata, alto = false } = {}) {
  if (paeseS) esciPaese({ su: false });
  const su = alto && !largo() ? innerHeight * 0.2 : 0;
  if (suGlobo()) { const z = Math.max(globo.minK, k * 0.8); await globo.vai({ lon, lat: Math.max(-80, lat - su / (z * Math.PI)), k: z }, durata); return; }
  const q = mondoS.proj.p(lon, lat), d = 130 / k, v = mappa.vedutaPer([q[0] - d, q[1] - d, q[0] + d, q[1] + d], { maxK: k }); v.y -= su; await mappa.vai(mappa.vincola(v), durata);
}
export async function vaiPosto(p) {
  if (p.paese && visto(p.paese) && await entraPaese(p.paese)) { const q = paeseS.proj.p(p.lon, p.lat), d = Math.max(6, (paeseS.limiti[2] - paeseS.limiti[0]) * 0.18); await mappa.vai(mappa.vedutaPer([q[0] - d, q[1] - d, q[0] + d, q[1] + d], { maxK: 40 })); }
  else await vaiPunto(p.lon, p.lat, 14);
}
export async function vaiPaese(k, durata) {
  if (paeseS) esciPaese({ su: false });
  if (suGlobo()) { const l = orlo(k); if (l.length) await globo.vai(globo.veduta(l, { maxK: 9, aria: 0.6 }), durata); return; }
  const r = mondoS.riquadro(k); if (r) await mappa.vai(mappa.vedutaPer(r, { maxK: 9, aria: 0.62 }), durata);
}
export async function vaiRegione(r) {
  const f = infoRegione(r); if (!f) return;
  if (!await entraPaese(f.ck)) return;
  const q = paeseS.riquadroRegione(r); if (q) await mappa.vai(mappa.vedutaPer(q, { maxK: 50, aria: 0.5 }));
}
export function lampoPaese(k) { if (paeseS) return; if (suGlobo()) globo.lampo(k); else mondoS.lampo(k, mappa); }
export function lampoRegione(r) { if (paeseS) paeseS.lampo(r, mappa); }
// Percorso di un viaggio, disegnato tappa dopo tappa
export async function mostraPercorso(punti, tratte = null) {
  if (tratte) punti = tratte.flatMap((q) => q.punti);
  if (paeseS) esciPaese({ su: false });
  mondoS.confronto = null; if (globo) globo.mettiConfronto(null);
  conIndietro(chiudiSopra);
  if (suGlobo()) { globo.mettiPercorso(null); await globo.vai(globo.veduta(punti, { maxK: 20, aria: 0.78 })); if (suGlobo()) globo.mettiPercorso(punti, tratte); return; }
  const l = punti.map((q) => mondoS.proj.p(q[0], q[1])), r = unisciRiquadri(l.map((q) => [q[0], q[1], q[0], q[1]]));
  const m = Math.max(tratte ? 1.5 : 5, (r[2] - r[0]) * 0.12, (r[3] - r[1]) * 0.12);
  mondoS.mettiPercorso(mappa, null);
  await mappa.vai(mappa.vedutaPer([r[0] - m, r[1] - m, r[2] + m, r[3] + m], { maxK: 26, aria: 0.9 }));
  mondoS.mettiPercorso(mappa, punti, tratte);
}
// toglie percorso e confronto, con il loro cartellino
export function chiudiSopra() {
  if (!mondoS || !(mondoS.percorso || mondoS.confronto || (globo && (globo.percorso || globo.confronto)))) return;
  mondoS.confronto = null; mondoS.mettiPercorso(mappa, null);
  if (globo) { globo.mettiPercorso(null); globo.mettiConfronto(null); }
  if (!paeseS) { $('basso').replaceChildren(); conIndietro(null); }
  mappa.rinfresca();
}
export function confronta(altra) {
  if (paeseS) esciPaese({ su: false });
  mondoS.mettiPercorso(mappa, null); mondoS.confronto = altra; conIndietro(chiudiSopra);
  if (globo) { globo.mettiPercorso(null); globo.mettiConfronto(altra); }
  mappa.rinfresca(); tuttoIlMondo();
}
// i dati sono cambiati
export function rinfrescaVista() {
  if (!mappa) return;
  if (globo) globo.rinfresca();
  if (paeseS && !visto(paeseS.paese)) { esciPaese({ su: false }); return; }
  if (paeseS) testata(); mappa.rinfresca(); mostraLato();
}
