// I tuoi spostamenti: ogni giro da casa alle mete e ritorno, anche in giornata. Conta la zona, non ogni paesino.
// Un giro viene dal registro dei tragitti (file di Google, diario dell'app), da un viaggio segnato o da posti con la data.
import { dico, tx, LOC } from './lingua.js';
import { $, periodo, plurale, oggi, uid } from './base.js';
import { h, metti, bottone, apriFoglio, chiudiFoglio, chiudiTutti, avviso } from './fogli.js';
import { icona } from './icone.js';
import { info, distanzaKm } from './geo.js';
import { dati, visto, cambia, cambiaAnnullabile, dateViaggio, postiDelViaggio, viaggioVero } from './dati.js';
import { MEZZI, tratteDi, kmMosse, perMezzo, codifica } from './mosse.js';
import { unisciVicine } from './spostamenti.js';
import { apriViaggio, puntiPercorso, tempo } from './viaggi.js';
import { schedaPosto } from './schede.js';
import { quanti } from './passi.js';
import { mostraPercorso, chiudiSopra } from './vista.js';

let lista = null;
export function aeroporti() { if (!lista) lista = fetch('dati/aeroporti.json').then((r) => (r.ok ? r.json() : [])).catch(() => { lista = null; return []; }); return lista; }
export function vicinoA(l, p, km) { let m = km, o = null; for (const a of l) { if (Math.abs(a[3] - p[1]) > km / 111) continue; const d = distanzaKm([a[2], a[3]], p); if (d < m) { m = d; o = a; } } return o; }

// Le fermate di un viaggio: casa, l'aeroporto se è lontano da casa, le mete, casa
export function catena(v, aer = []) {
  const z = dati.zona, casa = z ? [z.lon, z.lat] : null, d = dateViaggio(v);
  let t = postiDelViaggio(v.id).filter((p) => !casa || distanzaKm(casa, [p.lon, p.lat]) > 45).slice().sort((a, b) => String(a.data).localeCompare(String(b.data))).map((p) => ({ nome: p.nome, lon: p.lon, lat: p.lat, k: p.paese, data: p.data }));
  // quante notti in ogni tappa: fino alla data della successiva
  t.forEach((q, i) => { const dopo = (t[i + 1] && t[i + 1].data) || d.al; q.n = q.data && dopo ? Math.max(0, Math.round((Date.parse(dopo) - Date.parse(q.data)) / 864e5)) : 0; }); t = unisciVicine(t);
  const o = t.map((q) => ({ nome: q.nome, p: [q.lon, q.lat], k: q.k })), voli = (tratteDi(v) || []).filter((q) => q.volo);
  const scalo = (p) => { const a = vicinoA(aer, p, 25); return a && (!casa || distanzaKm(casa, p) > 25) && !t.some((q) => distanzaKm([q.lon, q.lat], p) < 45) ? { nome: a[1], p: [a[2], a[3]], scalo: true } : null; };
  if (voli.length && o.length) { const a = scalo(voli[0].punti[0]), u = voli[voli.length - 1].punti, b = scalo(u[u.length - 1]); if (a) o.unshift(a); if (b) o.push(b); }
  if (casa && o.length) { const c = { nome: z.n, p: casa, casa: true }; o.unshift(c); o.push({ ...c }); }
  return o;
}
export const rigaCatena = (c) => h('span.catena', c.flatMap((q, i) => [i ? icona('avanti', 14) : null, h(q.scalo || q.casa ? 'span.tenue' : 'span', q.nome)]));

const p2 = (z) => [z.lon, z.lat], G = 864e5, giorni = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / G);
// Dal registro ai giri: si parte da casa e si finisce quando ci si torna
function giriDalRegistro() {
  const o = []; let g = null;
  dati.tragitti.forEach((t) => {
    if (t.x) return; const u = g && g.t[g.t.length - 1];
    if (!g || t.da.h || distanzaKm(p2(u.a), p2(t.da)) > 45 || giorni(u.g, t.g) > 60) { g = { t: [] }; o.push(g); }
    g.t.push(t); if (t.a.h) g = null;
  });
  return o.map((q) => { const l = q.t, c = [l[0].da, ...l.map((t) => t.a)].map((z) => ({ nome: z.n, p: p2(z), k: z.k, casa: !!z.h })); return { t: l, dal: l[0].g, al: l[l.length - 1].g, c, km: l.reduce((s, t) => s + t.km, 0) }; });
}
// Gli aeroporti di partenza e di arrivo, che si sanno dal viaggio, dentro il giro che si sa dal registro
function conScali(c, k) {
  const mete = k.map((q, i) => (q.scalo || q.casa ? -1 : i)).filter((i) => i >= 0); if (!mete.length || c.length < 3 || !c[0].casa) return c; const su = k.slice(0, mete[0]).filter((q) => q.scalo), giu = k.slice(mete[mete.length - 1] + 1).filter((q) => q.scalo);
  return [c[0], ...su, ...c.slice(1, -1), ...(c[c.length - 1].casa ? [...giu, c[c.length - 1]] : [c[c.length - 1], ...giu])];
}
// Tutti i giri di un anno (anno vuoto: tutti), dal primo all'ultimo
export function giriDi(anno = '', aer = []) {
  const reg = giriDalRegistro(), veri = dati.viaggi.map((v) => ({ v, d: dateViaggio(v) })).filter((q) => q.d.dal && q.d.dal <= oggi() && viaggioVero(q.v)), presi = new Set();
  // un giro che cade dentro un viaggio segnato è quel viaggio: nome, foto e mezzi sono i suoi
  veri.forEach((q) => {
    const al = q.d.al || q.d.dal, dentro = reg.filter((g) => !g.v && g.dal <= al && g.al >= q.d.dal && giorni(q.d.dal, g.dal) >= -2 && giorni(al, g.al) <= 2); if (!dentro.length) return; presi.add(q.v.id);
    const g = dentro.sort((a, b) => giorni(b.dal, b.al) - giorni(a.dal, a.al) || b.km - a.km)[0]; g.v = q.v; g.d = q.d; g.c = conScali(g.c, catena(q.v, aer)); if (kmMosse(q.v) > 1) g.km = kmMosse(q.v);
    dentro.forEach((x) => { if (x !== g) x.dentro = true; }); // giornate fatte da lì: stanno già nei chilometri del viaggio
  });
  const giri = reg.filter((g) => !(g.dentro && kmMosse((veri.find((q) => presi.has(q.v.id) && q.d.dal <= g.al && (q.d.al || q.d.dal) >= g.dal) || {}).v) > 1));
  dati.viaggi.forEach((v) => { const d = dateViaggio(v); if (presi.has(v.id) || !d.dal || d.dal > oggi() || !viaggioVero(v)) return; const c = catena(v, aer); if (c.length) giri.push({ v, d, dal: d.dal, al: d.al || d.dal, c, km: kmViaggio(v) }); });
  // posti con la data che non stanno in nessun giro: almeno quel giorno si sa dov'era
  const z = dati.zona, casa = z ? p2(z) : null, liberi = dati.posti.filter((p) => p.data && p.data <= oggi() && !/^aeroporto|^airport/i.test(p.nome) && !(casa && distanzaKm(casa, p2(p)) < 45) && !giri.some((g) => giorni(g.dal, p.data) >= -1 && giorni(g.al, p.data) <= 1)).sort((a, b) => a.data.localeCompare(b.data));
  if (casa) { let g = null; liberi.forEach((p) => { if (!g || giorni(g.al, p.data) > 2) { g = { posti: [], dal: p.data, al: p.data }; giri.push(g); } g.posti.push(p); g.al = p.data; }); }
  giri.forEach((q) => { if (!q.posti) return; const t = unisciVicine(q.posti.map((p) => ({ nome: p.nome, lon: p.lon, lat: p.lat, k: p.paese, data: p.data }))), c = { nome: z.n, p: casa, casa: true }; q.c = [c, ...t.map((x) => ({ nome: x.nome, p: p2(x), k: x.k })), { ...c }]; q.km = q.c.slice(1).reduce((s, x, i) => s + distanzaKm(q.c[i].p, x.p), 0); });
  return giri.filter((q) => q.dal.startsWith(anno)).sort((a, b) => a.dal.localeCompare(b.dal));
}
function kmViaggio(v) { if (kmMosse(v) > 1) return kmMosse(v); const p = puntiPercorso(v.id); return p.slice(1).reduce((s, q, i) => s + distanzaKm(p[i], q), 0); }
// Le mete di un giro, senza casa e senza scali; quelle di tutti contate: { n, volte }
export const mete = (g) => [...new Map(g.c.filter((q) => !q.casa && !q.scalo).map((q) => [q.nome, q])).values()];
export function citta(giri) { const o = new Map(); giri.forEach((g) => mete(g).forEach((q) => { const z = o.get(q.nome) || { n: q.nome, k: q.k, volte: 0 }; z.volte++; o.set(q.nome, z); })); return [...o.values()].sort((a, b) => b.volte - a.volte || a.n.localeCompare(b.n, 'it')); }
export const passaggi = (g) => g.c.filter((q) => !q.scalo).length - 1; // l'aeroporto è di passaggio
// Le linee da disegnare: il percorso vero se c'è, altrimenti da una città all'altra
export function linee(g) {
  const vere = g.v && tratteDi(g.v); if (vere) return vere;
  if (g.t) return g.t.map((t) => ({ volo: t.m === 'aereo', m: t.m, punti: [p2(t.da), p2(t.a)] }));
  return g.c.slice(1).map((q, i) => ({ volo: distanzaKm(g.c[i].p, q.p) > 400, m: 'altro', punti: [g.c[i].p, q.p] })).filter((q) => q.punti[0].join() !== q.punti[1].join());
}
export const mosseDi = (g) => (g.v && kmMosse(g.v) > 1 ? g.v.mosse : g.t || []);
export const titolo = (g) => (g.v ? g.v.nome : mete(g).slice(0, 3).map((q) => q.nome).join(', ') || g.c[g.c.length - 1].nome);
const quantiKm = (km) => `${quanti(km)} km`;
const segni = (g) => perMezzo(mosseDi(g)).filter((z) => z.m !== 'piedi' && z.m !== 'altro').slice(0, 3).map((z) => icona(z.m, 16));

export async function apriGiri(anno) {
  const aer = await aeroporti(), tutti = giriDi('', aer), anni = [...new Set(tutti.map((g) => g.dal.slice(0, 4)))].sort().reverse(); if (!anno) [anno] = anni; let solo = '';
  apriFoglio({ nome: 'giri', titolo: 'I tuoi spostamenti', corpo: (c, f) => {
    if (!anno) { metti(c, [h('p.vuoto', 'Segna un viaggio con la data e qui vedi il giro che hai fatto.'), daGoogle()]); return; }
    const l = giriDi(anno, aer), ct = citta(l), km = l.reduce((s, q) => s + q.km, 0), n = l.reduce((s, q) => s + passaggi(q), 0), mostra = solo ? l.filter((g) => mete(g).some((q) => q.nome === solo)) : l, mesi = [...new Set(mostra.map((g) => g.dal.slice(0, 7)))];
    metti(c, [anni.length > 1 ? h('div.etichette', { role: 'group' }, anni.map((a) => h('button.etichetta', { type: 'button', 'aria-pressed': String(a === anno), onclick: () => { anno = a; solo = ''; f.ridisegna(); } }, a))) : null,
      h('p.testo', { style: 'margin-top:14px' }, tx`Nel ${anno}: ${plurale(n, 'spostamento', 'spostamenti')} fra ${plurale(ct.length, 'città', 'città')}, ${quantiKm(km)}.`),
      l.length ? bottone('.primario', 'percorso', 'Vedi tutto sulla mappa', () => { chiudiTutti(); tuttiSullaMappa(anno, l, km, n); }) : null,
      ct.length > 1 ? h('div.etichette.citta-anno', { role: 'group', 'aria-label': 'Città' }, ct.map((q) => h('button.etichetta', { type: 'button', 'aria-pressed': String(q.n === solo), onclick: () => { solo = solo === q.n ? '' : q.n; f.ridisegna(); } }, q.n, q.volte > 1 ? h('span.volte', String(q.volte)) : null))) : null,
      mesi.map((m) => h('section.sezione', h('h3.mese', new Date(m + '-15T12:00:00').toLocaleDateString(LOC, { month: 'long' })), h('ol.giri', mostra.filter((g) => g.dal.startsWith(m)).map(rigaGiro)))),
      dati.tragitti.length ? null : daGoogle(),
      dati.zona ? null : h('p.piccolo-testo', { style: 'margin-top:14px' }, 'Dimmi in che città vivi, in Altro: i giri partiranno da lì.')]);
  } });
}
const daGoogle = () => h('div.nota-strana', { style: 'margin-top:20px' }, h('p.testo', 'Qui ci sono solo i viaggi e i posti che hai segnato. Per vedere anche le giornate e i giri brevi dammi il file degli Spostamenti di Google.'), bottone('.secondario', 'cronologia', 'Scegli il file', () => import('./cronologia.js').then((m) => m.apriCronologia())));
const rigaGiro = (g) => h('li', h('button.voce', { type: 'button', onclick: () => (g.v ? apriViaggio(g.v.id) : g.t ? apriGiro(g) : schedaPosto(g.posti[0].id)) }, h('span.testi', h('b', [...new Set(g.c.filter((q) => !q.casa).map((z) => z.k).filter(Boolean))].slice(0, 4).map((k) => info(k).f).join(' '), ' ', titolo(g)), rigaCatena(g.c), h('small.con-mezzi', [periodo(g.dal, g.al), quantiKm(g.km)].join(', '), segni(g))), icona('avanti', 18)));

// Un giro del registro: ogni tragitto si corregge o si toglie, oppure il giro diventa un viaggio
function apriGiro(g) {
  let aperta = ''; const ids = g.t.map((t) => t.id);
  apriFoglio({ nome: 'giro', titolo: titolo(g), sotto: periodo(g.dal, g.al), vivo: false, corpo: (c, f) => {
    const l = dati.tragitti.filter((t) => ids.includes(t.id) && !t.x); if (!l.length) { setTimeout(() => chiudiFoglio(f)); return; }
    metti(c, [h('p.testo', 'Tocca un tragitto per cambiare mezzo o toglierlo.'), h('ol.tratte', l.map((t) => { const ap = aperta === t.id, aria = distanzaKm(p2(t.da), p2(t.a)); return h('li.tratta' + (ap ? '.aperta' : ''), h('button.voce', { type: 'button', 'aria-expanded': String(ap), onclick: () => { aperta = ap ? '' : t.id; f.ridisegna(); } }, h('span.segno', icona(t.m === 'altro' ? 'altro_mezzo' : t.m)), h('span.testi', h('b', h('span.catena', h('span', t.da.n), icona('avanti', 14), h('span', t.a.n))), h('small', [t.m === 'altro' ? dico('Non so con che mezzo') : dico(MEZZI[t.m]), quantiKm(t.km), t.min ? tempo(t.min) : ''].filter(Boolean).join(', '))), icona(ap ? 'chiudi' : 'matita', 18)),
      ap ? h('div.cambia', h('div.etichette', { role: 'group', 'aria-label': 'Mezzo' }, Object.keys(MEZZI).map((m) => h('button.etichetta', { type: 'button', 'aria-pressed': String(m === t.m), onclick: () => { aperta = ''; cambia({ t: 'tragitto', id: t.id, m, km: m === 'aereo' ? aria : t.m === 'aereo' ? aria * 1.2 : t.km }); f.ridisegna(); } }, icona(m === 'altro' ? 'altro_mezzo' : m, 18), MEZZI[m]))), bottone('.testuale.pericolo', 'cestino', 'Togli questo tragitto', () => { const an = cambiaAnnullabile({ t: 'tragitto', id: t.id, x: 1 }); avviso('Tragitto tolto', { azione: 'Annulla', fai: () => { an(); f.ridisegna(); } }); f.ridisegna(); })) : null); })),
      h('div.righe-bottoni', bottone('.secondario', 'viaggi', 'Fanne un viaggio', () => { const id = viaggioDaGiro(g, l); chiudiFoglio(f); apriViaggio(id); }))]);
  } });
}
function viaggioDaGiro(g, l) {
  const id = uid('v'), ms = mete(g), paesi = [...new Set(ms.map((q) => q.k).filter(Boolean))], nuovi = paesi.filter((k) => !visto(k));
  cambiaAnnullabile({ t: 'insieme', ops: [...nuovi.map((k) => ({ t: 'gratta', k, data: g.dal })), { t: 'viaggio', v: { id, nome: titolo(g), dal: g.dal, al: g.al, nota: '', con: [], paesi, mosse: l.map((t) => ({ m: t.m, g: t.g, km: t.km, min: t.min, p: codifica([p2(t.da), p2(t.a)]), c: t.c })) } },
    ...ms.map((q) => { const p = dati.posti.find((x) => !x.viaggio && x.data >= g.dal && x.data <= g.al && distanzaKm(p2(x), q.p) < 15), t = l.find((x) => x.a.n === q.nome); return { t: 'posto', p: p ? { ...p, viaggio: id } : { id: uid(), nome: q.nome, lat: q.p[1], lon: q.p[0], paese: q.k, regione: '', data: t ? t.g : g.dal, viaggio: id, nota: '' } }; })] });
  return id;
}
function tuttiSullaMappa(anno, l, km, n) {
  const tr = l.flatMap(linee), mostra = () => mostraPercorso([], tr); mostra();
  $('basso').replaceChildren(h('div.cartellino', h('span.testi', h('h3', tx`I tuoi spostamenti del ${anno}`), h('p.piccolo-testo', `${plurale(n, 'spostamento', 'spostamenti')}, ${quantiKm(km)}`)), h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Rivedi il percorso', onclick: mostra }, icona('cronologia')), h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Togli il percorso', onclick: chiudiSopra }, icona('chiudi'))));
}
