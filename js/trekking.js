// I trekking: quali sono, tutti insieme in Viaggi, e la scelta della persona, che vince sempre su quella dell'app.
import { dico, tx, LOC } from './lingua.js';
import { plurale, dataLunga } from './base.js';
import { h, metti, bottone, apriFoglio, avviso } from './fogli.js';
import { icona } from './icone.js';
import { dati, cambia, cambiaAnnullabile } from './dati.js';
import { distanzaKm, paeseDi } from './geo.js';
import { caricaLuoghi, luogo } from './luoghi.js';
import { quanti } from './passi.js';

const uno = (v) => (v < 100 ? v.toLocaleString(LOC, { maximumFractionDigits: 1 }) : quanti(v)), dura = (min) => { const o = Math.floor(min / 60), m = Math.round(min % 60); return o ? (m ? `${o} h ${m} min` : `${o} h`) : `${Math.max(1, m)} min`; };
const giorno = (g) => new Date(g + 'T12:00:00').toLocaleDateString(LOC, { weekday: 'short', day: 'numeric', month: 'long' });
// Il nome dell'uscita senza il nome dell'attività che ci mettono certe app: «Lecco Escursionismo» → «Lecco»
const pulito = (n) => String(n || '').replace(/\s+(escursionismo|camminata|trekking|passeggiata|hiking|hike|walking|walk)$/i, '').trim();
const attacca = (a, b) => Math.min(a.o + a.min, b.o + b.min) - Math.max(a.o, b.o); // minuti in comune

// Le uscite segnate come trekking, una voce per giornata: la pausa pranzo non ne fa due, e lo stesso giro registrato da due app conta una volta sola
export function treks() {
  const o = []; dati.uscite.filter((u) => u.t === 'trekking' && !u.x).sort((a, b) => a.g.localeCompare(b.g) || a.o - b.o).forEach((u) => { const p = o[o.length - 1], q = p && p.l[p.l.length - 1]; if (p && p.g === u.g && u.o - p.fine < 300 && (q.lat == null || u.lat == null || distanzaKm([q.lon, q.lat], [u.lon, u.lat]) < 15)) { p.l.push(u); p.fine = Math.max(p.fine, u.o + u.min); } else o.push({ g: u.g, o: u.o, fine: u.o + u.min, l: [u] }); });
  return o.map((p) => { const veri = []; p.l.slice().sort((a, b) => b.km - a.km).forEach((u) => { if (!veri.some((z) => attacca(z, u) > Math.min(z.min, u.min) * 0.5)) veri.push(u); }); const s = (k) => veri.reduce((a, u) => a + (u[k] || 0), 0), n = p.l.map((u) => pulito(u.n)).filter(Boolean)[0] || '';
    return { ...veri[0], id: `trek-${p.g}-${p.o}`, g: p.g, o: p.o, min: Math.max(1, p.fine - p.o), dur: s('min'), km: Math.round(s('km') * 10) / 10, su: s('su'), n, t: 'trekking', l: p.l }; }).reverse();
}
// Una camminata che sale così è un trekking, anche se nessuno l'ha detto. In centro a una città ripida no
const sale = (u) => u.t === 'camminata' && !u.c && !u.x && u.su != null && (u.su >= 300 || (u.su >= 140 && u.su / Math.max(u.km, 0.5) >= 40));
const inCentro = (u) => { if (u.lat == null) return false; const p = [u.lon, u.lat], c = luogo(p, paeseDi(p[0], p[1], 15)); return !!c && c.ab > 3e4 && distanzaKm([c.lon, c.lat], p) < 3; };
export async function riconosci() {
  const l = dati.uscite.filter(sale); if (!l.length) return 0; await caricaLuoghi(); const nuovi = l.filter((u) => u.su >= 300 || !inCentro(u)); if (nuovi.length) cambia({ t: 'uscite', l: nuovi.map((u) => ({ ...u, t: 'trekking' })) }); return nuovi.length;
}
// Le uscite che coprono un pezzo a piedi di quel giorno
export const usciteDelPezzo = (g, t) => dati.uscite.filter((u) => u.g === g && !u.x && u.t !== 'bici' && attacca(u, t) > Math.min(t.min, u.min) * 0.5);
export const eTrek = (g, t) => t.m === 'piedi' && dati.uscite.some((u) => u.t === 'trekking' && u.g === g && !u.x && attacca(u, t) > t.min * 0.5);
// L'interruttore dentro una camminata. extra: { su, n } se qui si sa di più. dopo: quando cambia
export function interruttoreTrek(g, t, extra, dopo) {
  const l = usciteDelPezzo(g, t), acceso = l.some((u) => u.t === 'trekking');
  return h('label.interruttore.e-trek', h('span', h('b', icona('vetta', 20), dico('È un trekking')), h('small.piccolo-testo', { style: 'display:block' }, acceso ? 'Lo trovi in Viaggi, Trekking' : 'Accendilo e lo trovi in Viaggi, Trekking')), h('input', { type: 'checkbox', checked: acceso, onchange: (e) => {
    const si = e.target.checked, p = t.punti && t.punti[0], ops = l.length ? l.map((u) => ({ t: 'uscita', id: u.id, u: { t: si ? 'trekking' : 'camminata' } })) : [{ t: 'uscite', l: [{ id: `u-${g}-${Math.round(t.o)}`, g, o: Math.round(t.o), min: Math.round(t.min), km: t.km, t: si ? 'trekking' : 'camminata', n: extra.n || '', ...(p ? { lon: p[0], lat: p[1] } : {}), ...(extra.su ? { su: extra.su } : {}), c: 1 }] }];
    cambia({ t: 'insieme', ops }); avviso(si ? 'Segnato fra i trekking' : 'Tolto dai trekking'); if (dopo) dopo(si);
  } }));
}

const apri = (u, fatto) => import('./tratta.js').then((m) => m.apriTratta(u.g, { uscita: u }, { fatto }));
const riga = (u, segno, fatto) => h('button.voce', { type: 'button', onclick: () => apri(u, fatto) }, segno(u), h('span.testi', h('b', u.n || dico('Trekking')), h('small', [giorno(u.g), `${uno(u.km)} km`, u.su ? tx`${quanti(u.su)} m di salita` : '', dura(u.dur || u.min)].filter(Boolean).join(', '))), icona('avanti', 18));
// La sezione Trekking di Viaggi
export function sezioneTrek(c, f) {
  const l = treks(), a = import('./attivita.js'), box = h('div'), camm = dati.uscite.some((u) => !u.x && (u.t === 'camminata' || u.t === 'trekking')), scegli = () => bottone(l.length ? '.secondario' : '.primario', 'matita', 'Scegli tu quali sono', () => apriScelta(() => { if (!f.chiuso) f.ridisegna(); }));
  if (!f.visti) { f.visti = true; riconosci().then((n) => { if (n && !f.chiuso) f.ridisegna(); }).catch(() => {}); }
  if (!l.length) { metti(c, [h('div.invito', icona('vetta', 40), h('h3', 'Ancora nessun trekking'), h('p', camm ? 'Li riconosco dalla salita. Se ne manca uno, dimmelo tu.' : 'Arrivano dal telefono, dall\'orologio o dal file di Google: li riconosco dalla salita.'), camm ? scegli() : null)]); return; }
  const km = l.reduce((s, u) => s + u.km, 0), su = l.reduce((s, u) => s + (u.su || 0), 0), alto = l.filter((u) => u.su).sort((x, y) => y.su - x.su)[0], lungo = l.slice().sort((x, y) => y.km - x.km)[0], rif = () => { if (!f.chiuso) f.ridisegna(); };
  metti(c, [h('div.misure.ferme', { style: 'margin-top:14px' }, h('div', icona('vetta', 20), h('b', String(l.length)), h('span', 'Trekking')), h('div', icona('percorso', 20), h('b', `${uno(km)} km`), h('span', 'In tutto')), su ? h('div', icona('salita', 20), h('b', `${quanti(su)} m`), h('span', 'Dislivello')) : null),
    l.length > 2 ? h('dl.fatti', [alto ? ['Quello con più salita', `${quanti(alto.su)} m`, alto] : null, ['Il più lungo', `${uno(lungo.km)} km`, lungo]].filter(Boolean).map(([t, b, u]) => h('div', h('dt', t), h('dd', b, h('button.testuale', { type: 'button', onclick: () => apri(u, rif) }, [u.n, dataLunga(u.g)].filter(Boolean).join(', ')))))) : null, h('div.righe-bottoni', scegli()), box]);
  a.then((m) => { if (!box.isConnected) return; [...new Set(l.map((u) => u.g.slice(0, 4)))].forEach((y) => { const q = l.filter((u) => u.g.startsWith(y)); box.append(h('h3.anno', y, h('small', `${q.length}, ${uno(q.reduce((s, u) => s + u.km, 0))} km`)), h('div.lista', q.map((u) => riga(u, m.segnoUscita, rif)))); }); });
}
// Tutte le camminate, una accanto all'altra: si spuntano quelle che erano trekking
export function apriScelta(fatto) {
  let come = 'salita', quante = 50; const ordini = { salita: 'Più salita', recenti: 'Più recenti', lunghe: 'Più lunghe' };
  apriFoglio({ nome: 'scelta-trek', classe: 'alto', titolo: 'Quali erano trekking?', vivo: false, corpo: (c, f) => {
    const l = dati.uscite.filter((u) => !u.x && (u.t === 'camminata' || u.t === 'trekking')).sort((a, b) => (come === 'salita' ? (b.su || 0) - (a.su || 0) : come === 'lunghe' ? b.km - a.km : 0) || b.g.localeCompare(a.g) || b.o - a.o), box = h('div.lista'), n = h('p.piccolo-testo', { role: 'status', style: 'margin-top:12px' }), conta = () => { n.textContent = plurale(l.filter((u) => (dati.uscite.find((z) => z.id === u.id) || u).t === 'trekking').length, 'segnata come trekking', 'segnate come trekking'); }; conta();
    metti(c, [h('p.testo', 'Spunta quelle che erano trekking. Tocca il disegno per rivedere la strada.'), h('div.etichette', { role: 'group', 'aria-label': 'In che ordine' }, Object.entries(ordini).map(([k, t]) => h('button.etichetta', { type: 'button', 'aria-pressed': String(k === come), onclick: () => { come = k; f.ridisegna(); } }, t))), n, box, l.length > quante ? bottone('.secondario', 'piu', tx`Mostrale tutte, ${l.length}`, () => { quante = 1e4; f.ridisegna(); }) : null]);
    import('./attivita.js').then((m) => { if (!box.isConnected) return; box.append(...l.slice(0, quante).map((u) => { const s = m.segnoUscita(u); return h('label.voce.scelta-film', h('button.guarda-strada', { type: 'button', 'aria-label': 'Rivedi la strada', onclick: (e) => { e.preventDefault(); apri(u); } }, s), h('span.testi', h('b', pulito(u.n) || dico('Camminata')), h('small', [new Date(u.g + 'T12:00:00').toLocaleDateString(LOC, { day: 'numeric', month: 'short', year: 'numeric' }), `${uno(u.km)} km`, u.su ? tx`${quanti(u.su)} m di salita` : ''].filter(Boolean).join(', '))), h('input', { type: 'checkbox', checked: u.t === 'trekking', onchange: (e) => { cambia({ t: 'uscita', id: u.id, u: { t: e.target.checked ? 'trekking' : 'camminata' } }); conta(); if (fatto) fatto(); } })); })); });
  } });
}
