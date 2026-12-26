// Dal file degli Spostamenti di Google Maps ai viaggi: dove hai dormito, quando sei partito, come ti sei mosso.
import { isoDi, oggi, pausa } from './base.js';
import { info, paeseDi, distanzaKm } from './geo.js';
import { viaggioVero, dati, dateViaggio, postiDelViaggio } from './dati.js';
import { cittaTutte, cittaVicina } from './schede.js';
import { codifica, snellisci, lunghezza, MAX_TRATTE } from './mosse.js';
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
    let pt = pulisciVia([q.da, ...q.via, q.al]), m = q.m; const ore = (q.b - q.a) / ORA, aria = distanzaKm(q.da, q.al); let km = q.km || (m === 'aereo' ? aria : lunghezza(pt));
    if (m === 'altro' && aria > 250 && aria / ore > 260) m = 'aereo'; if (km < 0.1) return;
    const largo = (p) => p.map((x) => Math.round(x * 20) / 20); // casa a grandi linee: mai il punto esatto
    if (m === 'aereo') pt = [q.da, q.al].map((p) => (casa && distanzaKm(casa, p) <= 1.5 ? largo(p) : p)); else pt = pt.filter((p) => !casa || distanzaKm(casa, p) > 1.5);
    if (pt.length === 1 && aria > 10) { if (distanzaKm(casa, q.da) <= 1.5) pt.unshift(largo(q.da)); else pt.push(largo(q.al)); } // un tratto breve con un punto solo resta sulla mappa
    const g = isoDi(new Date(q.a)), min = Math.round((q.b - q.a) / 6e4), prima = o[o.length - 1];
    if (km < 2 || (m === 'piedi' && km < 5) || pt.length < 2) { const z = briciole.get(m) || { m, g, km: 0, min: 0 }; z.km += km; z.min += min; briciole.set(m, z); return; }
    if (prima && prima.m === m && m !== 'aereo' && q.a - prima.b < 3 * ORA && distanzaKm(prima.pt[prima.pt.length - 1], pt[0]) < 3) { prima.pt.push(...pt); prima.km += km; prima.min += min; prima.b = q.b; return; }
    o.push({ m, g, km, min, pt, b: q.b });
  });
  o.sort((x, y) => y.km - x.km).splice(MAX_TRATTE - 8).forEach((q) => { const z = briciole.get(q.m) || { m: q.m, g: q.g, km: 0, min: 0 }; z.km += q.km; z.min += q.min; briciole.set(q.m, z); });
  o.sort((x, y) => x.b - y.b);
  let tol = 0.0012, tot; do { tot = 0; o.forEach((q) => { q.s = q.m === 'aereo' ? q.pt : snellisci(q.pt, tol); tot += q.s.length; }); tol *= 1.7; } while (tot > 900 && tol < 1);
  return [...o.map((q) => ({ m: q.m, g: q.g, km: Math.round(q.km * 10) / 10, min: q.min, p: codifica(q.s) })), ...[...briciole.values()].map((z) => ({ m: z.m, g: z.g, km: Math.round(z.km * 10) / 10, min: z.min }))].filter((q) => q.km > 0);
}

// Notti fuori casa, una dietro l'altra = un viaggio
// casa: dove abita, se lo si sa già. gite: anche le giornate lontano senza dormire fuori.
export async function trovaViaggi({ visite, tratte }, avanti = () => {}, { casa = null, gite = false } = {}) {
  const notti = new Map();
  visite.forEach((v) => { const la = v.a + v.off * 6e4, lb = v.b + v.off * 6e4; let n = Math.ceil((la - NOTTE) / G), k = 0; while (n * G + NOTTE <= lb && k++ < 4000) notti.set(n++, v); });
  const N = [...notti].map(([n, v]) => ({ n, v, p: v.p })).sort((a, b) => a.n - b.n); if (!N.length && !gite) return [];
  // posti dove si dorme, a gruppi di 3 km; casa è quello più frequente nei due mesi e mezzo attorno
  const gr = []; N.forEach((q) => { let g = gr.find((z) => Math.abs(z.p[1] - q.p[1]) < 0.04 && distanzaKm(z.p, q.p) < 3); if (!g) { g = { p: q.p }; gr.push(g); } q.g = g; });
  let a = 0, b = 0; const conta = new Map(), piu = (q, d) => conta.set(q.g, (conta.get(q.g) || 0) + d * (q.v.casa ? 2 : 1));
  N.forEach((q) => { while (b < N.length && N[b].n <= q.n + 75) piu(N[b++], 1); while (N[a].n < q.n - 75) piu(N[a++], -1); let m = 0; conta.forEach((c, g) => { if (c > m) { m = c; q.casa = g.p; } }); if (casa) q.casa = casa; q.fuori = distanzaKm(q.casa, q.p) > LONTANO; });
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
    o.push({ id: `gm-${dal}`, nome, dal, al, notti: w.n, paesi, tappe, mosse, estero: fuori.length > 0, finito: !!dopo });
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
// Tappe vicine fra loro sono la stessa zona: Pavia e Milano una sola, Torino un'altra. Resta quella dove si è dormito di più.
export function unisciVicine(l, km = 40) {
  const o = []; l.slice().sort((a, b) => (b.n || 0) - (a.n || 0)).forEach((z) => { const g = o.find((q) => q.k === z.k && distanzaKm([q.lon, q.lat], [z.lon, z.lat]) < km); if (!g) o.push({ ...z }); else { g.n = (g.n || 0) + (z.n || 0); if (z.data && (!g.data || z.data < g.data)) g.data = z.data; } });
  return o.sort((a, b) => String(a.data).localeCompare(String(b.data)));
}
// Cosa proporre: viaggi nuovi, oppure viaggi già segnati a cui mancano gli spostamenti
export function confrontaViaggi(l) {
  const presi = new Set();
  return l.map((q) => {
    const stessi = dati.viaggi.filter((v) => { const d = dateViaggio(v); return !presi.has(v.id) && (v.id === q.id || (viaggioVero(v) && d.dal <= q.al && (d.al || d.dal) >= q.dal)); }), v = stessi.sort((x, y) => (y.id === q.id) - (x.id === q.id) || (y.paesi.some((k) => q.paesi.includes(k)) - x.paesi.some((k) => q.paesi.includes(k))))[0] || null;
    if (v) presi.add(v.id); return { ...q, v };
  }).filter((q) => (q.v ? q.mosse.length && JSON.stringify(q.v.mosse || []) !== JSON.stringify(q.mosse) : true));
}
// Le operazioni per i viaggi scelti; ops contiene già quelle dei paesi scelti
export function applicaViaggi(l, ops) {
  const o = ops.filter((x) => !(x.t === 'posto' && l.some((q) => q.tappe.some((z) => z.nome === x.p.nome && Math.abs(z.lat - x.p.lat) < 0.01)))), grattati = new Set(o.filter((x) => x.t === 'gratta').map((x) => x.k)), volte = new Map();
  dati.viaggi.filter((v) => !(dateViaggio(v).dal > oggi())).forEach((v) => new Set([...v.paesi, ...postiDelViaggio(v.id).map((p) => p.paese)]).forEach((k) => volte.set(k, (volte.get(k) || 0) + 1)));
  l.slice().reverse().forEach((q) => {
    const id = q.v ? q.v.id : q.id, suoi = q.v ? postiDelViaggio(id) : [];
    q.paesi.forEach((k) => { if (!dati.paesi[k] && !grattati.has(k)) { grattati.add(k); o.push({ t: 'gratta', k, data: q.dal }); } if (!q.v) volte.set(k, (volte.get(k) || 0) + 1); });
    o.push({ t: 'viaggio', v: q.v ? { ...q.v, paesi: [...new Set([...q.v.paesi, ...q.paesi])], mosse: q.mosse } : { id, nome: q.nome, dal: q.dal, al: q.al, nota: '', con: [], paesi: q.paesi, mosse: q.mosse } });
    q.tappe.forEach((z, i) => {
      const vicino = (p) => Math.abs(p.lat - z.lat) < 0.15 && Math.abs(p.lon - z.lon) < 0.2; if (suoi.some(vicino)) return;
      const sfuso = dati.posti.find((p) => !p.viaggio && vicino(p) && p.data >= q.dal && p.data <= q.al);
      o.push({ t: 'posto', p: sfuso ? { ...sfuso, viaggio: id } : { id: `${id}-${i}`, nome: z.nome, lat: z.lat, lon: z.lon, paese: z.k, regione: '', data: z.data, viaggio: id, nota: '' } });
    });
  });
  // quante volte ci sei stato: mai meno di quello che hai già segnato tu
  volte.forEach((n, k) => { const ora = (dati.paesi[k] && dati.paesi[k].volte) || 1; if (k !== dati.casa && (dati.paesi[k] || grattati.has(k)) && n > ora) o.push({ t: 'volte', k, n: Math.min(99, n) }); });
  return o;
}
