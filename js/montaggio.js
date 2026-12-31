// Che cosa entra nel film: quali giri di un anno, quali tratte di un viaggio, e da quanti chilometri in su si vedono.
// Vale anche per il viaggio in 3D ({ viaggio, tre: true }): lì di base sceglie l'app, finché la persona non tocca qualcosa.
// Spento vuol dire fuori dal video e dal conto. Troppo corto per lo slider vuol dire che non si vede, ma i chilometri contano.
import { dico, tx, LOC } from './lingua.js';
import { leggiLS, scriviLS, dataLunga, periodo } from './base.js';
import { h, metti, bottone, apriFoglio, chiudiFoglio } from './fogli.js';
import { icona } from './icone.js';
import { MEZZI } from './mosse.js';
import { TIPI } from './tipi.js';
import { tipoGiro, titolo, giriDi } from './giri.js';
import { conto, chiaveGiro, quotidiani } from './conti.js';
import { quanti } from './passi.js';
import { viaggioDi } from './dati.js';

const LS = 'gev.montaggio', chiaveDi = (q) => (q.tre ? `3d:${q.viaggio}` : q.anno ? `a:${q.anno}` : q.viaggio ? `v:${q.viaggio}` : q.giro ? chiaveGiro(q.giro) : '');
const PASSI_KM = [0, 2, 5, 10, 15, 20, 30, 50, 75, 100, 150, 200, 300, 500];
// La scelta fatta per quel film: { via: Set di chiavi spente, km: da quanti in su, piedi: le camminate, casa: anche i km di tutti i giorni, giornate: si vedono anche le giornate fuori, che non stanno fra i viaggi }. Resta su questo dispositivo
export function sceltaDi(quale) {
  const s = (leggiLS(LS, null) || {})[chiaveDi(quale)] || {}; return { via: new Set(Array.isArray(s.via) ? s.via : []), km: s.km ?? (quale.anno ? 15 : leggiLS('gev.film-km', 10)), piedi: s.piedi ?? leggiLS('gev.film-piedi', true), casa: !!s.casa, giornate: !!s.giornate, ...(quale.tre ? { auto: s.auto ?? true, si: new Set(s.si || []), no: new Set(s.no || []), km: s.km ?? 0, piedi: s.piedi ?? true } : {}) };
}
// Nel 3D: si vede quello che la persona ha acceso; per il resto decidono i chilometri
export const siVede = (q, s) => { const m = q.m || q.t.m, km = q.km ?? q.t.km; return !s.via.has(q.ch) && (s.si.has(q.ch) || (!s.no.has(q.ch) && (m === 'piedi' ? s.piedi : km >= s.km))); };
export function salvaScelta(quale, s) { const t = leggiLS(LS, null) || {}; t[chiaveDi(quale)] = { via: [...s.via].slice(0, 400), km: s.km, piedi: s.piedi, casa: s.casa, giornate: s.giornate, ...(quale.tre ? { auto: s.auto, si: [...s.si].slice(0, 400), no: [...s.no].slice(0, 400) } : {}) }; if (!quale.anno && !quale.tre) { scriviLS('gev.film-km', s.km); scriviLS('gev.film-piedi', s.piedi); } scriviLS(LS, t); }
export const firmaScelta = (quale) => { const s = sceltaDi(quale); return JSON.stringify([[...s.via].sort(), s.km, s.piedi, s.casa, s.giornate]); };
const kmDetto = (v) => `${v < 10 ? v.toLocaleString(LOC, { maximumFractionDigits: 1 }) : quanti(v)} km`;

export function apriMontaggio(quale, fatto = () => {}, primaVolta = false) {
  const s = sceltaDi(quale), tre = !!quale.tre; let tratte = null, casa = null, dura = null;
  if (tre) import('./viaggio3d.js').then(async (m) => { tratte = await m.voci3D(viaggioDi(quale.viaggio)); dura = m.durata3D; if (!f0.chiuso) f0.ridisegna(); }).catch(() => { tratte = []; f0.ridisegna(); }); else if (!quale.anno) import('./film.js').then((m) => m.raccogli(quale)).then((r) => { tratte = r.tutte.filter((q) => q.ch && q.punti); if (!f0.chiuso) f0.ridisegna(); }).catch(() => { tratte = []; f0.ridisegna(); }); else quotidiani(quale.anno).then((r) => { casa = r; if (!f0.chiuso && r.km >= 50) f0.ridisegna(); }).catch(() => {});
  const f0 = apriFoglio({ nome: 'montaggio', classe: 'alto', titolo: tre ? 'Cosa mettere nel 3D' : 'Cosa mettere nel film', vivo: false, corpo: (c, f) => {
    const giri = quale.anno ? giriDi(quale.anno) : null, voci = giri ? giri.map((g) => ({ ch: chiaveGiro(g), km: g.km, g })) : (tratte || []).map((q) => ({ ch: q.ch, km: q.km, q })); const acceso = (v) => (tre ? (s.auto ? v.q.app : siVede(v.q, s)) : !s.via.has(v.ch)), mano = () => { if (!tre || !s.auto) return; const ora = new Set(voci.filter(acceso).map((v) => v.ch)); s.auto = false; s.km = 0; s.piedi = true; s.via.clear(); s.si.clear(); s.no = new Set(voci.filter((v) => !ora.has(v.ch)).map((v) => v.ch)); }; // da qui in poi decide la persona: si parte da quello che si vedeva
    const cambia = (ch, si) => { mano(); if (tre) { s.no.delete(ch); s.si.delete(ch); if (si) s.si.add(ch); } if (si) s.via.delete(ch); else s.via.add(ch); aggiorna(); };
    const perCh = new Map(voci.map((v) => [v.ch, v])), app1 = tre ? h('input', { type: 'checkbox', checked: s.auto, onchange: (e) => { if (e.target.checked) { s.auto = true; s.via.clear(); s.si.clear(); s.no.clear(); } else mano(); aggiorna(); } }) : null, piedi1 = quale.anno ? null : h('input', { type: 'checkbox', checked: s.piedi, onchange: (e) => { const v1 = e.target.checked; mano(); if (tre) voci.filter((v) => v.q.m === 'piedi').forEach((v) => { s.no.delete(v.ch); s.si.delete(v.ch); s.via.delete(v.ch); }); s.piedi = v1; aggiorna(); } });
    const somma = h('div.somma-film', { 'aria-live': 'polite' }), max = Math.max(0, ...(giri ? [500] : voci.filter((v) => v.q.m !== 'piedi').map((v) => v.km))), gradini = PASSI_KM.filter((x, i) => !i || x <= max), dice = h('b'), riga = h('input', { type: 'range', min: 0, max: Math.max(1, gradini.length - 1), step: 1, value: gradini.reduce((m, x, k) => (x <= s.km ? k : m), 0), 'aria-label': 'Da quanti chilometri si vedono', oninput: () => { mano(); if (tre) { s.no.clear(); s.si.clear(); } s.km = gradini[+riga.value] ?? 0; aggiorna(); } });
    const fai = bottone('.primario', 'video', tre ? 'Fai questo 3D' : primaVolta ? 'Guarda il film' : 'Fai questo film', () => { salvaScelta(quale, s); chiudiFoglio(f); fatto(); });
    function aggiorna() {
      const si = voci.filter(acceso), detto = tre && s.auto ? dico('Sceglie l\'app') : s.km ? tx`Da ${s.km} km in su` : dico('Tutti, anche i più corti'); dice.textContent = detto; riga.setAttribute('aria-valuetext', detto); fai.disabled = !si.length;
      if (tre) { if (app1) app1.checked = s.auto; if (piedi1) piedi1.checked = s.piedi; const l = si.map((v) => v.q), sec = dura ? dura(l) : 0; metti((somma.replaceChildren(), somma), [h('b', tratte ? (l.length ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : '0:00') : '…'), h('span', tratte ? tx`circa, ${si.length} pezzi su ${voci.length}` : 'Metto in fila le tratte…')]); }
      else if (giri) { const q = conto(quale.anno, { via: s.via }); metti((somma.replaceChildren(), somma), [h('b', `${quanti(q.km + (s.casa && casa ? casa.km : 0))} km`), h('span', tx`${si.filter((v) => s.giornate || !viaggi || v.g.v).length} da vedere, ${kmDetto(q.piedi)} a piedi`)]); }
      else metti((somma.replaceChildren(), somma), [h('b', tratte ? kmDetto(si.reduce((a, v) => a + v.km, 0)) : '…'), h('span', tratte ? tx`${si.length} tratte su ${voci.length}` : 'Metto in fila le tratte…')]);
      f.corpoEl.querySelectorAll('[data-giornata]').forEach((e) => { e.hidden = !s.giornate; }); f.corpoEl.querySelectorAll('.gruppo-mese').forEach((e) => { e.hidden = ![...e.querySelectorAll('[data-ch]')].some((x) => !x.hidden); }); f.corpoEl.querySelectorAll('[data-ch]').forEach((e) => { const on = tre ? perCh.has(e.dataset.ch) && acceso(perCh.get(e.dataset.ch)) : !s.via.has(e.dataset.ch); e.querySelector('input').checked = on; e.classList.toggle('spento', !on); });
    }
    const viaggi = !!giri && giri.some((g) => g.v) && giri.some((g) => !g.v), voce = (v, ico, t, sotto) => h('label.voce.scelta-film', { 'data-ch': v.ch, ...(giri && !v.g.v && viaggi ? { 'data-giornata': '1' } : {}) }, h('span.segno', icona(ico)), h('span.testi', h('b', t), h('small', sotto)), h('input', { type: 'checkbox', checked: acceso(v), onchange: (e) => cambia(v.ch, e.target.checked) }));
    const fuori = giri ? giri.filter((g) => !g.v) : [], mete = [...new Set(fuori.flatMap((g) => g.c.filter((x) => !x.casa).map((x) => x.nome)))];
    const solo = (t, tieni) => h('button.etichetta', { type: 'button', onclick: () => { mano(); if (tre) { s.no.clear(); s.si = new Set(voci.filter(tieni).map((v) => v.ch)); } s.via = new Set(voci.filter((v) => !tieni(v)).map((v) => v.ch)); aggiorna(); } }, t), gruppi = [], per = (k, v, r) => { const u = gruppi[gruppi.length - 1]; if (u && u.k === k) u.l.push(r); else gruppi.push({ k, l: [r] }); };
    if (giri) giri.forEach((g, i) => per(new Date(g.dal.slice(0, 7) + '-15T12:00:00').toLocaleDateString(LOC, { month: 'long' }), g, voce(voci[i], (TIPI[tipoGiro(g)] || [0, 0, 'percorso'])[2], titolo(g), [periodo(g.dal, g.al), kmDetto(g.km)].join(', '))));
    else voci.forEach((v) => { const a = v.q.da && v.q.da.n, b = v.q.a && v.q.a.n; per(v.q.g ? dataLunga(v.q.g) : dico('Senza data'), v, voce(v, v.q.m === 'altro' ? 'altro_mezzo' : v.q.m, a && b && a !== b ? `${a} – ${b}` : a || b ? tx`In giro a ${a || b}` : dico('Spostamenti in zona'), [dico(MEZZI[v.q.m]), kmDetto(v.km)].join(', '))); });
    const lavoro = giri && giri.some((g) => tipoGiro(g) === 'lavoro');
    metti(c, [somma, tre ? h('section.sezione', h('label.interruttore', h('span', 'Fai scegliere all\'app', h('small.piccolo-testo', { style: 'display:block' }, 'I pezzi migliori, in un minuto e mezzo circa')), app1)) : null, h('section.sezione.quali-km', h('h3', 'Quali si vedono'), dice, riga, h('p.piccolo-testo', 'Quelli più corti non si vedono nel video, ma i chilometri contano lo stesso.'),
      viaggi ? h('label.interruttore', h('span', 'Mostra anche le giornate fuori', h('small.piccolo-testo', { style: 'display:block' }, tx`${mete.slice(0, 2).join(', ')}${mete.length > 2 ? tx` e altri ${mete.length - 2} posti` : ''}: ci sei stato in giornata, quindi non sono fra i viaggi`)), h('input', { type: 'checkbox', checked: s.giornate, onchange: (e) => { s.giornate = e.target.checked; aggiorna(); } })) : null,
      quale.anno ? (casa && casa.km >= 50 ? h('label.interruttore', h('span', 'Conta anche casa e lavoro', h('small.piccolo-testo', { style: 'display:block' }, tx`${quanti(casa.km)} km di tutti i giorni, solo nel totale`)), h('input', { type: 'checkbox', checked: s.casa, onchange: (e) => { s.casa = e.target.checked; aggiorna(); } })) : null) : h('label.interruttore', h('span', 'Mostra le camminate'), piedi1)),
    h('section.sezione', h('h3', giri ? 'Gli spostamenti dell\'anno' : 'Le tratte', h('small', voci.length ? String(voci.length) : '')), h('p.piccolo-testo', 'Spegni quello che non vuoi: sparisce dal video e dal conto.'),
      voci.length > 1 ? h('div.etichette', solo('Tutti', () => true), lavoro ? solo('Senza lavoro', (v) => tipoGiro(v.g) !== 'lavoro') : null, giri ? null : solo('Senza auto', (v) => v.q.m !== 'auto'), solo('Spegni tutto', () => false)) : null,
      gruppi.map((g) => h('div.gruppo-mese', h('h4.gruppo-film', g.k), h('div.lista', g.l)))), h('div.fai-questo', fai)]); aggiorna();
  } });
  return f0;
}
