// L'orologio: attività da Garmin, Samsung, Polar, Suunto, Coros, Apple… dai file che ogni app sa esportare (.fit, .gpx, .tcx, anche dentro uno .zip).
// Si legge tutto qui sul dispositivo. Quello che ha visto l'orologio vale più di Google e del telefono: traccia, quota, battito, cadenza.
import { dico, tx, LOC } from './lingua.js';
import { dataLunga, plurale } from './base.js';
import { h, metti, bottone, apriFoglio, avviso } from './fogli.js';
import { icona } from './icone.js';
import { dati, cambia } from './dati.js';
import { distanzaKm } from './geo.js';
import { codifica, snellisci } from './mosse.js';
import { mettiOrologio, tutteOrologio } from './percorsi.js';

const EPOCA = 631065600e3; // i file .fit contano i secondi dal 31 dicembre 1989
const NUMERI = { 0: [1, 'getUint8', 0xff], 1: [1, 'getInt8', 0x7f], 2: [1, 'getUint8', 0xff], 0x83: [2, 'getInt16', 0x7fff], 0x84: [2, 'getUint16', 0xffff], 0x85: [4, 'getInt32', 0x7fffffff], 0x86: [4, 'getUint32', 0xffffffff], 0x88: [4, 'getFloat32', NaN], 0x89: [8, 'getFloat64', NaN], 0x0a: [1, 'getUint8', 0], 0x8b: [2, 'getUint16', 0], 0x8c: [4, 'getUint32', 0], 0x0d: [1, 'getUint8', 0xff] };
// .fit: definizioni e messaggi. Servono i punti (20) e il riassunto (18)
export function leggiFit(buf) {
  const v = new DataView(buf); if (buf.byteLength < 14 || v.getUint32(8, false) !== 0x2e464954) throw new Error('fit'); let i = v.getUint8(0); const fine = Math.min(buf.byteLength, i + v.getUint32(4, true)), def = new Map(), punti = [], sess = []; let ultimo = 0;
  while (i < fine) {
    const t = v.getUint8(i++); let loc = t & 15, tempo = null; if (t & 0x80) { loc = (t >> 5) & 3; const o = t & 31; tempo = ultimo - (ultimo & 31) + o + (o < (ultimo & 31) ? 32 : 0); } else if (t & 0x40) {
      const le = v.getUint8(i + 1) === 0, g = v.getUint16(i + 2, le), n = v.getUint8(i + 4), c = []; i += 5; for (let k = 0; k < n; k++, i += 3) c.push([v.getUint8(i), v.getUint8(i + 1), v.getUint8(i + 2)]); let extra = 0; if (t & 0x20) { const m = v.getUint8(i++); for (let k = 0; k < m; k++, i += 3) extra += v.getUint8(i + 1); } def.set(loc, { le, g, c, extra }); continue; }
    const d = def.get(loc); if (!d) throw new Error('fit'); const o = {}; for (const [n, size, tipo] of d.c) { const z = NUMERI[tipo]; if (z && size >= z[0] && i + size <= buf.byteLength) { const x = v[z[1]](i, d.le); if (!(x === z[2] || Number.isNaN(x))) o[n] = x; } i += size; } i += d.extra; if (o[253] != null) ultimo = o[253]; else if (tempo != null) { o[253] = tempo; ultimo = tempo; }
    if (d.g === 20 && o[253]) punti.push({ t: EPOCA + o[253] * 1e3, ...(o[0] != null && o[1] != null ? { p: [(o[1] * 180) / 2 ** 31, (o[0] * 180) / 2 ** 31] } : {}), q: o[78] != null ? o[78] / 5 - 500 : o[2] != null ? o[2] / 5 - 500 : null, b: o[3] || null, c: o[4] != null ? o[4] : null, d: o[5] != null ? o[5] / 1e5 : null, g: o[13] != null ? o[13] : null });
    if (d.g === 18) sess.push({ sport: o[5], sotto: o[6], km: o[9] != null ? o[9] / 1e5 : null, moto: o[8] ? o[8] / 60e3 : null, cal: o[11] || null, b: o[16] || null, bm: o[17] || null, su: o[22] != null ? o[22] : null, giu: o[23] != null ? o[23] : null, te: o[24] ? o[24] / 10 : null });
  }
  return { punti, s: sess.sort((a, b) => (b.km || 0) - (a.km || 0))[0] || {} };
}
const SPORT = { 1: 'corsa', 2: 'bici', 11: 'camminata', 17: 'trekking', 16: 'trekking' };
function leggiXml(testo) {
  const x = new DOMParser().parseFromString(testo, 'application/xml'); if (x.querySelector('parsererror')) throw new Error('xml'); const uno = (e, n) => { const l = e.getElementsByTagNameNS('*', n); return l.length ? l[0].textContent.trim() : ''; }, num = (s) => (s === '' || !isFinite(+s) ? null : +s), gpx = x.getElementsByTagNameNS('*', 'trkpt'), tcx = x.getElementsByTagNameNS('*', 'Trackpoint');
  const punti = gpx.length ? [...gpx].map((e) => ({ t: Date.parse(uno(e, 'time')), p: [+e.getAttribute('lon'), +e.getAttribute('lat')], q: num(uno(e, 'ele')), b: num(uno(e, 'hr')), c: num(uno(e, 'cad')), g: num(uno(e, 'atemp')) })) : [...tcx].map((e) => { const la = num(uno(e, 'LatitudeDegrees')), lo = num(uno(e, 'LongitudeDegrees')), hr = e.getElementsByTagNameNS('*', 'HeartRateBpm')[0]; return { t: Date.parse(uno(e, 'Time')), ...(la != null && lo != null ? { p: [lo, la] } : {}), q: num(uno(e, 'AltitudeMeters')), b: hr ? num(uno(hr, 'Value')) : null, c: num(uno(e, 'Cadence')) }; });
  const tipo = (uno(x, 'type') || (x.getElementsByTagNameNS('*', 'Activity')[0] || { getAttribute: () => '' }).getAttribute('Sport') || '').toLowerCase(); return { punti: punti.filter((q) => isFinite(q.t)), s: { tipo: /hik|trek|mount/.test(tipo) ? 'trekking' : /run|corsa/.test(tipo) ? 'corsa' : /bik|cycl|bici/.test(tipo) ? 'bici' : /walk/.test(tipo) ? 'camminata' : '', nome: uno(x, 'name') } };
}
// Uno .zip, anche dentro un altro .zip: Garmin manda così sia una attività sola sia tutto l'archivio
async function* dallaZip(buf, giri = 0) {
  const v = new DataView(buf); let e = buf.byteLength - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('zip'); let i = v.getUint32(e + 16, true); const n = v.getUint16(e + 10, true);
  for (let k = 0; k < n && i + 46 <= buf.byteLength; k++) {
    const m = v.getUint16(i + 10, true), z = v.getUint32(i + 20, true), ln = v.getUint16(i + 28, true), le = v.getUint16(i + 30, true), lc = v.getUint16(i + 32, true), off = v.getUint32(i + 42, true), nome = new TextDecoder().decode(new Uint8Array(buf, i + 46, ln)); i += 46 + ln + le + lc; if (!/\.(fit|gpx|tcx|zip)$/i.test(nome)) continue;
    const s = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true), pezzo = buf.slice(s, s + z); let b; try { b = m ? await new Response(new Blob([pezzo]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer() : pezzo; } catch (er) { continue; }
    if (/\.zip$/i.test(nome)) { if (giri < 2) yield* dallaZip(b, giri + 1); } else yield { nome, b };
  }
}
const media = (l) => (l.length ? l.reduce((s, q) => s + q, 0) / l.length : 0);
// Una attività pronta da salvare: poche decine di numeri per ogni serie, più la traccia
export function attivitaDa({ punti, s }, nome = '') {
  const P = punti.filter((q) => q.t).sort((a, b) => a.t - b.t); if (P.length < 5) return null; const G = P.filter((q) => q.p && Math.abs(q.p[1]) <= 90 && (q.p[0] || q.p[1])), a = P[0].t, b = P[P.length - 1].t, min = (b - a) / 6e4; if (min < 3) return null;
  let km = s.km || 0; if (!km) { const d = P.map((q) => q.d).filter((x) => x != null); km = d.length ? Math.max(...d) : G.reduce((t, q, i) => (i ? t + distanzaKm(G[i - 1].p, q.p) : 0), 0); }
  const N = Math.max(12, Math.min(160, Math.round(min * 1.5))), serie = (f, cifre = 0) => { const o = Array.from({ length: N }, () => []); P.forEach((q) => { const x = f(q); if (x != null) o[Math.min(N - 1, Math.floor(((q.t - a) / (b - a)) * N))].push(x); }); if (o.filter((q) => q.length).length < N * 0.3) return null; let u = null; const r = o.map((q) => { if (q.length) u = media(q); return u; }); const primo = r.find((q) => q != null); return r.map((q) => +(q == null ? primo : q).toFixed(cifre)); };
  let c = 0; const cum = P.map((q, i) => { if (q.d != null) c = q.d; else if (i && q.p && P[i - 1].p) c += distanzaKm(P[i - 1].p, q.p); return c; }), v = Array.from({ length: N }, () => 0); { let k = 0, prima = cum[0]; for (let i = 0; i < N; i++) { const t = a + ((b - a) * (i + 1)) / N; while (k < P.length - 1 && P[k + 1].t <= t) k++; v[i] = Math.max(0, +(((cum[k] - prima) / ((b - a) / N / 36e5)).toFixed(1))); prima = cum[k]; } }
  const q = serie((z) => z.q), bpm = P.map((z) => z.b).filter((x) => x > 30 && x < 240); let su = s.su; if (su == null && q) { su = 0; let base = P.find((z) => z.q != null).q; P.forEach((z) => { if (z.q == null) return; if (z.q > base + 4) { su += z.q - base; base = z.q; } else if (z.q < base - 4) base = z.q; }); }
  const off = -new Date(a).getTimezoneOffset(), loc = new Date(a + off * 6e4), g = loc.toISOString().slice(0, 10), o = loc.getUTCHours() * 60 + loc.getUTCMinutes(), vel = km / (min / 60); let t = s.tipo || SPORT[s.sport] || (vel > 13 ? 'bici' : vel > 7.5 ? 'corsa' : 'camminata'); if (t === 'camminata' && (su || 0) > 250) t = 'trekking';
  let linea = G.map((z) => z.p); for (const tol of [0.00004, 0.0001, 0.0002]) { const p = snellisci(linea, tol); if (codifica(p).length < 5600) { linea = p; break; } linea = p; } const h1 = serie((z) => (z.b > 30 ? z.b : null)), c1 = serie((z) => (z.c == null ? null : z.c * (t === 'bici' || z.c > 120 ? 1 : 2))), tp = serie((z) => z.g);
  return { id: `w${Math.round(a / 1e3)}`, g, o, min: Math.round(min), km: +km.toFixed(2), t, n: (s.nome || '').slice(0, 60), p: linea.length > 1 ? codifica(linea) : '', x: { v, ...(q ? { q } : {}), ...(h1 ? { b: h1 } : {}), ...(c1 && Math.max(...c1) > 0 ? { c: c1 } : {}), ...(tp ? { g: tp } : {}) }, su: su == null ? 0 : Math.round(su), ...(s.moto ? { moto: Math.round(s.moto) } : {}), ...(s.cal ? { cal: s.cal } : {}), ...(bpm.length ? { b: Math.round(s.b || media(bpm)), bm: Math.max(s.bm || 0, ...[bpm.reduce((m, z) => Math.max(m, z), 0)]) } : {}), ...(s.te ? { te: s.te } : {}), i: Date.now() };
}
export async function daiFile(files, avanti = () => {}) {
  const l = []; let rotti = 0, n = 0; const prova = async (nome, b) => { n++; if (n % 20 === 0) { avanti(n); await new Promise((ok) => setTimeout(ok)); } try { const r = /\.fit$/i.test(nome) ? leggiFit(b) : leggiXml(new TextDecoder().decode(b)), a = attivitaDa(r, nome); if (a) l.push(a); } catch (e) { rotti++; } };
  for (const f of files) { const b = await f.arrayBuffer(); if (/\.zip$/i.test(f.name) || new DataView(b).getUint32(0, false) === 0x504b0304) { try { for await (const z of dallaZip(b)) await prova(z.nome, z.b); } catch (e) { rotti++; } } else await prova(f.name, b); }
  return { l, rotti, n };
}
export async function salvaAttivita(l) {
  await mettiOrologio(l); const note = new Set(dati.uscite.map((u) => u.id)), us = l.filter((a) => a.p && a.km >= 1 && a.t !== 'altro').map((a) => { return { id: `u-${a.g}-${a.o}`, g: a.g, o: a.o, min: a.min, km: Math.round(a.km * 10) / 10, t: a.t, n: a.n || '', su: a.su, w: 1 }; }).filter((u) => !note.has(u.id)); // le uscite che Google aveva già visto si riconoscono dall'ora
  const doppie = us.map((u) => [u, dati.uscite.find((z) => z.g === u.g && !z.x && Math.abs(z.o - u.o) < Math.max(40, u.min * 0.5))]), ops = []; doppie.forEach(([u, z]) => { if (z) ops.push({ t: 'uscita', id: z.id, u: { km: u.km, min: u.min, su: u.su, t: u.t } }); }); const nuove = doppie.filter(([, z]) => !z).map(([u]) => u); if (nuove.length) { const { caricaLuoghi, luogo } = await import('./luoghi.js'), { paeseDi } = await import('./geo.js'), { decodifica } = await import('./mosse.js'); await caricaLuoghi(); nuove.forEach((u) => { const a = l.find((z) => z.g === u.g && z.o === u.o), p = decodifica(a.p)[0], c = luogo(p, paeseDi(p[0], p[1], 15)); u.lat = p[1]; u.lon = p[0]; if (!u.n && c) u.n = c.n; delete u.w; }); ops.push({ t: 'uscite', l: nuove }); }
  if (ops.length) cambia({ t: 'insieme', ops });
}
// ---------- La schermata ----------
const COME = [
  ['Garmin', 'Su connect.garmin.com apri l\'attività, tocca la rotellina e scegli «Esporta originale». Per averle tutte insieme: garmin.com, Account, «Esporta i tuoi dati».'],
  ['Samsung Health', 'Apri l\'allenamento, i tre puntini, «Esporta come GPX».'],
  ['Polar, Suunto, Coros, Strava', 'Dal sito, dentro l\'attività: «Esporta» in .fit, .gpx o .tcx.'],
  ['Apple Watch', 'Su iPhone, con l\'app Salute: foto del profilo, «Esporta tutti i dati sanitari». I percorsi sono i file .gpx dentro lo zip.'],
];
export function apriOrologio() {
  apriFoglio({ nome: 'orologio', titolo: 'Orologio e app', sotto: 'Più fonti insieme, meno errori', vivo: false, corpo: (c, f) => {
    const st = h('p.vuoto', { role: 'status', hidden: true }), campo = h('input', { type: 'file', multiple: true, accept: '.fit,.gpx,.tcx,.zip,application/zip,application/gpx+xml,application/octet-stream', hidden: true, onchange: async (e) => {
      const files = [...e.target.files]; e.target.value = ''; if (!files.length) return; st.hidden = false; st.textContent = dico('Leggo i file…'); try { const r = await daiFile(files, (n) => { st.textContent = tx`Letti ${n} file…`; }); if (r.l.length) await salvaAttivita(r.l); st.textContent = r.l.length ? '' : dico('In questi file non ho trovato attività.'); st.hidden = !!r.l.length; if (r.l.length) { avviso(tx`${plurale(r.l.length, 'attività aggiunta', 'attività aggiunte')}: correggono anche i giorni in cui sono state fatte`, { ms: 7000 }); f.ridisegna(); } } catch (er) { console.warn(er); st.textContent = dico('Non sono riuscito a leggere questi file.'); } } });
    const elenco = h('div'); tutteOrologio().then((l) => { if (!l.length) return; metti(elenco, [h('section.sezione', h('h3', 'Le tue attività', h('small', String(l.length))), h('div.lista', l.slice(0, 60).map((a) => h('button.voce', { type: 'button', onclick: () => import('./tratta.js').then((m) => m.apriTratta(a.g, { o: a.o, m: a.t === 'bici' ? 'bici' : 'piedi', km: a.km })) }, h('span.segno', icona({ trekking: 'vetta', bici: 'bici', corsa: 'corsa' }[a.t] || 'piedi')), h('span.testi', h('b', a.n || dataLunga(a.g)), h('small', [a.n ? dataLunga(a.g) : '', `${a.km.toLocaleString(LOC, { maximumFractionDigits: 1 })} km`, a.su ? `${a.su} m` : '', a.b ? `${a.b} bpm` : ''].filter(Boolean).join(', '))), icona('avanti', 18)))))]); }).catch(() => {});
    metti(c, [h('p.testo', 'Dammi le attività del tuo orologio: porto dentro percorso, quota, battito, cadenza e calorie. Dove l\'orologio c\'era, vale lui; Google, telefono e passi riempiono il resto.'), campo, bottone('.primario', 'scarica', 'Scegli i file', () => campo.click()), st, elenco,
      h('section.sezione', h('h3', 'Dove li trovi'), COME.map(([t, d]) => h('details.uscita', h('summary', h('span.segno', icona('attivita')), h('b', t), icona('giu', 18)), h('p.testo', { style: 'padding:0 16px 16px' }, d)))), h('p.piccolo-testo', { style: 'margin-top:18px' }, 'I file si leggono sul tuo dispositivo. Battito e attività stanno insieme ai percorsi, qui e nel tuo Drive: mai nei link che condividi.')]);
  } });
}
