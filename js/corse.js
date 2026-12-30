// Che treno era, che metro era: dall'ora, dalle due fermate e dal verso si cerca la corsa negli orari pubblici di tutto il mondo.
// Li mette insieme Transitous, un progetto libero fatto da volontari. Gli si dicono le due fermate e l'ora, e solo quando la persona tocca «Trova».
import { dico, tx, LOC } from './lingua.js';
import { avvisa } from './base.js';
import { h, metti, bottone, apriFoglio, chiudiFoglio, avviso } from './fogli.js';
import { icona } from './icone.js';
import { dati, dateViaggio, viaggioVero } from './dati.js';

import { codifica, lunghezza, snellisci, MEZZI } from './mosse.js';
import { percorsoDi, tratteDelGiorno, mettiOrologio } from './percorsi.js';
import { caricaStazioni, caricaMetro, stazione, fermataMetro } from './ritmo.js';
import { aggiornaGiorno } from './colma.js';
import { istanteLi, minutoLi, oraDi } from './voli.js';

const API = 'https://api.transitous.org/api/v5/plan', MIN = 6e4, MODI = { treno: 'RAIL', metro: 'SUBWAY', tram: 'TRAM', bus: 'BUS,COACH', nave: 'FERRY' };
export const conLinea = (m) => !!MODI[m];
const mio = (m) => (/SUBWAY|METRO/.test(m) ? 'metro' : /TRAM/.test(m) ? 'tram' : /RAIL|LONG_DISTANCE/.test(m) ? 'treno' : /BUS|COACH/.test(m) ? 'bus' : /FERRY/.test(m) ? 'nave' : 'altro');
// «MILANO CENTRALE» si legge meglio «Milano Centrale»; i nomi già scritti bene restano come sono
const bello = (s) => { s = String(s || '').trim(); return /^\S{1,4}$/.test(s) ? s : s && (s === s.toUpperCase() || s === s.toLowerCase()) && /[a-z]/i.test(s) ? s.toLowerCase().replace(/(^|[\s.'’(/-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/\bFs\b/g, 'FS').replace(/\bC\.le\b/g, 'C.le') : s; };
const TIPI = { FR: 'Frecciarossa', FA: 'Frecciargento', FB: 'Frecciabianca', IC: 'Intercity', ICN: 'Intercity Notte', REG: 'Regionale', R: 'Regionale', RE: 'Regionale', RV: 'Regionale Veloce', EC: 'Eurocity', EN: 'Euronight' };
// Come si chiama: «Frecciarossa 9516», «Italo 9970», «Linea 1»
function nomeCorsa(l, m) {
  const corto = String(l.displayName || l.routeShortName || '').trim(), n = String(l.tripShortName || '').trim(); if (m === 'metro' || m === 'tram' || m === 'bus') return corto ? tx`Linea ${corto}` : dico(MEZZI[m]); if (/italo/i.test(l.agencyName || '') && n) return `Italo ${n}`;
  const q = /^([A-Z]+)\s*(\d+)?$/.exec(corto); if (/trenitalia/i.test(l.agencyName || '') && q && TIPI[q[1]]) return `${TIPI[q[1]]} ${q[2] || n}`.trim(); return n && !corto.includes(n) ? (n.startsWith(corto) ? n.replace(/\s+-\s+/, ' ') : `${corto} ${n}`.trim()) : corto || n || dico(MEZZI[m]);
}
function decodi(s, prec) { const o = [], f = 10 ** prec; let i = 0, a = 0, b = 0; const num = () => { let r = 0, k = 0, c; do { c = s.charCodeAt(i++) - 63; r |= (c & 31) << k; k += 5; } while (c >= 32); return r & 1 ? ~(r >> 1) : r >> 1; }; while (i < s.length) { a += num(); b += num(); o.push([b / f, a / f]); } return o; }
const capo = (p, m) => { const s = m === 'treno' ? stazione(p, 1) : m === 'metro' ? fermataMetro(p, 0.6) : null; return (s ? s.p : p.map((x) => Math.round(x * 1e3) / 1e3)).slice().reverse().map((x) => x.toFixed(4)).join(','); }; // la fermata, non il punto dov'era la persona
// Le corse possibili, dalla più vicina alle ore della persona. Un errore ha .cosa: 'vecchio' (gli orari tengono un mese) o 'rete'
export async function cercaCorse(t, g, m = t.m) {
  await Promise.all([caricaStazioni(), caricaMetro()]); const da = t.punti[0], a = t.punti[t.punti.length - 1], T0 = await istanteLi(g, t.o, da), T1 = T0 + t.min * MIN, q = new URLSearchParams({ fromPlace: capo(da, m), toPlace: capo(a, m), time: new Date(T0 - 18 * MIN).toISOString(), numItineraries: '8', maxTransfers: '0', searchWindow: '2700', ...(MODI[m] ? { transitModes: MODI[m] } : {}) });
  let r; try { r = await fetch(`${API}?${q}`, { signal: AbortSignal.timeout ? AbortSignal.timeout(30000) : undefined }); } catch (e) { e.cosa = 'rete'; throw e; } if (!r.ok) { const e = new Error('corse'); e.cosa = r.status === 400 && /timetable window/.test(await r.text()) ? 'vecchio' : 'rete'; throw e; }
  const viste = new Set(), l = []; for (const it of (await r.json()).itineraries || []) {
    const c = it.legs.filter((z) => z.mode !== 'WALK'); if (c.length !== 1) continue; const z = c[0], p = Date.parse(z.scheduledStartTime || z.startTime), f = Date.parse(z.scheduledEndTime || z.endTime), k = `${z.tripId}|${p}`; if (viste.has(k)) continue; viste.add(k); const mm = mio(z.mode), geo = z.legGeometry && z.legGeometry.points ? decodi(z.legGeometry.points, z.legGeometry.precision || 6) : [];
    l.push({ m: mm, li: nomeCorsa(z, mm), corto: String(z.displayName || z.routeShortName || '').slice(0, 12), n: String(z.tripShortName || ''), ag: bello(z.agencyName), ver: bello(z.headsign), col: /^[0-9a-f]{6}$/i.test(z.routeColor || '') ? `#${z.routeColor}` : '', p, f, da: bello(z.from.name), a: bello(z.to.name), ferme: (z.intermediateStops || []).map((s) => [bello(s.name), Date.parse(s.scheduledArrival || s.arrival), Date.parse(s.scheduledDeparture || s.departure)]), geo, scarto: (Math.abs(p - T0) + Math.abs(f - T1)) / MIN });
  }
  l.sort((x, y) => x.scarto - y.scarto); const [u, d] = l, uguali = (x, y) => x.li === y.li && x.ver === y.ver, sicura = !!u && (m === 'metro' || m === 'tram' || m === 'bus' ? u.scarto <= 14 && l.filter((x) => x.scarto <= u.scarto + 8).every((x) => uguali(x, u)) : !t.circa && u.scarto <= 16 && (!d || d.scarto - u.scarto >= 10)); return { l, sicura };
}
// La corsa si salva accanto alla tratta: il telefono dice quando, gli orari dicono cosa. Dove i punti erano pochi (o sottoterra) si prende anche la strada dei binari
export async function salvaCorsa(g, t, c) {
  const geo = c.geo && c.geo.length > 1 ? snellisci(c.geo, 0.0002) : null, km = geo ? Math.round(lunghezza(geo) * 10) / 10 : t.km, pochi = c.m === 'metro' || c.m === 'tram' || t.punti.length < Math.max(8, t.km * 0.7), usa = geo && km > 0.2 && pochi ? 1 : 0, li = async (x, p) => (x ? (await minutoLi(x, p)).o : null), P = t.punti[0];
  const a = { t: 'linea', id: `corsa-${g}-${Math.round(t.o)}`, i: Date.now(), g, o: Math.round(t.o), min: Math.max(1, Math.round(t.min)), km: usa ? km : t.km, m: c.m, li: c.li, corto: c.corto || '', n: c.n || '', ag: c.ag || '', ver: c.ver || '', col: c.col || '', da: { n: c.da || '', h: await li(c.p, P) }, a: { n: c.a || '', h: await li(c.f, P) }, f: await Promise.all((c.ferme || []).slice(0, 60).map(async ([n, x, y]) => [n, await li(x, P), await li(y, P)])), ...(usa ? { usa, p: codifica(geo) } : {}), x: {} };
  await scrivi(g, a); return a;
}
export const togliCorsa = (g, a) => scrivi(g, { ...a, via: 1, i: Date.now() });
async function scrivi(g, a) {
  const p0 = await percorsoDi(g).catch(() => null), prima = p0 ? tratteDelGiorno(p0) : []; await mettiOrologio([{ ...a, g }]); const dopo = tratteDelGiorno(await percorsoDi(g));
  dati.viaggi.forEach((v) => { const d = dateViaggio(v); if (viaggioVero(v) && d.dal && d.dal <= g && (d.al || d.dal) >= g) aggiornaGiorno(v, g, prima, dopo); }); avvisa('percorsi');
}
const orario = (t) => new Date(t).toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit' });
export const PERCHE_NO = { vecchio: 'Gli orari pubblici tengono solo l\'ultimo mese. Il numero o la linea la puoi scrivere tu.', rete: 'Non riesco a guardare gli orari adesso: controlla la connessione e riprova.', niente: 'A quell\'ora non trovo una corsa diretta fra quei due posti. Se hai cambiato, dividi il pezzo dove sei sceso; oppure scrivi tu il numero.' };
// Trova la corsa e la salva; se ce n'è più di una fa scegliere. m: il mezzo da cercare. fatto(): salvata
export async function trovaCorsa(g, t, { m = t.m, fatto = () => {} } = {}) {
  let r; try { r = await cercaCorse(t, g, m); } catch (e) { avviso(PERCHE_NO[e.cosa] || PERCHE_NO.rete, { ms: 8000 }); if (e.cosa === 'vecchio') scriviCorsa(g, t, { m, fatto }); return; }
  if (!r.l.length) { avviso(PERCHE_NO.niente, { ms: 8000 }); return; } if (r.sicura) { await salvaCorsa(g, t, r.l[0]); avviso(`${r.l[0].li}${r.l[0].ver ? tx`, verso ${r.l[0].ver}` : ''}`, { ms: 5000 }); fatto(); return; }
  apriFoglio({ nome: 'quale-corsa', titolo: 'Quale di queste?', vivo: false, corpo: (c, f) => metti(c, [h('p.testo', tx`Tu eri per strada dalle ${oraDi(t.o)} alle ${oraDi(t.o + t.min)}.`), h('div.lista', { style: 'margin-top:8px' }, r.l.slice(0, 8).map((q) => h('button.voce', { type: 'button', onclick: async (e) => { e.currentTarget.disabled = true; await salvaCorsa(g, t, q); chiudiFoglio(f); fatto(); } }, h('span.segno', icona(q.m === 'altro' ? 'altro_mezzo' : q.m)), h('span.testi', h('b', q.li), h('small', [`${orario(q.p)} – ${orario(q.f)}`, q.ver ? tx`verso ${q.ver}` : ''].filter(Boolean).join(', '))), icona('avanti', 18)))), bottone('.testuale', 'matita', 'Nessuna: lo scrivo io', () => { chiudiFoglio(f); scriviCorsa(g, t, { m, fatto }); })]) });
}
// A mano: il numero del treno, o la linea
export function scriviCorsa(g, t, { m = t.m, fatto = () => {} } = {}) {
  const w = t.w && t.w.t === 'linea' ? t.w : {}; apriFoglio({ nome: 'corsa', titolo: m === 'treno' ? 'Che treno era?' : 'Che linea era?', vivo: false, corpo: (c, f) => {
    const li = h('input', { type: 'text', maxlength: 40, value: w.li || '', placeholder: m === 'treno' ? 'Frecciarossa 9516' : 'Linea 1', autocomplete: 'off', autofocus: true }), ver = h('input', { type: 'text', maxlength: 60, value: w.ver || '', placeholder: 'Il capolinea', autocomplete: 'off' });
    metti(c, [h('label.campo', h('span', m === 'treno' ? 'Il treno e il suo numero' : 'La linea'), li), h('label.campo', h('span', 'Verso'), ver), h('div.righe-bottoni', bottone('.primario', null, 'Salva', async () => { if (!li.value.trim()) { li.focus(); return; } await salvaCorsa(g, t, { m, li: li.value.trim(), corto: '', n: (/\d{2,}/.exec(li.value) || [''])[0], ver: ver.value.trim() }); chiudiFoglio(f); fatto(); }))]);
  } });
}
export const FONTE = 'https://transitous.org/sources/';
