// Salute: la giornata in una schermata fitta, e ogni numero che si apre su settimana, mese e anno, con la propria media e chi l'ha detto.
// Solo misure e confronti con se stessi: niente diagnosi.
import { dico, tx, LOC } from './lingua.js';
import { oggi, ascolta, limita } from './base.js';
import { h, metti, apriFoglio } from './fogli.js';
import { icona } from './icone.js';
import { VITALI, valore, discordi, solita, giornoSalute, caricaSalute, prendiSalute } from './salute.js';

const piu = (g, n) => new Date(Date.parse(g + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10), nome = (g, f) => new Date(g + 'T12:00:00').toLocaleDateString(LOC, f), ora = (m) => `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, '0')}`;
const ore = (m) => (m < 60 ? `${Math.round(m)} min` : `${Math.floor(Math.round(m) / 60)} h ${Math.round(m) % 60} min`), scritto = (k, v) => (v == null ? '–' : VITALI[k].ore ? ore(v) : v.toLocaleString(LOC, { maximumFractionDigits: VITALI[k].cifre || 0, useGrouping: 'always' })), conU = (k, v) => scritto(k, v) + (v != null && VITALI[k].u ? ` ${VITALI[k].u}` : '');
const ORDINE = ['so', 'br', 'hv', 'bb', 'st', 'ps', 'in', 'ca', 'ox', 're', 'bx', 'vo'];
const grezzo = (sel, svg) => { const e = h(sel, { 'aria-hidden': 'true' }); e.innerHTML = svg; return e; }; // solo numeri nostri, mai testo di altri
// La lineetta degli ultimi 14 giorni
function scia(k, g) { const l = Array.from({ length: 14 }, (_, i) => valore(k, piu(g, i - 13))), v = l.filter((x) => x != null); if (v.length < 3) return null; const a = Math.min(...v), b = Math.max(...v), y = (x) => 22 - ((x - a) / Math.max(1e-9, b - a)) * 18; let d = '', giu = true; l.forEach((x, i) => { if (x == null) { giu = true; return; } d += `${giu ? 'M' : 'L'}${(i / 13) * 96 + 2} ${y(x).toFixed(1)}`; giu = false; }); const u = l[13]; return grezzo('div.scia', `<svg viewBox="0 0 100 26" preserveAspectRatio="none"><path d="${d}"/></svg>${u != null ? `<i style="left:98%;top:${(y(u) / 26) * 100}%"></i>` : ''}`); }
// Rispetto alla propria media: si dice solo se esce dal solito
function rispetto(k, g) { const v = valore(k, g), s = solita(k, g); if (v == null || !s) return ''; const d = v - s.m, soglia = Math.max(s.sd, s.m * 0.03); if (Math.abs(d) < soglia) return dico('come al solito'); return d > 0 ? tx`più del solito, ${scritto(k, s.m)}` : tx`meno del solito, ${scritto(k, s.m)}`; }
const FASI = [[2, 'Profondo', '#5d7fd6'], [3, 'Leggero', '#8fb0ea'], [4, 'REM', '#c39be0'], [5, 'Sveglio', '#e9a08a']];
function notte(g) {
  const d = giornoSalute(g), s = d && ((d.G && d.G.so) || (d.S && d.S.so)); if (!s) return null; const tot = s[2] + s[3] + s[4] + s[5], pu = valore('pu', g);
  return h('button.notte', { type: 'button', onclick: () => apriNumero('so', g) }, h('div.testa-notte', icona('luna', 20), h('b', ore(s[1])), h('span', `${ora(s[0])} – ${ora(s[6])}`), pu ? h('em', tx`punteggio ${pu}`) : null), tot > s[5] ? h('div.fasi', FASI.map(([i, , col]) => (s[i] ? h('i', { style: `flex:${s[i]};background:${col}` }) : null))) : null, tot > s[5] ? h('div.legenda', FASI.map(([i, n, col]) => (s[i] ? h('span', h('i', { style: `background:${col}` }), n, ' ', h('b', ore(s[i]))) : null))) : null);
}
export function apriCorpo({ giorno = '' } = {}) {
  let g = giorno || oggi(), lascia = null; const f0 = apriFoglio({ nome: 'corpo', titolo: 'Salute', vivo: false, alChiudere: () => { if (lascia) lascia(); }, corpo: (c, f) => {
    if (!lascia) lascia = ascolta('salute', () => { if (!f.chiuso) f.ridisegna(); }); const vai = (d) => { g = d > oggi() ? oggi() : d; f.ridisegna(); }, campo = h('input', { type: 'date', max: oggi(), value: g, tabindex: -1, 'aria-hidden': 'true', onchange: (e) => { if (e.target.value) vai(e.target.value); } });
    const naviga = h('div.naviga', h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Prima', onclick: () => vai(piu(g, -1)) }, icona('indietro', 20)), h('button.quando', { type: 'button', onclick: () => { try { campo.showPicker(); } catch (e) { campo.click(); } } }, h('span', g === oggi() ? dico('Oggi') : g === piu(oggi(), -1) ? dico('Ieri') : nome(g, { weekday: 'short', day: 'numeric', month: 'long' })), icona('calendario', 18), campo), h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Dopo', disabled: g >= oggi(), onclick: () => vai(piu(g, 1)) }, icona('avanti', 20)));
    const ks = ORDINE.filter((k) => k !== 'so' && (valore(k, g) != null || Array.from({ length: 14 }, (_, i) => valore(k, piu(g, -i))).some((v) => v != null))), n = notte(g);
    if (!ks.length && !n) { metti(c, [naviga, h('p.testo', { style: 'margin-top:18px' }, 'Per questo giorno non ho misure.'), h('div.righe-bottoni', h('button.primario', { type: 'button', onclick: () => import('./fonti.js').then((m) => m.apriFonti()) }, 'Collega orologio e app'))]); return; }
    const d = giornoSalute(g) || {}, hb = d.G && d.G.hb;
    metti(c, [naviga, n || h('p.piccolo-testo', { style: 'margin-top:14px' }, 'Nessuna notte registrata.'),
      h('div.numeri', ks.map((k) => { const V = VITALI[k], v = valore(k, g), dis = discordi(k, g); return h('button', { type: 'button', onclick: () => apriNumero(k, g) }, h('span.che', icona(V.ico, 17), V.n), h('b', scritto(k, v), v != null && V.u ? h('small', ` ${V.u}`) : null), h('em', k === 'bb' && d.G && d.G.bb ? tx`da ${d.G.bb[0]} a ${d.G.bb[1]}` : k === 'hv' && hb && v ? (v < hb[0] ? tx`sotto la tua fascia, ${hb[0]}–${hb[1]}` : v > hb[1] ? tx`sopra la tua fascia, ${hb[0]}–${hb[1]}` : tx`nella tua fascia, ${hb[0]}–${hb[1]}`) : v == null ? dico('oggi non c’è') : rispetto(k, g)), scia(k, g), dis ? h('span.discordi', icona('avviso', 14), tx`le fonti dicono ${scritto(k, dis[0])} e ${scritto(k, dis[1])}`) : null); })),
      h('p.piccolo-testo', { style: 'margin-top:20px' }, '«Il solito» è la tua media degli ultimi 28 giorni. Sono le misure del tuo orologio, non un parere medico.')]);
  } }); caricaSalute().then(() => { if (!f0.chiuso) f0.ridisegna(); }).catch(() => {}); prendiSalute(); return f0;
}
// ---------- Un numero solo ----------
const PER = { settimana: ['Settimana', 7], mese: ['Mese', 30], tre: ['3 mesi', 91], anno: ['Anno', 365] };
export function apriNumero(k, g0) {
  let per = 'mese', fine = g0; const V = VITALI[k];
  return apriFoglio({ nome: 'numero', titolo: V.n, vivo: false, corpo: (c, f) => {
    const n = PER[per][1], passo = per === 'anno' ? 7 : 1, giorni = Array.from({ length: n }, (_, i) => piu(fine, i - n + 1)), val = giorni.map((g) => valore(k, g)), l = []; for (let i = 0; i < n; i += passo) { const v = val.slice(i, i + passo).filter((x) => x != null); l.push({ g: giorni[i], v: v.length ? v.reduce((s, x) => s + x, 0) / v.length : null }); }
    const buoni = val.filter((v) => v != null), med = buoni.length ? buoni.reduce((s, v) => s + v, 0) / buoni.length : null, prima = Array.from({ length: n }, (_, i) => valore(k, piu(fine, -n - i))).filter((v) => v != null), medP = prima.length >= Math.max(3, n * 0.2) ? prima.reduce((s, v) => s + v, 0) / prima.length : null;
    const dis = giorni.slice().reverse().map((g) => [g, discordi(k, g)]).filter((q) => q[1]).slice(0, 5), d = giornoSalute(g0) || {}, chi = [['Garmin', V.di(d.G)], [dico('App del telefono'), V.di(d.S)]].filter((q) => q[1] != null);
    metti(c, [h('div.periodi.quattro', { role: 'tablist' }, Object.entries(PER).map(([p, [t]]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(p === per), onclick: () => { per = p; f.ridisegna(); } }, t))),
      h('div.naviga', h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Prima', onclick: () => { fine = piu(fine, -n); f.ridisegna(); } }, icona('indietro', 20)), h('span.quando', `${nome(giorni[0], { day: 'numeric', month: 'short' })} – ${nome(fine, { day: 'numeric', month: 'short', year: 'numeric' })}`), h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Dopo', disabled: fine >= oggi(), onclick: () => { fine = piu(fine, n) > oggi() ? oggi() : piu(fine, n); f.ridisegna(); } }, icona('avanti', 20))),
      buoni.length ? grafico(k, l, med) : h('p.vuoto', 'Nessuna misura in questo periodo.'),
      buoni.length ? h('dl.fatti', [['Media', conU(k, med)], [k === 'br' ? 'Il più basso' : 'Il più alto', conU(k, k === 'br' ? Math.min(...buoni) : Math.max(...buoni))], ['Giorni con dati', `${buoni.length} / ${n}`], medP != null ? ['Rispetto al periodo prima', `${med >= medP ? '+' : '−'}${scritto(k, Math.abs(med - medP))}`] : null].filter(Boolean).map(([t, b]) => h('div', h('dt', t), h('dd', b)))) : null,
      chi.length ? h('section.sezione', h('h3', tx`Chi lo dice, ${nome(g0, { day: 'numeric', month: 'long' })}`), h('dl.dove-fonti', chi.map(([t, v]) => h('div', h('dt', t), h('dd', conU(k, v)))))) : null,
      dis.length ? h('section.sezione', h('h3', 'Quando non sono d’accordo'), h('dl.dove-fonti', dis.map(([g, q]) => h('div', h('dt', nome(g, { weekday: 'short', day: 'numeric', month: 'short' })), h('dd', tx`Garmin ${scritto(k, q[0])}, le altre app ${scritto(k, q[1])}`))))) : null]);
  } });
}
function grafico(k, l, med) {
  const v = l.map((q) => q.v).filter((x) => x != null), somma = VITALI[k].somma || k === 'so', b = Math.max(...v), a = somma ? 0 : Math.min(...v), agio = somma ? b * 0.06 : Math.max(1, (b - a) * 0.18), lo = somma ? 0 : a - agio, hi = b + agio, W = 640, H = 220, x = (i) => 6 + ((i + 0.5) / l.length) * (W - 12), y = (z) => H - 6 - ((z - lo) / (hi - lo)) * (H - 12); let s = `<line class="media" x1="0" x2="${W}" y1="${y(med)}" y2="${y(med)}"/>`;
  if (somma) { const w = Math.max(2, ((W - 12) / l.length) * 0.68); l.forEach((q, i) => { if (q.v != null) s += `<rect x="${x(i) - w / 2}" y="${y(q.v)}" width="${w}" height="${Math.max(1, H - 6 - y(q.v))}" rx="${Math.min(4, w / 2)}"/>`; }); } else { let d = '', nuovo = true; l.forEach((q, i) => { if (q.v == null) { nuovo = true; return; } d += `${nuovo ? 'M' : 'L'}${x(i).toFixed(1)} ${y(q.v).toFixed(1)}`; nuovo = false; }); s += `<path d="${d}"/>`; if (l.length <= 31) l.forEach((q, i) => { if (q.v != null) s += `<path class="p" d="M${x(i).toFixed(1)} ${y(q.v).toFixed(1)}h.01"/>`; }); }
  const el = h('div.grafico-numero', { role: 'img', 'aria-label': tx`${dico(VITALI[k].n)}: media ${conU(k, med)}` }), et = h('div.etichetta', { hidden: true }), tela = grezzo('div', `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${s}</svg>`); el.append(tela, h('span.alto', scritto(k, b)), h('span.basso', scritto(k, somma ? 0 : a)), et);
  const tocca = (e) => { const r = el.getBoundingClientRect(), i = limita(Math.floor(((e.clientX - r.left) / r.width) * l.length), 0, l.length - 1), q = l[i]; if (q.v == null) { et.hidden = true; return; } et.hidden = false; et.textContent = `${nome(q.g, { day: 'numeric', month: 'short' })}: ${conU(k, q.v)}`; et.style.left = `${limita((x(i) / W) * 100, 16, 84)}%`; }; el.addEventListener('pointerdown', tocca); el.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'mouse') tocca(e); }); return el;
}
