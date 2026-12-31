// Pannelli, menu e avvisi. I pannelli si impilano: «indietro» (anche il tasto del telefono) torna a quello prima.
import { dico } from './lingua.js';
import { $, movimentoRidotto } from './base.js';
import { icona } from './icone.js';

const DETTI = new Set(['aria-label', 'title', 'placeholder', 'alt', 'label']); // attributi che si leggono
// h('button.primario#id', { onclick, disabled… }, figli…)
export function h(sel, attr, ...figli) {
  const [, tag = 'div', id, cls] = /^([a-z0-9]*)(?:#([\w-]+))?((?:\.[\w-]+)*)$/i.exec(sel) || [];
  const e = document.createElement(tag || 'div');
  if (id) e.id = id;
  if (cls) e.className = cls.slice(1).replace(/\./g, ' ');
  if (attr !== null && attr !== undefined && (typeof attr !== 'object' || attr instanceof Node || Array.isArray(attr))) { figli.unshift(attr); attr = null; }
  for (const [k, v] of Object.entries(attr || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') e.style.cssText = v;
    else if (k in e && k !== 'list' && typeof v !== 'string') e[k] = v;
    else if (k === 'value') e.value = v;
    else e.setAttribute(k, v === true ? '' : DETTI.has(k) ? dico(v) : v);
  }
  metti(e, figli);
  return e;
}
export function metti(e, figli) { figli.flat(3).forEach((f) => { if (f != null && f !== false && f !== '') e.append(f instanceof Node ? f : document.createTextNode(dico(String(f)))); }); return e; }
export const bottone = (cls, ico, testo, onclick, attr = {}) => h('button' + cls, { type: 'button', onclick, ...attr }, ico ? icona(ico, 20) : null, testo ? h('span', testo) : null);

// Le linguette in cima a ogni sezione: sempre lo stesso posto, sempre lo stesso gesto. voci: { chiave: nome o [nome, numero] }
export const linguette = (voci, ora, fai, etichetta = 'Cosa guardare') => { const k = Object.keys(voci); return h('div.periodi.schede', { role: 'tablist', 'aria-label': etichetta, style: `grid-template-columns:repeat(${k.length},minmax(min-content,1fr))` }, k.map((c) => { const [t, n] = Array.isArray(voci[c]) ? voci[c] : [voci[c]]; return h('button', { type: 'button', role: 'tab', 'aria-selected': String(c === ora), onclick: () => { if (c !== ora) fai(c); } }, h('span', t), n ? h('i.quanti', String(n)) : null); })); };
// Una riga che porta altrove
export const riga = (ico, t, sotto, fai, fine = null) => h('button.voce', { type: 'button', onclick: fai }, h('span.segno', ico instanceof Node ? ico : icona(ico)), h('span.testi', h('b', t), sotto ? h('small', sotto) : null), fine, icona('avanti', 18));

const pila = [];
let altroIndietro = null; // cosa fa «indietro» quando non ci sono pannelli (es. uscire dalla mappa di un paese)
// Una voce di cronologia per ogni cosa da chiudere, messa quando si apre: il browser salta quelle aggiunte senza un tocco, e premendo «indietro» due volte di fila si usciva.
// Nell'app e nel sito installato ce n'è una in più per la mappa: da lì si esce solo premendo due volte.
let voci = (history.state && history.state.gev) || 0, taglia = false, tTaglia = 0, uscita = 0;
const sola = () => !!window.__gevPonte || matchMedia('(display-mode: standalone)').matches || !!navigator.standalone;
const strati = () => pila.length + (altroIndietro ? 1 : 0) + (sola() ? 1 : 0);
function metteVoci() {
  while (voci < strati()) history.pushState({ gev: ++voci }, '');
  clearTimeout(tTaglia); if (voci > strati()) tTaglia = setTimeout(() => { const n = strati() - voci; if (n < 0) { taglia = true; history.go(n); setTimeout(() => { taglia = false; }, 900); } }, 350); // quelle di troppo, dopo aver chiuso dalla pagina
}
// Un passo indietro: prima dentro il pannello, poi il pannello, poi la mappa del paese. Falso se si era già sulla mappa del mondo.
function unPasso() {
  const f = pila[pila.length - 1];
  if (f) { if (!(f.passo && f.passo())) togli(f); return true; }
  if (altroIndietro) { const fn = altroIndietro; altroIndietro = null; fn(); return true; }
  return false;
}
// Il tasto del telefono: «fatto» se c'era qualcosa da chiudere, «resta» al primo tocco sulla mappa, «esci» al secondo. L'app Android chiede qui.
function tastoIndietro() {
  if (unPasso()) { uscita = 0; metteVoci(); return 'fatto'; } const ora = Date.now();
  if (ora - uscita < 2600) { uscita = 0; return 'esci'; } uscita = ora; avviso('Tocca ancora indietro per uscire', { ms: 2500 }); return 'resta';
}
window.__gevIndietro = tastoIndietro;
export const foglioAperto = () => pila[pila.length - 1] || null;
export const nomeFoglio = () => (pila.length ? pila[pila.length - 1].nome : '');
let quandoCambia = () => {};
export const alCambioFogli = (fn) => { quandoCambia = fn; };

// opz: { nome, titolo, sotto, corpo(el, foglio), tutto (a schermo intero), alChiudere, senzaVelo, libero (niente testata) }
export function apriFoglio(opz) {
  const f = { ...opz, chiuso: false };
  const testata = opz.libero ? null : h('header.foglio-testa',
    h('button.tondo.chiaro.foglio-indietro', { type: 'button', 'aria-label': 'Indietro', onclick: () => unPasso() }, icona('indietro')),
    h('div.foglio-titoli', h('h2', { id: 'tf' + pila.length, tabindex: '-1' }, opz.titolo || ''), opz.sotto ? h('p', opz.sotto) : null),
    h('div.foglio-azioni'), h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Chiudi', onclick: () => chiudiTutti() }, icona('chiudi')));
  f.testata = testata;
  f.corpoEl = h('div.foglio-corpo');
  f.el = h(`section.foglio${opz.tutto ? '.tutto' : ''}${opz.classe ? '.' + opz.classe : ''}`, { role: 'dialog', 'aria-modal': 'true', 'aria-label': opz.titolo || opz.etichetta || '' }, opz.tutto ? null : h('div.maniglia'), testata, f.corpoEl);
  f.primaAttivo = document.activeElement;
  f.ridisegna = () => { if (f.chiuso) return; const s = f.corpoEl.scrollTop; f.corpoEl.replaceChildren(); opz.corpo(f.corpoEl, f); f.corpoEl.scrollTop = s; };
  f.titolo = (t, s) => { if (testata) testata.querySelector('.foglio-titoli').replaceChildren(h('h2', { tabindex: '-1' }, t), ...(s ? [h('p', s)] : [])); f.el.setAttribute('aria-label', dico(t)); };
  f.conIndietro = (si) => { if (testata) testata.querySelector('.foglio-indietro').hidden = pila.indexOf(f) < 1 && !si; }; // la freccia serve anche se il pannello è uno solo ma dentro si è andati avanti
  f.azioni = (...l) => { if (testata) testata.querySelector('.foglio-azioni').replaceChildren(...l.filter(Boolean)); };
  if (pila.length) pila[pila.length - 1].el.classList.add('sotto');
  pila.push(f);
  $('fogli').append(f.el);
  if (testata) testata.querySelector('.foglio-indietro').hidden = pila.length < 2;
  opz.corpo(f.corpoEl, f);
  if (!opz.tutto) trascinaPerChiudere(f);
  aggiorna();
  metteVoci();
  requestAnimationFrame(() => { f.el.classList.add('aperto'); const a = f.el.querySelector('[autofocus]') || (testata ? testata.querySelector('h2') : f.el.querySelector('button')); if (a) a.focus({ preventScroll: true }); });
  return f;
}
function aggiorna() {
  const c = pila[pila.length - 1];
  document.body.classList.toggle('con-foglio', !!c); document.body.classList.toggle('con-tutto', !!c && !!c.tutto);
  $('velo').hidden = !c || !!c.tutto || !!c.senzaVelo;
  document.querySelectorAll('#app > *').forEach((e) => { e.inert = !!c && !(c.senzaVelo && !c.tutto); });
  quandoCambia(c);
}
function togli(f) {
  const i = pila.indexOf(f);
  if (i < 0) return;
  pila.splice(i, 1);
  f.chiuso = true;
  f.el.classList.remove('aperto'); f.el.classList.add('via'); f.el.inert = true;
  setTimeout(() => f.el.remove(), movimentoRidotto() ? 0 : 260);
  const sotto = pila[pila.length - 1];
  if (sotto) { sotto.el.classList.remove('sotto'); if (sotto.vivo !== false) sotto.ridisegna(); }
  aggiorna(); metteVoci();
  if (f.alChiudere) f.alChiudere();
  if (f.primaAttivo && f.primaAttivo.isConnected) f.primaAttivo.focus({ preventScroll: true });
}
export function indietro() { const f = pila[pila.length - 1]; if (f) togli(f); }
export function chiudiFoglio(f) { if (f && !f.chiuso) togli(f); }
export function chiudiTutti() { while (pila.length) togli(pila[pila.length - 1]); }
export function conIndietro(fn) { altroIndietro = fn; metteVoci(); }
window.addEventListener('popstate', (e) => {
  const prima = voci; voci = (e.state && e.state.gev) || 0;
  if (taglia) { taglia = false; metteVoci(); return; }
  if (voci >= prima || (!e.state && location.hash.length > 1)) { metteVoci(); return; } // «avanti», o un link aperto sopra la pagina
  if (unPasso()) { metteVoci(); return; }
  if (sola()) avviso('Tocca ancora indietro per uscire', { ms: 2500 }); // la voce si rimette al prossimo tocco: premendo ancora si esce
});
document.addEventListener('pointerup', () => { if (voci < strati()) metteVoci(); }, true);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (pila.length) indietro(); else unPasso(); return; }
  // il tasto Tab resta dentro il pannello
  const f = pila[pila.length - 1];
  if (e.key !== 'Tab' || !f) return;
  const l = [...f.el.querySelectorAll('a[href],button,input,select,textarea,[tabindex="0"]')].filter((x) => !x.disabled && x.offsetParent);
  if (!l.length) return;
  const p = l[0], u = l[l.length - 1], a = document.activeElement;
  if (e.shiftKey && (a === p || !f.el.contains(a))) { e.preventDefault(); u.focus(); } else if (!e.shiftKey && (a === u || !f.el.contains(a))) { e.preventDefault(); p.focus(); }
});
// Il pannello si chiude trascinandolo giù dalla maniglia o dalla testata
function trascinaPerChiudere(f) {
  const zona = [f.el.querySelector('.maniglia'), f.testata].filter(Boolean);
  let y0 = null, y = 0, t0 = 0;
  zona.forEach((z) => {
    z.addEventListener('pointerdown', (e) => { if (e.target.closest('button') || matchMedia('(min-width: 900px)').matches) return; y0 = e.clientY; y = 0; t0 = performance.now(); z.setPointerCapture(e.pointerId); f.el.style.transition = 'none'; });
    z.addEventListener('pointermove', (e) => { if (y0 == null) return; y = Math.max(0, e.clientY - y0); f.el.style.transform = `translateY(${y}px)`; });
    const su = () => { if (y0 == null) return; y0 = null; f.el.style.transition = ''; f.el.style.transform = ''; if (y > 130 || (y > 40 && y / (performance.now() - t0) > 0.5)) indietro(); };
    z.addEventListener('pointerup', su); z.addEventListener('pointercancel', su);
  });
}

// ---------- Avvisi ----------
let tAvviso = 0;
export function avviso(testo, { azione, fai, ms = 0 } = {}) {
  const e = $('avviso');
  e.replaceChildren(h('span', testo));
  if (azione) e.append(h('button', { type: 'button', onclick: () => { e.classList.remove('su'); fai(); } }, azione));
  e.classList.add('su');
  clearTimeout(tAvviso);
  tAvviso = setTimeout(() => e.classList.remove('su'), ms || (azione ? 6000 : 2400 + testo.length * 25));
}
export function conferma({ titolo, testo, si = 'Conferma', no = 'Annulla', pericolo = false }) {
  return new Promise((ok) => {
    let r = false;
    const f = apriFoglio({ nome: 'conferma', titolo, classe: 'piccolo', alChiudere: () => ok(r), corpo: (c) => metti(c, [h('p.testo', testo), h('div.righe-bottoni', h('button.primario' + (pericolo ? '.pericolo' : ''), { type: 'button', onclick: () => { r = true; chiudiFoglio(f); } }, si), h('button.secondario', { type: 'button', onclick: () => chiudiFoglio(f) }, no))]) });
  });
}

// ---------- Tastiera del telefono ----------
// La tastiera copre la pagina senza accorciarla: misuro quanto copre e alzo i pannelli, così il campo dove si scrive si vede sempre
const vv = window.visualViewport;
if (vv) {
  const fondo = h('i', { 'aria-hidden': 'true', style: 'position:fixed;left:0;bottom:0;width:0;height:0;visibility:hidden' }), radice = document.documentElement.style; document.body.append(fondo); let ora = 0, su = 0;
  const misura = () => {
    if (vv.scale > 1.05) return;
    const t = Math.round(fondo.getBoundingClientRect().bottom - vv.offsetTop - vv.height), n = t > 90 ? t : 0, s = n ? Math.max(0, Math.round(vv.offsetTop)) : 0; if (n === ora && s === su) return;
    ora = n; su = s; radice.setProperty('--tast', n + 'px'); radice.setProperty('--vsu', s + 'px');
    const a = document.activeElement; if (n && a && a.closest && a.closest('.foglio')) requestAnimationFrame(() => a.scrollIntoView({ block: 'nearest' }));
  };
  vv.addEventListener('resize', misura); vv.addEventListener('scroll', misura);
}
