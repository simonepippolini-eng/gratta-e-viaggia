// Le feste sulla mappa: a Capodanno i fuochi seguono la mezzanotte, fuso dopo fuso; a quello cinese un drago vola sulla Cina; le altre, dall'elenco, hanno la loro animazione dove si festeggia.
// Si disegnano su una tela trasparente sopra la mappa, piatta o globo, solo nei giorni giusti.
import { dico, tx } from './lingua.js';
import { $, leggiLS, scriviLS, limita, avvisa, movimentoRidotto } from './base.js';
import { h, avviso } from './fogli.js';
import { icona } from './icone.js';
import { mappa, mondoS, ilGlobo, vaiPunto, tuttoIlMondo } from './vista.js';
import { TIT } from './tela.js';
import { FESTE } from './feste-elenco.js';

// dove si festeggia: una città o più per ogni fuso
const CITTA = [['Kiritimati', -157.4, 1.9, 'Pacific/Kiritimati'], ['Apia', -171.8, -13.8, 'Pacific/Apia'], ['Auckland', 174.8, -36.8, 'Pacific/Auckland'], ['Suva', 178.4, -18.1, 'Pacific/Fiji'], ['Sydney', 151.2, -33.9, 'Australia/Sydney'], ['Melbourne', 145, -37.8, 'Australia/Melbourne'], ['Adelaide', 138.6, -34.9, 'Australia/Adelaide'], ['Brisbane', 153, -27.5, 'Australia/Brisbane'], ['Darwin', 130.8, -12.5, 'Australia/Darwin'], ['Tokyo', 139.7, 35.7, 'Asia/Tokyo'], ['Osaka', 135.5, 34.7, 'Asia/Tokyo'], ['Seul', 127, 37.6, 'Asia/Seoul'],
  ['Pechino', 116.4, 39.9, 'Asia/Shanghai'], ['Shanghai', 121.5, 31.2, 'Asia/Shanghai'], ['Hong Kong', 114.2, 22.3, 'Asia/Hong_Kong'], ['Singapore', 103.8, 1.35, 'Asia/Singapore'], ['Manila', 121, 14.6, 'Asia/Manila'], ['Perth', 115.9, -32, 'Australia/Perth'], ['Bangkok', 100.5, 13.8, 'Asia/Bangkok'], ['Giacarta', 106.8, -6.2, 'Asia/Jakarta'], ['Hanoi', 105.8, 21, 'Asia/Ho_Chi_Minh'], ['Dacca', 90.4, 23.8, 'Asia/Dhaka'], ['Katmandu', 85.3, 27.7, 'Asia/Kathmandu'], ['Nuova Delhi', 77.2, 28.6, 'Asia/Kolkata'], ['Mumbai', 72.9, 19.1, 'Asia/Kolkata'], ['Karachi', 67, 24.9, 'Asia/Karachi'], ['Tashkent', 69.2, 41.3, 'Asia/Tashkent'], ['Dubai', 55.3, 25.2, 'Asia/Dubai'], ['Tbilisi', 44.8, 41.7, 'Asia/Tbilisi'],
  ['Mosca', 37.6, 55.8, 'Europe/Moscow'], ['Istanbul', 29, 41, 'Europe/Istanbul'], ['Nairobi', 36.8, -1.3, 'Africa/Nairobi'], ['Atene', 23.7, 38, 'Europe/Athens'], ['Helsinki', 24.9, 60.2, 'Europe/Helsinki'], ['Il Cairo', 31.2, 30, 'Africa/Cairo'], ['Città del Capo', 18.4, -33.9, 'Africa/Johannesburg'], ['Kiev', 30.5, 50.4, 'Europe/Kiev'], ['Roma', 12.5, 41.9, 'Europe/Rome'], ['Milano', 9.2, 45.5, 'Europe/Rome'], ['Napoli', 14.3, 40.8, 'Europe/Rome'], ['Parigi', 2.35, 48.9, 'Europe/Paris'], ['Berlino', 13.4, 52.5, 'Europe/Berlin'], ['Madrid', -3.7, 40.4, 'Europe/Madrid'], ['Budapest', 19, 47.5, 'Europe/Budapest'], ['Stoccolma', 18.1, 59.3, 'Europe/Stockholm'], ['Lagos', 3.4, 6.5, 'Africa/Lagos'],
  ['Londra', -0.1, 51.5, 'Europe/London'], ['Lisbona', -9.1, 38.7, 'Europe/Lisbon'], ['Dakar', -17.4, 14.7, 'Africa/Dakar'], ['Reykjavík', -21.9, 64.1, 'Atlantic/Reykjavik'], ['Praia', -23.5, 14.9, 'Atlantic/Cape_Verde'], ['Nuuk', -51.7, 64.2, 'America/Nuuk'], ['Rio de Janeiro', -43.2, -22.9, 'America/Sao_Paulo'], ['San Paolo', -46.6, -23.6, 'America/Sao_Paulo'], ['Buenos Aires', -58.4, -34.6, 'America/Argentina/Buenos_Aires'], ['St. John\'s', -52.7, 47.6, 'America/St_Johns'], ['Santiago', -70.7, -33.4, 'America/Santiago'], ['Halifax', -63.6, 44.6, 'America/Halifax'], ['Caracas', -66.9, 10.5, 'America/Caracas'], ['New York', -74, 40.7, 'America/New_York'], ['Toronto', -79.4, 43.7, 'America/Toronto'], ['L\'Avana', -82.4, 23.1, 'America/Havana'], ['Lima', -77, -12, 'America/Lima'], ['Bogotá', -74.1, 4.7, 'America/Bogota'],
  ['Chicago', -87.6, 41.9, 'America/Chicago'], ['Città del Messico', -99.1, 19.4, 'America/Mexico_City'], ['Denver', -105, 39.7, 'America/Denver'], ['Los Angeles', -118.2, 34, 'America/Los_Angeles'], ['Vancouver', -123.1, 49.3, 'America/Vancouver'], ['Las Vegas', -115.1, 36.2, 'America/Los_Angeles'], ['Anchorage', -149.9, 61.2, 'America/Anchorage'], ['Honolulu', -157.9, 21.3, 'Pacific/Honolulu'], ['Pago Pago', -170.7, -14.3, 'Pacific/Pago_Pago']];
const CINA = [['Pechino', 116.4, 39.9], ['Shanghai', 121.5, 31.2], ['Hong Kong', 114.2, 22.3], ['Chengdu', 104.1, 30.7], ['Xi\'an', 108.9, 34.3], ['Taipei', 121.5, 25]];
const SEGNI = ['del Topo', 'del Bue', 'della Tigre', 'del Coniglio', 'del Drago', 'del Serpente', 'del Cavallo', 'della Capra', 'della Scimmia', 'del Gallo', 'del Cane', 'del Maiale'];
const ORA = 36e5, COLORI = ['#ffd76f', '#ff5a5f', '#6fb7ff', '#ffffff', '#7ef0a8', '#ff9be0'], ORO = ['#ffd76f', '#ffb13d', '#ff4a3d', '#fff2c4'];

// ---------- Che festa è ----------
const scarti = new Map(); // quanto è avanti un fuso rispetto a Greenwich, a Capodanno
function scarto(tz, quando) {
  const ch = tz + new Date(quando).getUTCFullYear(); if (!scarti.has(ch)) { let v = null; try { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(new Date(quando)).map((q) => [q.type, +q.value])); v = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(quando / 6e4) * 6e4; } catch (e) { /* fuso sconosciuto a questo telefono */ } scarti.set(ch, v); } return scarti.get(ch);
}
// L'anno che comincia, se in qualche parte del mondo è la notte giusta
const annoNuovo = (ora) => { const d = new Date(ora), a = d.getUTCFullYear() + (d.getUTCMonth() === 11 ? 1 : 0), z = Date.UTC(a, 0, 1); return ora > z - 14.2 * ORA && ora < z + 13 * ORA ? a : 0; };
export function aMezzanotte(ora, finestra = ORA) { const a = annoNuovo(ora); if (!a) return []; const z = Date.UTC(a, 0, 1); return CITTA.map(([n, lon, lat, tz]) => { const s = scarto(tz, z); return s === null ? null : { n, lon, lat, da: ora + s - z }; }).filter((q) => q && q.da >= 0 && q.da < finestra); }
// Il primo giorno dell'anno cinese e i due dopo; oltre l'elenco, lo dice il calendario del telefono
const LUNARI = { 2027: '02-06', 2028: '01-26', 2029: '02-13', 2030: '02-03', 2031: '01-23', 2032: '02-11', 2033: '01-31', 2034: '02-19', 2035: '02-08', 2036: '01-28' }; // il calendario dei telefoni sbaglia di un giorno quando la luna nuova cade a ridosso della mezzanotte, come nel 2027
export function capodannoCinese(ora) {
  const a = new Date(ora + 8 * ORA).getUTCFullYear(); if (LUNARI[a]) { const da = Date.parse(`${a}-${LUNARI[a]}T00:00:00+08:00`); return ora >= da && ora < da + 72 * ORA ? { anno: a } : null; }
  try { const p = Object.fromEntries(new Intl.DateTimeFormat('en-u-ca-chinese', { timeZone: 'Asia/Shanghai', month: 'numeric', day: 'numeric' }).formatToParts(new Date(ora)).map((q) => [q.type, q.value])); if (p.month !== '1' || !(+p.day <= 3)) return null; return { anno: new Date(ora).getFullYear() }; } catch (e) { return null; }
}
// ---------- Le altre feste: le stesse pellicole del widget ----------
export function pasqua(a) { const b = a % 19, c = Math.floor(a / 100), d = a % 100, e = (19 * b + c - Math.floor(c / 4) - Math.floor((c - Math.floor((c + 8) / 25) + 1) / 3) + 15) % 30, f = (32 + 2 * (c % 4) + 2 * Math.floor(d / 4) - e - (d % 4)) % 7, m = Math.floor((b + 11 * e + 22 * f) / 451), z = e + f - 7 * m + 114; return Date.UTC(a, Math.floor(z / 31) - 1, (z % 31) + 1); }
const giornoLi = (tz, ora) => { try { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date(ora)).map((q) => [q.type, +q.value])); return Date.UTC(p.year, p.month - 1, p.day); } catch (e) { return null; } };
function laFesta(q, g) { // g: il giorno di lì, a mezzanotte di Greenwich
  const G = 864e5, a = new Date(g).getUTCFullYear(), dentro = (da, n) => g >= da && g < da + n * G, v = q.v;
  if (q.t === 'fissa') return dentro(Date.UTC(a, v[0] - 1, v[1]), v[2]); if (q.t === 'pasqua') return dentro(pasqua(a) + v[0] * G, v[1]); if (q.t === 'elenco') return !!v[0][a] && dentro(Date.parse(`${a}-${v[0][a]}T00:00:00Z`), v[1]);
  if (q.t === 'shawwal') try { const p = Object.fromEntries(new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { timeZone: 'UTC', month: 'numeric', day: 'numeric' }).formatToParts(new Date(g)).map((z) => [z.type, z.value])); return p.month === '10' && +p.day <= v[0]; } catch (e) { return false; } return false;
}
export function festeDi(ora) {
  const o = []; for (const f of FESTE) { if (f.id === 'cinese') continue; // a quella pensa il drago
    if (f.q.t === 'mezzanotte') { const a = new Date(ora + 14 * ORA).getUTCFullYear(), z = Date.UTC(a, f.q.v[0] - 1, f.q.v[1]); if (Math.abs(ora - z) < 15 * ORA) { const l = CITTA.map(([n, lon, lat, tz]) => { const s = scarto(tz, z); return s === null ? null : { n, lon, lat, da: ora + s - z }; }).filter((q) => q && q.da >= 0 && q.da < ORA); if (l.length) { const q = l[Math.floor(l.length / 2)]; o.push({ ...q, f }); } } continue; }
    f.posti.forEach(([n, lon, lat, tz]) => { const g = giornoLi(tz, ora); if (g !== null && laFesta(f.q, g)) o.push({ n, lon, lat, f }); });
  } return o;
}
const pellicole = new Map(), pellicola = (t) => { if (!pellicole.has(t)) { const i = new Image(); i.src = `feste/${t}.webp`; pellicole.set(t, i); } return pellicole.get(t); }, BOTTO = ['fuochi', 'tricolore', 'polveri', 'schizzi'];
function disegnaAltre(ora) {
  stato.altre.forEach((q, i) => { const p = punto(q.lon, q.lat); if (!p[2]) return; const im = pellicola(q.f.tipo); if (!im.complete || !im.naturalWidth) return; const L = im.naturalHeight, n = Math.round(im.naturalWidth / L), botto = BOTTO.includes(q.f.tipo), tot = botto ? n + 3 : n, k = Math.floor(ora / (botto ? 85 : 110) + i * 5) % tot; if (k >= n) return; const w = limita(pxGrado(q.lon, q.lat) * 9, 74, 170), su = botto ? w * 0.1 : w * 0.18; x.drawImage(im, k * L, 0, L, L, p[0] - w / 2, p[1] - w / 2 - su, w, w); });
}
export const festeAccese = () => leggiLS('gev.feste', true);
export function accendiFeste(si) { scriviLS('gev.feste', si); guarda(); }

// ---------- La tela ----------
let tela = null, x = null, razzi = [], stato = { fuochi: [], drago: null, altre: [] }, raf = 0, prova = null, manca = null, prossimo = 0, primaT = 0, grande = null;
const adesso = () => (prova ? prova.a + (prova.b - prova.a) * limita((performance.now() - prova.t0) / prova.dura, 0, 1) : Date.now());
function prepara() { if (tela) return; tela = h('canvas', { id: 'feste', 'aria-hidden': 'true' }); const g = $('globo'); g.after(tela); x = tela.getContext('2d'); }
const sulGlobo = () => { const g = ilGlobo(); return g && g.attivo ? g : null; };
// da gradi a schermo: [x, y, si vede], e verso dove sta il cielo
function punto(lon, lat, alto = 0) { const g = sulGlobo(); if (g) return g.punto(lon, lat, alto); if (!mappa || !mondoS) return [0, 0, false]; const q = mappa.aSchermo(mondoS.proj.p(lon, lat)); return [q[0], q[1], true]; }
function cielo(lon, lat) { if (!sulGlobo()) return [0, -1]; const a = punto(lon, lat), b = punto(lon, lat, 0.05), d = [b[0] - a[0], b[1] - a[1]], m = Math.hypot(...d); return m < 3 ? [0, -1] : [d[0] / m * 0.8, d[1] / m * 0.8 - 0.35]; }
const pxGrado = (lon, lat) => { const a = punto(lon, lat), b = punto(lon, lat + 1); return Math.hypot(a[0] - b[0], a[1] - b[1]); };

function razzo(q, col, R, opz = {}) { const n = opz.n || 26 + Math.floor(Math.random() * 14), tipo = Math.random(); return { q, R, col: col[Math.floor(Math.random() * col.length)], col2: col[Math.floor(Math.random() * col.length)], t0: performance.now(), su: R * (1.3 + Math.random() * 0.9), sb: (Math.random() - 0.5) * R * 1.3, sale: opz.sale || 0.65 + Math.random() * 0.25, vita: opz.vita || 1.5, anello: tipo > 0.75, salice: tipo < 0.25, raggi: Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283 + Math.random() * 0.12, v = tipo > 0.75 ? 1 : Math.sqrt(0.12 + Math.random() * 0.88); return [Math.cos(a) * v, Math.sin(a) * v]; }) }; }
// un fuoco d'artificio: la scia che sale, il lampo, le scintille che cadono
function disegnaRazzo(z, r, base, su, ora) {
  const t = (ora - r.t0) / 1000; if (t > r.sale + r.vita) return false; const v = Math.min(1, t / r.sale), e = 1 - (1 - v) ** 2, X = base[0] + su[0] * r.su * e + r.sb * e, Y = base[1] + su[1] * r.su * e;
  z.lineCap = 'round'; if (t < r.sale) { const w = Math.max(0, e - 0.22), X0 = base[0] + su[0] * r.su * w + r.sb * w, Y0 = base[1] + su[1] * r.su * w, g = z.createLinearGradient(X0, Y0, X, Y); g.addColorStop(0, 'rgba(255,200,110,0)'); g.addColorStop(1, '#fff3cf'); z.strokeStyle = g; z.lineWidth = Math.max(1.4, r.R * 0.05); z.beginPath(); z.moveTo(X0, Y0); z.lineTo(X, Y); z.stroke(); return true; }
  const b = (t - r.sale) / r.vita, a = 1 - (1 - b) ** 3, fine = (1 - b) ** 1.4; if (b < 0.22) { const g = z.createRadialGradient(X, Y, 0, X, Y, r.R * 0.9); g.addColorStop(0, `rgba(255,244,214,${0.75 * (1 - b / 0.22)})`); g.addColorStop(1, 'rgba(255,220,150,0)'); z.fillStyle = g; z.beginPath(); z.arc(X, Y, r.R * 0.9, 0, 7); z.fill(); }
  const cade = r.R * (r.salice ? 0.95 : 0.42) * b * b, coda = r.salice ? 0.34 : 0.16; z.globalAlpha = fine; z.lineWidth = Math.max(1.2, r.R * 0.045); [r.col, r.col2].forEach((c, k) => { z.strokeStyle = c; z.beginPath(); r.raggi.forEach(([p, q], i) => { if (i % 2 !== k) return; const a0 = Math.max(0, a - coda), c0 = cade * Math.max(0, 1 - coda); z.moveTo(X + p * r.R * a0, Y + q * r.R * a0 + c0); z.lineTo(X + p * r.R * a, Y + q * r.R * a + cade); }); z.stroke(); });
  if (b > 0.45) { z.fillStyle = '#fff'; r.raggi.forEach(([p, q], i) => { if (Math.sin(ora * 0.03 + i * 7) > 0.35) z.fillRect(X + p * r.R * a - 1, Y + q * r.R * a + cade - 1, 2.2, 2.2); }); } z.globalAlpha = 1; return true;
}
// sull'oro e di giorno le scintille non si vedrebbero: dietro ogni scoppio si fa un po' di notte
function buio(r, ora) { const t = (ora - r.t0) / 1000, p = punto(r.q.lon, r.q.lat); if (!p[2] || t > r.sale + r.vita) return; const su = cielo(r.q.lon, r.q.lat), v = Math.min(1, t / r.sale), e = 1 - (1 - v) ** 2, X = p[0] + su[0] * r.su * e + r.sb * e, Y = p[1] + su[1] * r.su * e + r.R * 0.15, a = 0.62 * Math.min(1, t / 0.4) * (t < r.sale ? 1 : (1 - (t - r.sale) / r.vita) ** 0.7), R = r.R * 1.5, g = x.createRadialGradient(X, Y, 0, X, Y, R); g.addColorStop(0, `rgba(5,8,22,${a})`); g.addColorStop(0.6, `rgba(5,8,22,${a * 0.75})`); g.addColorStop(1, 'rgba(5,8,22,0)'); x.fillStyle = g; x.beginPath(); x.arc(X, Y, R, 0, 7); x.fill(); }
// ---------- Il drago ----------
const via = (a) => [104 + 14 * Math.cos(a) + 2.5 * Math.cos(3 * a), 34.5 + 7.5 * Math.sin(2 * a) + 1.5 * Math.sin(a)];
function drago(ora) {
  const w = limita(pxGrado(104, 34) * 1.35, 9, 30), t = ora / 1000, testa = t * 0.42, passo = w * 0.82, l = []; let a = testa, u = punto(...via(a)); if (!punto(104, 34)[2]) return; l.push([u[0], u[1]]);
  for (let n = 0, giri = 0; n < 27 && giri < 1500; giri++) { a -= 0.004; const q = punto(...via(a)); const d = Math.hypot(q[0] - u[0], q[1] - u[1]); if (d >= passo) { u = q; l.push([q[0], q[1]]); n++; } }
  const pt = l.map(([X, Y], i) => [X, Y - w * 2.1 - Math.sin(t * 4 - i * 0.42) * w * 0.85]), N = pt.length, gr = (i) => w * (i < 3 ? 0.78 + i * 0.09 : 1.02 - (i / N) ** 1.6 * 0.82);
  x.save(); x.fillStyle = 'rgba(0,0,0,.26)'; l.forEach(([X, Y], i) => { x.beginPath(); x.ellipse(X, Y, gr(i) * 0.8, gr(i) * 0.42, 0, 0, 7); x.fill(); });
  const dir = (i) => { const p = pt[Math.max(0, i - 1)], q = pt[Math.min(N - 1, i + 1)]; return Math.atan2(p[1] - q[1], p[0] - q[0]); };
  // coda a fiamma, poi il corpo dalla coda alla testa
  { const i = N - 1, d = dir(i), [X, Y] = pt[i]; x.fillStyle = '#ffb52e'; for (const s of [-0.55, 0, 0.55]) { x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X - Math.cos(d + s) * w * 1.1, Y - Math.sin(d + s) * w * 1.1 + w * 0.3, X - Math.cos(d + s * 1.3) * w * 2, Y - Math.sin(d + s * 1.3) * w * 2); x.lineWidth = w * 0.3; x.strokeStyle = '#ffb52e'; x.lineCap = 'round'; x.stroke(); } }
  for (let i = N - 1; i >= 1; i--) {
    const [X, Y] = pt[i], r = gr(i), d = dir(i), lato = Math.cos(d) >= 0 ? -1 : 1, nx = -Math.sin(d) * -lato, ny = Math.cos(d) * -lato, su = ny > 0 ? -1 : 1, ux = nx * su, uy = ny * su;
    if (i % 9 === 5) { x.strokeStyle = '#c4201c'; x.lineWidth = w * 0.36; x.lineCap = 'round'; const g = Math.sin(t * 5 + i) * w * 0.4; x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X - ux * r * 1.3 + g, Y - uy * r * 1.3, X - ux * r * 1.5 + g - lato * w * 0.5, Y - uy * r * 1.9); x.stroke(); x.strokeStyle = '#ffd76f'; x.lineWidth = w * 0.12; for (const k of [-0.25, 0, 0.25]) { x.beginPath(); x.moveTo(X - ux * r * 1.5 + g - lato * w * 0.5, Y - uy * r * 1.9); x.lineTo(X - ux * r * 1.5 + g - lato * w * 0.5 - lato * w * 0.3 + k * w, Y - uy * r * 1.9 + w * 0.32); x.stroke(); } }
    x.fillStyle = i % 2 ? '#ffc93c' : '#ff9d2e'; x.beginPath(); x.moveTo(X + ux * r * 0.7 + Math.cos(d) * r * 0.6, Y + uy * r * 0.7 + Math.sin(d) * r * 0.6); x.lineTo(X + ux * r * 1.75 - Math.cos(d) * r * 0.5, Y + uy * r * 1.75 - Math.sin(d) * r * 0.5); x.lineTo(X + ux * r * 0.7 - Math.cos(d) * r * 0.6, Y + uy * r * 0.7 - Math.sin(d) * r * 0.6); x.fill();
    const g = x.createRadialGradient(X + ux * r * 0.4, Y + uy * r * 0.4, r * 0.1, X, Y, r); g.addColorStop(0, '#ff7a55'); g.addColorStop(0.55, '#e02a22'); g.addColorStop(1, '#8f1212'); x.fillStyle = g; x.beginPath(); x.arc(X, Y, r, 0, 7); x.fill();
    x.strokeStyle = 'rgba(255,209,96,.85)'; x.lineWidth = Math.max(0.8, w * 0.09); x.beginPath(); x.arc(X, Y, r * 0.72, d + 2.1, d + 4.2); x.stroke(); x.fillStyle = '#ffdf8a'; x.beginPath(); x.ellipse(X - ux * r * 0.68, Y - uy * r * 0.68, r * 0.5, r * 0.28, d, 0, 7); x.fill();
  }
  // la perla che insegue e la testa
  const [X, Y] = pt[0], d = dir(0), k = w * 1.25, fl = Math.cos(d) < 0 ? -1 : 1, P = [X + Math.cos(d) * w * 4.6, Y + Math.sin(d) * w * 4.6 - Math.sin(t * 3) * w * 0.5], gp = x.createRadialGradient(P[0], P[1], 0, P[0], P[1], w * 1.7); gp.addColorStop(0, '#fffbe6'); gp.addColorStop(0.3, '#ffe28a'); gp.addColorStop(1, 'rgba(255,150,40,0)'); x.fillStyle = gp; x.beginPath(); x.arc(P[0], P[1], w * 1.7, 0, 7); x.fill();
  x.translate(X, Y); x.rotate(d); x.scale(k, k * fl); x.lineJoin = x.lineCap = 'round';
  x.fillStyle = '#ffb52e'; for (let i = 0; i < 7; i++) { const a0 = 2 + i * 0.4, o = Math.sin(t * 6 + i) * 0.12; x.beginPath(); x.moveTo(Math.cos(a0 - 0.25) * 0.7, Math.sin(a0 - 0.25) * 0.7); x.lineTo(Math.cos(a0 + o) * 1.75, Math.sin(a0 + o) * 1.55); x.lineTo(Math.cos(a0 + 0.25) * 0.7, Math.sin(a0 + 0.25) * 0.7); x.fill(); } // criniera
  x.strokeStyle = '#ffe9b0'; x.lineWidth = 0.2; for (const o of [0, 0.28]) { x.beginPath(); x.moveTo(-0.1 - o, -0.7); x.quadraticCurveTo(-0.5 - o, -1.5, -1.25 - o, -1.75); x.moveTo(-0.62 - o, -1.38); x.lineTo(-0.55 - o, -1.95); x.stroke(); }
  const apre = 0.12 + 0.1 * Math.sin(t * 5); x.fillStyle = '#b81a18'; x.beginPath(); x.moveTo(-0.3, 0.45); x.quadraticCurveTo(0.7, 0.55 + apre * 2, 1.5, 0.42 + apre * 2.2); x.lineTo(1.2, 0.2); x.lineTo(0, 0); x.fill(); x.fillStyle = '#5a0a0c'; x.beginPath(); x.moveTo(0.35, 0.22); x.lineTo(1.5, 0.12); x.lineTo(1.4, 0.36 + apre * 2); x.closePath(); x.fill();
  x.fillStyle = '#e7322a'; x.beginPath(); x.moveTo(-0.85, 0.35); x.quadraticCurveTo(-1, -0.7, -0.1, -0.85); x.quadraticCurveTo(0.45, -0.85, 0.75, -0.45); x.quadraticCurveTo(1.35, -0.62, 1.72, -0.28); x.quadraticCurveTo(1.85, 0.08, 1.5, 0.2); x.quadraticCurveTo(0.6, 0.35, -0.2, 0.55); x.closePath(); x.fill(); x.fillStyle = '#ffd35c'; x.beginPath(); x.ellipse(1.5, -0.3, 0.24, 0.17, 0.4, 0, 7); x.fill(); x.fillStyle = '#fff'; for (const q of [0.75, 1, 1.25, 1.45]) { x.beginPath(); x.moveTo(q - 0.08, 0.2); x.lineTo(q + 0.08, 0.17); x.lineTo(q, 0.42); x.fill(); }
  x.beginPath(); x.arc(0.3, -0.42, 0.27, 0, 7); x.fill(); x.fillStyle = '#141414'; x.beginPath(); x.arc(0.39, -0.4, 0.13, 0, 7); x.fill(); x.strokeStyle = '#ffd35c'; x.lineWidth = 0.13; x.beginPath(); x.moveTo(0, -0.72); x.quadraticCurveTo(0.35, -0.95, 0.68, -0.62); x.stroke();
  x.lineWidth = 0.09; x.strokeStyle = '#ffe28a'; for (const s of [0, 1]) { const o = Math.sin(t * 3.4 + s * 2) * 0.5; x.beginPath(); x.moveTo(1.55, -0.12); x.bezierCurveTo(2.2, -0.5 + s * 0.9, 1.9 + o * 0.5, -1.2 + s * 2.2, 0.9 + o, -1.5 + s * 3); x.stroke(); } x.restore();
}
// ---------- Il giro ----------
function giro(ora) {
  raf = 0; const attiva = festeAccese() && (stato.fuochi.length || stato.drago || stato.altre.length || razzi.length || grande) && !document.hidden; if (!attiva && !prova) { pulisci(); return; } raf = requestAnimationFrame(giro);
  if (prova && performance.now() - prova.t0 > prova.dura) fineProva(); if (prova && prova.tipo === 'capodanno') calcola();
  const W = innerWidth, H = innerHeight, d = Math.min(2, devicePixelRatio || 1); if (tela.width !== Math.round(W * d) || tela.height !== Math.round(H * d)) { tela.width = Math.round(W * d); tela.height = Math.round(H * d); } x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, W, H); if (document.body.classList.contains('con-tutto') && !grande) return;
  const inPaese = !$('testa-paese').hidden; if (!inPaese && !(grande && performance.now() < grande.a)) {
    if (stato.fuochi.length && ora > prossimo && razzi.length < 30) { const v = stato.fuochi.filter((q) => { const p = punto(q.lon, q.lat); return p[2] && p[0] > -20 && p[0] < W + 20 && p[1] > 0 && p[1] < H + 40; }); if (v.length) { const q = v[Math.floor(Math.random() * v.length)], R = limita(pxGrado(q.lon, q.lat) * 3.4, 25, 58) * (0.75 + Math.random() * 0.5); razzi.push(razzo(q, q.oro ? ORO : COLORI, R)); } prossimo = ora + (stato.fuochi[0].da > 9e5 ? 700 : 150) / Math.min(3, Math.max(1, v.length / 2)) * (0.6 + Math.random() * 0.8); }
    if (stato.altre.length) disegnaAltre(ora); if (stato.drago) drago(ora); razzi.forEach((r) => buio(r, ora)); x.save(); x.globalCompositeOperation = 'lighter'; razzi = razzi.filter((r) => { const p = punto(r.q.lon, r.q.lat); return p[2] ? disegnaRazzo(x, r, p, cielo(r.q.lon, r.q.lat), ora) : ora - r.t0 < 2500; }); x.restore();
  }
  if (grande) festaGrande(ora, W, H);
}
// La mezzanotte di chi guarda: fuochi a tutto schermo
function festaGrande(ora, W, H) {
  const g = grande, t = (ora - g.t0) / 1000; if (ora > g.a) { grande = null; tela.classList.remove('davanti'); return; } if (t < g.dura - 3 && ora > g.pross) { const q = { x: W * (0.12 + Math.random() * 0.76) }; g.l.push(razzo(q, COLORI, Math.min(W, 620) * (0.2 + Math.random() * 0.16), { n: 60, vita: 2, sale: 1 + Math.random() * 0.3 })); g.l[g.l.length - 1].su = H * (0.45 + Math.random() * 0.38); g.pross = ora + 180 + Math.random() * 380; }
  const v = limita(Math.min(t / 0.8, g.dura - t), 0, 1); x.fillStyle = `rgba(2,4,12,${0.62 * v})`; x.fillRect(0, 0, W, H); x.save(); x.globalCompositeOperation = 'lighter'; g.l = g.l.filter((r) => disegnaRazzo(x, r, [r.q.x, H], [0, -1], ora)); x.restore();
  x.save(); x.globalAlpha = v; x.textAlign = 'center'; x.fillStyle = '#fff3cf'; x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 24; const z = 1 + 0.25 * (1 - Math.min(1, t / 0.6)) ** 2; x.translate(W / 2, H * 0.44); x.scale(z, z); const px = Math.min(W * 0.115, 74); x.font = `600 ${px}px ${TIT}`; x.fillText(dico('Buon'), 0, 0); x.font = `700 ${px * 1.9}px ${TIT}`; x.fillText(String(g.anno), 0, px * 1.85); x.restore();
}
export function festeggia(anno, dura = 22) { if (movimentoRidotto()) return; prepara(); tela.classList.add('davanti'); const ora = performance.now(); grande = { anno, t0: ora, a: ora + dura * 1000, dura, l: [], pross: ora }; vai(); }
function pulisci() { razzi = []; if (x) { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, tela.width, tela.height); } }
const vai = () => { if (!raf && !movimentoRidotto()) { prepara(); raf = requestAnimationFrame(giro); } };

function calcola() {
  const ora = adesso(), prima = firmaPillola(), cin = prova ? (prova.tipo === 'drago' ? { anno: 2027 } : null) : capodannoCinese(ora), l = prova && prova.tipo === 'drago' ? [] : aMezzanotte(ora, prova ? 1.4 * ORA : ORA); l.sort((a, b) => a.da - b.da);
  stato = { fuochi: cin ? CINA.map(([n, lon, lat]) => ({ n, lon, lat, da: 1e6, oro: true })) : l, drago: cin, altre: prova ? (prova.festa ? prova.festa.posti.length ? prova.festa.posti.map(([n, lon, lat]) => ({ n, lon, lat, f: prova.festa })) : [{ n: 'Roma', lon: 12.5, lat: 41.9, f: prova.festa }] : []) : l.length ? [] : festeDi(ora) }; if (prova && prova.festa) { stato.fuochi = []; stato.drago = null; }
  if (prova && prova.tipo === 'capodanno' && l.length) { const g = sulGlobo(), q = l[0], lon = l.filter((z) => z.da === q.da).reduce((s, z, i, m) => s + z.lon / m.length, 0); if (Math.abs(((lon - (prova.lon ?? 999) + 540) % 360) - 180) > 12) { prova.lon = lon; if (g) g.vai({ lon, lat: 18, k: 0 }, 1100); else { const v = mappa.vedutaPer(mondoS.limiti, { aria: 1 }), k = v.k * 2.4, c = mondoS.proj.p(limita(lon, -125, 140), 16); mappa.vai({ k, x: mappa.W / 2 - c[0] * k, y: mappa.H / 2 - c[1] * k }, 1100); } } }
  if (firmaPillola() !== prima) avvisa('feste');
}
const firmaPillola = () => (stato.drago ? 'd' : '') + stato.altre.map((q) => q.f.id + q.n).join() + stato.fuochi.map((q) => q.n).join();
// ---------- Quello che si legge ----------
export function pillolaFeste() {
  if (!festeAccese() && !prova) return null; const v = manca && h('button.pillola.calda', { type: 'button', onclick: tuttoIlMondo }, icona('scintille', 18), h('span#al-nuovo', testoManca())); if (v) return v;
  if (stato.drago) return h('button.pillola.rossa', { type: 'button', onclick: () => vaiPunto(104, 34, 3.2) }, icona('scintille', 18), tx`Capodanno cinese: anno ${dico(SEGNI[(((stato.drago.anno - 4) % 12) + 12) % 12])}`);
  const l = stato.fuochi; if (!l.length && stato.altre.length) { const q = stato.altre[0]; return h('button.pillola.calda', { type: 'button', onclick: () => { vaiPunto(q.lon, q.lat, 3); avviso(dico(q.f.d), { ms: 6000 }); } }, icona('scintille', 18), q.f.id === 'slitta' ? tx`La slitta è su ${dico(q.n)}` : tx`Oggi è ${dico(q.f.n)}`); } if (!l.length) return null; return h('button.pillola.calda', { type: 'button', onclick: () => vaiPunto(l[0].lon, l[0].lat, 3) }, icona('scintille', 18), tx`Ora è Capodanno: ${l.slice(0, 2).map((q) => dico(q.n)).join(', ')}`);
}
function testoManca() { const s = Math.max(0, Math.ceil((manca.a - Date.now()) / 1000)), d = (n) => String(n).padStart(2, '0'); return tx`${Math.floor(s / 60)}:${d(s % 60)} al ${manca.anno}`; }
// Ogni 20 secondi si guarda che ora è nel mondo; nell'ultima ora dell'anno, ogni secondo
let orologio = 0;
function guarda() {
  clearTimeout(orologio); if (!festeAccese()) { stato = { fuochi: [], drago: null, altre: [] }; manca = null; pulisci(); avvisa('feste'); return; } if (!prova) calcola(); if (stato.fuochi.length || stato.drago || stato.altre.length) vai();
  const d = new Date(), a = d.getFullYear() + 1, z = new Date(a, 0, 1).getTime(), resta = z - Date.now(), c = resta > 0 && resta <= ORA; if (c && !manca) { manca = { a: z, anno: a }; avvisa('feste'); } const e = $('al-nuovo'); if (manca && e) e.textContent = testoManca();
  if (manca && Date.now() >= manca.a) { const n = manca.anno; manca = null; avvisa('feste'); if (Date.now() - new Date(n, 0, 1).getTime() < 18e4 && leggiLS('gev.brindisi', 0) !== n) { scriviLS('gev.brindisi', n); festeggia(n, 40); } }
  orologio = setTimeout(guarda, manca ? 1000 - (Date.now() % 1000) + 5 : Math.min(20000, Math.max(1000, resta - ORA > 0 ? resta - ORA : 20000)));
}
export function avviaFeste() { guarda(); document.addEventListener('visibilitychange', () => { if (!document.hidden) guarda(); }); }
// Vederle in anticipo: tutto il giro delle mezzanotti in mezzo minuto, o il drago per un po'
export const elencoFeste = () => FESTE.filter((f) => f.id !== 'cinese').map((f) => [f.id, f.n]);
export function provaFesta(tipo) {
  const altra = FESTE.find((f) => f.id === tipo); if (altra) { prepara(); razzi = []; grande = null; tela.classList.remove('davanti'); prova = { tipo, festa: altra, t0: performance.now(), dura: 14000, a: 0, b: 0 }; const q = altra.posti[0] || ['Roma', 12.5, 41.9]; vaiPunto(q[1], q[2], 2.6); calcola(); vai(); return; }
  prepara(); razzi = []; prossimo = 0; grande = null; tela.classList.remove('davanti'); const a = new Date().getFullYear() + (new Date().getMonth() > 5 ? 1 : 0), z = Date.UTC(a, 0, 1); prova = tipo === 'drago' ? { tipo, t0: performance.now(), dura: 20000, a: 0, b: 0 } : { tipo, anno: a, t0: performance.now(), dura: 34000, a: z - 14 * ORA, b: z + 11.6 * ORA };
  if (tipo === 'drago') vaiPunto(104, 33, 2.6); else tuttoIlMondo(); calcola(); vai();
}
function fineProva() { const p = prova; prova = null; stato = { fuochi: [], drago: null, altre: [] }; razzi = []; if (p.tipo === 'capodanno') festeggia(p.anno, 10); guarda(); avvisa('feste'); }
