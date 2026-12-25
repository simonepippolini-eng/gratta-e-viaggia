// I tuoi spostamenti: ogni viaggio in una riga, da casa alle mete e ritorno. Conta la zona, non ogni paesino.
import { tx, LOC } from './lingua.js';
import { $, periodo, plurale, oggi } from './base.js';
import { h, metti, bottone, apriFoglio, chiudiTutti } from './fogli.js';
import { icona } from './icone.js';
import { info, distanzaKm } from './geo.js';
import { dati, dateViaggio, postiDelViaggio } from './dati.js';
import { tratteDi, kmMosse } from './mosse.js';
import { unisciVicine } from './spostamenti.js';
import { apriViaggio } from './viaggi.js';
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
export const chilometri = (v, c) => (kmMosse(v) > 1 ? kmMosse(v) : c.slice(1).reduce((s, q, i) => s + distanzaKm(c[i].p, q.p), 0));
const linee = (v, c) => tratteDi(v) || c.slice(1).map((q, i) => ({ volo: distanzaKm(c[i].p, q.p) > 250, m: 'altro', punti: [c[i].p, q.p] }));
export const rigaCatena = (c) => h('span.catena', c.flatMap((q, i) => [i ? icona('avanti', 14) : null, h(q.scalo || q.casa ? 'span.tenue' : 'span', q.nome)]));

export function giriDi(anno, aer = []) {
  return dati.viaggi.map((v) => ({ v, d: dateViaggio(v) })).filter((q) => q.d.dal && q.d.dal <= oggi() && q.d.dal.startsWith(anno)).sort((a, b) => a.d.dal.localeCompare(b.d.dal)).map((q) => { const c = catena(q.v, aer); return { ...q, c, km: chilometri(q.v, c) }; }).filter((q) => q.c.length);
}
export async function apriGiri(anno) {
  const aer = await aeroporti(), anni = [...new Set(dati.viaggi.map((v) => (dateViaggio(v).dal || '').slice(0, 4)).filter((a) => a && a <= oggi().slice(0, 4)))].sort().reverse(); if (!anno) [anno] = anni;
  apriFoglio({ nome: 'giri', titolo: 'I tuoi spostamenti', corpo: (c, f) => {
    if (!anno) { metti(c, [h('p.vuoto', 'Segna un viaggio con la data e qui vedi il giro che hai fatto.')]); return; }
    const l = giriDi(anno, aer), km = l.reduce((s, q) => s + q.km, 0);
    metti(c, [anni.length > 1 ? h('div.etichette', { role: 'group' }, anni.map((a) => h('button.etichetta', { type: 'button', 'aria-pressed': String(a === anno), onclick: () => { anno = a; f.ridisegna(); } }, a))) : null,
      h('p.testo', { style: 'margin-top:14px' }, tx`Nel ${anno}: ${plurale(l.length, 'viaggio', 'viaggi')}, ${Math.round(km).toLocaleString(LOC)} km.`),
      l.length ? bottone('.primario', 'percorso', 'Vedi tutto sulla mappa', () => { chiudiTutti(); tuttiSullaMappa(anno, l, km); }) : null,
      h('ol.giri', l.map((q) => h('li', h('button.voce', { type: 'button', onclick: () => apriViaggio(q.v.id) }, h('span.testi', h('b', [...new Set(q.c.map((z) => z.k).filter(Boolean))].slice(0, 4).map((k) => info(k).f).join(' '), ' ', q.v.nome), rigaCatena(q.c), h('small', [periodo(q.d.dal, q.d.al), `${Math.round(q.km).toLocaleString(LOC)} km`].join(', '))), icona('avanti', 18))))),
      dati.zona ? null : h('p.piccolo-testo', { style: 'margin-top:14px' }, 'Dimmi in che città vivi, in Altro: i giri partiranno da lì.')]);
  } });
}
function tuttiSullaMappa(anno, l, km) {
  const tr = l.flatMap((q) => linee(q.v, q.c)), mostra = () => mostraPercorso([], tr); mostra();
  $('basso').replaceChildren(h('div.cartellino', h('span.testi', h('h3', tx`I tuoi spostamenti del ${anno}`), h('p.piccolo-testo', `${plurale(l.length, 'viaggio', 'viaggi')}, ${Math.round(km).toLocaleString(LOC)} km`)), h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Rivedi il percorso', onclick: mostra }, icona('cronologia')), h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Togli il percorso', onclick: chiudiSopra }, icona('chiudi'))));
}
