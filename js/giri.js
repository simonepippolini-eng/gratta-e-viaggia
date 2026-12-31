// I tuoi spostamenti: ogni giro da casa alle mete e ritorno, anche in giornata. Conta la zona, non ogni paesino.
// Un giro viene dal registro dei tragitti (file di Google, diario dell'app), da un viaggio segnato o da posti con la data.
import { dico, tx, LOC } from './lingua.js';
import { $, periodo, plurale, oggi, uid, dataLunga } from './base.js';
import { h, metti, bottone, apriFoglio, chiudiFoglio, chiudiTutti, avviso, riga } from './fogli.js';
import { icona } from './icone.js';
import { info, distanzaKm } from './geo.js';
import { dati, visto, cambia, cambiaAnnullabile, dateViaggio, tappeNeiGiorni, viaggioVero, orario } from './dati.js';
import { MEZZI, tratteDi, kmMosse, perMezzo, codifica } from './mosse.js';
import { unisciVicine, aeroporti, vicinoA } from './spostamenti.js';
import { apriViaggio, modificaViaggio, puntiPercorso, tempo, invitoFilm } from './viaggi.js';
import { schedaPosto } from './schede.js';
import { quanti } from './passi.js';
import { TIPI, tipoDi, tipoViaggio, sceltaTipo, filtroTipi } from './tipi.js';
import { abituale, diRoutine, kmRoutine } from './zona.js';
import { mostraPercorso, chiudiSopra } from './vista.js';
import { conto } from './conti.js';
export { aeroporti, vicinoA };

const p2 = (z) => [z.lon, z.lat], G = 864e5, giorni = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / G);
// La casa di quel periodo: chi ha traslocato non è sempre partito da dove vive adesso
export function casaAl(g) {
  const z = dati.zona; if (!g || !z) return z; let m = 1e9, o = null; dati.tragitti.forEach((t) => [t.da, t.a].forEach((q) => { if (q.h !== 1) return; const d = Math.abs(giorni(t.g, g)); if (d < m) { m = d; o = q; } })); return o && m < 400 ? o : z;
}
// Le fermate di un viaggio: casa, gli aeroporti di passaggio, le mete, casa
export function catena(v, aer = []) {
  const d = dateViaggio(v), z = casaAl(d.dal), casa = z ? [z.lon, z.lat] : null;
  let t = tappeNeiGiorni(v).filter((p) => (!casa || distanzaKm(casa, [p.lon, p.lat]) > 45) && !aeroporto(p.nome)).slice().sort((a, b) => String(a.data).localeCompare(String(b.data))).map((p) => ({ nome: p.nome, lon: p.lon, lat: p.lat, k: p.paese, data: p.data }));
  // quante notti in ogni tappa: fino alla data della successiva
  t.forEach((q, i) => { const dopo = (t[i + 1] && t[i + 1].data) || d.al; q.n = q.data && dopo ? Math.max(0, Math.round((Date.parse(dopo) - Date.parse(q.data)) / G)) : 0; }); t = unisciVicine(t);
  const o = t.map((q) => ({ nome: q.nome, p: p2(q), k: q.k })), voli = (tratteDi(v) || []).filter((q) => q.volo);
  const scalo = (p) => { const a = vicinoA(aer, p, 25); return a && (!casa || distanzaKm(casa, p) > 25) && !t.some((q) => distanzaKm(p2(q), p) < 45) ? { nome: a[1], p: [a[2], a[3]], scalo: true } : null; };
  if (voli.length && o.length) { // fino al volo che arriva alla prima meta sono scali dell'andata, dal volo che lascia l'ultima quelli del ritorno
    const capi = voli.map((q) => [q.punti[0], q.punti[q.punti.length - 1]]), vicino = (p, m) => distanzaKm(p, m.p) < 60, i = capi.findIndex((q) => vicino(q[1], o[0])), u = o[o.length - 1]; let j = -1; capi.forEach((q, k) => { if (k > i && vicino(q[0], u)) j = k; });
    const unici = (l) => l.map(scalo).filter(Boolean).filter((q, k, m) => !k || m[k - 1].nome !== q.nome); o.unshift(...unici((i < 0 ? [capi[0][0]] : capi.slice(0, i + 1).flat()))); o.push(...unici(j < 0 ? (capi.length > 1 || i < 0 ? [capi[capi.length - 1][1]] : []) : capi.slice(j).flat()));
  }
  if (casa && o.length) { const c = { nome: z.n, p: casa, casa: true }; o.unshift(c); o.push({ ...c }); }
  return o;
}
const aeroporto = (n) => /^aeroporto|^airport/i.test(n);
export const rigaCatena = (c) => h('span.catena', c.flatMap((q, i) => [i ? icona((q.scalo && !c[i - 1].casa) || (c[i - 1].scalo && !q.casa) ? 'aereo' : 'avanti', 14) : null, h(q.scalo || q.casa ? 'span.tenue' : 'span', q.nome, q.c ? h('span.tenue', ` (${q.c})`) : null)]));

// Dal registro ai giri: si parte da casa e si finisce quando ci si torna. Chi torna in una casa di prima non è in viaggio: è un ritorno, e da lì possono partire altri giri.
const nodo = (z) => ({ nome: z.n, c: z.c || '', p: p2(z), k: z.k, h: z.h || 0 });
const passi = (t) => [nodo(t.da), ...(t.s || []).map((z) => ({ nome: z.n, p: p2(z), scalo: true })), nodo(t.a)];
export function giriDa(l) {
  const o = []; let g = null;
  l.forEach((t) => {
    if (t.x) return; const u = g && g.t[g.t.length - 1];
    if (!g || t.da.h || distanzaKm(p2(u.a), p2(t.da)) > 45 || giorni(u.g, t.g) > 60) { g = { t: [] }; o.push(g); }
    g.t.push(t); if (t.a.h) g = null;
  });
  const da = (q) => q.t[0].da, a = (q) => q.t[q.t.length - 1].a, via = new Set();
  o.forEach((q, i) => { // andata e ritorno dalla casa di prima sono un giro solo
    if (da(q).h === 2) q.daBase = true; if (a(q).h !== 2 || da(q).h === 2) return; q.base = true;
    const r = o.slice(i + 1).find((x) => da(x).h === 1 || a(x).h === 1); if (r && da(r).h === 2 && a(r).h === 1 && distanzaKm(p2(da(r)), p2(a(q))) < 60) { q.t = [...q.t, ...r.t]; via.add(r); }
  });
  return o.filter((q) => !via.has(q)).map((q) => {
    const l = q.t, c = []; l.forEach((t) => passi(t).forEach((z) => { const u = c[c.length - 1]; if (u && u.nome === z.nome) { if (z.c && !u.c) u.c = z.c; else if (z.c && u.c && u.c !== z.c && !u.c.includes(z.c)) u.c += `, ${z.c}`; return; } c.push(z); }));
    c.forEach((z) => { z.casa = z.h === 1 || (z.h === 2 && !q.base); }); return { ...q, dal: l[0].g, al: l[l.length - 1].g, c, km: l.reduce((s, t) => s + t.km, 0) };
  });
}
// Gli aeroporti di passaggio, che si sanno dal viaggio, dentro il giro che si sa dal registro
function conScali(c, k) {
  if (c.some((q) => q.scalo)) return c; const mete = k.map((q, i) => (q.scalo || q.casa ? -1 : i)).filter((i) => i >= 0); if (!mete.length || c.length < 3 || !c[0].casa) return c; const su = k.slice(0, mete[0]).filter((q) => q.scalo), giu = k.slice(mete[mete.length - 1] + 1).filter((q) => q.scalo);
  return [c[0], ...su, ...c.slice(1, -1), ...(c[c.length - 1].casa ? [...giu, c[c.length - 1]] : [c[c.length - 1], ...giu])];
}
// Uscito di nuovo dopo il ritorno, o tornato prima della partenza: è un altro giro, anche se il giorno è lo stesso
const fuoriOrario = (v, dal, al, g) => { if (!g.t) return false; const a = g.t[0], b = g.t[g.t.length - 1]; return (a.g === al && a.o >= orario(v, al)[1] - 5) || (b.g === dal && b.o + b.min <= orario(v, dal)[0] + 5); };
// Tutti i giri di un anno (anno vuoto: tutti), dal primo all'ultimo
export function giriDi(anno = '', aer = []) {
  const reg = giriDa(dati.tragitti.filter((t) => !diRoutine(t))), veri = dati.viaggi.map((v) => ({ v, d: dateViaggio(v) })).filter((q) => q.d.dal && q.d.dal <= oggi() && viaggioVero(q.v)), presi = new Set();
  // un giro che cade dentro un viaggio segnato è quel viaggio: nome, foto e mezzi sono i suoi
  veri.forEach((q) => {
    const al = q.d.al || q.d.dal, dentro = reg.filter((g) => !g.v && !fuoriOrario(q.v, q.d.dal, al, g) && g.dal <= al && g.al >= q.d.dal && giorni(q.d.dal, g.dal) >= -2 && giorni(al, g.al) <= 2); if (!dentro.length) return; presi.add(q.v.id);
    const g = dentro.sort((a, b) => giorni(b.dal, b.al) - giorni(a.dal, a.al) || b.km - a.km)[0]; g.v = q.v; g.d = q.d; g.c = conScali(g.c, catena(q.v, aer)); if (kmMosse(q.v) > 1) g.km = kmMosse(q.v); if (q.d.dal < g.dal) g.dal = q.d.dal; if (al > g.al) g.al = al;
    // le mete delle giornate fatte da lì entrano nel giro
    const gia = new Set(g.c.map((x) => x.nome)), altre = dentro.filter((x) => x !== g).sort((a, b) => a.dal.localeCompare(b.dal)).flatMap(mete).filter((x) => !gia.has(x.nome) && gia.add(x.nome)); if (altre.length) g.c = g.c.length > 1 && g.c[g.c.length - 1].casa ? [...g.c.slice(0, -1), ...altre, g.c[g.c.length - 1]] : [...g.c, ...altre];
    dentro.forEach((x) => { if (x !== g) x.dentro = true; }); // giornate fatte da lì: stanno già nei chilometri del viaggio
  });
  const giri = reg.filter((g) => !(g.dentro && kmMosse((veri.find((q) => presi.has(q.v.id) && q.d.dal <= g.al && (q.d.al || q.d.dal) >= g.dal) || {}).v) > 1));
  // una data messa a occhio («SPS», 5 dicembre) quando il registro dice che lì c'è stato due settimane prima: è lo stesso giro
  const gia = (l, g) => l.length > 0 && reg.some((q) => Math.min(Math.abs(giorni(q.dal, g)), Math.abs(giorni(q.al, g))) <= 21 && l.every((p) => q.c.some((z) => !z.casa && distanzaKm(z.p, p2(p)) < 30)));
  dati.viaggi.forEach((v) => { const d = dateViaggio(v); if (presi.has(v.id) || !d.dal || d.dal > oggi() || !viaggioVero(v) || (!v.dal && !v.mosse && gia(tappeNeiGiorni(v), d.dal))) return; const c = catena(v, aer); if (c.length) giri.push({ v, d, dal: d.dal, al: d.al || d.dal, c, km: kmViaggio(v) }); });
  // posti con la data che non stanno in nessun giro: almeno quel giorno si sa dov'era
  const z = dati.zona, casa = z ? p2(z) : null, sue = new Map(dati.viaggi.filter(viaggioVero).map((v) => [v.id, new Set(tappeNeiGiorni(v))])), estraneo = (p) => p.viaggio && sue.has(p.viaggio) && !sue.get(p.viaggio).has(p);
  const liberi = dati.posti.filter((p) => p.data && p.data <= oggi() && !aeroporto(p.nome) && !estraneo(p) && !(casa && distanzaKm(casa, p2(p)) < 45) && !giri.some((g) => giorni(g.dal, p.data) >= -1 && giorni(g.al, p.data) <= 1) && !gia([p], p.data)).sort((a, b) => a.data.localeCompare(b.data));
  if (casa) { let g = null; liberi.forEach((p) => { if (!g || giorni(g.al, p.data) > 2) { g = { posti: [], dal: p.data, al: p.data }; giri.push(g); } g.posti.push(p); g.al = p.data; }); }
  giri.forEach((q) => { if (!q.posti) return; const t = unisciVicine(q.posti.map((p) => ({ nome: p.nome, lon: p.lon, lat: p.lat, k: p.paese, data: p.data }))), qui = casaAl(q.dal), c = { nome: qui.n, p: p2(qui), casa: true }; q.c = [c, ...t.map((x) => ({ nome: x.nome, p: p2(x), k: x.k })), { ...c }]; q.km = q.c.slice(1).reduce((s, x, i) => s + distanzaKm(q.c[i].p, x.p), 0); });
  return giri.filter((q) => q.dal.startsWith(anno)).sort((a, b) => a.dal.localeCompare(b.dal));
}
// Andata e ritorno in giornata: oltre 60 km da casa e fuori dalla zona di tutti i giorni. Chi rientra di notte, prima delle sei, è comunque in giornata. Quelle già diventate un viaggio stanno fra i viaggi
export function inGiornata(aer = []) {
  return giriDi('', aer).filter((g) => { if (g.v) return false; const u = g.t && g.t[g.t.length - 1], n = giorni(g.dal, g.al), c = casaAl(g.dal); if (n > 1 || (n === 1 && !(u && u.o + u.min < 360))) return false; return !!c && mete(g).some((q) => distanzaKm(p2(c), q.p) > 60 && !abituale(q.p)); }).reverse();
}
function kmViaggio(v) { if (kmMosse(v) > 1) return kmMosse(v); const p = puntiPercorso(v.id); return p.slice(1).reduce((s, q, i) => s + distanzaKm(p[i], q), 0); }
// Lavoro, weekend, vacanza, gita, camminata o ritorno a casa: quello scelto dalla persona, altrimenti lo dicono i giorni
export function tipoGiro(g) {
  if (g.v) return !g.v.tipo && g.base ? 'casa' : tipoViaggio(g.v); const suo = (g.t || []).find((t) => t.tp); if (suo) return suo.tp;
  return tipoDi({ dal: g.dal, al: g.al, base: !!g.base, daBase: !!g.daBase, piedi: (g.t || []).reduce((s, t) => s + (t.w || 0), 0), piccolo: g.c.some((q) => q.c), k: dati.casa || '380' });
}
// Le mete di un giro, senza casa e senza scali; quelle di tutti contate: { n, volte }
export const mete = (g) => [...new Map(g.c.filter((q) => !q.casa && !q.scalo).map((q) => [q.nome, q])).values()];
export function citta(giri) { const o = new Map(); giri.forEach((g) => mete(g).forEach((q) => { const z = o.get(q.nome) || { n: q.nome, k: q.k, volte: 0 }; z.volte++; o.set(q.nome, z); })); return [...o.values()].sort((a, b) => b.volte - a.volte || a.n.localeCompare(b.n, 'it')); }
// Le linee da disegnare: il percorso vero se c'è, altrimenti da una città all'altra, scali compresi
const pezzi = (t) => { const c = passi(t); return c.slice(1).map((q, i) => { const volo = t.m === 'aereo' && !((c[i].h && q.scalo) || (c[i].scalo && q.h)); return { volo, m: volo ? 'aereo' : t.m === 'aereo' ? 'auto' : t.m, punti: [c[i].p, q.p] }; }); };
export function linee(g) {
  const vere = g.v && tratteDi(g.v); if (vere) return vere;
  if (g.t) return g.t.flatMap(pezzi);
  return g.c.slice(1).map((q, i) => ({ volo: distanzaKm(g.c[i].p, q.p) > 400, m: 'altro', punti: [g.c[i].p, q.p] })).filter((q) => q.punti[0].join() !== q.punti[1].join());
}
export const mosseDi = (g) => (g.v && kmMosse(g.v) > 1 ? g.v.mosse : g.t || []);
export const titolo = (g) => (g.v ? g.v.nome : g.base ? (g.c.find((q) => q.h === 2) || g.c[g.c.length - 1]).nome : mete(g).slice(0, 3).map((q) => q.nome).join(', ') || g.c[g.c.length - 1].nome);
const quantiKm = (km) => `${quanti(km)} km`;
const segni = (g) => perMezzo(mosseDi(g)).filter((z) => z.m !== 'piedi' && z.m !== 'altro').slice(0, 3).map((z) => icona(z.m, 16));

export async function apriGiri(anno) {
  const aer = await aeroporti(), tutti = giriDi('', aer), anni = [...new Set(tutti.map((g) => g.dal.slice(0, 4)))].sort().reverse(); if (!anno) [anno] = anni; let tipo = '', solo = '';
  apriFoglio({ nome: 'giri', titolo: 'I tuoi spostamenti', corpo: (c, f) => {
    if (!anno) { metti(c, [h('p.vuoto', 'Segna un viaggio con la data e qui vedi il giro che hai fatto.'), daGoogle()]); return; }
    const l = giriDi(anno, aer), km = conto(anno, { aer }).sui, tipi = l.map(tipoGiro); if (tipo && !tipi.includes(tipo)) tipo = '';
    const perTipo = l.filter((g, i) => !tipo || tipi[i] === tipo), ct = citta(perTipo).filter((q) => q.volte > 1); if (solo && !ct.some((q) => q.n === solo)) solo = '';
    const mostra = solo ? perTipo.filter((g) => mete(g).some((q) => q.nome === solo)) : perTipo, mesi = [...new Set(mostra.map((g) => g.dal.slice(0, 7)))];
    metti(c, [anni.length > 1 ? h('div.etichette.anni', { role: 'group', 'aria-label': 'Anno' }, anni.map((a) => h('button.etichetta', { type: 'button', 'aria-pressed': String(a === anno), onclick: () => { anno = a; solo = ''; tipo = ''; f.ridisegna(); } }, a))) : null,
      h('p.testo', { style: 'margin-top:14px' }, tx`Nel ${anno}: ${plurale(l.length, 'giro', 'giri')}, ${quantiKm(km)} sui mezzi.`), kmRoutine(anno).n ? h('p.piccolo-testo', tx`Più ${quantiKm(kmRoutine(anno).km)} fra casa e lavoro, che non contano come viaggi.`) : null,
      l.length ? bottone('.primario', 'percorso', 'Vedi tutto sulla mappa', () => { chiudiTutti(); tuttiSullaMappa(anno, mostra, mostra.reduce((s, q) => s + q.km, 0)); }) : null,
      l.length ? invitoFilm({ anno }, tx`Il film del ${anno}`, 'Tutti gli spostamenti visti dal satellite') : null,
      filtroTipi(tipi, tipo, (t) => { tipo = t; solo = ''; f.ridisegna(); }),
      ct.length ? h('div.etichette.citta-anno', { role: 'group', 'aria-label': 'Dove torni' }, ct.map((q) => h('button.etichetta', { type: 'button', 'aria-pressed': String(q.n === solo), onclick: () => { solo = solo === q.n ? '' : q.n; f.ridisegna(); } }, q.n, h('span.volte', String(q.volte))))) : null,
      mesi.map((m) => h('section.sezione', h('h3.mese', new Date(m + '-15T12:00:00').toLocaleDateString(LOC, { month: 'long' })), h('ol.giri', mostra.filter((g) => g.dal.startsWith(m)).map(rigaGiro)))),
      h('section.sezione', h('h3', 'Manca qualcosa?'), h('div.lista', h('button.voce', { type: 'button', onclick: () => modificaViaggio(null) }, h('span.segno', icona('piu')), h('span.testi', h('b', 'Aggiungi un giro a mano'), h('small', 'Un viaggio con la data e le tappe')), icona('avanti', 18)),
        h('button.voce', { type: 'button', onclick: () => import('./tratte.js').then((m) => m.apriRevisione()) }, h('span.segno', icona('matita')), h('span.testi', h('b', 'Correggi mezzi e tratte'), h('small', 'Tutti gli spostamenti, anno per anno')), icona('avanti', 18)))),
      dati.tragitti.some((t) => t.f === 'g') ? null : daGoogle(),
      dati.zona ? null : h('p.piccolo-testo', { style: 'margin-top:14px' }, 'Dimmi in che città vivi, nel tuo profilo: i giri partiranno da lì.')]);
  } });
}
const daGoogle = () => h('div.nota-strana', { style: 'margin-top:20px' }, h('p.testo', 'Qui ci sono solo i viaggi e i posti che hai segnato. Per vedere anche le giornate e i giri brevi dammi il file degli Spostamenti di Google.'), bottone('.secondario', 'cronologia', 'Scegli il file', () => import('./cronologia.js').then((m) => m.apriCronologia())));
export const apriUnGiro = (g) => (g.v ? apriViaggio(g.v.id) : g.t ? apriGiro(g) : schedaPosto(g.posti[0].id));
export const rigaGiro = (g, breve = false) => { const t = tipoGiro(g); return h('li', h('button.voce', { type: 'button', onclick: () => apriUnGiro(g) }, h('span.segno', { title: TIPI[t] ? dico(TIPI[t][0]) : '' }, icona(TIPI[t] ? TIPI[t][2] : 'percorso')), h('span.testi', h('b', [...new Set(g.c.filter((q) => !q.casa).map((z) => z.k).filter(Boolean))].slice(0, 4).map((k) => info(k).f).join(' '), ' ', titolo(g)), breve === true ? null : rigaCatena(g.c), h('small.con-mezzi', [TIPI[t] ? dico(TIPI[t][0]) : '', breve === true ? dataLunga(g.dal).replace(/ \d{4}$/, '') : periodo(g.dal, g.al), quantiKm(g.km)].filter(Boolean).join(', '), segni(g))), icona('avanti', 18))); };

// Un giro del registro: ogni tragitto si corregge o si toglie, oppure il giro diventa un viaggio
export function apriGiro(g) {
  let aperta = ''; const ids = g.t.map((t) => t.id);
  apriFoglio({ nome: 'giro', titolo: titolo(g), sotto: periodo(g.dal, g.al), vivo: false, corpo: (c, f) => {
    const l = dati.tragitti.filter((t) => ids.includes(t.id) && !t.x); if (!l.length) { setTimeout(() => chiudiFoglio(f)); return; }
    metti(c, [invitoFilm({ giro: { ...g, t: l } }, 'Il film di questo giro', 'Dal satellite, tratta per tratta'), h('div.lista', { style: 'margin:12px 0' }, [...new Set(l.map((t) => t.g))].slice(0, 6).map((x) => riga('percorso', 'La giornata', dataLunga(x), () => import('./giorno.js').then((m) => m.apriGiorno(x))))), sceltaTipo(tipoGiro({ ...g, t: l }), (tipo) => cambia({ t: 'tipo-giro', ids, tipo })), h('p.testo', { style: 'margin-top:14px' }, 'Tocca un tragitto per cambiare mezzo o toglierlo.'), h('ol.tratte', l.map((t) => { const ap = aperta === t.id, aria = distanzaKm(p2(t.da), p2(t.a)); return h('li.tratta' + (ap ? '.aperta' : ''), h('button.voce', { type: 'button', 'aria-expanded': String(ap), onclick: () => { aperta = ap ? '' : t.id; f.ridisegna(); } }, h('span.segno', icona(t.m === 'altro' ? 'altro_mezzo' : t.m)), h('span.testi', h('b', rigaCatena(passi(t))), h('small', [t.m === 'altro' ? dico('Non so con che mezzo') : dico(MEZZI[t.m]), quantiKm(t.km), t.min ? tempo(t.min) : '', t.w ? tx`poi ${quanti(t.w)} km a piedi` : ''].filter(Boolean).join(', '))), icona(ap ? 'chiudi' : 'matita', 18)),
      ap ? h('div.cambia', h('div.etichette', { role: 'group', 'aria-label': 'Mezzo' }, Object.keys(MEZZI).map((m) => h('button.etichetta', { type: 'button', 'aria-pressed': String(m === t.m), onclick: () => { aperta = ''; cambia({ t: 'tragitto', id: t.id, m, km: m === 'aereo' ? aria : t.m === 'aereo' ? aria * 1.2 : t.km }); f.ridisegna(); } }, icona(m === 'altro' ? 'altro_mezzo' : m, 18), MEZZI[m]))), bottone('.testuale.pericolo', 'cestino', 'Togli questo tragitto', () => { const an = cambiaAnnullabile({ t: 'tragitto', id: t.id, x: 1 }); avviso('Tragitto tolto', { azione: 'Annulla', fai: () => { an(); f.ridisegna(); } }); f.ridisegna(); })) : null); })),
      h('div.righe-bottoni', bottone('.secondario', 'viaggi', 'Fanne un viaggio', () => { const id = viaggioDaGiro(g, l); chiudiFoglio(f); apriViaggio(id); }))]);
  } });
}
function viaggioDaGiro(g, l) {
  const id = uid('v'), ms = mete(g), paesi = [...new Set(ms.map((q) => q.k).filter(Boolean))], nuovi = paesi.filter((k) => !visto(k)), tipo = tipoGiro({ ...g, t: l });
  const mosse = l.flatMap((t) => { const z = pezzi(t), tot = z.reduce((s, q) => s + distanzaKm(q.punti[0], q.punti[1]), 0) || 1; return z.map((q) => { const k = distanzaKm(q.punti[0], q.punti[1]) / tot; return { m: q.m, g: t.g, km: t.km * k, min: t.min * k, p: codifica(q.punti), c: t.c }; }); });
  cambiaAnnullabile({ t: 'insieme', ops: [...nuovi.map((k) => ({ t: 'gratta', k, data: g.dal })), { t: 'viaggio', v: { id, nome: titolo(g), dal: g.dal, al: g.al, nota: '', con: [], paesi, tipo, mosse } },
    ...ms.map((q) => { const p = dati.posti.find((x) => !x.viaggio && x.data >= g.dal && x.data <= g.al && distanzaKm(p2(x), q.p) < 15), t = l.find((x) => x.a.n === q.nome); return { t: 'posto', p: p ? { ...p, viaggio: id } : { id: uid(), nome: q.c && !q.c.includes(',') ? q.c : q.nome, lat: q.p[1], lon: q.p[0], paese: q.k, regione: '', data: t ? t.g : g.dal, viaggio: id, nota: '' } }; })] });
  return id;
}
function tuttiSullaMappa(anno, l, km) {
  const tr = l.flatMap(linee), mostra = () => mostraPercorso([], tr); mostra();
  $('basso').replaceChildren(h('div.cartellino', h('span.testi', h('h3', tx`I tuoi spostamenti del ${anno}`), h('p.piccolo-testo', `${plurale(l.length, 'giro', 'giri')}, ${quantiKm(km)}`)), h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Rivedi il percorso', onclick: mostra }, icona('cronologia')), h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Togli il percorso', onclick: chiudiSopra }, icona('chiudi'))));
}
