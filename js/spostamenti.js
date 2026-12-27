// Dal file degli Spostamenti di Google Maps ai viaggi: dove hai dormito, quando sei partito, come ti sei mosso.
import { isoDi, oggi, pausa, semplifica, uid } from './base.js';
import { info, paeseDi, distanzaKm } from './geo.js';
import { viaggioVero, dati, dateViaggio, postiDelViaggio, pulisciMosse, pulisciTragitto } from './dati.js';
import { cittaTutte, cittaVicina } from './schede.js';
import { codifica, decodifica, snellisci, lunghezza, mezzoVero, MAX_TRATTE } from './mosse.js';
import { punto, ms } from './cronologia.js';

const ORA = 36e5, G = 864e5, NOTTE = 3.5 * ORA; // «dove dormi» = dove sei alle 3 e mezza
const LONTANO = 60; // km da casa oltre i quali una notte è un viaggio
function mezzo(t) {
  t = String(t || '').toUpperCase().replace(/[\s-]+/g, '_');
  if (/FLY|FLIGHT|PLANE/.test(t)) return 'aereo'; if (/TRAIN|SUBWAY|TRAM|RAIL|FUNICULAR|GONDOLA|CABLE|METRO/.test(t)) return 'treno'; if (/FERRY|BOAT|SAIL|KAYAK|ROWING/.test(t)) return 'nave';
  if (/MOTORCYCL|SCOOTER/.test(t)) return 'auto'; if (/_BUS|^BUS/.test(t)) return 'bus'; if (/CYCL/.test(t)) return 'bici'; if (/VEHICLE|DRIV|TAXI|_CAR$|^CAR$/.test(t)) return 'auto'; if (/WALK|RUN|HIK|FOOT/.test(t)) return 'piedi'; return 'altro';
}
// minuti di differenza dall'ora di Greenwich: dal testo della data, se c'è
const scarto = (s, t, min) => { const m = /([+-])(\d\d):?(\d\d)$/.exec(typeof s === 'string' ? s : ''); return m ? (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +m[3]) : isFinite(min) && min != null ? +min : -new Date(t).getTimezoneOffset(); };

// Android, iPhone e vecchio Takeout. visite { p, a, b, off, casa }, tratte { m, a, b, km, da, al, via }
export function leggiFile(j) {
  const visite = [], tratte = [], P = [], seg = Array.isArray(j) ? j : j.semanticSegments || j.timelineObjects || [];
  const visita = (p, s, e, tipo, min) => { const a = ms(s), b = ms(e); if (p && isFinite(a) && isFinite(b) && b >= a && Math.abs(p[1]) <= 90 && Math.abs(p[0]) <= 180 && (p[0] || p[1])) visite.push({ p, a, b, off: scarto(s, a, min), casa: /HOME/i.test(tipo || '') }); };
  const tratta = (tipo, da, al, s, e, metri, via) => { const a = ms(s), b = ms(e); if (da && al && isFinite(a) && isFinite(b) && b > a) tratte.push({ m: mezzo(tipo), a, b, da, al, km: +metri > 0 ? +metri / 1000 : 0, off: scarto(s, a), via: via || [] }); };
  const punti = (l) => (Array.isArray(l) ? l : []).map(punto).filter(Boolean);
  seg.forEach((s) => {
    if (!s) return; const min = s.startTimeTimezoneUtcOffsetMinutes;
    if (s.placeVisit) { const v = s.placeVisit, d = v.duration || {}; visita(punto(v.location) || punto({ latitudeE7: v.centerLatE7, longitudeE7: v.centerLngE7 }), d.startTimestamp || d.startTimestampMs, d.endTimestamp || d.endTimestampMs, v.location && v.location.semanticType); return; }
    if (s.activitySegment) { const v = s.activitySegment, d = v.duration || {}; tratta(v.activityType, punto(v.startLocation), punto(v.endLocation), d.startTimestamp || d.startTimestampMs, d.endTimestamp || d.endTimestampMs, v.distance, punti((v.simplifiedRawPath && v.simplifiedRawPath.points) || (v.waypointPath && v.waypointPath.waypoints))); return; }
    if (s.visit) { const c = s.visit.topCandidate || {}; visita(punto(c.placeLocation), s.startTime, s.endTime, c.semanticType, min); }
    if (s.activity) { const c = s.activity.topCandidate || {}; tratta(c.type, punto(s.activity.start), punto(s.activity.end), s.startTime, s.endTime, s.activity.distanceMeters); }
    if (Array.isArray(s.timelinePath)) { const t0 = ms(s.startTime); s.timelinePath.filter(Boolean).forEach((q) => { const p = punto(q.point), t = q.time != null ? ms(q.time) : t0 + (+q.durationMinutesOffsetFromStartTime || 0) * 6e4; if (p && isFinite(t)) P.push([t, p]); }); }
  });
  visite.sort((x, y) => x.a - y.a); tratte.sort((x, y) => x.a - y.a); P.sort((x, y) => x[0] - y[0]);
  const primo = (t) => { let a = 0, b = P.length; while (a < b) { const m = (a + b) >> 1; if (P[m][0] < t) a = m + 1; else b = m; } return a; };
  tratte.forEach((q) => { if (!q.via.length) for (let i = primo(q.a); i < P.length && P[i][0] <= q.b; i++) q.via.push(P[i][1]); });
  return { visite, tratte };
}
const pulisciVia = (l) => l.filter((p, i) => !i || i === l.length - 1 || distanzaKm(l[i - 1], p) + distanzaKm(p, l[i + 1]) <= 6 * distanzaKm(l[i - 1], l[i + 1]) + 4); // via i salti del GPS

// Le tratte di un viaggio, unite e alleggerite. Attorno a casa il tracciato non si salva.
function componi(l, casa) {
  const o = [], briciole = new Map();
  l.forEach((q) => {
    let pt = pulisciVia([q.da, ...q.via, q.al]); const ore = (q.b - q.a) / ORA, aria = distanzaKm(q.da, q.al), m = mezzoVero(q.m, pt, ore), era = m !== q.m && q.m !== 'altro' ? q.m : ''; const km = m === 'aereo' && era ? aria : q.km || (m === 'aereo' ? aria : lunghezza(pt)); if (km < 0.1) return;
    const largo = (p) => p.map((x) => Math.round(x * 20) / 20); // casa a grandi linee: mai il punto esatto
    if (m === 'aereo') pt = [q.da, q.al].map((p) => (casa && distanzaKm(casa, p) <= 1.5 ? largo(p) : p)); else pt = pt.filter((p) => !casa || distanzaKm(casa, p) > 1.5);
    if (pt.length === 1 && aria > 10) { if (distanzaKm(casa, q.da) <= 1.5) pt.unshift(largo(q.da)); else pt.push(largo(q.al)); } // un tratto breve con un punto solo resta sulla mappa
    const g = isoDi(new Date(q.a)), min = Math.round((q.b - q.a) / 6e4), prima = o[o.length - 1];
    if (km < 2 || (m === 'piedi' && km < 5) || pt.length < 2) { const z = briciole.get(m) || { m, g, km: 0, min: 0 }; z.km += km; z.min += min; briciole.set(m, z); return; }
    if (prima && prima.m === m && m !== 'aereo' && prima.era === era && q.a - prima.b < 3 * ORA && distanzaKm(prima.pt[prima.pt.length - 1], pt[0]) < 3) { prima.pt.push(...pt); prima.km += km; prima.min += min; prima.b = q.b; return; }
    o.push({ m, g, km, min, pt, b: q.b, era });
  });
  o.sort((x, y) => y.km - x.km).splice(MAX_TRATTE - 8).forEach((q) => { const z = briciole.get(q.m) || { m: q.m, g: q.g, km: 0, min: 0 }; z.km += q.km; z.min += q.min; briciole.set(q.m, z); });
  o.sort((x, y) => x.b - y.b);
  let tol = 0.0012, tot; do { tot = 0; o.forEach((q) => { q.s = q.m === 'aereo' ? q.pt : snellisci(q.pt, tol); tot += q.s.length; }); tol *= 1.7; } while (tot > 900 && tol < 1);
  return [...o.map((q) => ({ m: q.m, g: q.g, km: Math.round(q.km * 10) / 10, min: q.min, p: codifica(q.s), ...(q.era ? { era: q.era } : {}) })), ...[...briciole.values()].map((z) => ({ m: z.m, g: z.g, km: Math.round(z.km * 10) / 10, min: z.min }))].filter((q) => q.km > 0);
}

// Dove si dorme ogni notte, e dov'era casa in quel periodo
function nottiECasa(visite, casa) {
  const notti = new Map();
  visite.forEach((v) => { const la = v.a + v.off * 6e4, lb = v.b + v.off * 6e4; let n = Math.ceil((la - NOTTE) / G), k = 0; while (n * G + NOTTE <= lb && k++ < 4000) notti.set(n++, v); });
  const N = [...notti].map(([n, v]) => ({ n, v, p: v.p })).sort((a, b) => a.n - b.n);
  // posti dove si dorme, a gruppi di 3 km; casa è quello più frequente nei due mesi e mezzo attorno
  const gr = []; N.forEach((q) => { let g = gr.find((z) => Math.abs(z.p[1] - q.p[1]) < 0.04 && distanzaKm(z.p, q.p) < 3); if (!g) { g = { p: q.p }; gr.push(g); } q.g = g; });
  let a = 0, b = 0; const conta = new Map(), piu = (q, d) => conta.set(q.g, (conta.get(q.g) || 0) + d * (q.v.casa ? 2 : 1));
  N.forEach((q) => { while (b < N.length && N[b].n <= q.n + 75) piu(N[b++], 1); while (N[a].n < q.n - 75) piu(N[a++], -1); let m = 0; conta.forEach((c, g) => { if (c > m) { m = c; q.casa = g.p; } }); if (casa) q.casa = casa; q.fuori = distanzaKm(q.casa, q.p) > LONTANO; });
  return { notti, N };
}
// Notti fuori casa, una dietro l'altra = un viaggio
// casa: dove abita, se lo si sa già. gite: anche le giornate lontano senza dormire fuori.
export async function trovaViaggi({ visite, tratte }, avanti = () => {}, { casa = null, gite = false } = {}) {
  const { notti, N } = nottiECasa(visite, casa); if (!N.length && !gite) return [];
  const V = []; let c = null; N.forEach((q) => { if (!q.fuori) { c = null; return; } if (c && q.n - c.b <= 3 && distanzaKm(c.casa, q.casa) < 25) { c.b = q.n; c.n++; } else { c = { a: q.n, b: q.n, n: 1, casa: q.casa, off: q.v.off }; V.push(c); } });
  if (gite && casa) V.push(...giornate(visite, casa, V)), V.sort((x, y) => (x.a ?? x.t0 / G) - (y.a ?? y.t0 / G));
  const lc = await cittaTutte(), memo = new Map(), dove = (p) => { const g = `${Math.round(p[0] * 25)}|${Math.round(p[1] * 25)}`; if (!memo.has(g)) memo.set(g, paeseDi(p[0], p[1], 15)); return memo.get(g); };
  const o = [];
  for (let i = 0; i < V.length; i++) {
    const w = V[i], off = w.off, casaK = dove(w.casa), t0 = w.gita ? w.t0 : w.a * G + NOTTE - off * 6e4, t1 = w.gita ? w.t1 : w.b * G + NOTTE - off * 6e4, minime = w.gita ? 2 : 5, intorno = visite.filter((v) => v.b > t0 - 3 * G && v.a < t1 + 3 * G), incasa = intorno.filter((v) => distanzaKm(w.casa, v.p) < 25);
    const prima = incasa.filter((v) => v.b <= t0 + 2 * ORA).pop(), dopo = incasa.find((v) => v.a >= t1 - 2 * ORA), la = intorno.filter((v) => distanzaKm(w.casa, v.p) >= 25), ta = prima ? prima.b : la[0].a, tb = dopo ? dopo.a : la[la.length - 1].b;
    const cit = new Map(), pk = new Map(); la.filter((v) => v.a < tb && v.b > ta).forEach((v) => {
      const ore = (v.b - v.a) / ORA, k = dove(v.p); let nt = 0; for (let n = Math.ceil((v.a + v.off * 6e4 - NOTTE) / G); n * G + NOTTE <= v.b + v.off * 6e4; n++) if (notti.get(n) === v) nt++;
      if (k) { const z = pk.get(k) || { ore: 0, n: 0 }; z.ore += ore; z.n += nt; pk.set(k, z); }
      const x = k ? cittaVicina(lc, v.p[0], v.p[1], 25, k) || cittaVicina(lc, v.p[0], v.p[1], 60, k) : null; if (x) { const ch = x.n + x.lat, z = cit.get(ch) || { c: x, k, ore: 0, n: 0, da: v.a + v.off * 6e4 }; z.ore += ore; z.n += nt; cit.set(ch, z); } });
    const paesi = [...pk].filter(([, z]) => z.n || z.ore >= minime).sort((x, y) => y[1].n - x[1].n || y[1].ore - x[1].ore).map((x) => x[0]), giorno = (t) => new Date(t).toISOString().slice(0, 10);
    let tappe = [...cit.values()].filter((z) => paesi.includes(z.k) && (z.n || z.ore >= minime)).sort((x, y) => y.n - x.n || y.ore - x.ore).slice(0, 14); if (!paesi.length || !tappe.length) continue;
    const tot = tappe.reduce((s, z) => s + z.n, 0), fuori = paesi.filter((k) => k !== casaK), nome = tappe[0].n >= tot * 0.6 && fuori.length < 2 ? tappe[0].c.n : fuori.length ? fuori.slice(0, 3).map((k) => info(k).n).join(', ') : tappe.slice(0, 2).map((z) => z.c.n).join(', ');
    tappe = tappe.map((z) => ({ nome: z.c.n, lat: z.c.lat, lon: z.c.lon, k: z.k, n: z.n, data: giorno(z.da) })).sort((x, y) => x.data.localeCompare(y.data));
    const dal = giorno(ta + (prima ? prima.off : off) * 6e4), al = giorno(tb + (dopo ? dopo.off : off) * 6e4), mosse = componi(tratte.filter((q) => q.a >= ta - ORA && q.b <= tb + ORA), w.casa);
    o.push({ id: o.some((x) => x.id === `gm-${dal}`) ? `gm-${dal}-${semplifica(nome).replace(/[^a-z0-9]+/g, '-')}` : `gm-${dal}`, nome, dal, al, notti: w.n, paesi, tappe, mosse, estero: fuori.length > 0, finito: !!dopo });
    if (i % 12 === 0) { avanti(i / V.length); await pausa(0); }
  }
  return o.reverse();
}
// Giornate lontano da casa senza dormire fuori. Un posto dove si torna di continuo (il lavoro, i nonni) non è una gita.
function giornate(visite, casa, viaggi) {
  const o = [], volte = []; let c = null;
  const chiudi = (rientro) => { if (c && rientro && c.t1 - c.t0 >= 3 * ORA && c.t1 - c.t0 < 30 * ORA && !viaggi.some((w) => { const a = w.a * G + NOTTE - w.off * 6e4, b = w.b * G + NOTTE - w.off * 6e4; return c.t0 < b + G / 2 && c.t1 > a - G / 2; })) o.push(c); c = null; };
  visite.forEach((v) => {
    const km = distanzaKm(casa, v.p); if (km <= LONTANO) { if (km < 40) chiudi(true); return; }
    const ore = (v.b - v.a) / ORA; if (!c) c = { gita: true, n: 0, casa, off: v.off, t0: v.a, t1: v.b, p: v.p, ore: 0 }; c.t1 = v.b; if (ore > c.ore) { c.ore = ore; c.p = v.p; }
  });
  return o.filter((q) => { if (q.ore < 2) return false; const g = volte.find((z) => distanzaKm(z.p, q.p) < 15); if (g) g.l.push(q.t0); else volte.push({ p: q.p, l: [q.t0] }); return true; })
    .filter((q) => { const g = volte.find((z) => distanzaKm(z.p, q.p) < 15); return g.l.filter((t) => Math.abs(t - q.t0) < 45 * G).length < 5; });
}
// Tutti i passaggi da una città all'altra, anche in giornata: { l tragitti, coperti i giorni di cui si sa qualcosa, dal il primo }.
// La zona di casa (60 km) e le città vicine fra loro (40 km) contano come una sola; chi si ferma meno di un'ora è di passaggio.
export async function tragittiDa({ visite, tratte }, { casa = null } = {}) {
  if (!visite.length) return { l: [], coperti: new Set(), dal: '' };
  const { N } = nottiECasa(visite, casa), lc = await cittaTutte(), coperti = new Set(), T = tratte.slice().sort((x, y) => x.a - y.a);
  const casaA = (t) => { if (casa) return casa; if (!N.length) return null; let a = 0, b = N.length - 1; const n = (t - NOTTE) / G; while (a < b) { const m = (a + b) >> 1; if (N[m].n < n) a = m + 1; else b = m; } return (a && Math.abs(N[a - 1].n - n) < Math.abs(N[a].n - n) ? N[a - 1] : N[a]).casa; };
  const mz = T.map((q) => { const pt = pulisciVia([q.da, ...q.via, q.al]), aria = distanzaKm(q.da, q.al), m = mezzoVero(q.m, pt, (q.b - q.a) / ORA); return { ...q, m, km: m === 'aereo' ? aria : q.km || lunghezza(pt) }; }), voli = mz.filter((q) => q.m === 'aereo');
  const scalo = (v) => v.b - v.a < 9 * ORA && voli.some((q) => (distanzaKm(q.da, v.p) < 7 && q.a >= v.a - ORA && q.a <= v.b + 2 * ORA) || (distanzaKm(q.al, v.p) < 7 && q.b >= v.a - 2 * ORA && q.b <= v.b + ORA));
  const S = []; visite.forEach((v) => {
    const c = casaA(v.a + v.off * 6e4); if (!c) return; const h = distanzaKm(c, v.p) <= LONTANO, ore = (v.b - v.a) / ORA; if (!h && (ore < 1 || scalo(v))) return; if (h && ore < 0.5) return;
    const u = S[S.length - 1]; if (u && u.h === h && (h ? distanzaKm(u.p, c) < 25 : distanzaKm(u.p, v.p) < 40)) { u.b = Math.max(u.b, v.b); if (!h && ore > u.ore) { u.ore = ore; u.p = v.p; } return; }
    S.push({ h, p: h ? c : v.p, a: v.a, b: v.b, off: v.off, ore });
  });
  const memo = new Map(), capo = (z) => { const ch = z.p.join(), k = z.h; if (!memo.has(ch + k)) { const d = dati.zona, p = paeseDi(z.p[0], z.p[1], 15), x = k && d && distanzaKm([d.lon, d.lat], z.p) < 25 ? d : cittaVicina(lc, z.p[0], z.p[1], 25, p) || cittaVicina(lc, z.p[0], z.p[1], 60, p); memo.set(ch + k, x ? { n: x.n, lat: x.lat, lon: x.lon, k: p, ...(k ? { h: 1 } : {}) } : null); } return memo.get(ch + k); };
  const o = [], ids = new Map(), locale = (t, off) => new Date(t + off * 6e4); let i = 0;
  for (let j = 1; j < S.length; j++) {
    const x = S[j - 1], y = S[j], da = capo(x), a = capo(y); if (!da || !a || da.n === a.n) continue; while (i < mz.length && mz[i].a < x.b - ORA / 3) i++;
    const suoi = []; for (let q = i; q < mz.length && mz[q].a < y.a; q++) if (mz[q].b <= y.a + ORA / 3) suoi.push(mz[q]);
    const per = new Map(); suoi.forEach((q) => per.set(q.m, (per.get(q.m) || 0) + q.km)); const aria = distanzaKm(x.p, y.p), somma = suoi.reduce((s, q) => s + q.km, 0), m = [...per].filter(([k]) => k !== 'piedi').sort((p, q) => q[1] - p[1])[0];
    const buco = y.a - x.b > 4 * G, t = locale(buco ? y.a : suoi.length ? suoi[0].a : x.b, buco ? y.off : x.off), g = t.toISOString().slice(0, 10), ch = `${g}-${semplifica(da.n)}-${semplifica(a.n)}`, n = (ids.get(ch) || 0) + 1; ids.set(ch, n);
    o.push({ id: n > 1 ? `${ch}-${n}` : ch, g, o: t.getUTCHours() * 60 + t.getUTCMinutes(), m: m ? m[0] : 'altro', km: Math.round(Math.max(somma, aria * (m && m[0] === 'aereo' ? 1 : 1.15))), min: buco ? 0 : Math.round((suoi.length ? suoi.reduce((s, q) => s + q.b - q.a, 0) : y.a - x.b) / 6e4), da, a });
  }
visite.forEach((v) => { let g = Math.floor((v.a + v.off * 6e4) / G); const fine = Math.floor((v.b + v.off * 6e4) / G); for (let n = 0; g <= fine && n < 4000; n++) coperti.add(new Date(g++ * G).toISOString().slice(0, 10)); });
  const dal = [...coperti].sort()[0]; coperti.delete(dal); // il primo giorno è raccontato a metà
  return { l: o, coperti, dal };
}
// Tappe vicine fra loro sono la stessa zona: Pavia e Milano una sola, Torino un'altra. Resta quella dove si è dormito di più.
export function unisciVicine(l, km = 40) {
  const o = []; l.slice().sort((a, b) => (b.n || 0) - (a.n || 0)).forEach((z) => { const g = o.find((q) => q.k === z.k && distanzaKm([q.lon, q.lat], [z.lon, z.lat]) < km); if (!g) o.push({ ...z }); else { g.n = (g.n || 0) + (z.n || 0); if (z.data && (!g.data || z.data < g.data)) g.data = z.data; } });
  return o.sort((a, b) => String(a.data).localeCompare(String(b.data)));
}
const giorniFra = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / G), pt2 = (z) => [z.lon, z.lat];
// Quanto due periodi sono lo stesso: notti in comune, 1 se una giornata cade dentro l'altro, 0 se si toccano soltanto
const inComune = (a, b) => { const dal = a.dal > b.dal ? a.dal : b.dal, al = a.al < b.al ? a.al : b.al, n = giorniFra(dal, al); return n > 0 ? n : n === 0 && (a.dal === a.al || b.dal === b.al) ? 1 : n < 0 ? n : 0; };
// Le stesse tratte, anche se giorno e minuti sono scritti in modo un po' diverso
const stesseMosse = (a, b) => a.length === b.length && a.every((q, i) => q.m === b[i].m && (q.p || '') === (b[i].p || '') && Math.abs(q.km - b[i].km) <= Math.max(0.2, q.km * 0.01));
const capi = (q) => { const p = q.p ? decodifica(q.p) : null; return p && [p[0], p[p.length - 1]]; };
// Un viaggio che nel file di prima era ancora in corso: si aggiunge solo quello che è venuto dopo
function continua(vecchie, nuove, da) {
  const mie = vecchie.filter((q) => q.g < da || q.c), gia = mie.filter((q) => q.g >= da).map(capi).filter(Boolean);
  return [...mie, ...nuove.filter((q) => q.g >= da && !(capi(q) && gia.some((z) => distanzaKm(z[0], capi(q)[0]) < 5 && distanzaKm(z[1], capi(q)[1]) < 5)))].sort((x, y) => String(x.g).localeCompare(String(y.g)));
}
// Riconosce i viaggi che ci sono già e dice cosa manca: viaggi nuovi, viaggi senza spostamenti, viaggi che continuano.
// Lo stesso viaggio si riconosce dal periodo e dalle città, anche se la persona gli ha cambiato nome, date o tappe.
// gia: quanti ne ha riconosciuti senza niente da aggiungere. dalFile: primo giorno raccontato dal file.
export function confrontaViaggi(l, { dalFile = '' } = {}) {
  const V = dati.viaggi.map((v) => { const d = dateViaggio(v); return { v, dal: d.dal, al: d.al || d.dal, vero: viaggioVero(v), posti: postiDelViaggio(v.id) }; }), coppie = [];
  l.forEach((q) => V.forEach((w) => {
    if (w.v.id === q.id) { coppie.push({ q, w, n: 1e6 }); return; } if (!w.dal || !w.vero) return;
    const n = inComune(q, w); if (n > 0) { coppie.push({ q, w, n: n + (w.v.paesi.some((k) => q.paesi.includes(k)) ? 0.5 : 0) }); return; }
    if (n >= -2 && w.posti.some((p) => q.tappe.some((z) => distanzaKm(pt2(p), pt2(z)) < 30))) coppie.push({ q, w, n: 0.4 }); // date sbagliate di un giorno o due
  }));
  const di = new Map(), presi = new Map(); coppie.sort((a, b) => b.n - a.n).forEach(({ q, w }) => { if (!di.has(q) && !presi.has(w)) { di.set(q, w); presi.set(w, q); } });
  // due viaggi del file dentro uno solo della mappa: la persona li ha uniti, non è un viaggio nuovo
  coppie.forEach(({ q, w, n }) => { if (di.has(q) || n < 1) return; di.set(q, w); q.con = presi.get(w); });
  const o = [], scartati = dati.scartati.filter((x) => x.startsWith('v|')).map((x) => { const [, dal, al] = x.split('|'); return { x, dal, al }; }); let gia = 0;
  l.forEach((q0) => {
    if (q0.con) return; const w = di.get(q0), v = w ? w.v : null, altri = l.filter((x) => x.con === q0), tutti = [q0, ...altri], q = { ...q0, v };
    if (!v) { const s = scartati.filter((x) => inComune(q, x) >= Math.max(1, giorniFra(q.dal, q.al) / 2)).map((x) => x.x); o.push(s.length ? { ...q, scartato: s } : q); return; }
    if (altri.length) { q.mosse = tutti.flatMap((x) => x.mosse).sort((x, y) => String(x.g).localeCompare(String(y.g))); q.paesi = [...new Set(tutti.flatMap((x) => x.paesi))]; q.tappe = tutti.flatMap((x) => x.tappe); q.al = tutti.map((x) => x.al).sort().pop(); }
    const mosse = pulisciMosse(q.mosse), mie = v.mosse || [];
    if (v.gd && w.al === v.gd && q.al > v.gd) { o.push({ ...q, continua: true, dal: w.dal, mosse: continua(mie, q.mosse, v.gd), tappe: q.tappe.filter((z) => !w.posti.some((p) => distanzaKm(pt2(p), pt2(z)) < 20)) }); return; }
    if (v.mano || !mosse.length || stesseMosse(mie, mosse)) { gia++; return; }
    if (mie.length) { // ha già i suoi spostamenti: si propone solo un racconto migliore, mai uno più povero, e le tappe non si toccano
      if ((dalFile && dalFile > w.dal) || mosse.length < mie.length * 0.6) { gia++; return; }
      o.push({ ...q, tappe: [], paesi: [], aggiorna: true }); return;
    }
    o.push(q);
  });
  o.gia = gia; return o;
}
// I tragitti da scrivere rispetto a quelli già nel registro: null se non cambia niente. coperti: i giorni di cui la fonte sa qualcosa.
export function confrontaTragitti(l, coperti, f = 'g') {
  const ora = dati.tragitti, suoi = ora.filter((t) => t.c || t.x), usati = new Set(), via = new Set(), simile = (t, u) => distanzaKm(pt2(t.da), pt2(u.da)) < 40 && distanzaKm(pt2(t.a), pt2(u.a)) < 40;
  // quello che la persona ha corretto o tolto vale per il tragitto uguale del file, uno per uno
  for (const prova of [(t, u) => t.id === u.id, (t, u) => t.g === u.g && simile(t, u), (t, u) => Math.abs(giorniFra(t.g, u.g)) === 1 && simile(t, u)]) suoi.forEach((u) => { if (via.has(u)) return; const t = l.find((x) => !usati.has(x) && prova(x, u)); if (t) { usati.add(t); via.add(u); } });
  const diG = new Set(ora.filter((t) => t.f === 'g').map((t) => t.g)), nuovi = l.filter((t) => !usati.has(t) && !(f === 'd' && diG.has(t.g))).map((t) => pulisciTragitto({ ...t, f })).filter(Boolean), ids = new Set(nuovi.map((t) => t.id)), per = new Map(ora.map((t) => [t.id, JSON.stringify(t)]));
  const togli = ora.filter((t) => !t.c && !t.x && (f === 'g' || t.f === 'd') && coperti.has(t.g) && !ids.has(t.id)).map((t) => t.id), cambiati = nuovi.filter((t) => per.get(t.id) !== JSON.stringify(t));
  return cambiati.length || togli.length ? { op: { t: 'tragitti', f, l: cambiati, via: togli }, nuovi: cambiati.filter((t) => !per.has(t.id)).length, cambiati: cambiati.length } : null;
}
// Le operazioni per i viaggi scelti; ops contiene già quelle dei paesi scelti
export function applicaViaggi(l, ops) {
  const o = ops.filter((x) => !(x.t === 'posto' && l.some((q) => q.tappe.some((z) => z.nome === x.p.nome && Math.abs(z.lat - x.p.lat) < 0.01)))), grattati = new Set(o.filter((x) => x.t === 'gratta').map((x) => x.k)), volte = new Map();
  dati.viaggi.filter((v) => !(dateViaggio(v).dal > oggi())).forEach((v) => new Set([...v.paesi, ...postiDelViaggio(v.id).map((p) => p.paese)]).forEach((k) => volte.set(k, (volte.get(k) || 0) + 1)));
  l.slice().reverse().forEach((q) => {
    const id = q.v ? q.v.id : q.id, suoi = q.v ? postiDelViaggio(id) : [];
    q.paesi.forEach((k) => { if (!dati.paesi[k] && !grattati.has(k)) { grattati.add(k); o.push({ t: 'gratta', k, data: q.dal }); } if (!q.v) volte.set(k, (volte.get(k) || 0) + 1); });
    const base = q.v ? { ...q.v, paesi: [...new Set([...q.v.paesi, ...q.paesi])], mosse: q.mosse } : { id, nome: q.nome, dal: q.dal, al: q.al, nota: '', con: [], paesi: q.paesi, mosse: q.mosse }; if (q.continua) { base.al = q.al; if (base.nome === base.gn) base.nome = q.nome; delete base.gd; delete base.gn; } // il nome dato dalla persona resta
    if (!q.finito && (q.continua || !q.v)) { base.gd = q.al; base.gn = q.nome; }
    if (q.mano) base.mano = true;
    o.push({ t: 'viaggio', v: base }); if (q.scartato) o.push({ t: 'scartati', via: q.scartato });
    q.tappe.forEach((z, i) => {
      const vicino = (p) => Math.abs(p.lat - z.lat) < 0.15 && Math.abs(p.lon - z.lon) < 0.2; if (suoi.some(vicino)) return;
      const sfuso = dati.posti.find((p) => !p.viaggio && vicino(p) && p.data >= q.dal && p.data <= q.al);
      o.push({ t: 'posto', p: sfuso ? { ...sfuso, viaggio: id } : { id: dati.posti.some((p) => p.id === `${id}-${i}`) ? uid() : `${id}-${i}`, nome: z.nome, lat: z.lat, lon: z.lon, paese: z.k, regione: '', data: z.data, viaggio: id, nota: '' } });
    });
  });
  // quante volte ci sei stato: mai meno di quello che hai già segnato tu
  volte.forEach((n, k) => { const ora = (dati.paesi[k] && dati.paesi[k].volte) || 1; if (k !== dati.casa && (dati.paesi[k] || grattati.has(k)) && n > ora) o.push({ t: 'volte', k, n: Math.min(99, n) }); });
  return o;
}
