// Dal file degli Spostamenti di Google Maps ai viaggi: dove hai dormito, quando sei partito, come ti sei mosso, che viaggio era.
import { abituale } from './zona.js';
import { isoDi, oggi, pausa, semplifica, uid } from './base.js';
import { info, paeseDi, distanzaKm } from './geo.js';
import { viaggioVero, dati, altreCase, segnoPosto, dateViaggio, postiDelViaggio, pulisciMosse, pulisciTragitto, segnoTratta, inCoda, ultimoG } from './dati.js';
import { caricaLuoghi, luogo } from './luoghi.js';
import { tipoDi } from './tipi.js';
import { codifica, conMezzo, decodifica, snellisci, lunghezza, mezzoVero, MAX_TRATTE, capiGiusti } from './mosse.js';
import { punto, ms } from './cronologia.js';
import { dividiTratta } from './ritmo.js';

const ORA = 36e5, G = 864e5, NOTTE = 3.5 * ORA; // «dove dormi» = dove sei alle 3 e mezza
const LONTANO = 60; // km da casa oltre i quali una notte è un viaggio
let lista = null;
export function aeroporti() { if (!lista) lista = fetch('dati/aeroporti.json').then((r) => (r.ok ? r.json() : [])).catch(() => { lista = null; return []; }); return lista; }
export function vicinoA(l, p, km) { let m = km, o = null; for (const a of l) { if (Math.abs(a[3] - p[1]) > km / 111) continue; const d = distanzaKm([a[2], a[3]], p); if (d < m) { m = d; o = a; } } return o; }
function mezzo(t) {
  t = String(t || '').toUpperCase().replace(/[\s-]+/g, '_');
  if (/FLY|FLIGHT|PLANE/.test(t)) return 'aereo'; if (/SUBWAY|METRO|UNDERGROUND/.test(t)) return 'metro'; if (/TRAM|STREETCAR/.test(t)) return 'tram'; if (/TRAIN|RAIL|FUNICULAR|GONDOLA|CABLE/.test(t)) return 'treno'; if (/FERRY|BOAT|SAIL|KAYAK|ROWING/.test(t)) return 'nave';
  if (/MOTORCYCL|SCOOTER/.test(t)) return 'auto'; if (/_BUS|^BUS/.test(t)) return 'bus'; if (/CYCL/.test(t)) return 'bici'; if (/VEHICLE|DRIV|TAXI|_CAR$|^CAR$/.test(t)) return 'auto'; if (/WALK|RUN|HIK|FOOT/.test(t)) return 'piedi'; return 'altro';
}
// minuti di differenza dall'ora di Greenwich: dal testo della data, se c'è
// Il fuso del posto: scritto nel file o, dove manca (Takeout), quello del dispositivo, e lontano da lì quello che dice la longitudine
const scarto = (s, t, min, lon = null) => { const m = /([+-])(\d\d):?(\d\d)$/.exec(typeof s === 'string' ? s : ''); return m ? (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +m[3]) : isFinite(min) && min != null ? +min : delPosto(-new Date(t).getTimezoneOffset(), lon); };
const delPosto = (qui, lon) => { const la = lon == null ? qui : Math.round(lon / 15) * 60; return Math.abs(la - qui) >= 180 ? la : qui; };

// Android, iPhone e vecchio Takeout, una voce per volta. fine(): visite { p, a, b, off, casa }, tratte { m, a, b, km, da, al, via }, P punti [t, p]
export function lettore() {
  const visite = [], tratte = [], P = [], sparsi = []; let voci = 0;
  const visita = (p, s, e, tipo, min) => { const a = ms(s), b = ms(e); if (p && isFinite(a) && isFinite(b) && b >= a && Math.abs(p[1]) <= 90 && Math.abs(p[0]) <= 180 && (p[0] || p[1])) visite.push({ p, a, b, off: scarto(s, a, min, p[0]), casa: /HOME/i.test(tipo || '') }); };
  const tratta = (tipo, da, al, s, e, metri, via) => { const a = ms(s), b = ms(e); if (da && al && isFinite(a) && isFinite(b) && b > a) tratte.push({ m: mezzo(tipo), a, b, da, al, km: +metri > 0 ? +metri / 1000 : 0, off: scarto(s, a, null, da[0]), via: via || [] }); };
  const punti = (l) => (Array.isArray(l) ? l : []).map(punto).filter(Boolean);
  return { voce(s, dove) {
    if (!s) return; const min = s.startTimeTimezoneUtcOffsetMinutes;
    if (dove === 'locations') { const p = punto(s), t = ms(s.timestamp || s.timestampMs); if (p && isFinite(t)) sparsi.push([t, p]); return; }
    if (s.placeVisit) { voci++; const v = s.placeVisit, d = v.duration || {}; visita(punto(v.location) || punto({ latitudeE7: v.centerLatE7, longitudeE7: v.centerLngE7 }), d.startTimestamp || d.startTimestampMs, d.endTimestamp || d.endTimestampMs, v.location && v.location.semanticType); return; }
    if (s.activitySegment) { voci++; const v = s.activitySegment, d = v.duration || {}; tratta(v.activityType, punto(v.startLocation), punto(v.endLocation), d.startTimestamp || d.startTimestampMs, d.endTimestamp || d.endTimestampMs, v.distance, punti((v.simplifiedRawPath && v.simplifiedRawPath.points) || (v.waypointPath && v.waypointPath.waypoints))); return; }
    if (s.visit) { voci++; const c = s.visit.topCandidate || {}; visita(punto(c.placeLocation), s.startTime, s.endTime, c.semanticType, min); }
    if (s.activity) { voci++; const c = s.activity.topCandidate || {}; tratta(c.type, punto(s.activity.start), punto(s.activity.end), s.startTime, s.endTime, s.activity.distanceMeters); }
    if (Array.isArray(s.timelinePath)) { voci++; const t0 = ms(s.startTime); s.timelinePath.filter(Boolean).forEach((q) => { const p = punto(q.point), t = q.time != null ? ms(q.time) : t0 + (+q.durationMinutesOffsetFromStartTime || 0) * 6e4; if (p && isFinite(t)) P.push([t, p]); }); }
  }, fine() {
    if (sparsi.length) { // Records.json: punti sparsi, uniti in soste
      sparsi.sort((x, y) => x[0] - y[0]); let c = null; const chiudi = () => { if (c && c.b - c.a > 30 * 6e4) visite.push({ ...c, off: scarto('', c.a, null, c.p[0]), casa: false }); };
      sparsi.forEach(([t, p]) => { if (c && Math.abs(c.p[0] - p[0]) < 0.02 && Math.abs(c.p[1] - p[1]) < 0.02 && t - c.b < 6 * ORA) c.b = t; else { chiudi(); c = { p, a: t, b: t }; } }); chiudi();
    }
    visite.sort((x, y) => x.a - y.a); tratte.sort((x, y) => x.a - y.a); P.sort((x, y) => x[0] - y[0]);
    // chi arriva in auto e poi gira a piedi: Google ne fa una tratta sola, i punti con l'ora dicono dove finisce l'una e comincia l'altra
    const divise = tratte.flatMap((q) => { if (q.via.length) return [q]; const pt = []; for (let i = primo(P, q.a); i < P.length && P[i][0] <= q.b; i++) pt.push(P[i]); q.via = pt.map((z) => z[1]); return dividiTratta(q, pt); }).filter((q) => { if (q.m !== 'sosta') return true; visite.push({ p: q.da, a: q.a, b: q.b, off: q.off, casa: false }); return false; }); visite.sort((x, y) => x.a - y.a);
    return { visite, tratte: divise, P, voci: voci + sparsi.length };
  } };
}
const primo = (P, t) => { let a = 0, b = P.length; while (a < b) { const m = (a + b) >> 1; if (P[m][0] < t) a = m + 1; else b = m; } return a; };
export function leggiFile(j) { const l = lettore(), seg = Array.isArray(j) ? j : j.semanticSegments || j.timelineObjects; if (seg) seg.forEach((s) => l.voce(s)); else (j.locations || []).forEach((s) => l.voce(s, 'locations')); return l.fine(); }
const pulisciVia = (l) => l.filter((p, i) => !i || i === l.length - 1 || distanzaKm(l[i - 1], p) + distanzaKm(p, l[i + 1]) <= 6 * distanzaKm(l[i - 1], l[i + 1]) + 4); // via i salti del GPS

// Fra due punti c'è quasi solo mare?
const inMare = (a, b) => { let n = 0; for (let i = 1; i <= 9; i++) if (!paeseDi(a[0] + ((b[0] - a[0]) * i) / 10, a[1] + ((b[1] - a[1]) * i) / 10)) n++; return n >= 6; };
// Google scambia i voli per treni e auto, e a volte non li segna proprio: chi fa scalo sembra arrivato per magia.
// Un volo si riconosce dagli aeroporti ai due capi e dal fatto che in mezzo il telefono non ha visto niente.
function conCapi({ visite, tratte }) {
  const E = [...visite.map((v) => ({ a: v.a, b: v.b, da: v.p, al: v.p })), ...tratte].sort((p, q) => p.a - q.a || p.b - q.b), posto = new Map(E.map((e, i) => [e, i]));
  return tratte.map((q) => { if (q.m === 'aereo' || !q.via.length) return q; const i = posto.get(q), u = E[i - 1], d = E[i + 1], pt = [q.da, ...q.via, q.al], n = capiGiusti(pt, u && q.a - u.b < 6 * ORA ? u.al : null, d && d.a - q.b < 6 * ORA ? d.da : null); return n === pt ? q : { ...q, da: n[0], al: n[n.length - 1], via: n.slice(1, -1), km: lunghezza(n) }; });
}
export async function completaVoli(x) {
  if (x.completo) return x; const aer = await aeroporti(), { visite, P = [] } = x, tratte = conCapi(x), porto = (p) => vicinoA(aer, p, 3.2); // stretto: la stazione di Rogoredo è a 4 km da Linate
  // Al ritorno il telefono spesso si riaccende tardi, in città o già a casa: Google non vede l'aeroporto, e il volo sparisce o «atterra» in salotto
  const noti = [], pt = (z) => [z[2], z[3]], largo = (p) => { const s = porto(p); if (s) return s; let m = 100, o = null; noti.flatMap((v) => [v.A, v.B]).forEach((z) => { const d = distanzaKm(pt(z), p); if (d < m) { m = d; o = z; } }); return o || vicinoA(aer, p, 90); };
  const ritorno = (A, B, t) => noti.some((v) => v.b <= t && t - v.b < 60 * G && distanzaKm(pt(v.A), pt(B)) < 100 && distanzaKm(pt(v.B), pt(A)) < 100);
  // da p a q passando per i due aeroporti: a terra, in volo, a terra
  const volo = (q, A, B, piu) => {
    const terra = (x, y) => (distanzaKm(x, y) > 3.2 ? distanzaKm(x, y) * 1.25 : 0), k1 = terra(q.da, pt(A)), k2 = terra(pt(B), q.al), km = distanzaKm(pt(A), pt(B)), tot = q.b - q.a, m1 = (k1 / 55) * ORA, m2 = (k2 / 55) * ORA, mv = (km / 750) * ORA + ORA / 3, r = Math.min(1, tot / (m1 + mv + m2)), t2 = q.b - m2 * r, t1 = k1 ? Math.max(q.a + m1 * r, t2 - Math.max(mv * r, 14 * ORA)) : Math.max(q.a, t2 - 14 * ORA), l = [];
    if (k1) l.push({ m: 'altro', a: q.a, b: q.a + m1 * r, da: q.da, al: pt(A), km: k1, off: q.off, via: [] }); l.push({ m: 'aereo', a: t1, b: t2, da: pt(A), al: pt(B), km, off: q.off, via: [], ...piu }); if (k2) l.push({ m: 'altro', a: t2, b: q.b, da: pt(B), al: q.al, km: k2, off: q.off, via: [] });
    noti.push({ A, B, b: t2 }); return l;
  };
  const o = tratte.slice().sort((p, q) => p.a - q.a).flatMap((q) => {
    const v = q.km / Math.max(0.01, (q.b - q.a) / ORA); if ((q.m === 'piedi' && v > 14) || (q.m === 'bici' && v > 45)) q = { ...q, m: 'altro', km: Math.min(q.km, distanzaKm(q.da, q.al) * 1.3) }; // a piedi non si fanno 80 km in venti minuti
    const aria = distanzaKm(q.da, q.al), ore = Math.max(0.05, (q.b - q.a) / ORA); if (aria < 150) return q; const a = porto(q.da), b = porto(q.al), A = a || largo(q.da), B = b || largo(q.al), diversi = A && B && A !== B && distanzaKm(pt(A), pt(B)) >= 150;
    if (q.m === 'aereo') { if (a && b) { if (a !== b) noti.push({ A: a, B: b, b: q.b }); return q; } return diversi ? volo(q, A, B, {}) : q; }
    const mezzi = q.via.filter((p) => distanzaKm(q.da, p) > aria * 0.15 && distanzaKm(q.al, p) > aria * 0.15).length; if (!diversi || mezzi >= 3) return q; const vel = aria / ore;
    if (a && b) { if (vel <= 90) return q; noti.push({ A: a, B: b, b: q.b }); return { ...q, m: 'aereo', era: q.m, km: aria }; }
    return aria >= 250 && (vel > 220 || ((a || b) && vel > 90) || (vel > 35 && ritorno(A, B, q.a))) ? volo(q, A, B, { era: q.m }) : q;
  });
  const E = [...visite.map((v) => ({ a: v.a, b: v.b, da: v.p, al: v.p, off: v.off })), ...o].sort((p, q) => p.a - q.a || p.b - q.b), nuovi = []; let u = null;
  // un salto senza strada: è un volo se uno dei due capi è un aeroporto, se in auto non si farebbe in tempo, o se all'andata aveva volato
  const spezza = (u, e, km) => { const s0 = porto(u.al), s1 = porto(e.da), A = s0 || largo(u.al), B = s1 || largo(e.da), vel = km / Math.max(0.3, (e.a - u.b) / ORA); if (!A || !B || A === B || distanzaKm(pt(A), pt(B)) < 200 || !(vel > 220 || ((s0 || s1) && vel > 40) || ritorno(A, B, u.b) || (vel > 60 && inMare(u.al, e.da)))) return false;
    const q = { da: u.al, al: e.da, a: u.b, b: Math.max(e.a, u.b + (km / 750) * ORA + ORA / 3), off: u.off }; nuovi.push(...volo(q, A, B, { buco: 1 })); return true; };
  E.forEach((e) => {
    if (u && e.a >= u.b - ORA / 2 && e.a - u.b < 20 * ORA) {
      const km = distanzaKm(u.al, e.da), a = km >= 150 && porto(u.al), b = a && porto(e.da);
      if (b && a !== b) { // l'ora vera: l'ultimo punto visto di qua e il primo di là
        let t0 = u.b, t1 = e.a; for (let i = primo(P, u.a); i + 1 < P.length && P[i][0] <= e.b; i++) if (distanzaKm(P[i][1], u.al) < 20 && distanzaKm(P[i + 1][1], e.da) < 20) { t0 = P[i][0]; t1 = P[i + 1][0]; }
        const min = (km / 750) * ORA + ORA / 3; if (t1 - t0 < min) t0 = t1 - min; if (t1 - t0 < 16 * ORA) { nuovi.push({ m: 'aereo', a: t0, b: t1, da: [a[2], a[3]], al: [b[2], b[3]], km, off: u.off, via: [], buco: 1 }); noti.push({ A: a, B: b, b: t1 }); }
      } else if (km >= 250 && spezza(u, e, km)) { /* fatto */ } else if (km >= 80 && inMare(u.al, e.da) && km / ((e.a - u.b) / ORA) > 8 && km / ((e.a - u.b) / ORA) < 60) nuovi.push({ m: 'nave', a: u.b, b: e.a, da: u.al, al: e.da, km, off: u.off, via: [], buco: 1 }); // di notte sul traghetto il telefono non vede niente
    }
    if (!u || e.b >= u.b) u = e;
  });
  return { ...x, completo: true, tratte: nuovi.length ? [...o, ...nuovi].sort((p, q) => p.a - q.a) : o };
}
// Dove si è stati: le soste, e anche le ore passate a piedi o in bici in un posto, che Google non chiama sosta
const presenze = ({ visite, tratte }) => [...visite, ...tratte.filter((q) => (q.m === 'piedi' || q.m === 'bici') && distanzaKm(q.da, q.al) < 12).map((q) => ({ p: q.da, a: q.a, b: q.b, off: q.off, w: q.m === 'piedi' ? q.km : 0, moto: 1 }))].sort((x, y) => x.a - y.a);
const locale = (t, off) => { const d = new Date(t + off * 6e4); return { g: d.toISOString().slice(0, 10), o: d.getUTCHours() * 60 + d.getUTCMinutes() }; };
// Le uscite: camminate da 3 km in su e giri in bici da 8. Le tratte attaccate sono la stessa uscita.
// { id, g, o minuto di partenza, min, km, t tipo, n dove, lat, lon, forse: i numeri sono strani, va chiesto }
export async function usciteDi({ visite, tratte }) {
  await caricaLuoghi(); const { basi, N } = nottiECasa(visite, dati.zona ? [dati.zona.lon, dati.zona.lat] : null), casa = N.length ? N[N.length - 1].casa : null, l = []; let u = null;
  tratte.forEach((q) => {
    if (q.m !== 'piedi' && q.m !== 'bici') { if (q.km > 1) u = null; return; } const km = q.km || lunghezza([q.da, ...q.via, q.al]), { g, o } = locale(q.a, q.off);
    if (u && u.m === q.m && u.g === g && q.a - u.b < 2.5 * ORA && distanzaKm(u.al, q.da) < 1.5) // la sosta in cima non spezza l'uscita
      { u.km += km; u.b = q.b; u.al = q.al; return; }
    u = { m: q.m, g, o, a: q.a, b: q.b, km, da: q.da, al: q.al }; l.push(u);
  });
  return l.filter((q) => q.km >= (q.m === 'bici' ? 8 : 3)).map((q) => {
    const k = paeseDi(q.da[0], q.da[1], 15), z = luogo(q.da, k), ore = (q.b - q.a) / ORA, v = q.km / ore, lontano = ![casa, ...basi].some((b) => b && distanzaKm(b, q.da) < 8);
    return { id: `u-${q.g}-${q.o}`, g: q.g, o: q.o, min: Math.round(ore * 60), km: Math.round(q.km * 10) / 10, t: q.m === 'bici' || (v > 13 && q.km < 10) ? 'bici' : v > 7.5 && q.km < 10 ? 'corsa' : q.km >= 5 && lontano && z && z.ab < 4e4 ? 'trekking' : 'camminata', n: z ? z.n : '', lat: q.da[1], lon: q.da[0], ...((q.m === 'piedi' && q.km >= 10 && (q.km >= 20 || v > 7.5)) || (q.m === 'bici' && v > 32) ? { forse: 1 } : {}), ...(lontano ? { via: 1 } : {}) };
  });
}
// Il percorso di ogni giorno, da rivedere sulla mappa: { giorno: { s: [[mezzo, minuto di partenza, minuti, km, tracciato]], f: [[lat, lon, dal minuto, al minuto]] } }
export function percorsiDi({ visite, tratte }) {
  const o = {}; tratte.forEach((q) => { const { g, o: m } = locale(q.a, q.off), pt = q.m === 'aereo' && !q.vera ? [q.da, q.al] : pulisciVia([q.da, ...q.via, q.al]), km = q.km || lunghezza(pt); if (km < 0.05 || (q.m === 'altro' && km < 0.3)) return; (o[g] = o[g] || { s: [], f: [] }).s.push([q.m, m, Math.round((q.b - q.a) / 6e4), Math.round(km * 10) / 10, codifica(snellisci(pt, q.m === 'piedi' || q.m === 'bici' ? 0.00008 : 0.0004)), ...(q.x ? [q.x] : [])]); });
  visite.forEach((v) => { if (v.b - v.a < 6e5) return; const A = v.a + v.off * 6e4, B = v.b + v.off * 6e4; for (let d = Math.floor(A / G), n = 0; d * G < B && n < 400; d++, n++) { const q = o[new Date(d * G).toISOString().slice(0, 10)]; if (!q) continue; const a = Math.max(0, Math.round((A - d * G) / 6e4)), b = Math.min(1440, Math.round((B - d * G) / 6e4)), u = q.f[q.f.length - 1]; if (b - a < 10 || (u && a < u[3] - 5 && b <= u[3])) continue; q.f.push([Math.round(v.p[1] * 1e4) / 1e4, Math.round(v.p[0] * 1e4) / 1e4, a, b]); } });
  return o;
}
// Km a piedi e in bici, giorno per giorno: { giorno: [piedi, bici] }
export function motoDi({ tratte }) {
  const o = {}; tratte.forEach((q) => { const i = q.m === 'piedi' ? 0 : q.m === 'bici' ? 1 : -1, ore = (q.b - q.a) / ORA, km = q.km || lunghezza([q.da, ...q.via, q.al]); if (i < 0 || !(km > 0) || km / ore > (i ? 45 : 14)) return; const g = new Date(q.a + q.off * 6e4).toISOString().slice(0, 10); (o[g] = o[g] || [0, 0])[i] += km; });
  Object.keys(o).forEach((g) => { o[g] = o[g].map((v) => Math.round(v * 10) / 10); if (!o[g][0] && !o[g][1]) delete o[g]; }); return o;
}

// Le tratte di un viaggio, unite e alleggerite. Attorno a casa il tracciato non si salva.
function componi(l, casa) {
  const o = [], briciole = new Map();
  l.forEach((q) => {
    let pt = pulisciVia([q.da, ...q.via, q.al]); const ore = (q.b - q.a) / ORA, aria = distanzaKm(q.da, q.al), m = mezzoVero(q.m, pt, ore), era = q.era || (m !== q.m && q.m !== 'altro' ? q.m : ''); const km = m === 'aereo' && era ? aria : q.km || (m === 'aereo' ? aria : lunghezza(pt)); if (km < 0.1) return;
    const largo = (p) => p.map((x) => Math.round(x * 20) / 20); // casa a grandi linee: mai il punto esatto
    if (m === 'aereo') pt = [q.da, q.al].map((p) => (casa && distanzaKm(casa, p) <= 1.5 ? largo(p) : p)); else pt = pt.filter((p) => !casa || distanzaKm(casa, p) > 1.5);
    if (pt.length === 1 && aria > 10) { if (distanzaKm(casa, q.da) <= 1.5) pt.unshift(largo(q.da)); else pt.push(largo(q.al)); } // un tratto breve con un punto solo resta sulla mappa
    const g = isoDi(new Date(q.a)), min = Math.round((q.b - q.a) / 6e4), prima = o[o.length - 1];
    if (km < 2 || (m === 'piedi' && km < 5) || pt.length < 2) { const z = briciole.get(m) || { m, g, km: 0, min: 0 }; z.km += km; z.min += min; briciole.set(m, z); return; }
    if (prima && prima.m === m && m !== 'aereo' && prima.era === era && q.a - prima.b < 3 * ORA && distanzaKm(prima.pt[prima.pt.length - 1], pt[0]) < 3) { prima.pt.push(...pt); prima.km += km; prima.min += min; prima.b = q.b; return; }
    o.push({ m, g, km, min, pt, b: q.b, era, buco: q.buco });
  });
  o.sort((x, y) => y.km - x.km).splice(MAX_TRATTE - 8).forEach((q) => { const z = briciole.get(q.m) || { m: q.m, g: q.g, km: 0, min: 0 }; z.km += q.km; z.min += q.min; briciole.set(q.m, z); });
  o.sort((x, y) => x.b - y.b);
  let tol = 0.0012, tot; do { tot = 0; o.forEach((q) => { q.s = q.m === 'aereo' ? q.pt : snellisci(q.pt, tol); tot += q.s.length; }); tol *= 1.7; } while (tot > 900 && tol < 1);
  return [...o.map((q) => ({ m: q.m, g: q.g, km: Math.round(q.km * 10) / 10, min: q.min, p: codifica(q.s), ...(q.era ? { era: q.era } : {}), ...(q.buco ? { buco: 1 } : {}) })), ...[...briciole.values()].map((z) => ({ m: z.m, g: z.g, km: Math.round(z.km * 10) / 10, min: z.min }))].filter((q) => q.km > 0);
}

// Le altre case già riconosciute da un file caricato prima, o dette dalla persona
const basiNote = () => { const o = []; altreCase().forEach((z) => { if (!o.some((p) => distanzaKm(p, z) <= LONTANO)) o.push(z); }); return o; };
// Dove si dorme ogni notte, dov'era casa in quel periodo, e le altre case: dove si è abitato o si torna a dormire spesso
export function nottiECasa(visite, casa, tratte = null) {
  const notti = new Map();
  visite.forEach((v) => { if (v.moto) return; const la = v.a + v.off * 6e4, lb = v.b + v.off * 6e4; let n = Math.ceil((la - NOTTE) / G), k = 0; while (n * G + NOTTE <= lb && k++ < 4000) notti.set(n++, v); });
  const N = [...notti].map(([n, v]) => ({ n, v, p: v.p })).sort((a, b) => a.n - b.n);
  // posti dove si dorme, a gruppi di 3 km; casa è quello più frequente nei due mesi e mezzo attorno
  const gr = []; N.forEach((q) => { let g = gr.find((z) => Math.abs(z.p[1] - q.p[1]) < 0.04 && distanzaKm(z.p, q.p) < 3); if (!g) { g = { p: q.p, n: 0, volte: 0, ult: -99, casa: 0 }; gr.push(g); } q.g = g; g.n++; if (q.n - g.ult > 10) g.volte++; g.ult = q.n; });
  let a = 0, b = 0; const conta = new Map(), piu = (q, d) => conta.set(q.g, (conta.get(q.g) || 0) + d * (q.v.casa ? 2 : 1));
  N.forEach((q) => { while (b < N.length && N[b].n <= q.n + 75) piu(N[b++], 1); while (N[a].n < q.n - 75) piu(N[a++], -1); let m = 0, x = null; conta.forEach((c, g) => { if (c > m) { m = c; x = g; } }); q.casa = casa || x.p; if (!x.casa++) x.da = q.n; });
  const basi = [...gr.filter((g) => (g.casa >= 60 && g.n >= 40) || (g.n >= 25 && g.volte >= 5)).sort((x, y) => y.n - x.n), ...basiNote().map((p) => ({ p, n: 1e6, da: -1e9 }))].filter((g, i, l) => !l.slice(0, i).some((x) => distanzaKm(x.p, g.p) <= LONTANO));
  // base: la casa in cui si dorme quella notte, anche se non è quella di adesso; fuori: né l'una né le altre
  N.forEach((q) => { q.qui = distanzaKm(q.casa, q.p) <= LONTANO || abituale(q.p); q.base = q.qui ? null : basi.find((g) => distanzaKm(g.p, q.p) <= LONTANO && !(g.casa >= 60 && g.da > q.n)) || null; q.fuori = !q.qui && !q.base; });
  if (tratte && N.length) colma(visite, tratte, notti, N, basi.map((g) => g.p));
  return { notti, N, basi: basi.map((g) => g.p) };
}
// Le notti che il telefono non ha visto (spento, senza rete, su un traghetto): se prima e dopo si era lontani da casa, si era via anche in mezzo
function colma(visite, tratte, notti, N, basi) {
  const O = []; visite.forEach((v) => { if (!v.moto) O.push([v.a, v.p, v], [v.b, v.p, v]); }); tratte.forEach((q) => O.push([q.a, q.da], [q.b, q.al])); O.sort((a, b) => a[0] - b[0]); const nuove = []; let i = 0, k = 0;
  const via = (p, casa) => distanzaKm(casa, p) > LONTANO && !basi.some((b) => distanzaKm(b, p) <= LONTANO);
  for (let n = N[0].n + 1; n < N[N.length - 1].n; n++) {
    if (notti.has(n)) continue; while (k < N.length - 1 && N[k + 1].n < n) k++; const casa = N[k].casa; while (i < O.length && O[i][0] <= n * G + NOTTE - (O[i][2] ? O[i][2].off : 60) * 6e4) i++;
    const x = O[i - 1], y = O[i]; if (!x || !y || y[0] - x[0] > 3 * G || !via(x[1], casa) || !via(y[1], casa)) continue;
    let v = null, meglio = 1.6 * G; const t = n * G + NOTTE - 36e5; for (let j = Math.max(0, i - 14); j < Math.min(O.length, i + 14); j++) if (O[j][2] && via(O[j][1], casa) && Math.abs(O[j][0] - t) < meglio) { meglio = Math.abs(O[j][0] - t); v = O[j][2]; }
    if (v) nuove.push({ n, v, p: v.p, casa, qui: false, base: null, fuori: true, moto: tratte.some((q) => (q.m === 'nave' || (q.b - q.a < 16 * ORA && distanzaKm(q.da, q.al) / ((q.b - q.a) / ORA) > 30)) && q.a <= n * G + NOTTE - v.off * 6e4 && q.b >= n * G + NOTTE - v.off * 6e4) }); // passata in volo, in treno o in mare: conta per il viaggio, ma non è una notte in città
  }
  nuove.forEach((q) => { if (!q.moto) notti.set(q.n, q.v); }); N.push(...nuove); N.sort((a, b) => a.n - b.n);
}
// Notti fuori casa, una dietro l'altra = un viaggio. Le notti in una casa di prima sono un ritorno, non una vacanza: un viaggio può anche partire da lì.
// casa: dove abita, se lo si sa già. gite: anche le giornate lontano senza dormire fuori.
export async function trovaViaggi(x, avanti = () => {}, { casa = null, gite = false } = {}) {
  x = await completaVoli(x); const { visite, tratte } = x, { notti, N, basi } = nottiECasa(visite, casa, tratte); if (!N.length && !gite) return []; await caricaLuoghi(); const quante = new Map(); notti.forEach((v) => quante.set(v, (quante.get(v) || 0) + 1));
  const V = [], R = [], PR = presenze(x); let c = null, r = null, da = null;
  N.forEach((q) => {
    if (!q.fuori) { c = null; da = q; } else if (c && q.n - c.b <= 3 && distanzaKm(c.qui, q.casa) < 25) { c.b = q.n; c.n++; }
    else { const b = da && q.n - da.n <= 4 && da.base ? da.base.p : null; c = { a: q.n, b: q.n, n: 1, casa: b || q.casa, qui: q.casa, daBase: !!b, off: q.v.off }; V.push(c); }
    if (q.qui) r = null; else if (q.base) { if (r && r.base === q.base && q.n - r.b <= 40) { r.b = q.n; r.n++; } else { r = { a: q.n, b: q.n, n: 1, casa: q.casa, base: q.base, off: q.v.off }; R.push(r); } }
  });
  V.push(...R); if (gite && casa) V.push(...giornate(visite, casa, V, basi)); V.sort((p, q) => (p.a ?? p.t0 / G) - (q.a ?? q.t0 / G));
  const memo = new Map(), nomi = new Map(), dove = (p) => { const g = `${Math.round(p[0] * 25)}|${Math.round(p[1] * 25)}`; if (!memo.has(g)) memo.set(g, paeseDi(p[0], p[1], 15)); return memo.get(g); }, chiama = (p, k) => { const g = p.join(); if (!nomi.has(g)) nomi.set(g, luogo(p, k)); return nomi.get(g); };
  const letti = new Set(notti.values()), aCasa = (w, v) => { const d = distanzaKm(w.casa, v.p); return d < 25 || (d <= LONTANO && letti.has(v)) || (!w.base && basi.some((b) => distanzaKm(b, v.p) < 25)); }; // anche Milano, se ha dormito lì la sera prima
  const o = [];
  for (let i = 0; i < V.length; i++) {
    const w = V[i], off = w.off, casaK = dove(w.casa), t0 = w.gita ? w.t0 : w.a * G + NOTTE - off * 6e4, t1 = w.gita ? w.t1 : w.b * G + NOTTE - off * 6e4, minime = w.gita ? 2 : 5, intorno = PR.filter((v) => v.b > t0 - 3 * G && v.a < t1 + 3 * G), incasa = intorno.filter((v) => !v.moto && aCasa(w, v));
    const prima = incasa.filter((v) => v.b <= t0 + 2 * ORA).pop(), dopo = incasa.find((v) => v.a >= t1 - 2 * ORA), la = intorno.filter((v) => !aCasa(w, v)), ta = prima ? prima.b : la[0].a, tb = dopo ? dopo.a : la[la.length - 1].b;
    const cit = new Map(), pk = new Map(); let piedi = 0; la.filter((v) => v.a < tb && v.b > ta).forEach((v) => {
      const ore = (v.b - v.a) / ORA, k = dove(v.p); const nt = v.moto ? 0 : quante.get(v) || 0; piedi += v.w || 0;
      if (k) { const z = pk.get(k) || { ore: 0, n: 0 }; z.ore += ore; z.n += nt; pk.set(k, z); }
      if (distanzaKm(w.casa, v.p) <= LONTANO && !w.gita) return; // attorno a casa non è una tappa
      const q = k ? chiama(v.p, k) : null; if (q) { const ch = q.n + q.lat, z = cit.get(ch) || { c: q, k, ore: 0, n: 0, da: v.a + v.off * 6e4 }; z.ore += ore; z.n += nt; cit.set(ch, z); } });
    const paesi = [...pk].filter(([, z]) => z.n || z.ore >= minime).sort((x, y) => y[1].n - x[1].n || y[1].ore - x[1].ore).map((x) => x[0]), giorno = (t) => new Date(t).toISOString().slice(0, 10);
    let tappe = [...cit.values()].filter((z) => paesi.includes(z.k) && (z.n || z.ore >= minime)).sort((x, y) => y.n - x.n || y.ore - x.ore); if (w.base) tappe = tappe.filter((z, j) => !j || distanzaKm([z.c.lon, z.c.lat], w.base.p) > LONTANO); tappe = tappe.slice(0, 14); if (!paesi.length || !tappe.length) continue;
    const tot = tappe.reduce((s, z) => s + z.n, 0), fuori = paesi.filter((k) => k !== casaK), zone = new Map(); tappe.forEach((z) => { const q = zone.get(z.c.z.n) || { n: 0 }; q.n += z.n; zone.set(z.c.z.n, q); });
    const Z = [...zone], nome = w.base ? tappe[0].c.z.n : Z[0][1].n >= tot * 0.6 && fuori.length < 2 ? Z[0][0] : fuori.length ? fuori.slice(0, 3).map((k) => info(k).n).join(', ') : Z.slice(0, 2).map((z) => z[0]).join(', '), piccolo = tappe[0].c.z.n !== tappe[0].c.n;
    tappe = tappe.map((z) => ({ nome: z.c.n, lat: z.c.lat, lon: z.c.lon, k: z.k, n: z.n, data: giorno(z.da) })).sort((x, y) => x.data.localeCompare(y.data));
    const dal = giorno(ta + (prima ? prima.off : off) * 6e4), al = giorno(tb + (dopo ? dopo.off : off) * 6e4), mosse = componi(tratte.filter((q) => q.a >= ta - ORA && q.b <= tb + ORA && (!w.base || distanzaKm(q.da, q.al) > 40)), w.casa); // di un ritorno a casa conta la strada, non il giro dell'isolato
    const tipo = tipoDi({ dal, al, base: !!w.base, daBase: w.daBase, piedi, piccolo, k: casaK || '380' });
    o.push({ id: o.some((x) => x.id === `gm-${dal}`) ? `gm-${dal}-${semplifica(nome).replace(/[^a-z0-9]+/g, '-')}` : `gm-${dal}`, nome, dal, al, notti: w.n, paesi, tappe, mosse, tipo, estero: fuori.length > 0, finito: !!dopo });
    if (i % 12 === 0) { avanti(i / V.length); await pausa(0); }
  }
  return o.reverse();
}
// Giornate lontano da casa senza dormire fuori. Un posto dove si torna di continuo (il lavoro, i nonni) non è una gita.
function giornate(visite, casa, viaggi, basi = []) {
  const o = [], volte = []; let c = null;
  const chiudi = (rientro) => { if (c && rientro && c.t1 - c.t0 >= 3 * ORA && c.t1 - c.t0 < 30 * ORA && !viaggi.some((w) => { const a = w.a * G + NOTTE - w.off * 6e4, b = w.b * G + NOTTE - w.off * 6e4; return c.t0 < b + G / 2 && c.t1 > a - G / 2; })) o.push(c); c = null; };
  visite.forEach((v) => {
    const km = Math.min(distanzaKm(casa, v.p), ...basi.map((b) => distanzaKm(b, v.p))); if (km <= LONTANO || abituale(v.p)) { if (km < 40) chiudi(true); return; }
    const ore = (v.b - v.a) / ORA; if (!c) c = { gita: true, n: 0, casa, off: v.off, t0: v.a, t1: v.b, p: v.p, ore: 0 }; c.t1 = v.b; if (ore > c.ore) { c.ore = ore; c.p = v.p; }
  });
  return o.filter((q) => { if (q.ore < 2) return false; const g = volte.find((z) => distanzaKm(z.p, q.p) < 15); if (g) g.l.push(q.t0); else volte.push({ p: q.p, l: [q.t0] }); return true; })
    .filter((q) => { const g = volte.find((z) => distanzaKm(z.p, q.p) < 15); return g.l.filter((t) => Math.abs(t - q.t0) < 30 * G).length < 3; });
}
// Tutti i passaggi da una città all'altra, anche in giornata: { l tragitti, coperti i giorni di cui si sa qualcosa, dal il primo }.
// La zona di casa (60 km), quella di una casa di prima e le città vicine fra loro (40 km) contano come una sola. Chi si ferma meno di un'ora è di passaggio; gli scali restano segnati nel tragitto.
export async function tragittiDa(x, { casa = null } = {}) {
  if (!x.visite.length) return { l: [], coperti: new Set(), dal: '' };
  x = await completaVoli(x); await caricaLuoghi(); const { visite, tratte } = x, { N, basi } = nottiECasa(visite, casa), aer = await aeroporti(), coperti = new Set(), T = tratte.slice().sort((p, q) => p.a - q.a);
  const vicina = (t) => { if (!N.length) return null; let a = 0, b = N.length - 1; const n = (t - NOTTE) / G; while (a < b) { const m = (a + b) >> 1; if (N[m].n < n) a = m + 1; else b = m; } return a && Math.abs(N[a - 1].n - n) < Math.abs(N[a].n - n) ? N[a - 1] : N[a]; }, casaA = (t) => casa || (vicina(t) || {}).casa || null;
  const mz = T.map((q) => { const pt = pulisciVia([q.da, ...q.via, q.al]), aria = distanzaKm(q.da, q.al), m = mezzoVero(q.m, pt, (q.b - q.a) / ORA); return { ...q, m, km: m === 'aereo' ? aria : q.km || lunghezza(pt) }; }), voli = mz.filter((q) => q.m === 'aereo');
  const scalo = (v) => v.b - v.a < 9 * ORA && voli.some((q) => (distanzaKm(q.da, v.p) < 7 && q.a >= v.a - ORA && q.a <= v.b + 2 * ORA) || (distanzaKm(q.al, v.p) < 7 && q.b >= v.a - 2 * ORA && q.b <= v.b + ORA));
  // i posti dove si è stati, uno dietro l'altro: h 1 casa, 2 una casa di prima, 0 via
  let S = []; const stessa = (u, v) => u.h === v.h && (u.h === 1 ? distanzaKm(u.p, v.p) < 25 : u.h ? distanzaKm(u.p, v.p) < 5 : distanzaKm(u.p, v.p) < 40);
  const aggiungi = (l, v) => { const u = l[l.length - 1]; if (!u || !stessa(u, v)) { l.push(v); return; } u.b = Math.max(u.b, v.b); u.ore += v.ore; u.w += v.w; u.piedi += v.piedi; if (v.max > u.max && !u.h) { u.max = v.max; u.p = v.p; } };
  presenze(x).forEach((v) => {
    const c = casaA(v.a + v.off * 6e4); if (!c) return; const ore = (v.b - v.a) / ORA, b = distanzaKm(c, v.p) <= LONTANO ? c : basi.find((g) => distanzaKm(g, v.p) <= LONTANO), h = b ? (b === c ? 1 : 2) : 0; if (h && ore < 0.5) return; if (!h && scalo(v)) return;
    aggiungi(S, { h, p: h ? b : v.p, a: v.a, b: v.b, off: v.off, ore, max: ore, w: v.w || 0, piedi: v.w ? ore : 0 });
  });
  const imbarco = (v) => mz.some((q) => q.m === 'nave' && q.km >= 80 && ((distanzaKm(q.da, v.p) < 25 && Math.abs(q.a - v.b) < 4 * ORA) || (distanzaKm(q.al, v.p) < 25 && Math.abs(v.a - q.b) < 4 * ORA)));
  const buoni = []; S.forEach((v) => { if (v.h || v.ore >= 1 || v.piedi >= 0.5 || imbarco(v)) aggiungi(buoni, v); }); S = buoni; // la città dove ci si imbarca conta anche se ci si resta poco
  const memo = new Map(), capo = (z) => {
    const g = z.p.join() + z.h; if (!memo.has(g)) { const d = dati.zona, k = paeseDi(z.p[0], z.p[1], 15), q = z.h === 1 && d && distanzaKm([d.lon, d.lat], z.p) < 25 ? { n: d.n, lat: d.lat, lon: d.lon } : luogo(z.p, k); memo.set(g, q ? { n: z.h || !q.z ? q.n : q.z.n, lat: q.lat, lon: q.lon, k, ...(z.h ? { h: z.h } : q.z.n !== q.n ? { c: q.n } : {}) } : null); }
    return memo.get(g);
  };
  const o = [], ids = new Map(); let i = 0;
  for (let j = 1; j < S.length; j++) {
    const x = S[j - 1], y = S[j], da = capo(x), a = capo(y); if (!da || !a || (da.n === a.n && (da.c || '') === (a.c || ''))) continue; while (i < mz.length && mz[i].a < x.b - ORA / 3) i++;
    const suoi = []; for (let q = i; q < mz.length && mz[q].a < y.a; q++) if (mz[q].b <= y.a + ORA / 3 || (mz[q].buco && mz[q].b <= y.b)) suoi.push(mz[q]);
    const per = new Map(); suoi.forEach((q) => per.set(q.m, (per.get(q.m) || 0) + q.km)); const aria = distanzaKm(x.p, y.p), somma = suoi.reduce((s, q) => s + q.km, 0), m0 = [...per].filter(([k]) => k !== 'piedi').sort((p, q) => q[1] - p[1])[0], m = m0 && aria >= 150 && somma < aria * 0.4 ? ['altro', somma] : m0; // dieci km in auto su trecento non dicono come ci si è arrivati
    const buco = y.a - x.b > 4 * G, { g, o: minuto } = locale(buco ? y.a : suoi.length ? suoi[0].a : x.b, buco ? y.off : x.off), ch = `${g}-${semplifica(da.n)}-${semplifica(a.n)}`, n = (ids.get(ch) || 0) + 1; ids.set(ch, n);
    // gli aeroporti toccati, senza quello della città dove si va e senza quello sotto casa
    const scali = []; suoi.filter((q) => q.m === 'aereo').flatMap((q) => [q.da, q.al]).forEach((p) => { const z = vicinoA(aer, p, 15), u = scali[scali.length - 1]; if (z && distanzaKm(p, x.p) > 25 && distanzaKm(p, y.p) > (y.h ? 25 : 45) && !(u && u.n === z[1])) scali.push({ n: z[1], lon: z[2], lat: z[3] }); });
    o.push({ id: n > 1 ? `${ch}-${n}` : ch, g, o: minuto, m: m ? m[0] : 'altro', km: Math.round(Math.max(somma, aria * (m && m[0] === 'aereo' ? 1 : 1.15))), min: buco ? 0 : Math.round((suoi.length ? suoi.reduce((s, q) => s + q.b - q.a, 0) : y.a - x.b) / 6e4), da, a, ...(scali.length ? { s: scali } : {}), ...(!y.h && y.w >= 1 ? { w: Math.round(y.w * 10) / 10 } : {}) });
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
// Le città grandi dove il telefono si è fermato poco: un cambio di treno, un imbarco, un pranzo. Da soli non sono una visita: si chiede. presi: le tappe dei viaggi appena trovati
export async function passaggiDi(x, presi = []) {
  await caricaLuoghi(); const { basi } = nottiECasa(x.visite, null), case_ = [...basi, ...altreCase(), ...(dati.zona ? [[dati.zona.lon, dati.zona.lat]] : [])], aer = await aeroporti(), m = new Map(), memo = new Map(), fuori = new Set(dati.scartati);
  x.visite.forEach((v) => {
    const min = (v.b - v.a) / 6e4; if (min < 10) return; const g = v.p.join(); if (!memo.has(g)) { const k = paeseDi(v.p[0], v.p[1], 15), q = k && luogo(v.p, k); memo.set(g, q && q.ab >= 5e4 && distanzaKm([q.lon, q.lat], v.p) < 12 && !vicinoA(aer, v.p, 3.5) && !case_.some((c) => distanzaKm(c, v.p) <= LONTANO) ? { ...q, k } : null); }
    const q = memo.get(g); if (!q) return; const z = m.get(q.n) || { n: q.n, lat: q.lat, lon: q.lon, k: q.k, max: 0, giorni: [] }; z.max = Math.max(z.max, min); const d = new Date(v.a + v.off * 6e4).toISOString().slice(0, 10); if (!z.giorni.includes(d)) z.giorni.push(d); m.set(q.n, z);
  });
  const vicino = (z) => (p) => distanzaKm([p.lon, p.lat], [z.lon, z.lat]) < 12;
  return [...m.values()].filter((z) => z.max < 180 && !dati.posti.some(vicino(z)) && !presi.some(vicino(z)) && !fuori.has(segnoPosto(z))).sort((a, b) => b.max - a.max).slice(0, 24);
}
// Quanto due periodi sono lo stesso: notti in comune, 1 se una giornata cade dentro l'altro, 0 se si toccano soltanto
const inComune = (a, b) => { const dal = a.dal > b.dal ? a.dal : b.dal, al = a.al < b.al ? a.al : b.al, n = giorniFra(dal, al); return n > 0 ? n : n === 0 && (a.dal === a.al || b.dal === b.al) ? 1 : n < 0 ? n : 0; };
// Le stesse tratte, anche se giorno e minuti sono scritti in modo un po' diverso
export const stesseMosse = (a, b) => a.length === b.length && a.every((q, i) => q.m === b[i].m && (q.p || '') === (b[i].p || '') && Math.abs(q.km - b[i].km) <= Math.max(0.2, q.km * 0.01));
const capi = (q) => { const p = q.p ? decodifica(q.p) : null; return p && [p[0], p[p.length - 1]]; };
// Un viaggio che nel file di prima era ancora in corso: si aggiunge solo quello che è venuto dopo
// tieni(tratta): il suo giorno ha già il percorso vero, non si riscrive
export function continua(vecchie, nuove, da, tieni = () => false) {
  const mie = vecchie.filter((q) => q.g < da || q.c || tieni(q)), gia = mie.filter((q) => q.g >= da).map(capi).filter(Boolean);
  return [...mie, ...nuove.filter((q) => q.g >= da && !(capi(q) && gia.some((z) => distanzaKm(z[0], capi(q)[0]) < 5 && distanzaKm(z[1], capi(q)[1]) < 5)))].sort((x, y) => String(x.g).localeCompare(String(y.g)));
}
export const segniTratte = (l) => l.filter((q) => q.p && q.km >= 40).map((q) => { const z = capi(q); return segnoTratta(q.g, z[0], z[1]); }); // per ricordare le tratte che la persona non vuole
// I voli che il file di Google non aveva segnato e che l'app ora ricostruisce: quelli che in questo viaggio mancano ancora
function mancanti(mie, nuove) {
  const via = new Set(dati.scartati.filter((x) => x.startsWith('t|')));
  return nuove.filter((q) => { const z = q.buco && capi(q); return z && !via.has(segnoTratta(q.g, z[0], z[1])) && !mie.some((u) => { const y = capi(u); return y && Math.abs(giorniFra(u.g || q.g, q.g)) <= 1 && distanzaKm(y[0], z[0]) < 35 && distanzaKm(y[1], z[1]) < 35; }); });
}
// Le aggiunte vanno al loro posto: dopo la tratta che arriva dove questa parte
function inserisci(mie, nuove) { const o = mie.slice(); nuove.forEach((q) => { const z = capi(q); let i = -1; o.forEach((u, k) => { const y = u.g === q.g && capi(u); if (y && distanzaKm(y[1], z[0]) < 35) i = k; }); if (i < 0) { i = o.findIndex((u) => u.g > q.g); i = i < 0 ? o.length - 1 : i - 1; } o.splice(i + 1, 0, q); }); return o; }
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
  coppie.forEach(({ q, w, n }) => { if (di.has(q) || n < 1 || q.tipo === 'casa') return; di.set(q, w); q.con = presi.get(w); });
  // «Torino 2026», creato a mano senza date: è il viaggio di quell'anno in quella città
  V.filter((w) => !w.dal && !(w.v.mosse || []).length && w.posti.length && /\b(19|20)\d\d\b/.test(w.v.nome)).forEach((w) => {
    const anno = /\b(19|20)\d\d\b/.exec(w.v.nome)[0], q = l.filter((x) => !di.has(x) && !x.con && x.tipo !== 'casa' && x.dal.startsWith(anno) && w.posti.every((p) => x.tappe.some((z) => distanzaKm(pt2(p), pt2(z)) < 30))).sort((a, b) => b.notti - a.notti)[0]; if (q && !q.raccolta) q.raccolta = w.v;
  });
  const o = [], scartati = dati.scartati.filter((x) => x.startsWith('v|')).map((x) => { const [, dal, al] = x.split('|'); return { x, dal, al }; }); let gia = 0;
  l.forEach((q0) => {
    if (q0.con) return; const w = di.get(q0), v = w ? w.v : null, altri = l.filter((x) => x.con === q0), tutti = [q0, ...altri], q = { ...q0, v };
    if (!v) { const s = scartati.filter((x) => inComune(q, x) >= Math.max(1, giorniFra(q.dal, q.al) / 2)).map((x) => x.x); o.push(s.length ? { ...q, scartato: s } : q); return; }
    if (altri.length) { q.mosse = tutti.flatMap((x) => x.mosse).sort((x, y) => String(x.g).localeCompare(String(y.g))); q.paesi = [...new Set(tutti.flatMap((x) => x.paesi))]; q.tappe = tutti.flatMap((x) => x.tappe); q.al = tutti.map((x) => x.al).sort().pop(); }
    const mie = v.mosse || []; // la tratta senza mezzo nel file, se la persona l'ha già detto, tiene quello
    q.mosse = q.mosse.map((x) => { const u = x.m === 'altro' && mie.find((z) => z.g === x.g && z.m !== 'altro' && ((z.p && z.p === x.p) || Math.abs(z.km - x.km) <= Math.max(3, x.km * 0.05))); return u ? conMezzo(x, u.m) : x; }); const mosse = pulisciMosse(q.mosse);
    if (v.gd && w.al === v.gd && q.al > v.gd) { o.push({ ...q, continua: true, dal: w.dal, mosse: continua(mie, q.mosse, v.gd), tappe: q.tappe.filter((z) => !w.posti.some((p) => distanzaKm(pt2(p), pt2(z)) < 20)) }); return; }
    if (v.mano) { const m = mancanti(mie, q.mosse); if (m.length) o.push({ ...q, tappe: [], paesi: [], mosse: inserisci(mie, m), aggiunge: m }); else gia++; return; } // le sue correzioni restano: si aggiunge solo il volo che non c'era
    if (!mosse.length || stesseMosse(mie, mosse)) { gia++; return; }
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
  const ora = dati.tragitti, al = ultimoG([...dati.tragitti, ...(f === 'g' ? l.map((t) => ({ ...t, f })) : [])]), suoi = ora.filter((t) => t.c || t.x), usati = new Set(), via = new Set(), simile = (t, u) => distanzaKm(pt2(t.da), pt2(u.da)) < 40 && distanzaKm(pt2(t.a), pt2(u.a)) < 40;
  // quello che la persona ha corretto o tolto vale per il tragitto uguale del file, uno per uno
  for (const prova of [(t, u) => t.id === u.id, (t, u) => t.g === u.g && simile(t, u), (t, u) => Math.abs(giorniFra(t.g, u.g)) === 1 && simile(t, u)]) suoi.forEach((u) => { if (via.has(u)) return; const t = l.find((x) => !usati.has(x) && prova(x, u)); if (t) { usati.add(t); via.add(u); } });
  const perId = new Map(ora.map((t) => [t.id, t])), diG = new Set(ora.filter((t) => t.f === 'g').map((t) => t.g)), nuovi = l.filter((t) => !usati.has(t) && !(f === 'd' && diG.has(t.g) && !inCoda(t, ora, al))).map((t) => { const u = perId.get(t.id); return pulisciTragitto({ ...t, f, ...(u && u.tp && !t.tp ? { tp: u.tp } : {}) }); }).filter(Boolean), ids = new Set(nuovi.map((t) => t.id));
  const conG = new Set(nuovi.map((t) => t.g)), togli = ora.filter((t) => !t.c && !t.x && (f === 'g' || t.f === 'd') && coperti.has(t.g) && !ids.has(t.id) && !(f === 'g' && t.f === 'd' && (!conG.has(t.g) || inCoda(t, nuovi, al)))).map((t) => t.id), cambiati = nuovi.filter((t) => { const u = perId.get(t.id); if (!u) return true; const pari = (a, b, k) => (Math.abs(a - b) <= k ? a : b); return JSON.stringify(u) !== JSON.stringify({ ...t, o: pari(u.o, t.o, 5), km: pari(u.km, t.km, Math.max(2, u.km * 0.015)), min: pari(u.min, t.min, 5) }); }); // un chilometro in più o in meno non è una novità
  return cambiati.length || togli.length ? { op: { t: 'tragitti', f, l: cambiati, via: togli }, nuovi: cambiati.filter((t) => !perId.has(t.id)).length, cambiati: cambiati.length } : null;
}
// Le operazioni per i viaggi scelti; ops contiene già quelle dei paesi scelti
export function applicaViaggi(l, ops) {
  const o = ops.filter((x) => !(x.t === 'posto' && l.some((q) => q.tappe.some((z) => z.nome === x.p.nome && Math.abs(z.lat - x.p.lat) < 0.01)))), grattati = new Set(o.filter((x) => x.t === 'gratta').map((x) => x.k)), volte = new Map();
  dati.viaggi.filter((v) => !(dateViaggio(v).dal > oggi())).forEach((v) => new Set([...v.paesi, ...postiDelViaggio(v.id).map((p) => p.paese)]).forEach((k) => volte.set(k, (volte.get(k) || 0) + 1)));
  l.slice().reverse().forEach((q0) => {
    const q = q0.raccolta && !q0.v ? { ...q0, v: q0.raccolta } : q0, id = q.v ? q.v.id : q.id, suoi = q.v ? postiDelViaggio(id) : [];
    q.paesi.forEach((k) => { if (!dati.paesi[k] && !grattati.has(k)) { grattati.add(k); o.push({ t: 'gratta', k, data: q.dal }); } if (!q.v) volte.set(k, (volte.get(k) || 0) + 1); });
    const base = q.v ? { ...q.v, paesi: [...new Set([...q.v.paesi, ...q.paesi])], mosse: q.mosse } : { id, nome: q.nome, dal: q.dal, al: q.al, nota: '', con: [], paesi: q.paesi, mosse: q.mosse }; if (q.raccolta && !base.dal) { base.dal = q.dal; base.al = q.al; } if (!base.tipo && q.tipo) base.tipo = q.tipo; if (q.continua) { base.al = q.al; if (base.nome === base.gn) base.nome = q.nome; delete base.gd; delete base.gn; } // il nome dato dalla persona resta
    if (!q.finito && (q.continua || !q.v)) { base.gd = q.al; base.gn = q.nome; }
    if (q.mano) base.mano = true;
    o.push({ t: 'viaggio', v: base }); if (q.scartato) o.push({ t: 'scartati', via: q.scartato });
    q.tappe.forEach((z, i) => {
      const vicino = (p) => Math.abs(p.lat - z.lat) < 0.15 && Math.abs(p.lon - z.lon) < 0.2, gia = suoi.find(vicino); if (gia) { if (q.raccolta && !gia.data) o.push({ t: 'posto', p: { ...gia, data: z.data } }); return; }
      const sfuso = dati.posti.find((p) => !p.viaggio && vicino(p) && p.data >= q.dal && p.data <= q.al);
      o.push({ t: 'posto', p: sfuso ? { ...sfuso, viaggio: id } : { id: dati.posti.some((p) => p.id === `${id}-${i}`) ? uid() : `${id}-${i}`, nome: z.nome, lat: z.lat, lon: z.lon, paese: z.k, regione: '', data: z.data, viaggio: id, nota: '' } });
    });
  });
  // quante volte ci sei stato: mai meno di quello che hai già segnato tu
  volte.forEach((n, k) => { const ora = (dati.paesi[k] && dati.paesi[k].volte) || 1; if (k !== dati.casa && (dati.paesi[k] || grattati.has(k)) && n > ora) o.push({ t: 'volte', k, n: Math.min(99, n) }); });
  return o;
}
