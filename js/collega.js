// Le fonti si collegano una volta e poi scaricano da sole, a ogni apertura: Garmin con la chiave della persona, tutte le altre app da Connessione Salute.
// Qui si decide cosa manca, si scarica, si toglie quello che arriva due volte e si passa ai percorsi (orologio.js) e ai dati del corpo (salute.js).
import { dico, tx, LOC } from './lingua.js';
import { leggiLS, scriviLS, avvisa, oggi, isoDi, elenco, plurale } from './base.js';
import { app } from './diario.js';
import { dati, cambia } from './dati.js';
import { daiFile, attivitaDa, salvaAttivita } from './orologio.js';
import { mettiSalute, caricaSalute } from './salute.js';

const G = 864e5, stato0 = () => ({ t: 0, garmin: { fatti: [], da: 0, finito: false, indietro: '' }, salute: { fino: 0, indietro: '', app: {}, strade: [] } });
export const memoria = () => { const m = leggiLS('gev.fonti', null), z = stato0(); return m ? { t: m.t || 0, garmin: { ...z.garmin, ...m.garmin }, salute: { ...z.salute, ...m.salute } } : z; };
const tieni = (m) => scriviLS('gev.fonti', m), piu = (g, n) => new Date(Date.parse(g + 'T12:00:00Z') + n * G).toISOString().slice(0, 10);
export const puoCollegare = () => { const a = app(); return !!(a && a.garmin && a.salute); };
export async function fonti() { const a = app(); if (!puoCollegare()) return null; const [g, s] = await Promise.all([a.garmin.stato().catch(() => ({ collegato: false })), a.salute.stato().catch(() => ({ puo: false }))]); return { garmin: !!g.collegato, puo: !!s.puo, salute: !!s.collegata, dati: s.dati || [], mancano: s.mancano || 0, strade: !!s.strade, installate: s.installate || [] }; }

// ---------- Garmin ----------
const daB = (b) => { const s = atob(b || ''), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
class Fermo extends Error {}
async function gar(via, crudo = false) { const r = await app().garmin.prendi(via); if (r.codice === 401) throw new Fermo('chiave'); if (r.codice === 429) throw new Fermo('piano'); if (r.codice === 204 || r.codice === 404) return null; if (r.codice !== 200) throw new Error(`garmin ${r.codice}`); const u = daB(r.b); return crudo ? u : u.length ? JSON.parse(new TextDecoder().decode(u)) : null; }
// Il tipo di Garmin nei quattro che l'app disegna; il resto (nuoto, palestra, sci…) resta com'è, col suo nome
const tipoG = (k) => (/run/.test(k) ? 'corsa' : /cycl|bik/.test(k) ? 'bici' : /hik|mountaineer|rucking|snow_shoe/.test(k) ? 'trekking' : /walk/.test(k) ? 'camminata' : 'altro');
const lista = (o) => (Array.isArray(o) ? o : o && Array.isArray(o.data) ? o.data : []);
async function attivitaGarmin(m, avanti, quante) {
  const s = m.garmin, fatti = new Set(s.fatti); let n = 0, visti = 0, buone = 0; const pronte = [];
  const salva = async () => { if (pronte.length) await salvaAttivita(pronte.splice(0)); s.fatti = [...fatti].slice(-4000); tieni(m); };
  const prendi = async (l) => { for (const a of l) { if (n >= quante) return; const id = a.activityId; if (!id || fatti.has(id)) continue; const zip = await gar(`/download-service/files/activity/${id}`, true); fatti.add(id); n++; if (zip) { const r = await daiFile([new File([zip], `${id}.zip`)]); r.l.forEach((q) => { q.da = 'garmin'; const k = tipoG((a.activityType && a.activityType.typeKey) || ''); if (!(k === 'camminata' && q.t === 'trekking')) q.t = k; if (a.activityName) q.n = String(a.activityName).slice(0, 60); if (a.activityTrainingLoad) q.cr = Math.round(a.activityTrainingLoad); pronte.push(q); buone++; }); } avanti(tx`Garmin: ${n} attività`); if (pronte.length >= 5) await salva(); } };
  // prima le nuove, poi si riprende da dov'era arrivato lo storico
  for (let i = 0; i < 400 && n < quante; i += 50) { const l = lista(await gar(`/activitylist-service/activities/search/activities?start=${i}&limit=50`)); const nuove = l.filter((a) => !fatti.has(a.activityId)).length; await prendi(l); if (nuove < l.length || l.length < 50) break; }
  while (!s.finito && n < quante && visti++ < 60) { const l = lista(await gar(`/activitylist-service/activities/search/activities?start=${s.da}&limit=50`)); await prendi(l); if (l.some((a) => !fatti.has(a.activityId))) break; if (l.length < 50) s.finito = true; else s.da += 50; }
  await salva(); return buone;
}
const minuti = (t) => { if (typeof t === 'number') { const d = new Date(t); return d.getUTCHours() * 60 + d.getUTCMinutes(); } const q = /T(\d\d):(\d\d)/.exec(String(t || '')); return q ? +q[1] * 60 + +q[2] : 0; };
export function giorniGarmin(som, son, hrv, vo) {
  const o = {}, di = (g) => (o[g] = o[g] || {}), si = (d, k, v) => { if (Number.isFinite(v) && v > 0) d[k] = v; }, val = (v) => (v && typeof v === 'object' ? v.value ?? v.total ?? v.count : v);
  lista(som).forEach((q) => { const g = q.calendarDate; if (!g) return; const d = di(g), mo = q.movement || {}, c = q.calories || {}, b = q.heartRate || {}, i = q.intensityMinutes || {}, st = q.stress || {}, bb = q.bodyBattery || {}; const ps = mo.steps; si(d, 'ps', val(ps)); if (ps && typeof ps === 'object') si(d, 'm', Math.round(ps.distanceInMeters ?? ps.distance ?? 0)); si(d, 'pi', Math.round(val(mo.floorsAscended) || 0)); si(d, 'ca', c.burnedActive); si(d, 'ct', c.burnedTotal); si(d, 'bn', b.minValue); si(d, 'bx', b.maxValue); si(d, 'br', b.restingValue); si(d, 'in', (i.moderate || 0) + 2 * (i.vigorous || 0)); si(d, 'st', st.avgLevel); if (bb.maxValue > 0) d.bb = [bb.minValue || 0, bb.maxValue]; si(d, 'ox', (q.pulseOx || {}).avgValue); si(d, 're', (q.respiration || {}).avgValue); });
  lista(son).forEach((q) => { const g = q.calendarDate, t = q.sleepTimeSeconds; if (!g || !(t > 0)) return; const d = di(g), m = (v) => Math.round((v || 0) / 60); d.so = [minuti(q.sleepStartTimestampLocal), m(t), m(q.deepSleepSeconds), m(q.lightSleepSeconds), m(q.remSleepSeconds), m(q.awakeSleepSeconds), minuti(q.sleepEndTimestampLocal)]; si(d, 'pu', ((q.sleepScores || {}).overall || {}).value); if (!d.ox) si(d, 'ox', q.averageSpO2Value ?? q.averageSpo2Value); if (!d.re) si(d, 're', q.averageRespirationValue); });
  lista((hrv && hrv.hrvSummaries) || hrv).forEach((q) => { if (!q.calendarDate) return; const d = di(q.calendarDate); si(d, 'hv', q.lastNightAvg); const b = q.baseline; if (b && b.balancedLow > 0 && b.balancedUpper > 0) d.hb = [b.balancedLow, b.balancedUpper]; });
  lista(vo).forEach((q) => { const z = q.generic || q.cycling; if (z && z.calendarDate) si(di(z.calendarDate), 'vo', z.vo2MaxPreciseValue || z.vo2MaxValue); }); return o;
}
async function giorniDaGarmin(da, al) {
  const prova = (p) => p.catch((e) => { if (e instanceof Fermo) throw e; console.warn('garmin', e); return null; });
  const [a, b, c, d] = [await prova(gar(`/usersummary-service/v2/dailysummaries?startDate=${da}&endDate=${al}`)), await prova(gar(`/sleep-service/sleep/dailySleepSummariesByDate?startDate=${da}&endDate=${al}`)), await prova(gar(`/hrv-service/hrv/daily/${da}/${al}`)), await prova(gar(`/metrics-service/metrics/maxmet/daily/${da}/${al}`))]; const g = giorniGarmin(a, b, c, d); await mettiSalute(g, 'G'); passiDa(Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v.ps]))); return Object.keys(g).length;
}
// I passi dell'orologio valgono se sono di più: il telefono sul tavolo non conta
function passiDa(p) { const n = {}; for (const [g, v] of Object.entries(p)) if (v > (dati.passi[g] || 0) && (g !== oggi() || v - (dati.passi[g] || 0) >= 500)) n[g] = Math.round(v); if (Object.keys(n).length) cambia({ t: 'passi', g: n }); }
// Lo storico va all'indietro di 28 giorni per volta, finché due pezzi di fila sono vuoti o si arriva a cinque anni
async function indietro(s, fai, giri, avanti) { const fondo = piu(oggi(), -365 * 5); s.indietro = s.indietro || piu(oggi(), 1); s.vuoti = s.vuoti || 0; for (let i = 0; i < giri && s.vuoti < 2 && s.indietro > fondo; i++) { const al = piu(s.indietro, -1), da = piu(al, -27); avanti(tx`Leggo ${new Date(da + 'T12:00:00').toLocaleDateString(LOC, { month: 'long', year: 'numeric' })}…`); s.vuoti = (await fai(da, al)) ? 0 : s.vuoti + 1; s.indietro = da; } return s.vuoti >= 2 || s.indietro <= fondo; }

// ---------- Connessione Salute ----------
const TIPI = { 33: 'corsa', 34: 'corsa', 4: 'bici', 5: 'bici', 21: 'trekking', 40: 'trekking', 53: 'camminata' }, NOMI = { 49: 'Nuoto', 48: 'Nuoto', 45: 'Pesi', 55: 'Pesi', 57: 'Yoga', 38: 'Sci', 39: 'Snowboard', 51: 'Tennis', 41: 'Calcio', 20: 'Allenamento a intervalli', 27: 'Pilates', 60: 'Ellittica', 61: 'Vogatore', 29: 'Arrampicata', 5: 'Cyclette', 34: 'Tapis roulant', 44: 'Scale', 59: 'Scale' };
const DI_GARMIN = 'com.garmin.android.apps.connectmobile';
// La strada di un allenamento: [secondi, lat, lon, quota, …]
export function daSessione(x) {
  const P = []; for (let i = 0; i + 3 < (x.strada || []).length; i += 4) P.push({ t: x.strada[i] * 1e3, p: [x.strada[i + 2], x.strada[i + 1]], q: x.strada[i + 3] }); for (let i = 0; i + 1 < (x.battito || []).length; i += 2) P.push({ t: x.battito[i] * 1e3, b: x.battito[i + 1] });
  if (!(x.strada || []).length) { let km = 0, u = null; const V = []; for (let i = 0; i + 1 < (x.velocita || []).length; i += 2) V.push([x.velocita[i] * 1e3, x.velocita[i + 1]]); if (V.length > 5) V.forEach(([t, v]) => { if (u) km += ((u[1] + v) / 2) * Math.min(60, (t - u[0]) / 1e3) / 1e3; u = [t, v]; P.push({ t, d: km }); }); const vero = x.m / 1e3; if (V.length > 5 && km > 0 && vero > 0) P.forEach((q) => { if (q.d != null) q.d *= vero / km; }); else for (let i = 0; i <= 12; i++) P.push({ t: x.a + ((x.b - x.a) * i) / 12, d: (vero * i) / 12 }); }
  const a = attivitaDa({ punti: P, s: { km: x.m ? x.m / 1e3 : null, cal: x.cal || null, su: x.su || 0, tipo: TIPI[x.tipo] || 'altro', nome: x.n || (NOMI[x.tipo] ? dico(NOMI[x.tipo]) : '') } }); if (!a) return null;
  const loc = new Date(x.a + x.fuso * 6e4); a.g = loc.toISOString().slice(0, 10); a.o = loc.getUTCHours() * 60 + loc.getUTCMinutes(); a.min = Math.round((x.b - x.a) / 6e4); a.da = x.chi; if (x.app) a.app = x.app; if (x.chiusa) a.ses = x.id; return a;
}
async function attivitaSalute(m, conGarmin, avanti) {
  const s = m.salute; let n = 0; for (let giro = 0; giro < 40; giro++) { const l = await app().salute.allenamenti(s.fino || 0); if (!l || !l.length) break; const pronte = []; for (const x of l) { s.fino = Math.max(s.fino || 0, x.a + 1); if (conGarmin && x.chi === DI_GARMIN) continue; const a = daSessione(x); if (a) pronte.push(a); if (x.chiusa) s.strade = [...s.strade.filter((q) => q !== x.id), x.id].slice(-200); } if (pronte.length) { n += pronte.length; await salvaAttivita(pronte); } tieni(m); avanti(tx`${plurale(n, 'allenamento', 'allenamenti')} dalle app`); if (l.length < 25) break; } return n;
}
async function giorniDaSalute(m, da, al) { const r = await app().salute.giorni(da, al); for (const [p, f] of Object.entries(r.fonti || {})) if (f.nome || !m.salute.app[p]) m.salute.app[p] = f.nome || m.salute.app[p] || ''; await mettiSalute(r.giorni || {}, 'S'); return Object.values(r.giorni || {}).filter((d) => Object.keys(d).some((k) => k !== 'ps' && k !== 'm')).length || Object.keys(r.giorni || {}).length; }
// La persona ha detto sì ai percorsi: si rileggono gli allenamenti che erano senza strada
export async function apriStrade() { const m = memoria(), id = m.salute.strade[m.salute.strade.length - 1]; if (!id) return false; const r = await app().salute.strada(id); if (!r.tutte) return false; m.salute.strade = []; m.salute.fino = 0; tieni(m); return true; }

// ---------- Il giro ----------
let corre = null, ultimoNo = ''; export const inCorso = () => !!corre; export const cosaNonVa = () => ultimoNo;
// tutto: chi guarda la schermata aspetta anche lo storico; altrimenti si fa un pezzo a ogni apertura
export function scaricaFonti({ tutto = false, avanti = () => {} } = {}) {
  if (corre) return corre; if (!puoCollegare() || !navigator.onLine) return Promise.resolve(0); const m = memoria(); if (!tutto && Date.now() - m.t < 15 * 6e4) return Promise.resolve(0);
  corre = (async () => {
    const f = await fonti(); let n = 0; ultimoNo = ''; if (!f || (!f.garmin && !f.salute)) return 0; await caricaSalute(); const da = piu(oggi(), m.t && Date.now() - m.t < 6 * G ? -7 : -27);
    if (f.garmin) try { await giorniDaGarmin(da, oggi()); n += await attivitaGarmin(m, avanti, tutto ? 400 : 25); await indietro(m.garmin, giorniDaGarmin, tutto ? 70 : 3, avanti); } catch (e) { console.warn('garmin', e); ultimoNo = e instanceof Fermo ? e.message : 'rete'; }
    tieni(m); if (f.salute) try { await giorniDaSalute(m, da, oggi()); n += await attivitaSalute(m, f.garmin, avanti); await indietro(m.salute, (a, b) => giorniDaSalute(m, a, b), tutto ? 70 : 3, avanti); } catch (e) { console.warn('salute', e); }
    m.t = Date.now(); tieni(m); avvisa('fonti'); return n;
  })().finally(() => { corre = null; }); return corre;
}
export const appCheMandano = () => elenco(Object.values(memoria().salute.app).filter((n, i, l) => n && l.indexOf(n) === i && !/gratta/i.test(n)));
export const ultimaVolta = () => { const t = memoria().t; if (!t) return ''; const d = new Date(t), o = d.toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit' }); return isoDi(d) === oggi() ? tx`oggi alle ${o}` : `${d.toLocaleDateString(LOC, { day: 'numeric', month: 'long' })}, ${o}`; };
