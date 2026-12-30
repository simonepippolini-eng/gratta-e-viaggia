// I voli: dal numero si sa la compagnia e da dove a dove; dalla rotta vera, se si trova, si sa a che ora si è staccato, quanto è salito e che strada ha fatto.
import { dico, tx, LOC } from './lingua.js';
import { oggi, isoDi, leggiLS, scriviLS, dataLunga, semplifica, avvisa } from './base.js';
import { h, metti, bottone, apriFoglio, chiudiFoglio, avviso, foglioAperto } from './fogli.js';
import { icona } from './icone.js';
import { dati, cambia, dateViaggio, viaggioVero } from './dati.js';
import { distanzaKm, paeseDi } from './geo.js';
import { codifica, decodifica, lunghezza, snellisci } from './mosse.js';
import { percorsoDi, tratteDelGiorno, mettiOrologio, tuttiVoli } from './percorsi.js';
import { aeroporti, vicinoA } from './spostamenti.js';
import { aggiornaGiorno } from './colma.js';
import { profiloVolo } from './marcia.js';
import { app } from './diario.js';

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
// Il volo sta nel percorso di quel giorno, al posto della tratta che copre; i viaggi di quel giorno si aggiornano
export async function salvaVolo(w) {
  const prima = await percorsoDi(w.g).catch(() => null), era = prima ? tratteDelGiorno(prima) : []; await mettiOrologio([{ ...w, t: 'aereo', i: Date.now() }]);
  const dopo = await percorsoDi(w.g), ora = tratteDelGiorno(dopo), suoi = dati.viaggi.filter((v) => { const d = dateViaggio(v); return viaggioVero(v) && d.dal && d.dal <= w.g && (d.al || d.dal) >= w.g; }); suoi.forEach((v) => aggiornaGiorno(v, w.g, era, ora));
  if (!suoi.length) { const t = await perAnno(w); if (t) cambia({ t: 'tragitti', l: w.via ? [] : [t], via: w.via ? [t.id] : [] }); } avvisa('percorsi'); return suoi[0] || null;
}
// Quello che si sa di un volo di un viaggio: lo stesso giorno (o quello accanto), gli stessi due posti
export async function voloDi(g, q) { const p = decodifica(q.p); for (const d of [g, piu(g, -1), piu(g, 1)]) { const v = await percorsoDi(d).catch(() => null), w = v && (v.w || []).find((a) => a.t === 'aereo' && !a.via && distanzaKm(a.da.p, p[0]) < 90 && distanzaKm(a.a.p, p[p.length - 1]) < 90); if (w) return w; } return null; }
// Un volo fuori dai viaggi conta comunque nell'anno
async function perAnno(w) { if (dati.tragitti.some((t) => t.m === 'aereo' && !t.x && Math.abs(Date.parse(t.g) - Date.parse(w.g)) <= G && distanzaKm([t.da.lon, t.da.lat], w.da.p) < 80 && distanzaKm([t.a.lon, t.a.lat], w.a.p) < 80 && t.id !== w.id)) return null; const c = (z) => ({ n: z.n, lat: z.p[1], lon: z.p[0], k: paeseDi(z.p[0], z.p[1], 15) }); return { id: w.id, g: w.g, o: Math.round(w.o), m: 'aereo', km: w.km, min: Math.round(w.min), da: c(w.da), a: c(w.a), f: 'd' }; }
export const togliVolo = (w) => salvaVolo({ ...w, via: 1 });
// Da quello che si sa (il numero, o i due aeroporti) al volo pronto da salvare. t: la tratta che il telefono ha già visto, se c'è
function componiVolo({ g, o, trovato, da, a, t = null, id = '' }) {
  const D = da || trovato.da, A = a || trovato.a, visto = t && t.m === 'aereo' && t.punti.length > 2, km = visto ? t.km : Math.round(distanzaKm(D.p, A.p) * 10) / 10, sa = t ? t.o : o;
  return { t: 'aereo', id: id || `volo-${g}-${D.c}-${A.c}`, g, o: Math.round(sa == null ? 720 : sa), min: Math.round(t ? t.min : stima(km)), km, p: codifica(visto ? t.punti : [D.p, A.p]), x: (t && t.x) || {}, ...(visto ? { vera: 2 } : {}), ...(t && !t.circa ? {} : { circa: t || sa == null ? 2 : 1 }), n: trovato ? trovato.n : '', cs: trovato ? trovato.cs : '', ag: trovato ? trovato.ag : '', da: D, a: A };
}

// ---------- La rotta vera ----------
// La sanno i ricevitori dei volontari di OpenSky: serve un account gratuito della persona, e le chiamate le fa l'app. Il giorno stesso non c'è ancora: si aggiorna di notte
export const puoCielo = () => { const a = app(); return !!(a && a.cielo); };
export async function statoCielo() { const a = app(); if (!a || !a.cielo) return null; return a.cielo.stato().catch(() => null); }
const VECCHIA = 29; // giorni: dopo un mese le rotte non le tengono più
export const rottaPossibile = (w) => !w.vera && !!w.da.i && !!w.a.i && (Date.now() - Date.parse(w.g + 'T12:00:00')) / G < VECCHIA;
async function cielo(via) { const r = await app().cielo.prendi(via); if (r.codice === 404) return null; if (r.codice !== 200) { const e = new Error('cielo'); e.codice = r.codice; throw e; } return JSON.parse(r.testo); }
const cifre = (s) => String(s || '').trim().replace(/^[A-Z]{2,3}(?=\d)/, '');
// I voli che possono essere quello, dal più probabile. sicuro: il nominativo torna, oppure è l'unico a quell'ora
export function scegliVolo(l, w, parte) {
  const v = l.filter((q) => q.icao24 && q.firstSeen).map((q) => { const cs = (q.callsign || '').trim(), dt = Math.abs(q.firstSeen * 1000 - parte) / MIN; let p = 0; if (w.cs && cs === w.cs) p = 100; else if (w.cs && cs.slice(0, 3) === w.cs.slice(0, 3)) p = cifre(cs) === cifre(w.cs) ? 95 : 40; else if (!w.cs) p = 30; if (q.estDepartureAirport && q.estDepartureAirport === w.da.i) p += 8; if (q.estArrivalAirport && q.estArrivalAirport === w.a.i) p += 8; if (w.circa !== 2) p -= Math.min(60, dt / 3); return { q, cs, p, dt }; }).filter((z) => z.p > 0).sort((a, b) => b.p - a.p);
  const u = v[0], d = v[1], sicuro = !!u && ((w.cs && (u.cs === w.cs || cifre(u.cs) === cifre(w.cs)) && u.p > 50) || (w.circa !== 2 && u.dt <= 35 && (!d || u.p - d.p >= 12))); return { l: v.slice(0, 6).map((z) => z.q), sicuro };
}
// { fatto: volo } | { scegli: [voli] } | { no: 'domani' | 'niente' | 'chiave' | 'piano' | 'rete' }
export async function cercaRotta(w) {
  const fuso = await fusoDi(w.da), parte = istante(w.g, w.o, fuso), quando = w.circa === 2 ? [istante(w.g, 0, fuso), istante(w.g, 1439, fuso) + 5 * ORA] : [parte - 2 * ORA, parte + w.min * MIN + 3 * ORA], S = (t) => Math.floor(t / 1000); if (Date.now() - quando[1] < 6 * ORA && isoDi(new Date(quando[1])) >= oggi()) return { no: 'domani' };
  try {
    let l = (await cielo(`/flights/arrival?airport=${w.a.i}&begin=${S(quando[0])}&end=${S(quando[1])}`)) || []; l = l.filter((q) => !q.estDepartureAirport || q.estDepartureAirport === w.da.i); if (!l.some((q) => q.estDepartureAirport)) l.push(...((await cielo(`/flights/departure?airport=${w.da.i}&begin=${S(quando[0])}&end=${S(quando[1])}`)) || []).filter((q) => !q.estArrivalAirport || q.estArrivalAirport === w.a.i));
    const s = scegliVolo(l, w, parte); if (!s.l.length) return { no: piu(w.g, 1) >= oggi() ? 'domani' : 'niente' }; return s.sicuro ? { fatto: await prendiRotta(w, s.l[0]) } : { scegli: s.l };
  } catch (e) { return { no: e.codice === 401 || e.codice === 403 ? 'chiave' : e.codice === 429 ? 'piano' : 'rete' }; }
}
// Un volo scelto: la sua strada, e che aereo era
export async function prendiRotta(w, q) {
  const T = await cielo(`/tracks/all?icao24=${q.icao24}&time=${q.firstSeen + 600}`), l = ((T && T.path) || []).filter((x) => x[1] != null && x[2] != null).map((x) => ({ t: x[0] * 1000, p: [x[2], x[1]], q: x[3], v: null, terra: !!x[5] })), pr = profiloVolo(l); if (!pr || l.length < 6) { const e = new Error('rotta'); e.codice = 404; throw e; }
  let ae = {}; try { const r = await fetch(`${NUMERI}aircraft/${encodeURIComponent(q.icao24)}`, { signal: AbortSignal.timeout ? AbortSignal.timeout(12000) : undefined }); if (r.ok) { const z = (await r.json()).response.aircraft; ae = { ae: [z.manufacturer, z.type].filter(Boolean).join(' ').slice(0, 60), rg: String(z.registration || '').slice(0, 12), ag: w.ag || String(z.registered_owner || '').slice(0, 40) }; } } catch (e) { /* si vive anche senza sapere che aereo era */ }
  return { ...(await conRotta(w, l, pr, q.firstSeen * 1000, q.lastSeen * 1000)), ...ae, vera: 1, cs: w.cs || (q.callsign || '').trim(), hx: q.icao24 };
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
// A ogni apertura: i voli dell'ultimo mese che aspettano la rotta vera, quattro prove al massimo e una ogni mezza giornata
export async function aggiornaVoli() {
  if (!navigator.onLine) return 0; const s = await statoCielo(); if (!s || !s.collegato) return 0; const prove = leggiLS('gev.voli-prove', {}) || {}; let n = 0;
  for (const w of (await tuttiVoli()).filter(rottaPossibile).slice(0, 6)) { const p = prove[w.id] || [0, 0]; if (p[0] >= 4 || Date.now() - p[1] < 12 * ORA) continue; const r = await cercaRotta(w); if (r.no === 'chiave' || r.no === 'piano' || r.no === 'rete') break; prove[w.id] = [p[0] + (r.no === 'domani' ? 0 : 1), Date.now()]; if (r.fatto) { await mettiRotta(w, r.fatto); n++; } }
  scriviLS('gev.voli-prove', prove); return n;
}

// ---------- Sei atterrato? ----------
// Un volo degli ultimi giorni che il telefono ha visto e di cui non si sa ancora il numero: si chiede una volta
const CHIESTI = 'gev.voli-chiesti', chiave = (g, t) => `${g}|${Math.round(t.o / 30)}`;
export async function voloDaChiedere() {
  const chiesti = leggiLS(CHIESTI, []) || []; for (let i = 0; i < 4; i++) { const g = piu(oggi(), -i), p = await percorsoDi(g).catch(() => null); if (!p) continue; const t = tratteDelGiorno(p).filter((q) => q.m === 'aereo' && !q.w && q.punti.length > 1 && !chiesti.includes(chiave(g, q))).pop(); if (t) return { g, t }; } return null;
}
export async function dilloVolo() { if (foglioAperto()) return false; const q = await voloDaChiedere(); if (!q || foglioAperto()) return false; scriviLS(CHIESTI, [...(leggiLS(CHIESTI, []) || []), chiave(q.g, q.t)].slice(-40)); apriVolo({ g: q.g, t: q.t, atterrato: true }); return true; }

// ---------- Le schermate ----------
const cerca = (l, s, t) => { const q = semplifica(t); if (q.length < 2) return []; const p = (a) => { const n = semplifica(a[1]); return a[0].toLowerCase() === q ? 0 : n.startsWith(q) ? 1 : n.split(/[^a-z0-9]+/).some((x) => x.startsWith(q)) ? 2 : 9; }; return l.map((a) => [p(a), a]).filter((x) => x[0] < 9).sort((x, y) => x[0] - y[0] || x[1][1].localeCompare(y[1][1])).slice(0, 5).map((x) => daElenco(x[1], s)); };
// La carta d'imbarco: da dove a dove, con chi
export const biglietto = (w, sotto = '') => h('div.biglietto', h('div', h('b', w.da.c), h('span', w.da.n)), h('div.rotta', icona('aereo', 22), sotto ? h('small', sotto) : null), h('div', h('b', w.a.c), h('span', w.a.n)));
// Mettere un volo, o dire il numero di uno che il telefono ha visto. t: la tratta già vista; w: un volo già salvato da completare; atterrato: è la domanda all'arrivo
export async function apriVolo({ g = oggi(), t = null, w = null, atterrato = false, fatto = null } = {}) {
  const [l, s] = await Promise.all([aeroporti(), caricaSigle()]), capi = t ? await Promise.all([portoVicino(t.punti[0], 60), portoVicino(t.punti[t.punti.length - 1], 60)]) : [null, null];
  let num = (w && w.n) || '', giorno = g, ora = w && w.circa !== 2 ? oraDi(w.o) : '', trovato = null, cercato = '', da = capi[0] || (w && w.da), a = capi[1] || (w && w.a), aMano = false, gira = false, errore = '';
  const f0 = apriFoglio({ nome: 'volo', titolo: atterrato ? 'Ah, bello: stavi in aereo quindi, eh?' : t || w ? 'Che volo era?' : 'Un volo che hai preso', vivo: false, corpo: (c, f) => {
    const campo = h('input', { type: 'text', value: num, maxlength: 9, placeholder: 'FR 194', autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'search', 'aria-label': 'Numero del volo', oninput: (e) => { num = e.target.value; }, onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); trova(f); } } });
    const mieiCapi = da && a ? { da, a } : null, lontano = trovato && t && mieiCapi && (distanzaKm(trovato.da.p, da.p) > 90 || distanzaKm(trovato.a.p, a.p) > 90), W = trovato ? { da: lontano ? da : trovato.da, a: lontano ? a : trovato.a } : mieiCapi;
    const quando = t ? null : h('div.due-campi', h('label.campo', h('span', 'Giorno'), h('input', { type: 'date', max: oggi(), min: '1970-01-01', value: giorno, onchange: (e) => { if (e.target.value) giorno = e.target.value; } })), h('label.campo', h('span', 'Ora di partenza, se la sai'), h('input', { type: 'time', value: ora, onchange: (e) => { ora = e.target.value; } })));
    const scegliPorto = (nome, z, metti1) => { const lista = h('div.lista'), i = h('input', { type: 'search', value: z ? `${z.c} ${z.n}` : '', placeholder: 'Città o sigla', autocomplete: 'off', 'aria-label': nome, oninput: () => { metti((lista.replaceChildren(), lista), cerca(l, s, i.value).map((p) => h('button.voce', { type: 'button', onclick: () => { metti1(p); f.ridisegna(); } }, h('span.segno', p.c), h('span.testi', h('b', p.n))))); } }); return h('label.campo', h('span', nome), i, lista); };
    metti(c, [
      atterrato ? h('p.testo', da && a ? tx`Partito da ${da.n} alle ${oraDi(t.o)}, atterrato a ${a.n} dopo ${duraDi(t.min)}. Ti ricordi il numero del volo?` : tx`Partito alle ${oraDi(t.o)}, a terra dopo ${duraDi(t.min)}. Ti ricordi il numero del volo?`) : h('p.testo', 'Il numero sta sulla carta d\'imbarco: due lettere e qualche cifra. Da lì so la compagnia e la tratta.'),
      h('div.campo-numero', campo, bottone('.primario', 'cerca', gira ? 'Cerco…' : 'Cerca', () => trova(f), gira ? { disabled: true } : {})), errore ? h('p.testo.attenzione', { role: 'status' }, errore) : null, quando,
      trovato ? h('section.sezione', biglietto(trovato, trovato.ag || scriviNumero(trovato.n)), lontano ? h('p.testo.attenzione', tx`Oggi quel numero fa ${trovato.da.n} – ${trovato.a.n}, ma il telefono ti ha visto da ${da.n} a ${a.n}. Se il numero è giusto tengo la tua tratta.`) : null) : aMano || (!t && !w && errore && cercato) ? h('section.sezione', h('h3', 'Da dove a dove?'), scegliPorto('Partenza', da, (p) => { da = p; }), scegliPorto('Arrivo', a, (p) => { a = p; })) : null,
      h('div.righe-bottoni', W && (trovato || aMano || errore) ? bottone('.primario', 'aereo', t || w ? 'Salva il volo' : 'Aggiungi il volo', () => salva(W, f)) : null, atterrato && !trovato ? bottone('.secondario', null, 'Non me lo ricordo', () => { avviso('Va bene: il volo resta, e il numero lo puoi mettere quando vuoi', { ms: 5000 }); chiudiFoglio(f); }) : null, !t && !w && !aMano && !trovato ? bottone('.testuale', null, 'Non ricordo il numero', () => { aMano = true; f.ridisegna(); }) : null),
      atterrato ? bottone('.testuale', null, 'Non era un aereo', () => { chiudiFoglio(f); import('./tratta.js').then((m) => m.apriTratta(g, t, { correggi: true })); }) : null]);
  } });
  async function trova(f) {
    const n = numeroVolo(num); trovato = null; errore = ''; if (!n) { errore = dico('Non sembra un numero di volo: di solito è come FR 194 o U2 3841.'); f.ridisegna(); return; } gira = true; cercato = n; f.ridisegna();
    try { trovato = await cercaNumero(n, giorno); if (!trovato) errore = tx`Il ${scriviNumero(n)} non lo conosce nessuno: capita con i voli stagionali o di qualche anno fa. ${t || (da && a) ? dico('Lo salvo con la tua tratta.') : dico('Dimmi tu gli aeroporti.')}`; } catch (e) { errore = dico('Non riesco a cercarlo adesso: controlla la connessione e riprova.'); }
    gira = false; if (!f.chiuso) f.ridisegna();
  }
  async function salva(W, f) {
    const n = numeroVolo(num), m = /^(\d\d):(\d\d)$/.exec(ora), tr = trovato || (n ? { n, cs: '', ag: '' } : null); let v;
    if (w) v = { ...w, ...(tr ? { n: tr.n, cs: tr.cs, ag: tr.ag || w.ag } : {}), da: W.da, a: W.a, ...(w.vera ? {} : { p: codifica([W.da.p, W.a.p]), km: Math.round(distanzaKm(W.da.p, W.a.p) * 10) / 10, ...(t ? {} : { g: giorno, ...(m ? { o: +m[1] * 60 + +m[2], circa: 1 } : {}) }) }) }; else v = componiVolo({ g: giorno, o: m ? +m[1] * 60 + +m[2] : null, trovato: tr, da: W.da, a: W.a, t });
    const viaggio = w ? await mettiRotta(w, v) : await salvaVolo(v); chiudiFoglio(f); avviso(viaggio ? tx`Volo salvato in «${viaggio.nome}»` : 'Volo salvato', { ms: 4000 }); if (fatto) fatto(v); else import('./tratta.js').then((q) => q.apriTratta(v.g, { o: v.o, m: 'aereo' }));
  }
  return f0;
}
// Tutti i voli, dal più recente
export async function apriVoli() {
  let l = null; const f0 = apriFoglio({ nome: 'voli', titolo: 'I tuoi voli', vivo: true, corpo: (c, f) => {
    if (!l) { metti(c, [h('p.vuoto', 'Guardo…')]); return; } const km = l.reduce((s, w) => s + w.km, 0), min = l.reduce((s, w) => s + w.min, 0), cp = new Set(l.map((w) => w.ag).filter(Boolean));
    metti(c, [l.length ? h('div.misure.ferme', h('div', icona('aereo', 20), h('b', String(l.length)), h('span', 'Voli')), h('div', icona('mondo', 20), h('b', `${Math.round(km).toLocaleString(LOC)} km`), h('span', 'In volo')), h('div', icona('cronologia', 20), h('b', `${Math.round(min / 60)} h`), h('span', 'Per aria')), cp.size ? h('div', icona('stella', 20), h('b', String(cp.size)), h('span', 'Compagnie')) : null) : h('p.testo', 'Qui stanno i voli che hai preso: quelli che il telefono ha visto e quelli che aggiungi tu col numero.'),
      h('div.righe-bottoni', bottone('.primario', 'piu', 'Aggiungi un volo', () => apriVolo({}))), h('div.lista', { style: 'margin-top:14px' }, l.map((w) => h('button.voce', { type: 'button', onclick: () => import('./tratta.js').then((m) => m.apriTratta(w.g, { o: w.o, m: 'aereo' })) }, h('span.segno', icona('aereo')), h('span.testi', h('b', `${w.da.c} – ${w.a.c}`, w.n ? h('em', scriviNumero(w.n)) : null), h('small', [dataLunga(w.g), w.ag, `${Math.round(w.km).toLocaleString(LOC)} km`].filter(Boolean).join(', '))), icona('avanti', 18)))), puoCielo() ? h('div.lista', { style: 'margin-top:14px' }, h('button.voce', { type: 'button', onclick: apriCielo }, h('span.segno', icona('collega')), h('span.testi', h('b', 'La rotta vera dei voli'), h('small', 'Si collega una volta')), icona('avanti', 18))) : null]);
  } }); const leggi = async () => { l = await tuttiVoli(); const p = new Set(l.map((w) => `${w.g}|${Math.round(w.o)}`)); for (let i = 0; i < 60; i++) { const g = piu(oggi(), -i), q = await percorsoDi(g).catch(() => null); if (q) for (const t of tratteDelGiorno(q)) if (t.m === 'aereo' && !t.w && !p.has(`${g}|${Math.round(t.o)}`)) { const [x, y] = await Promise.all([portoVicino(t.punti[0], 60), portoVicino(t.punti[t.punti.length - 1], 60)]); if (x && y) l.push({ g, o: t.o, min: t.min, km: t.km, da: x, a: y, n: '', ag: '' }); } } l.sort((x, y) => y.g.localeCompare(x.g) || y.o - x.o); if (!f0.chiuso) f0.ridisegna(); }; leggi(); return f0;
}
// Collegare OpenSky: un account gratuito, una volta
const COSA = { chiave: 'OpenSky non accetta la chiave: creane una nuova e incollala di nuovo.', piano: 'OpenSky mi chiede di rallentare: riprovo da solo più tardi.', rete: 'Non riesco a parlare con OpenSky: riprovo alla prossima apertura.', domani: 'La rotta di oggi arriva domani: i dati si aggiornano di notte. La prendo da solo.', niente: 'Quel giorno i ricevitori non hanno visto questo volo: non tutto il cielo è coperto.' };
export const cosaDice = (k) => COSA[k] || COSA.rete;
export function apriCielo(dopo = null) {
  const a = app(); let s = null; const poi = typeof dopo === 'function' ? dopo : null, rifai = async (f) => { s = await statoCielo(); if (f.chiuso) return; if (s && s.collegato && poi) { chiudiFoglio(f); poi(); } else f.ridisegna(); };
  apriFoglio({ nome: 'cielo', titolo: 'La rotta vera dei voli', vivo: false, corpo: (c, f) => {
    if (!a || !a.cielo) { metti(c, [h('p.testo', a ? 'Serve l\'app Android aggiornata, dalla 2.18.' : 'Questa parte la fa l\'app Android. La rotta poi la vedi anche qui, se entri con lo stesso account.'), a && a.cerca ? h('div.righe-bottoni', bottone('.primario', 'aggiorna', 'Aggiorna l\'app', () => a.cerca())) : null]); return; }
    if (!s) { statoCielo().then((q) => { s = q || { collegato: false }; if (!f.chiuso) f.ridisegna(); }); metti(c, [h('p.vuoto', 'Guardo…')]); return; }
    if (s.collegato) { metti(c, [h('p.testo', 'Collegato. Quando metti un volo dell\'ultimo mese prendo da solo strada, quota e velocità.'), bottone('.testuale.pericolo', null, 'Scollega', () => a.cielo.togli().then(() => rifai(f)))]); return; }
    metti(c, [h('p.testo', 'Migliaia di volontari nel mondo ascoltano gli aerei con un\'antenna e mettono tutto su OpenSky, un\'associazione svizzera senza scopo di lucro. Con un account gratuito prendo da lì la strada vera del tuo volo.'),
      h('ol.passi', h('li', 'Crea l\'account su OpenSky, o entra se ce l\'hai'), h('li', 'Nella pagina «Account» crea un «API client»: ti dà un file, credentials.json'), h('li', 'Torna qui e scegli quel file, o incolla quello che c\'è scritto')), h('div.righe-bottoni', bottone('.primario', 'via', 'Vai su OpenSky', () => a.cielo.accedi().then(() => rifai(f), () => {})), bottone('.secondario', null, 'Ho già la chiave', () => a.cielo.collega().then(() => rifai(f), () => {}))),
      h('p.piccolo-testo', { style: 'margin-top:16px' }, 'La chiave resta cifrata su questo telefono. A OpenSky chiedo solo i voli arrivati in quell\'aeroporto a quell\'ora: non dico su quale eri. Le rotte si trovano solo per l\'ultimo mese.')]);
  } });
}
