// Ricordi: numeri, traguardi, «un anno fa», riepilogo dell'anno.
import { LOC, dico, tx } from './lingua.js';
import { oggi, plurale, periodo, percTesto, leggiLS, scriviLS } from './base.js';
import { h, metti, apriFoglio, avviso, linguette, riga } from './fogli.js';
import { icona } from './icone.js';
import { dati, statistiche, personaDi, paesiDelViaggio, dateViaggio, visto, volteDi, regioniGrattate, aspettoPaese } from './dati.js';
import { info, CONTINENTI, distanzaKm, PAESI, corpoPaese } from './geo.js';
import { METALLI, PLATINO, css } from './metalli.js';
import { LUOGHI } from './leggende.js';
import { apriViaggio, apriPersona, invitoFilm, faccia, puntoCasa, durataViaggio, righeMezzi, mandaMappa } from './viaggi.js';
import { schedaPosto, apriPaese, apriLegenda } from './schede.js';
import { haPassi, passi as tuttiPassi, sezionePassi, quanti } from './passi.js';
import { apriGiri } from './giri.js';
import { conto, quotidiani } from './conti.js';
import { tipoViaggio } from './tipi.js';

const fatto = (v) => { const d = dateViaggio(v); return !d.dal || d.dal <= oggi(); };
// Numeri su tutti i viaggi, o su quelli di un anno
export function numeri(anno = '', via = null) {
  const vs = dati.viaggi.filter((v) => fatto(v) && (!anno || (dateViaggio(v).dal || dateViaggio(v).al || '').startsWith(anno)));
  const { giri, mosse, km, piedi, sui } = conto(anno, { via }), giorni = new Set(), con = new Map(), casa = puntoCasa();
  vs.forEach((v) => {
    v.con.forEach((id) => con.set(id, (con.get(id) || 0) + 1)); if (tipoViaggio(v) === 'casa') return; // tornare a casa dei suoi non è essere in viaggio
    const d = dateViaggio(v), n = Math.min(400, durataViaggio(v)); for (let i = 0; i < n; i++) { const g = new Date(d.dal + 'T12:00:00'); g.setDate(g.getDate() + i); if (g <= new Date()) giorni.add(g.toISOString().slice(0, 10)); }
  });
  giri.forEach((q) => { if (q.v || q.base) return; for (let g = q.dal, i = 0; g <= q.al && i < 400; i++) { giorni.add(g); g = new Date(Date.parse(g + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10); } });
  const posti = dati.posti.filter((p) => (!anno || p.data.startsWith(anno)) && !(p.data > oggi()));
  const lontano = casa ? posti.map((p) => ({ p, km: distanzaKm(casa, [p.lon, p.lat]) })).sort((a, b) => b.km - a.km)[0] : null;
  const compagno = [...con].map(([id, n]) => ({ q: personaDi(id), n })).filter((x) => x.q).sort((a, b) => b.n - a.n)[0] || null;
  const paesi = anno ? [...new Set([...vs.flatMap(paesiDelViaggio), ...posti.map((p) => p.paese), ...Object.keys(dati.paesi).filter((k) => [dati.paesi[k].data, dati.paesi[k].ultima].some((d) => d && d.startsWith(anno)))])].filter((k) => k && visto(k)) : Object.keys(dati.paesi);
  const nuovi = anno ? paesi.filter((k) => dati.paesi[k].data.startsWith(anno)) : paesi;
  return { vs, giri, mosse, km: Math.round(km), piedi, sui: Math.round(sui), giorni: giorni.size, compagno, lontano, posti, paesi, nuovi, nord: posti.slice().sort((a, b) => b.lat - a.lat)[0], sud: posti.slice().sort((a, b) => a.lat - b.lat)[0] };
}
export const anniConDati = () => [...new Set([...dati.viaggi.map((v) => dateViaggio(v).dal), ...dati.posti.map((p) => p.data), ...dati.tragitti.filter((t) => !t.x).map((t) => t.g), ...Object.values(dati.paesi).flatMap((x) => [x.data, x.ultima])].filter((d) => d && d <= oggi()).map((d) => d.slice(0, 4)))].sort().reverse();

// ---------- Traguardi ----------
export function traguardi() {
  const s = statistiche(), n = numeri(), cont = new Set(Object.keys(dati.paesi).map((k) => info(k).c).filter(Boolean)), platino = Object.keys(dati.paesi).filter((k) => volteDi(k) > PLATINO).length;
  const passi = (id, segno, nome, ora, serve) => ({ id, segno, nome, ora: Math.min(ora, serve), serve, preso: ora >= serve });
  const maxCon = Math.max(0, ...dati.persone.map((q) => dati.viaggi.filter((v) => v.con.includes(q.id)).length));
  return [
    passi('p1', '1', 'Il primo paese', s.paesi, 1), passi('p5', '5', '5 paesi', s.paesi, 5), passi('p10', '10', '10 paesi', s.paesi, 10), passi('p25', '25', '25 paesi', s.paesi, 25), passi('p50', '50', '50 paesi', s.paesi, 50), passi('p100', '100', '100 paesi', s.paesi, 100),
    passi('c2', '2', 'Due continenti', cont.size, 2), passi('c4', '4', 'Quattro continenti', cont.size, 4), passi('c7', '7', 'Tutti i continenti', cont.size, 7),
    passi('italia', '🇮🇹', 'Tutte le regioni d\'Italia', regioniGrattate('380').length, 20), passi('reg50', '50', '50 regioni', s.regioni, 50),
    passi('plat', 'Pt', 'Un paese di platino', platino, 1), passi('plat5', 'Pt', 'Cinque paesi di platino', platino, 5),
    passi('v10', '10', 'Dieci viaggi', n.vs.length, 10), passi('g100', '100', '100 giorni in giro', n.giorni, 100), passi('km', '🌍', 'Un giro del mondo: 40.000 km', n.km, 40000),
    passi('amico', '♥', 'Cinque viaggi con la stessa persona', maxCon, 5), passi('eq', '0°', 'Oltre l\'equatore', n.posti.some((p) => p.lat < 0) || Object.keys(dati.paesi).some((k) => { const c = corpoPaese(k); return c && c.r[3] < 0; }) ? 1 : 0, 1),
    passi('artico', '66°', 'Oltre il circolo polare', n.posti.some((p) => p.lat > 66.56) ? 1 : 0, 1),
    ...(haPassi() ? (() => { const p = tuttiPassi(); return [passi('ps1', '1M', 'Un milione di passi', p.tot, 1e6), passi('ps5', '5M', 'Cinque milioni di passi', p.tot, 5e6), passi('psg', '20k', '20.000 passi in un giorno', p.record ? p.record.n : 0, 20000), passi('psv', '100k', '100.000 passi in un viaggio', p.viaggi.length ? p.viaggi[0].n : 0, 1e5), passi('psp', '5', 'A piedi in cinque paesi', p.paesi.length, 5)]; })() : []),
    passi('tesori', '✕', 'Dieci luoghi storici della carta antica', LUOGHI.filter((l) => n.posti.some((p) => distanzaKm([p.lon, p.lat], [l.lon, l.lat]) < 30)).length, 10),
  ];
}
// Dopo una modifica: c'è un traguardo nuovo?
export function controllaTraguardi(silenzioso = false) {
  const presi = traguardi().filter((t) => t.preso).map((t) => t.id), gia = leggiLS('gev.traguardi', null);
  scriviLS('gev.traguardi', presi);
  if (silenzioso || !gia) return;
  const nuovo = traguardi().find((t) => t.preso && !gia.includes(t.id));
  if (nuovo) setTimeout(() => avviso(tx`Traguardo: ${nuovo.nome}`, { azione: 'Vedi', fai: () => apriRicordi({ parte: 'traguardi' }), ms: 6000 }), 3200);
}

// ---------- Un anno fa ----------
export function unAnnoFa() {
  const o = oggi(), a0 = +o.slice(0, 4), g = new Date(o + 'T12:00:00');
  const vicino = (d) => { if (!d || +d.slice(0, 4) >= a0) return false; const x = new Date(`${a0}${d.slice(4)}T12:00:00`); return Math.abs(x - g) <= 3.5 * 864e5; };
  const v = dati.viaggi.map((q) => ({ v: q, d: dateViaggio(q) })).filter((q) => { if (!q.d.dal || +q.d.dal.slice(0, 4) >= a0) return false; const anno = a0 - +q.d.dal.slice(0, 4), s = `${+o.slice(0, 4) - anno}${o.slice(4)}`; return s >= q.d.dal && s <= (q.d.al || q.d.dal) || vicino(q.d.dal); }).sort((a, b) => b.d.dal.localeCompare(a.d.dal))[0];
  const anniT = (d) => { const n = a0 - +d.slice(0, 4); return n === 1 ? dico('Un anno fa') : tx`${n} anni fa`; };
  if (v) return { quando: anniT(v.d.dal), cosa: v.v.nome, apri: () => apriViaggio(v.v.id) };
  const p = dati.posti.filter((q) => vicino(q.data)).sort((a, b) => b.data.localeCompare(a.data))[0];
  return p ? { quando: anniT(p.data), cosa: p.nome, apri: () => schedaPosto(p.id) } : null;
}

const racconto = (a) => import('./riepilogo.js').then((m) => m.apriRiepilogo(a)).catch(() => avviso('Non riesco a caricare il riepilogo: controlla la connessione'));
const carica = (p, fn) => import(p).then(fn).catch(() => avviso('Non riesco a caricare questa parte: controlla la connessione'));
// Quello che si guarda e si manda: un anno per volta, i traguardi, la collezione di metalli
const PARTI = { anno: 'Anno per anno', traguardi: 'Traguardi', collezione: 'Collezione' };
export function apriRicordi({ parte = 'anno', anno: primo = null } = {}) {
  const anni0 = anniConDati(); let anno = primo ?? (anni0[0] || ''), casa = null; const giorni = (a) => { casa = null; if (a) quotidiani(a).then((r) => { if (a !== anno || f0.chiuso || r.km < 200) return; casa = r; f0.ridisegna(); }).catch(() => {}); };
  const f0 = apriFoglio({ nome: 'ricordi', classe: 'alto', titolo: 'Ricordi', parte, corpo: (c, f) => {
    const s = statistiche(), anni = anniConDati(); if (anno && !anni.includes(anno)) anno = '';
    if (!s.paesi && !s.posti) { metti(c, [h('div.invito', h('img', { src: 'marchio.svg', alt: '', width: 84, height: 84 }), h('h3', 'Ancora niente da ricordare'), h('p', 'Gratta il primo paese: qui trovi numeri, traguardi e il racconto di ogni anno.'))]); return; }
    c.append(linguette(PARTI, f.parte, (k) => { f.parte = k; f.ridisegna(); f.corpoEl.scrollTop = 0; })); ({ anno: unAnno, traguardi: iTraguardi, collezione: laCollezione })[f.parte](c, f, s, anni);
  } });
  giorni(anno); return f0;
  function unAnno(c, f, s, anni) {
    const n = numeri(anno), ieri = unAnnoFa(), aF = anno || anni[0], num = (b, t) => h('div.numero', h('b', b), h('span', t)), regs = anno ? 0 : s.regioni, paesi = anno ? n.paesi.length : s.paesi;
    if (anni.length > 1) c.append(h('div.etichette.anni', { role: 'group', 'aria-label': 'Anno' }, [...anni, ''].map((a) => h('button.etichetta', { type: 'button', 'aria-pressed': String(a === anno), onclick: () => { anno = a; giorni(a); f.ridisegna(); f.corpoEl.scrollTop = 0; } }, a || 'Sempre'))));
    if (aF) c.append(h('div.due-inviti', h('button.grande-invito', { type: 'button', onclick: () => racconto(aF) }, tx`Il racconto del ${aF}`, h('small', 'Un minuto da guardare e mandare')), (anno ? n : numeri(aF)).giri.length ? h('div.con-scelta', invitoFilm({ anno: aF }, tx`Il film del ${aF}`, 'I tuoi spostamenti dal satellite'), h('button.scegli-film', { type: 'button', onclick: () => import('./montaggio.js').then((m) => m.apriMontaggio({ anno: aF }, () => import('./film.js').then((q) => q.apriFilm({ anno: aF })), true)) }, icona('filtro', 16), 'Scegli cosa mettere')) : null));
    c.append(h('section.sezione', h('h3', anno ? tx`Il ${anno} in numeri` : 'I tuoi numeri'), h('div.numeri', num(paesi, paesi === 1 ? 'paese' : 'paesi'), num(n.vs.length, n.vs.length === 1 ? 'viaggio' : 'viaggi'), num(n.giorni.toLocaleString(LOC), n.giorni === 1 ? 'giorno in viaggio' : 'giorni in viaggio'), anno ? null : num(percTesto(s.perc), 'delle terre emerse'), anno ? null : num(regs, regs === 1 ? 'regione' : 'regioni'), n.sui >= 1 ? num(n.sui.toLocaleString(LOC), 'km sui mezzi') : null, n.piedi >= 1 ? num(quanti(n.piedi), 'km a piedi') : null,
      n.compagno ? h('button.numero.largo', { type: 'button', style: 'text-align:left', onclick: () => apriPersona(n.compagno.q.id) }, h('span', h('b', n.compagno.q.nome), tx`Con chi viaggi di più: ${plurale(n.compagno.n, 'viaggio', 'viaggi')}`), faccia(n.compagno.q)) : null,
      n.lontano && n.lontano.km > 300 ? h('button.numero.largo', { type: 'button', style: 'text-align:left', onclick: () => schedaPosto(n.lontano.p.id) }, h('span', h('b', n.lontano.p.nome), tx`Il punto più lontano da casa: ${Math.round(n.lontano.km).toLocaleString(LOC)} km`)) : null)));
    if (n.mosse.length) c.append(h('section.sezione', h('h3', 'Come ti sei mosso', h('small', `${quanti(n.km)} km`)), righeMezzi(n.mosse), casa ? h('p.piccolo-testo', { style: 'margin-top:12px' }, tx`Più ${quanti(casa.km)} km fra casa, lavoro e dintorni, che non sono viaggi.`) : null, h('div.lista', { style: 'margin-top:10px' }, riga('percorso', 'Tutti gli spostamenti', plurale(n.giri.length, 'spostamento da una città all\'altra', 'spostamenti da una città all\'altra'), () => apriGiri(anno || undefined)))));
    if (ieri && anno === anni[0]) c.append(h('div.lista', riga('cronologia', ieri.cosa, ieri.quando + dico(' eri in viaggio'), ieri.apri)));
    if (anno && n.vs.length) c.append(h('details.altro-dentro', h('summary', h('b', tx`I viaggi del ${anno}`), h('small', String(n.vs.length)), icona('giu', 18)), h('div.lista', n.vs.slice().sort((a, b) => String(dateViaggio(a).dal).localeCompare(String(dateViaggio(b).dal))).map((v) => riga(h('span', paesiDelViaggio(v).slice(0, 1).map((k) => info(k).f)), v.nome, periodo(dateViaggio(v).dal, dateViaggio(v).al), () => apriViaggio(v.id))))));
    const sp = sezionePassi(apriViaggio, anno); if (sp) c.append(h('details.altro-dentro', h('summary', h('b', 'Passi e dislivello'), icona('giu', 18)), sp));
    c.append(h('section.sezione', h('h3', 'Da stampare e condividere'), h('div.lista', riga('quadro', 'Poster', 'Stampa, quadro o cornice Frameo', () => carica('./poster.js', (m) => m.apriPoster())), riga('video', 'Video della mappa', 'Il giro dei tuoi viaggi, per la cornice', () => carica('./video.js', (m) => m.apriVideoGiro())), riga('condividi', 'Manda la mia mappa', 'Per confrontarla con quella di un amico', mandaMappa), riga('mondo', 'Modalità cornice', 'La mappa gira da sola a tutto schermo', () => { location.hash = 'cornice'; location.reload(); }))));
  }
  function iTraguardi(c) {
    const tr = traguardi().sort((a, b) => b.preso - a.preso || b.ora / b.serve - a.ora / a.serve), prossimo = tr.filter((t) => !t.preso)[0];
    if (prossimo && prossimo.serve > 1) c.append(h('section.sezione.prossimo', h('small', 'Il più vicino'), h('b', prossimo.nome), h('div.barretta', h('i', { style: `width:${(prossimo.ora / prossimo.serve) * 100}%` })), h('span.piccolo-testo', tx`${prossimo.ora.toLocaleString(LOC)} di ${prossimo.serve.toLocaleString(LOC)}`)));
    c.append(h('section.sezione', h('h3', 'Traguardi', h('small', tx`${tr.filter((t) => t.preso).length} su ${tr.length}`)), h('div.traguardi', tr.map((t) => h('div.traguardo' + (t.preso ? '.preso' : ''), h('span.medaglia' + (t.preso ? '.presa-si' : ''), { 'aria-hidden': 'true' }, t.segno), h('span', t.nome, t.preso ? null : h('small', { style: 'display:block' }, t.serve > 1 ? tx`${t.ora.toLocaleString(LOC)} di ${t.serve.toLocaleString(LOC)}` : 'Da fare')))))));
    const tot = {}, miei = {}; Object.keys(PAESI).forEach((k) => { const q = PAESI[k].c; if (q) tot[q] = (tot[q] || 0) + 1; }); Object.keys(dati.paesi).forEach((k) => { const q = info(k).c; if (q) miei[q] = (miei[q] || 0) + 1; });
    c.append(h('section.sezione.barre-cont', h('h3', 'Continenti'), Object.keys(CONTINENTI).map((q) => h('div.riga', h('span', CONTINENTI[q]), h('div.barretta', h('i', { style: `width:${((miei[q] || 0) / tot[q]) * 100}%` })), h('span.piccolo-testo', tx`${miei[q] || 0} su ${tot[q]}`)))));
  }
  function laCollezione(c) {
    const perM = METALLI.map((m, i) => ({ m, i, l: Object.keys(dati.paesi).filter((k) => aspettoPaese(k).liv === i) })).filter((q) => q.l.length).reverse();
    c.append(h('p.testo', { style: 'margin-top:16px' }, 'Ogni volta che torni in un paese il suo metallo diventa più prezioso. Se non ci torni per anni, si ossida.'), h('section.sezione', perM.map((q) => h('div', { style: 'margin-bottom:18px' }, h('p.piccolo-testo', { style: 'display:flex;align-items:center;gap:8px' }, h('i', { style: `width:14px;height:14px;border-radius:50%;background:${css({ liv: q.i, oss: 0 })}` }), q.m.nome), h('div.etichette', q.l.sort((a, b) => info(a).n.localeCompare(info(b).n, 'it')).map((k) => h('button.etichetta', { type: 'button', onclick: () => apriPaese(k) }, `${info(k).f} ${info(k).n}`)))))), h('div.lista', riga('monete', 'Cosa vogliono dire i metalli', 'Quante visite servono per ognuno', apriLegenda)));
  }
}
