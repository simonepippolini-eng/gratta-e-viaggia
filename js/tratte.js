// Correggere come ci si è mossi: ogni tratta si cambia, si toglie o si aggiunge, prima di importare un viaggio e anche dopo.
import { dico, tx, LOC } from './lingua.js';
import { oggi, dataOk, dataLunga, periodo, leggiLS, scriviLS } from './base.js';
import { h, metti, bottone, apriFoglio, chiudiFoglio, avviso } from './fogli.js';
import { icona } from './icone.js';
import { info, distanzaKm, paeseDi } from './geo.js';
import { dati, cambia, cambiaAnnullabile, viaggioDi, dateViaggio, postiDelViaggio, tappeNeiGiorni } from './dati.js';
import { apriCerca } from './schede.js';
import { caricaLuoghi, luogo } from './luoghi.js';
import { aeroporti, vicinoA, segniTratte } from './spostamenti.js';
import { giriDi, tipoGiro, titolo, rigaCatena, apriGiro } from './giri.js';
import { TIPI, sceltaTipo } from './tipi.js';
import { MEZZI, MAX_TRATTE, codifica, decodifica, dubbia, conMezzo, perMezzo } from './mosse.js';
import { tempo } from './viaggi.js';

const BREVE = 15; // km: sotto, le tratte dello stesso giorno e mezzo stanno in una riga sola
const segno = (m) => icona(m === 'altro' ? 'altro_mezzo' : m);
const quantiKm = (km) => `${km < 10 ? km.toLocaleString(LOC, { maximumFractionDigits: 1 }) : Math.round(km).toLocaleString(LOC)} km`;

// Un pezzo di pannello con le tratte. s: { lc città, mosse(), cambiato(nuove), ridisegna(), luoghi() [{ n, p }], giorno, aperta, nuova }
function corpoTratte(s) {
  const l = s.mosse(), dub = l.map(dubbia), n = dub.filter(Boolean).length;
  const nome = (p) => { const ch = p.join(), z = dati.zona; s.nomi = s.nomi || new Map(); if (!s.nomi.has(ch)) { const a = vicinoA(s.aer || [], p, 3), c = a && l.some((q) => q.m === 'aereo') ? { n: a[1] } : z && distanzaKm([z.lon, z.lat], p) < 15 ? z : luogo(p, paeseDi(p[0], p[1], 15)); s.nomi.set(ch, c ? c.n : ''); } return s.nomi.get(ch); };
  // le righe: una per tratta, quelle brevi raccolte per giorno e mezzo
  const righe = [], raccolte = new Map();
  l.forEach((q, i) => {
    const breve = q.km < BREVE && q.m !== 'aereo' && !dub[i], ch = `${q.g}|${q.m}`;
    if (breve && raccolte.has(ch)) { const r = raccolte.get(ch); r.idx.push(i); r.km += q.km; r.min += q.min; return; }
    const r = { idx: [i], g: q.g, m: q.m, km: q.km, min: q.min, q, breve }; if (breve) raccolte.set(ch, r); righe.push(r);
  });
  const usa = (nuove) => { s.cambiato(nuove); s.ridisegna(); };
  const chip = (scelto, fai) => h('div.etichette', { role: 'group', 'aria-label': 'Mezzo' }, Object.keys(MEZZI).map((m) => h('button.etichetta', { type: 'button', 'aria-pressed': String(m === scelto), onclick: () => fai(m) }, icona(m === 'altro' ? 'altro_mezzo' : m, 18), MEZZI[m])));
  const riga = (r) => {
    const i = r.idx[0], ap = s.aperta === i, d = r.idx.length === 1 ? dub[i] : null, pt = r.q.p && r.idx.length === 1 ? decodifica(r.q.p) : null, a = pt ? nome(pt[0]) : '', b = pt ? nome(pt[pt.length - 1]) : '';
    const titolo = r.idx.length > 1 ? tx`${r.idx.length} spostamenti brevi` : a && b && a !== b ? h('span.catena', h('span', a), icona('avanti', 14), h('span', b)) : a || b ? tx`Zona di ${a || b}` : 'Spostamenti in zona';
    return h('li.tratta' + (ap ? '.aperta' : ''), h('button.voce', { type: 'button', 'aria-expanded': String(ap), onclick: () => { s.aperta = ap ? -1 : i; s.ridisegna(); } }, h('span.segno', segno(r.m)),
      h('span.testi', h('b', titolo), h('small', [dico(MEZZI[r.m]), quantiKm(r.km), r.min ? tempo(r.min) : ''].filter(Boolean).join(', ')),
        d ? h('small.strana', tx`Andavi a ${d.v.toLocaleString(LOC)} km/h: sembra ${dico(d.m === 'aereo' ? 'un aereo' : 'un treno')}`) : r.q.era && r.idx.length === 1 ? h('small', tx`Google diceva: ${dico(MEZZI[r.q.era]).toLowerCase()}`) : null), icona(ap ? 'chiudi' : 'matita', 18)),
    ap ? h('div.cambia', chip(r.m, (m) => { s.aperta = -1; usa(l.map((q, k) => (r.idx.includes(k) ? conMezzo(q, m) : q))); }), bottone('.testuale.pericolo', 'cestino', r.idx.length > 1 ? 'Togli questi spostamenti' : 'Togli questa tratta', () => { s.aperta = -1; if (s.tolte) s.tolte(l.filter((_, k) => r.idx.includes(k))); usa(l.filter((_, k) => !r.idx.includes(k))); })) : null);
  };
  const giorni = [...new Set(righe.map((r) => r.g))].sort();
  return h('div', n ? h('div.nota-strana', h('p.avvertenza', icona('avviso', 18), h('span', n === 1 ? 'Una tratta ha una velocità impossibile per quel mezzo.' : tx`${n} tratte hanno una velocità impossibile per quel mezzo.`)), bottone('.primario', null, n === 1 ? 'Correggila' : 'Correggile tutte', () => usa(l.map((q, i) => (dub[i] ? conMezzo(q, dub[i].m) : q))))) : null,
    giorni.map((g) => h('section.sezione', h('h3', g ? dataLunga(g) : 'Senza data'), h('ol.tratte', righe.filter((r) => r.g === g).map(riga)))),
    l.length ? null : h('p.vuoto', 'Nessuno spostamento segnato.'), aggiungi(s, l, usa, chip));
}
// Una tratta che manca: da un posto all'altro del viaggio
function aggiungi(s, l, usa, chip) {
  const L = []; [...s.luoghi(), ...(s.altri || [])].forEach((z) => { if (z.n && !L.some((q) => q.n === z.n)) L.push(z); }); if (!L.length || l.length >= MAX_TRATTE) return null;
  if (!s.nuova) return h('div.sezione', bottone('.testuale', 'piu', 'Aggiungi una tratta', () => { s.nuova = { da: 0, a: 1, m: 'aereo', g: s.giorno || oggi() }; s.ridisegna(); }));
  const w = s.nuova, scelta = (t, k) => h('label.campo', h('span', t), h('select', { onchange: (e) => { if (e.target.value === '+') { e.target.value = String(Math.min(w[k], L.length - 1)); apriCerca({ soloPosti: true, titolo: 'Quale posto?', scelto: (p) => { const n = String(p.nome).split(',')[0]; s.altri = [...(s.altri || []), { n, p: [p.lon, p.lat] }]; const i = L.findIndex((q) => q.n === n); w[k] = i < 0 ? L.length : i; s.ridisegna(); } }); return; } w[k] = +e.target.value; } }, L.map((z, i) => h('option', { value: i, selected: i === w[k] }, z.n)), h('option', { value: '+' }, 'Un altro posto…')));
  return h('section.sezione', h('h3', 'Una tratta in più'), h('div.due-campi', scelta('Partenza', 'da'), scelta('Arrivo', 'a')), h('label.campo', h('span', 'Giorno'), h('input', { type: 'date', value: w.g, max: oggi(), onchange: (e) => { w.g = e.target.value; } })), chip(w.m, (m) => { w.m = m; s.ridisegna(); }),
    h('div.righe-bottoni', bottone('.primario', null, 'Aggiungi', () => {
      const a = L[w.da], b = L[w.a]; if (!a || !b || a === b) return; const km = distanzaKm(a.p, b.p) * (w.m === 'aereo' || w.m === 'nave' ? 1 : 1.2); s.nuova = null;
      usa([...l, { m: w.m, g: dataOk(w.g) ? w.g : '', km: Math.max(0.1, Math.round(km * 10) / 10), min: 0, p: codifica([a.p, b.p]), c: 1 }].sort((x, y) => String(x.g).localeCompare(String(y.g))));
    }), bottone('.secondario', null, 'Annulla', () => { s.nuova = null; s.ridisegna(); })));
}
const casa = () => (dati.zona ? [{ n: dati.zona.n, p: [dati.zona.lon, dati.zona.lat] }] : []);

// Le tratte di un viaggio già nella mappa: ogni tocco si salva subito
// Un viaggio segnato a mano ha solo le tappe: una tratta da una all'altra, da casa e ritorno, con un mezzo da confermare
export function proposte(v) {
  const t = tappeNeiGiorni(v).slice().sort((a, b) => String(a.data).localeCompare(String(b.data))), z = dati.zona, d = dateViaggio(v), l = t.map((p) => ({ p: [p.lon, p.lat], g: p.data || d.dal })), casa = z && [z.lon, z.lat];
  if (casa && l.length && l.every((q) => distanzaKm(q.p, casa) > 5)) { l.unshift({ p: casa, g: d.dal }); l.push({ p: casa, g: d.al || d.dal }); }
  return l.slice(1).map((q, i) => { const a = l[i].p, aria = distanzaKm(a, q.p), m = aria > 400 ? 'aereo' : 'auto'; return aria < 0.5 ? null : { m, g: q.g || '', km: Math.round(aria * (m === 'aereo' ? 1 : 1.2) * 10) / 10, min: 0, p: codifica([a, q.p]), c: 1 }; }).filter(Boolean).slice(0, MAX_TRATTE);
}
export async function apriTratte(id) {
  await caricaLuoghi(); const aer = await aeroporti(), v0 = viaggioDi(id); if (!v0) return; let f = null; const pronte = (v0.mosse || []).length ? [] : proposte(v0), daConfermare = () => pronte.length > 0 && !(viaggioDi(id).mosse || []).length && !tolto; let tolto = false;
  const s = { aer, aperta: -1, tolte: (l) => { const z = segniTratte(l); if (z.length) cambia({ t: 'scartati', l: z }); }, /* tolta da lui: un file nuovo non la rimette */ nuova: null, giorno: dateViaggio(v0).dal, mosse: () => (daConfermare() ? pronte : (viaggioDi(id) || {}).mosse || []), ridisegna: () => f.ridisegna(),
    luoghi: () => [...casa(), ...postiDelViaggio(id).map((p) => ({ n: p.nome, p: [p.lon, p.lat] }))],
    cambiato: (l) => { tolto = true; const { mosse, ...v } = viaggioDi(id); cambia({ t: 'viaggio', v: { ...v, ...(l.length ? { mosse: l } : {}), mano: true } }); } };
  if (!s.mosse().length) s.nuova = { da: 0, a: 1, m: 'aereo', g: s.giorno || oggi() };
  f = apriFoglio({ nome: 'tratte', titolo: 'Come ti sei mosso', sotto: v0.nome, vivo: false, corpo: (c) => { metti(c, [h('p.testo', daConfermare() ? 'Ho messo una tratta per ogni tappa, tirando a indovinare il mezzo. Tocca quelle sbagliate e cambialo.' : 'Tocca una tratta per cambiare mezzo o toglierla. Se manca uno scalo, aggiungilo in fondo.'), daConfermare() ? h('div.righe-bottoni', bottone('.primario', 'fatto', 'Va bene così', () => { s.cambiato(pronte); chiudiFoglio(f); })) : null, corpoTratte(s)]); } });
}
// Un viaggio ancora da aggiungere (da Google o dal diario dell'app): nome, tappe e tratte si sistemano prima. q viene cambiato sul posto.
export async function apriControllo(q, alChiudere = () => {}) {
  await caricaLuoghi(); const aer = await aeroporti(); let f = null, toccato = false; q.tutte = q.tutte || q.tappe; const tocca = () => { toccato = true; };
  const s = { aer, aperta: -1, nuova: null, giorno: q.dal, mosse: () => q.mosse, ridisegna: () => f.ridisegna(), luoghi: () => [...casa(), ...q.tappe.map((z) => ({ n: z.nome, p: [z.lon, z.lat] }))], cambiato: (l) => { q.mosse = l; q.mano = true; tocca(); } };
  f = apriFoglio({ nome: 'controllo', titolo: 'Controlla il viaggio', sotto: periodo(q.dal, q.al), vivo: false, alChiudere: () => alChiudere(toccato), corpo: (c) => {
    metti(c, [q.v ? null : h('label.campo', h('span', 'Nome del viaggio'), h('input', { type: 'text', maxlength: 60, value: q.nome, onchange: (e) => { const n = e.target.value.trim(); if (n) { q.nome = n; tocca(); } } })),
      q.v ? null : h('div.campo', h('span', 'Che viaggio era'), sceltaTipo(q.tipo, (t) => { q.tipo = t; tocca(); })),
      q.v || q.tutte.length < 2 ? null : h('section.sezione', h('h3', 'Tappe'), q.tutte.map((z) => h('label.interruttore', { style: 'padding:4px 0' }, h('span', `${info(z.k).f} ${z.nome}`), h('input', { type: 'checkbox', checked: q.tappe.includes(z), onchange: (e) => {
        const si = q.tutte.filter((x) => (x === z ? e.target.checked : q.tappe.includes(x))); if (!si.length) { e.target.checked = true; return; } // almeno una tappa resta
        const via = new Set(q.tutte.filter((x) => !si.includes(x)).map((x) => x.k)); q.tuttiPaesi = q.tuttiPaesi || q.paesi; q.tappe = si; q.paesi = q.tuttiPaesi.filter((k) => !via.has(k) || si.some((x) => x.k === k)); tocca();
      } })))),
      h('h3.titoletto', 'Come ti sei mosso'), h('p.testo', 'Tocca una tratta per cambiare mezzo o toglierla.'), corpoTratte(s), h('div.righe-bottoni', bottone('.primario', null, 'Fatto', () => chiudiFoglio(f)))]);
  } });
}

// ---------- I mezzi caricati prima che si potessero correggere ----------
const dubbie = (v) => (v.mosse || []).filter(dubbia).length;
const conMosse = () => dati.viaggi.filter((v) => v.mosse && v.mosse.length).map((v) => ({ v, d: dateViaggio(v), n: dubbie(v) })).sort((a, b) => b.n - a.n || String(b.d.dal).localeCompare(String(a.d.dal)));
// Quanto c'è da guardare: tratte impossibili, e se la persona non ha ancora ripassato i viaggi importati con le versioni vecchie. null: niente
export function mezziDaVedere() {
  const l = conMosse(), n = l.reduce((s, q) => s + q.n, 0), mai = l.length > 0 && !dati.fatti.includes('mezzi');
  return n || mai ? { n, viaggi: l.length, mai } : null;
}
// Tutti gli spostamenti, anno per anno, sempre a disposizione: mezzi, tratte e tipo di viaggio
export async function apriRevisione({ primo = false } = {}) {
  if (primo) scriviLS('gev.mezzi', true); const aer = await aeroporti(); let anno = '';
  apriFoglio({ nome: 'revisione', titolo: 'Come ti sei mosso', corpo: (c, f) => {
    const l = conMosse(), n = l.reduce((s, q) => s + q.n, 0), tutti = giriDi('', aer), anni = [...new Set(tutti.map((g) => g.dal.slice(0, 4)))].sort().reverse(); if (!anni.includes(anno)) [anno = ''] = anni;
    const mezzi = (m) => perMezzo(m).filter((z) => z.m !== 'piedi').slice(0, 3).map((z) => `${dico(MEZZI[z.m]).toLowerCase()} ${Math.round(z.km).toLocaleString(LOC)} km`).join(', ');
    const riga = (g) => { const v = g.v, k = v ? dubbie(v) : 0, m = v ? v.mosse || [] : g.t || [], t = tipoGiro(g); return h('button.voce', { type: 'button', onclick: () => (v ? apriTratte(v.id) : g.t ? apriGiro(g) : null) }, h('span.segno', icona(TIPI[t] ? TIPI[t][2] : 'percorso')), h('span.testi', h('b', titolo(g)), rigaCatena(g.c), h('small', [periodo(g.dal, g.al), mezzi(m)].filter(Boolean).join('; ')), k ? h('small.strana', k === 1 ? 'Una tratta non torna' : tx`${k} tratte non tornano`) : null), icona('matita', 18)); };
    const lista = tutti.filter((g) => g.dal.startsWith(anno) && !g.posti).reverse(), storte = l.filter((q) => q.n);
    metti(c, [h('p.testo', 'Google a volte scambia un volo per un treno o per un\'auto. Qui correggi mezzi, tratte e tipo di viaggio, quando vuoi.'),
      n ? h('div.nota-strana', h('p.avvertenza', icona('avviso', 18), h('span', n === 1 ? 'Una tratta ha una velocità impossibile per quel mezzo.' : tx`${n} tratte hanno una velocità impossibile per quel mezzo.`)), h('p.piccolo-testo', storte.map((q) => q.v.nome).join(', ')), bottone('.primario', null, n === 1 ? 'Correggila' : 'Correggile tutte', () => {
        const an = cambiaAnnullabile({ t: 'insieme', ops: storte.map((q) => ({ t: 'viaggio', v: { ...q.v, mano: true, mosse: q.v.mosse.map((m) => { const d = dubbia(m); return d ? conMezzo(m, d.m) : m; }) } })) }); avviso(n === 1 ? 'Tratta corretta' : tx`${n} tratte corrette`, { azione: 'Annulla', fai: an, ms: 8000 }); })) : null,
      !n && !dati.fatti.includes('mezzi') ? h('div.righe-bottoni', bottone('.secondario', 'fatto', 'Va tutto bene', () => { cambia({ t: 'fatto', cosa: 'mezzi' }); if (primo) chiudiFoglio(f); })) : null,
      anni.length > 1 ? h('div.etichette.anni', { role: 'group', 'aria-label': 'Anno', style: 'margin-top:14px' }, anni.map((a) => h('button.etichetta', { type: 'button', 'aria-pressed': String(a === anno), onclick: () => { anno = a; f.ridisegna(); } }, a))) : null,
      lista.length ? h('div.lista', { style: 'margin-top:10px' }, lista.map(riga)) : h('p.vuoto', 'Nessuno spostamento segnato.'),
      dati.tragitti.some((t) => t.f === 'g') ? null : h('div.nota-strana', { style: 'margin-top:16px' }, h('p.testo', 'Ci sono solo i viaggi. Per avere tutti gli spostamenti, anche in giornata, dammi il file degli Spostamenti di Google.'), bottone('.secondario', 'cronologia', 'Scegli il file', () => import('./cronologia.js').then((m) => m.apriCronologia())))]);
  } });
}
// Dopo l'aggiornamento, una volta per dispositivo; poi resta il triangolo in Altro
export function proponiRevisione() { if (!mezziDaVedere() || leggiLS('gev.mezzi', false)) return false; apriRevisione({ primo: true }); return true; }
