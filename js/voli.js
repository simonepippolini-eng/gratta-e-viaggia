// I voli: dal numero si sa la compagnia e da dove a dove; dalla rotta vera, se si trova, si sa a che ora si è staccato, quanto è salito e che strada ha fatto.
import { dico, tx, LOC } from './lingua.js';
import { oggi, isoDi, leggiLS, scriviLS, dataLunga, semplifica, avvisa } from './base.js';
import { h, metti, bottone, apriFoglio, chiudiFoglio, avviso, foglioAperto } from './fogli.js';
import { icona } from './icone.js';
import { dati, cambia, dateViaggio, viaggioVero, viaggioDi } from './dati.js';
import { distanzaKm, paeseDi } from './geo.js';
import { codifica, decodifica, lunghezza, snellisci } from './mosse.js';
import { percorsoDi, tratteDelGiorno, mettiOrologio, tuttiVoli } from './percorsi.js';
import { aeroporti, vicinoA } from './spostamenti.js';
import { aggiornaGiorno, mettiVolo } from './colma.js';
import { profiloVolo } from './marcia.js';
import { app } from './diario.js';
import { cercaStrada, sicuro, PRIMA } from './rotte.js';

const ORA = 36e5, MIN = 6e4, G = 864e5, NUMERI = 'https://api.adsbdb.com/v0/';
const piu = (g, n) => new Date(Date.parse(g + 'T12:00:00Z') + n * G).toISOString().slice(0, 10);
export const oraDi = (m) => `${Math.floor((((m % 1440) + 1440) % 1440) / 60)}:${String(Math.floor((((m % 1440) + 1440) % 1440) % 60)).padStart(2, '0')}`;
export const duraDi = (min) => { const o = Math.floor(min / 60), m = Math.round(min % 60); return o ? (m ? `${o} h ${m} min` : `${o} h`) : `${Math.max(1, m)} min`; };

// ---------- Gli aeroporti ----------
let sigle = null; // sigla di tre lettere → { i sigla di quattro, q quota, z fuso }
const caricaSigle = () => sigle || (sigle = fetch('dati/icao.json').then((r) => r.json()).then((d) => new Map(d.a.split(' ').map((s) => { const [, c, i, q, z] = /^(\w{3})(\w{4})(\d+)(?:,(\d+))?$/.exec(s) || []; return [c, { i, q: +q, z: z ? d.z[+z] : '' }]; }))).catch(() => { sigle = null; return new Map(); }));
const daElenco = (a, s) => ({ c: a[0], n: a[1], p: [a[2], a[3]], ...((s.get(a[0]) || {}).i ? { i: s.get(a[0]).i, q: s.get(a[0]).q } : {}) });
export async function portoVicino(p, km = 30) { const [l, s] = await Promise.all([aeroporti(), caricaSigle()]), a = vicinoA(l, p, km); return a ? daElenco(a, s) : null; }
// Il fuso di un posto qualunque: quello dell'aeroporto più vicino
export async function istanteLi(g, o, p) { const a = await portoVicino(p, 250); return istante(g, o, a ? await fusoDi(a) : ''); }
export async function minutoLi(t, p) { const a = await portoVicino(p, 250); return locale(t, a ? await fusoDi(a) : ''); }
const fusoDi = async (z) => ((await caricaSigle()).get(z.c) || {}).z || '';
// Minuti di differenza da Greenwich, in quel fuso e in quel momento
function scarto(t, fuso) { if (!fuso) return -new Date(t).getTimezoneOffset(); try { const o = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: fuso, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(new Date(t)).map((q) => [q.type, +q.value])); return Math.round((Date.UTC(o.year, o.month - 1, o.day, o.hour, o.minute) - Math.floor(t / MIN) * MIN) / MIN); } catch (e) { return -new Date(t).getTimezoneOffset(); } }
const istante = (g, o, fuso) => { const t = Date.parse(g + 'T00:00:00Z') + o * MIN; return t - scarto(t - scarto(t, fuso) * MIN, fuso) * MIN; };
const locale = (t, fuso) => { const x = new Date(t + scarto(t, fuso) * MIN); return { g: x.toISOString().slice(0, 10), o: x.getUTCHours() * 60 + x.getUTCMinutes() }; };
// L'arrivo, all'ora del posto dove si atterra
export async function arrivoLocale(w) { return locale(istante(w.g, w.o, await fusoDi(w.da)) + w.min * MIN, await fusoDi(w.a)); }

// ---------- Il numero ----------
// «fr 194», «FR-0194», «EZY38KD»: la forma che capiscono tutti. '' se non è un numero di volo
export function numeroVolo(s) { const q = /^([A-Z]{3}|[A-Z][A-Z\d]|\d[A-Z])0*(\d{1,4}[A-Z]{0,2})$/.exec(String(s || '').toUpperCase().replace(/[^A-Z\d]/g, '')); return q ? q[1] + q[2] : ''; }
export const scriviNumero = (n) => String(n || '').replace(/^([A-Z]{3}(?=\d)|[A-Z\d]{2})/, '$1 ');
const nomeCompagnia = (l, g) => (l.icao === 'AZA' && g >= '2021-10-15' ? 'ITA Airways' : l.name || '');
// { n, cs, ag, da, a }, null se nessuno lo conosce. Senza rete dice errore. Al servizio va solo il numero del volo
export async function cercaNumero(n, g = oggi()) {
  const presi = leggiLS('gev.voli-numeri', {}) || {}; let r = presi[n];
  if (!r) { const q = await fetch(`${NUMERI}callsign/${encodeURIComponent(n)}`, { signal: AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined }); if (q.status === 404 || q.status === 400) return null; if (!q.ok) throw new Error('voli'); r = (await q.json()).response.flightroute; if (!r || !r.origin || !r.destination) return null; const k = Object.keys(presi); if (k.length > 60) delete presi[k[0]]; presi[n] = r; scriviLS('gev.voli-numeri', presi); }
  const [l, s] = await Promise.all([aeroporti(), caricaSigle()]), porto = (z) => { const a = l.find((q) => q[0] === z.iata_code); return a ? { ...daElenco(a, s), i: z.icao_code } : { c: z.iata_code || z.icao_code, n: z.municipality || z.name, p: [z.longitude, z.latitude], i: z.icao_code, q: Math.round(z.elevation * 0.3048) }; };
  return { n, cs: r.callsign_icao || '', ag: nomeCompagnia(r.airline || {}, g), da: porto(r.origin), a: porto(r.destination) };
}
const stima = (km) => Math.round(km / 13 + 28); // rullaggio, salita e discesa, poi ottocento all'ora

// ---------- Salvare ----------
// Il volo sta nel percorso di quel giorno, al posto della tratta che copre; i viaggi di quel giorno si aggiornano. w.vg: il viaggio da cui è stato messo, che vale anche se le date non tornano
export async function salvaVolo(w) {
  const prima = await percorsoDi(w.g).catch(() => null), era = prima ? tratteDelGiorno(prima) : []; await mettiOrologio([{ ...w, t: 'aereo', i: Date.now() }]);
  const dopo = await percorsoDi(w.g), ora = tratteDelGiorno(dopo), suoi = dati.viaggi.filter((v) => { const d = dateViaggio(v); return viaggioVero(v) && d.dal && d.dal <= w.g && (d.al || d.dal) >= w.g; }); suoi.forEach((v) => aggiornaGiorno(v, w.g, era, ora)); const vg = w.vg && viaggioDi(w.vg);
  if (vg && !suoi.includes(vg)) { if (w.via) { const q = voloIn(vg, w); if (q) cambia({ t: 'viaggio', v: { ...vg, mosse: vg.mosse.filter((x) => x !== q) } }); } else mettiVolo(vg, w); suoi.unshift(vg); }
  if (!suoi.length) { const t = await perAnno(w); if (t) cambia({ t: 'tragitti', l: w.via ? [] : [t], via: w.via ? [t.id] : [] }); } avvisa('percorsi'); return suoi[0] || null;
}
const voloIn = (v, w) => (v.mosse || []).find((q) => { if (q.m !== 'aereo' || !q.p || q.g !== w.g) return false; const p = decodifica(q.p); return distanzaKm(p[0], w.da.p) < 90 && distanzaKm(p[p.length - 1], w.a.p) < 90; });
// Lo stesso volo come l'hanno visto il telefono o Google quel giorno, anche se uno messo a mano gli sta sopra. vicino: il minuto a cui dovrebbe somigliare
export async function vistoIl(g, w, vicino = null) {
  const p = await percorsoDi(g).catch(() => null), l = ((p && p.s) || []).filter((q) => q[0] === 'aereo' || q[3] > 150).map(([m, o, min, km, z, x]) => ({ m, o, min, km, punti: decodifica(z), ...(x ? { x } : {}) })).filter((t) => t.punti.length > 1 && t.km / Math.max(t.min / 60, 0.1) > 120 && distanzaKm(t.punti[0], w.da.p) < 90 && distanzaKm(t.punti[t.punti.length - 1], w.a.p) < 90); if (!l.length) return null; const t = l.sort((a, b) => (vicino == null ? 0 : Math.abs(a.o - vicino) - Math.abs(b.o - vicino)))[0]; return { ...t, m: 'aereo' };
}
// Quello che si sa di un volo di un viaggio: lo stesso giorno (o quello accanto), gli stessi due posti
export async function voloDi(g, q) { const p = decodifica(q.p); for (const d of [g, piu(g, -1), piu(g, 1)]) { const v = await percorsoDi(d).catch(() => null), w = v && (v.w || []).find((a) => a.t === 'aereo' && !a.via && distanzaKm(a.da.p, p[0]) < 90 && distanzaKm(a.a.p, p[p.length - 1]) < 90); if (w) return w; } return null; }
// Un volo fuori dai viaggi conta comunque nell'anno
async function perAnno(w) { if (dati.tragitti.some((t) => t.m === 'aereo' && !t.x && Math.abs(Date.parse(t.g) - Date.parse(w.g)) <= G && distanzaKm([t.da.lon, t.da.lat], w.da.p) < 80 && distanzaKm([t.a.lon, t.a.lat], w.a.p) < 80 && t.id !== w.id)) return null; const c = (z) => ({ n: z.n, lat: z.p[1], lon: z.p[0], k: paeseDi(z.p[0], z.p[1], 15) }); return { id: w.id, g: w.g, o: Math.round(w.o), m: 'aereo', km: w.km, min: Math.round(w.min), da: c(w.da), a: c(w.a), f: 'd' }; }
export const togliVolo = (w) => salvaVolo({ ...w, via: 1 });
// Da quello che si sa (il numero, o i due aeroporti) al volo pronto da salvare. t: la tratta che il telefono ha già visto, se c'è
export function componiVolo({ g, o, trovato, da, a, t = null, id = '' }) {
  const D = da || trovato.da, A = a || trovato.a, visto = t && t.m === 'aereo' && t.punti.length > 2, km = visto ? t.km : Math.round(distanzaKm(D.p, A.p) * 10) / 10, sa = t ? t.o : o;
  return { t: 'aereo', id: id || `volo-${g}-${D.c}-${A.c}`, g, o: Math.round(sa == null ? 720 : sa), min: Math.round(t ? t.min : stima(km)), km, p: codifica(visto ? t.punti : [D.p, A.p]), x: (t && t.x) || {}, ...(visto ? { vera: 2 } : {}), ...(t && !t.circa ? {} : { circa: t || sa == null ? 2 : 1 }), n: trovato ? trovato.n : '', cs: trovato ? trovato.cs : '', ag: trovato ? trovato.ag : '', da: D, a: A, ...(t ? {} : { mano: 1 }) };
}

// ---------- La rotta vera ----------
// Sta nell'archivio aperto di adsb.lol, dal 2023 a mezz'ora fa: nessun account e nessuna chiave. Le chiamate le fa l'app Android, perché un sito non lo può leggere
export const puoCielo = () => { const a = app(); return !!(a && a.cielo && a.cielo.aperto); };
export const rottaPossibile = (w) => w.vera !== 1 && w.vera !== 3 && !!w.da && !!w.a && w.g >= PRIMA;
// Un volo che ha visto il telefono e di cui non si sa altro: bastano i due aeroporti e l'ora
export async function daTratta(g, t) { const [da, a] = await Promise.all([portoVicino(t.punti[0], 60), portoVicino(t.punti[t.punti.length - 1], 60)]); return da && a && da.c !== a.c ? componiVolo({ g, da, a, t }) : null; }
// { fatto: volo } | { scegli: [voli] } | { no: 'presto' | 'niente' | 'rete' }. passo(u): a che punto è, da 0 a 1
export async function cercaRotta(w, passo = null) {
  const [fuso, dopo] = await Promise.all([fusoDi(w.da), fusoDi(w.a)]), parte = istante(w.g, w.o, fuso), sera = istante(w.g, 1439, fuso);
  const largo = [], F = (x) => largo.push(x); if (w.circa !== 2) { if (w.circa !== 1) F({ a: parte - 20 * MIN, b: parte + w.min * MIN + 20 * MIN, parte }); F({ a: parte - 3 * ORA, b: parte + w.min * MIN + 4 * ORA, parte, chiedi: w.circa !== 1 }); } F({ a: istante(w.g, 0, fuso), b: sera + (w.min + 90) * MIN, ultimo: sera, libero: true, chiedi: w.circa !== 2 });
  if (largo[0].a > Date.now()) return { no: 'presto' }; const gia = new Map(); let no = 'niente'; // le fotografie già scaricate valgono anche per il giro dopo
  try {
    for (let i = 0; i < largo.length; i++) { // prima all'ora che si sa, poi qualche ora attorno, poi tutta la giornata
      const f = largo[i], r = await cercaStrada(w, f, (via) => app().cielo.prendi(via), passo && ((u) => passo((i + u) / largo.length)), gia); if (!r.l.length) { no = r.no || 'niente'; if (no === 'rete' || no === 'presto') break; continue; } const oraLi = (t, z) => oraDi(locale(t, z).o); r.l.forEach((q) => { q.ore = `${oraLi(q.parte, fuso)} – ${oraLi(q.arriva, dopo)}`; });
      return !f.chiedi && sicuro(r.l, f) ? { fatto: await prendiRotta(w, r.l[0]) } : { scegli: r.l.slice(0, 12).sort((x, y) => x.parte - y.parte) };
    } return { no };
  } catch (e) { return { no: 'rete' }; }
}
// Un volo scelto: la sua strada, che aereo era e, dalle prime tre lettere del nominativo, la compagnia
export async function prendiRotta(w, q) {
  const pr = profiloVolo(q.l); if (!pr) throw new Error('rotta'); pr.dec = q.dec; pr.att = q.att; let ag = w.ag || ''; if (!ag && /^[A-Z]{3}\d/.test(q.cs)) try { const r = await fetch(`${NUMERI}airline/${q.cs.slice(0, 3)}`, { signal: AbortSignal.timeout ? AbortSignal.timeout(12000) : undefined }); if (r.ok) { const z = (await r.json()).response; ag = String((Array.isArray(z) ? z[0] : z).name || '').slice(0, 40); } } catch (e) { /* si vive anche senza */ }
  return { ...(await conRotta(w, q.l, pr, q.parte, q.arriva)), ag, ae: q.tipo, rg: String(q.r || '').slice(0, 12), vera: 1, cs: q.cs || w.cs || '', hx: q.hx };
}
// La strada vera dentro al volo: ore di decollo e atterraggio, chilometri fatti, velocità e quote. primo, ultimo: quando comincia e finisce, se non si vede la pista
async function conRotta(w, l, pr, primo, ultimo) {
  const fuso = await fusoDi(w.da), a0 = pr.dec ? pr.dec.t : primo, b0 = pr.att ? pr.att.t : ultimo, dove = locale(a0, fuso), min = Math.max(5, Math.round((b0 - a0) / MIN)), pt = snellisci([w.da.p, ...l.map((x) => x.p), w.a.p], 0.003), rel = (t) => Math.round((t - a0) / MIN), s = profiloVolo(l.filter((x) => x.t >= a0 - MIN && x.t <= b0 + MIN)) || pr, { circa, ...resto } = w;
  const x = { v: s.v || [], ...(s.q ? { q: s.q } : {}), ...(s.vm ? { vm: s.vm } : {}), ...(pr.dec ? { dec: [rel(pr.dec.t), pr.dec.v] } : {}), ...(pr.att ? { att: [rel(pr.att.t), pr.att.v] } : {}) }, suo = dove.g === w.g || !!circa; return { ...resto, g: suo ? dove.g : w.g, o: suo ? dove.o : w.o, min, km: Math.round(lunghezza(pt) * 10) / 10, p: codifica(pt), x };
}
// Il file di Flightradar24 (KML, CSV) o di FlightAware (KML), o un GPX: per i voli di più di un mese fa. null se dentro non c'è un volo su quella tratta
export async function rottaDaFile(file, w) {
  const s = await file.text(), l = []; if (/<kml|<gpx/i.test(s.slice(0, 2000))) {
    const d = new DOMParser().parseFromString(s, 'text/xml'), T = (e, n) => [...e.getElementsByTagNameNS('*', n)], tr = T(d, 'Track').find((e) => T(e, 'coord').length > 5);
    if (tr) { const c = T(tr, 'coord'), t = T(tr, 'when'); c.forEach((e, i) => { const [x, y, z] = e.textContent.trim().split(/\s+/).map(Number); if (t[i]) l.push({ t: Date.parse(t[i].textContent.trim()), p: [x, y], q: z, v: null }); }); }
    else if (T(d, 'trkpt').length) T(d, 'trkpt').forEach((e) => { const t = T(e, 'time')[0], z = T(e, 'ele')[0]; if (t) l.push({ t: Date.parse(t.textContent), p: [+e.getAttribute('lon'), +e.getAttribute('lat')], q: z ? +z.textContent : null, v: null }); });
    else T(d, 'Placemark').forEach((e) => { const t = T(e, 'when')[0], c = T(e, 'coordinates')[0]; if (!t || !c) return; const [x, y, z] = c.textContent.trim().split(',').map(Number); l.push({ t: Date.parse(t.textContent.trim()), p: [x, y], q: z, v: null }); });
  } else s.split(/\r?\n/).slice(1).forEach((r) => { const q = /^(\d{9,10}),([^,]*),([^,]*),"?(-?[\d.]+),\s*(-?[\d.]+)"?,(-?\d+),(\d+)/.exec(r); if (q) l.push({ t: +q[1] * 1000, p: [+q[5], +q[4]], q: Math.round(q[6] * 0.3048), v: Math.round(q[7] * 1.852), terra: +q[6] <= 0 }); });
  const P = l.filter((x) => x.t > 0 && isFinite(x.p[0]) && isFinite(x.p[1])).sort((a, b) => a.t - b.t); if (P.length < 6 || distanzaKm(P[0].p, w.da.p) > 120 || distanzaKm(P[P.length - 1].p, w.a.p) > 120) return null; const pr = profiloVolo(P); return pr ? { ...(await conRotta({ ...w, circa: 1 }, P, pr, P[0].t, P[P.length - 1].t)), vera: 3 } : null;
}
// La rotta trovata prende il posto del volo; se era partito il giorno prima, si sposta
export async function mettiRotta(w, v) { if (v.g !== w.g) await togliVolo(w); return salvaVolo(v); }
// A ogni apertura: i voli che aspettano la rotta vera, tre alla volta. Chi non sa a che ora è partito si cerca solo quando lo chiede la persona: sono molte più fotografie
export async function aggiornaVoli() {
  for (const w of (await tuttiVoli()).filter((x) => x.mano && x.circa && x.da && x.a)) { const t = await vistoIl(w.g, w); if (t) await salvaVolo({ ...componiVolo({ g: w.g, trovato: { n: w.n, cs: w.cs, ag: w.ag }, da: w.da, a: w.a, t, id: w.id }), ...(w.vg ? { vg: w.vg } : {}) }); } // messi a mano senza l'ora, mentre il telefono la sapeva
  if (!navigator.onLine || !puoCielo() || (navigator.connection && navigator.connection.saveData)) return 0; const prove = leggiLS('gev.voli-prove', {}) || {}, l = (await tuttiVoli()).filter((w) => rottaPossibile(w) && w.circa !== 2); let n = 0, fatti = 0;
  for (let i = 0; i < 10; i++) { const g = piu(oggi(), -i), p = await percorsoDi(g).catch(() => null); if (p) for (const t of tratteDelGiorno(p)) if (t.m === 'aereo' && !t.w && !t.circa && t.punti.length > 1) { const w = await daTratta(g, t); if (w && w.circa !== 2) l.push(w); } }
  for (const w of l.sort((x, y) => y.g.localeCompare(x.g))) { const p = prove[w.id] || [0, 0]; if (p[0] >= 3 || Date.now() < p[1]) continue; if (fatti++ >= 3) break; const r = await cercaRotta(w); if (r.no === 'rete') break; prove[w.id] = r.no === 'presto' ? [p[0], Date.now() + 40 * MIN] : [p[0] + 1, Date.now() + 20 * ORA]; if (r.fatto) { await mettiRotta(w, r.fatto); n++; } }
  scriviLS('gev.voli-prove', prove); return n;
}

// ---------- Sei atterrato? ----------
// Un volo degli ultimi giorni che il telefono ha visto e di cui non si sa ancora il numero: si chiede una volta
const CHIESTI = 'gev.voli-chiesti', chiave = (g, t) => `${g}|${Math.round(t.o / 30)}`;
export async function voloDaChiedere() {
  const chiesti = leggiLS(CHIESTI, []) || [], gia = (g, q) => [-1, 0, 1].some((d) => chiesti.includes(`${g}|${Math.round(q.o / 30) + d}`)); for (let i = 0; i < 4; i++) { const g = piu(oggi(), -i), p = await percorsoDi(g).catch(() => null); if (!p) continue; const t = tratteDelGiorno(p).filter((q) => q.m === 'aereo' && (!q.w || (q.w.vera === 1 && !q.w.n && !q.w.mano)) && q.punti.length > 1 && !gia(g, q)).pop(); if (t) return { g, t }; } return null;
}
export async function dilloVolo() { if (foglioAperto()) return false; const q = await voloDaChiedere(); if (!q || foglioAperto()) return false; scriviLS(CHIESTI, [...(leggiLS(CHIESTI, []) || []), chiave(q.g, q.t)].slice(-40)); apriVolo({ g: q.g, t: q.t, w: q.t.w || null, atterrato: true }); return true; }

// ---------- Le schermate ----------
const cerca = (l, s, t) => { const q = semplifica(t); if (q.length < 2) return []; const p = (a) => { const n = semplifica(a[1]); return a[0].toLowerCase() === q ? 0 : n.startsWith(q) ? 1 : n.split(/[^a-z0-9]+/).some((x) => x.startsWith(q)) ? 2 : 9; }; return l.map((a) => [p(a), a]).filter((x) => x[0] < 9).sort((x, y) => x[0] - y[0] || x[1][1].localeCompare(y[1][1])).slice(0, 5).map((x) => daElenco(x[1], s)); };
// La carta d'imbarco: da dove a dove, con chi
export const biglietto = (w, sotto = '') => h('div.biglietto', h('div', h('b', w.da.c), h('span', w.da.n)), h('div.rotta', icona('aereo', 22), sotto ? h('small', sotto) : null), h('div', h('b', w.a.c), h('span', w.a.n)));
// Mettere un volo, o dire il numero di uno che il telefono ha visto. t: la tratta già vista; w: un volo già salvato da completare; atterrato: è la domanda all'arrivo
export async function apriVolo({ g = oggi(), t = null, w = null, atterrato = false, fatto = null, viaggio: del = '' } = {}) { // del: il viaggio da cui si mette
  const [l, s] = await Promise.all([aeroporti(), caricaSigle()]), capi = t ? await Promise.all([portoVicino(t.punti[0], 60), portoVicino(t.punti[t.punti.length - 1], 60)]) : [null, null];
  let num = (w && w.n) || '', giorno = g, ora = w && w.circa !== 2 ? oraDi(w.o).padStart(5, '0') : '', trovato = null, cercato = '', da = capi[0] || (w && w.da), a = capi[1] || (w && w.a), aMano = false, gira = false, errore = '', manca = false, senzaOra = false; // manca: il numero c'è, l'ora no
  const f0 = apriFoglio({ nome: 'volo', titolo: atterrato ? 'Ah, bello: stavi in aereo quindi, eh?' : t || w ? 'Che volo era?' : 'Un volo che hai preso', vivo: false, corpo: (c, f) => {
    const campo = h('input', { type: 'text', value: num, maxlength: 9, placeholder: 'FR 194', autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'search', 'aria-label': 'Numero del volo', oninput: (e) => { num = e.target.value; }, onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); trova(f); } } });
    const mieiCapi = da && a ? { da, a } : null, lontano = trovato && t && mieiCapi && (distanzaKm(trovato.da.p, da.p) > 90 || distanzaKm(trovato.a.p, a.p) > 90), W = trovato ? { da: lontano ? da : trovato.da, a: lontano ? a : trovato.a } : mieiCapi;
    const quando = t ? null : h('div.due-campi', h('label.campo', h('span', 'Giorno'), h('input', { type: 'date', max: oggi(), min: '1970-01-01', value: giorno, onchange: (e) => { if (e.target.value) giorno = e.target.value; } })), h('label.campo', h('span', 'Ora di partenza'), h('input', { type: 'time', value: ora, onchange: (e) => { ora = e.target.value; } })), h('p.piccolo-testo', { style: 'grid-column:1/-1;margin:0' }, 'Va bene anche all\'incirca: serve a trovare proprio il tuo, se quel giorno ce n\'era più di uno.'), manca ? h('p.testo.attenzione', { style: 'grid-column:1/-1;margin:0', role: 'alert' }, 'Manca l\'ora di partenza: sta sulla carta d\'imbarco. Senza, non so qual era il tuo volo di quel giorno.') : null);
    const scegliPorto = (nome, z, metti1) => { const lista = h('div.lista'), i = h('input', { type: 'search', value: z ? `${z.c} ${z.n}` : '', placeholder: 'Città o sigla', autocomplete: 'off', 'aria-label': nome, oninput: () => { metti((lista.replaceChildren(), lista), cerca(l, s, i.value).map((p) => h('button.voce', { type: 'button', onclick: () => { metti1(p); f.ridisegna(); } }, h('span.segno', p.c), h('span.testi', h('b', p.n))))); } }); return h('label.campo', h('span', nome), i, lista); };
    metti(c, [
      atterrato ? h('p.testo', da && a ? tx`Partito da ${da.n} alle ${oraDi(t.o)}, atterrato a ${a.n} dopo ${duraDi(t.min)}. Ti ricordi il numero del volo?` : tx`Partito alle ${oraDi(t.o)}, a terra dopo ${duraDi(t.min)}. Ti ricordi il numero del volo?`) : h('p.testo', 'Il numero sta sulla carta d\'imbarco: due lettere e qualche cifra. Da lì so la compagnia e la tratta.', del && viaggioDi(del) ? ` ${tx`Lo metto in «${viaggioDi(del).nome}».`}` : ''),
      h('div.campo-numero', campo, bottone('.primario', 'cerca', gira ? 'Cerco…' : 'Cerca', () => trova(f), gira ? { disabled: true } : {})), errore ? h('p.testo.attenzione', { role: 'status' }, errore) : null, quando,
      trovato ? h('section.sezione', biglietto(trovato, trovato.ag || scriviNumero(trovato.n)), lontano ? h('p.testo.attenzione', tx`Oggi quel numero fa ${trovato.da.n} – ${trovato.a.n}, ma il telefono ti ha visto da ${da.n} a ${a.n}. Se il numero è giusto tengo la tua tratta.`) : null) : aMano || (!t && !w && errore && cercato) ? h('section.sezione', h('h3', 'Da dove a dove?'), scegliPorto('Partenza', da, (p) => { da = p; }), scegliPorto('Arrivo', a, (p) => { a = p; })) : null,
      h('div.righe-bottoni', W && (trovato || aMano || errore) ? bottone('.primario', 'aereo', t || w ? 'Salva il volo' : 'Aggiungi il volo', () => salva(W, f)) : null, manca && W ? bottone('.testuale', null, 'L\'ora non me la ricordo', () => { senzaOra = true; salva(W, f); }) : null, atterrato && !trovato ? bottone('.secondario', null, 'Non me lo ricordo', () => { avviso('Va bene: il volo resta, e il numero lo puoi mettere quando vuoi', { ms: 5000 }); chiudiFoglio(f); }) : null, !t && !w && !aMano && !trovato ? bottone('.testuale', null, 'Non ricordo il numero', () => { aMano = true; f.ridisegna(); }) : null),
      atterrato ? bottone('.testuale', null, 'Non era un aereo', () => { chiudiFoglio(f); import('./tratta.js').then((m) => m.apriTratta(g, t, { correggi: true })); }) : null]);
  } });
  async function trova(f) {
    const n = numeroVolo(num); trovato = null; errore = ''; if (!n) { errore = dico('Non sembra un numero di volo: di solito è come FR 194 o U2 3841.'); f.ridisegna(); return; } gira = true; cercato = n; f.ridisegna();
    try { trovato = await cercaNumero(n, giorno); if (!trovato) errore = tx`Il ${scriviNumero(n)} non lo conosce nessuno: capita con i voli stagionali o di qualche anno fa. ${t || (da && a) ? dico('Lo salvo con la tua tratta.') : dico('Dimmi tu gli aeroporti.')}`; } catch (e) { errore = dico('Non riesco a cercarlo adesso: controlla la connessione e riprova.'); }
    gira = false; if (!f.chiuso) f.ridisegna();
  }
  async function salva(W, f) {
    const n = numeroVolo(num), m = /^(\d\d):(\d\d)$/.exec(ora), tr = trovato || (n ? { n, cs: '', ag: '' } : null); let v; const min = m ? +m[1] * 60 + +m[2] : null, altro = w && w.vera && !t && (giorno !== w.g || (m && Math.abs(min - w.o) > 5) || W.da.c !== w.da.c || W.a.c !== w.a.c); // la strada vera trovata prima era di un altro volo
    if (!t && !m && !senzaOra && !(w && w.vera) && !(await vistoIl(giorno, W))) { manca = true; f.ridisegna(); const e = f.corpoEl.querySelector('input[type=time]'); if (e) e.focus(); return; }
    if (altro) v = { ...componiVolo({ g: giorno, o: m ? min : w.o, trovato: tr || { n: w.n, cs: w.cs, ag: w.ag }, da: W.da, a: W.a, id: w.id }), ...(w.vg ? { vg: w.vg } : {}) };
    else if (w && !w.vera && !t && !m) { const visto = await vistoIl(giorno, W); if (visto) { v = { ...componiVolo({ g: giorno, trovato: tr || { n: w.n, cs: w.cs, ag: w.ag }, da: W.da, a: W.a, t: visto, id: w.id }), ...(w.vg ? { vg: w.vg } : {}) }; } }
    if (v) { /* fatto */ } else if (w) v = { ...w, ...(tr ? { n: tr.n, cs: tr.cs, ag: tr.ag || w.ag } : {}), da: W.da, a: W.a, ...(w.vera ? {} : { p: codifica([W.da.p, W.a.p]), km: Math.round(distanzaKm(W.da.p, W.a.p) * 10) / 10, ...(t ? {} : { g: giorno, ...(m ? { o: +m[1] * 60 + +m[2], circa: 1 } : {}) }) }) }; else { const o = m ? +m[1] * 60 + +m[2] : null, visto = t || await vistoIl(giorno, W, o); v = componiVolo({ g: giorno, o, trovato: tr, da: W.da, a: W.a, t: visto }); if (del) v.vg = del; } // se il telefono ti ha visto in volo su quella tratta, l'ora giusta è la sua
    const viaggio = w ? await mettiRotta(w, v) : await salvaVolo(v); chiudiFoglio(f); avviso(viaggio ? tx`Volo salvato in «${viaggio.nome}»` : 'Volo salvato. Quel giorno non eri in viaggio: lo trovi in Attività, «I tuoi voli»', { ms: viaggio ? 4000 : 7000 }); if (fatto) fatto(v); else import('./tratta.js').then((q) => q.apriTratta(v.g, { o: v.o, m: 'aereo', id: v.id }));
  }
  return f0;
}
// Tutti i voli, dal più recente
export async function apriVoli() {
  let l = null; const f0 = apriFoglio({ nome: 'voli', titolo: 'I tuoi voli', vivo: true, corpo: (c, f) => {
    if (!l) { metti(c, [h('p.vuoto', 'Guardo…')]); return; } const km = l.reduce((s, w) => s + w.km, 0), min = l.reduce((s, w) => s + w.min, 0), cp = new Set(l.map((w) => w.ag).filter(Boolean));
    metti(c, [l.length ? h('div.misure.ferme', h('div', icona('aereo', 20), h('b', String(l.length)), h('span', 'Voli')), h('div', icona('mondo', 20), h('b', `${Math.round(km).toLocaleString(LOC)} km`), h('span', 'In volo')), h('div', icona('cronologia', 20), h('b', `${Math.round(min / 60)} h`), h('span', 'Per aria')), cp.size ? h('div', icona('stella', 20), h('b', String(cp.size)), h('span', 'Compagnie')) : null) : h('p.testo', 'Qui stanno i voli che hai preso: quelli che il telefono ha visto e quelli che aggiungi tu col numero.'),
      h('div.righe-bottoni', bottone('.primario', 'piu', 'Aggiungi un volo', () => apriVolo({}))), h('div.lista', { style: 'margin-top:14px' }, l.map((w) => h('button.voce', { type: 'button', onclick: () => import('./tratta.js').then((m) => m.apriTratta(w.g, { o: w.o, m: 'aereo' })) }, h('span.segno', icona('aereo')), h('span.testi', h('b', `${w.da.c} – ${w.a.c}`, w.n ? h('em', scriviNumero(w.n)) : null), h('small', [dataLunga(w.g), w.ag, `${Math.round(w.km).toLocaleString(LOC)} km`].filter(Boolean).join(', '))), icona('avanti', 18))))]);
  } }); const leggi = async () => { l = await tuttiVoli(); const p = new Set(l.map((w) => `${w.g}|${Math.round(w.o)}`)); for (let i = 0; i < 60; i++) { const g = piu(oggi(), -i), q = await percorsoDi(g).catch(() => null); if (q) for (const t of tratteDelGiorno(q)) if (t.m === 'aereo' && !t.w && !p.has(`${g}|${Math.round(t.o)}`)) { const [x, y] = await Promise.all([portoVicino(t.punti[0], 60), portoVicino(t.punti[t.punti.length - 1], 60)]); if (x && y) l.push({ g, o: t.o, min: t.min, km: t.km, da: x, a: y, n: '', ag: '' }); } } l.sort((x, y) => y.g.localeCompare(x.g) || y.o - x.o); if (!f0.chiuso) f0.ridisegna(); }; leggi(); return f0;
}
const COSA = { rete: 'Non riesco a leggere l\'archivio dei voli adesso: controlla la connessione e riprova.', presto: 'È ancora presto: la strada di un volo arriva circa mezz\'ora dopo l\'atterraggio. La prendo da solo.', niente: 'Quel giorno i ricevitori non hanno visto questo volo: non tutto il cielo è coperto.' };
export const cosaDice = (k) => COSA[k] || COSA.rete;
// Dal sito non si può: lo fa l'app
export function serveApp() {
  const a = app(); apriFoglio({ nome: 'cielo', titolo: 'La rotta vera dei voli', vivo: false, corpo: (c) => metti(c, [h('p.testo', a ? 'Per questo serve l\'app Android aggiornata, dalla 2.19.' : 'Questa parte la fa l\'app Android. La rotta poi la vedi anche qui, se entri con lo stesso account.'), a && a.cerca ? h('div.righe-bottoni', bottone('.primario', 'aggiorna', 'Aggiorna l\'app', () => a.cerca())) : null]) });
}
