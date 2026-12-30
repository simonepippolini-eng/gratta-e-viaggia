// Dai punti con l'ora si capisce cosa succedeva: quando si camminava, quando si era su un mezzo, dove si è cambiato treno. E quali punti sono falsi.
import { distanzaKm } from './geo.js';

const ORA = 36e5, MIN = 6e4;
// ---------- I falsi contatti ----------
// Ogni tanto il telefono aggancia una cella o una rete vecchia e per un attimo «salta» altrove, anche a cento chilometri. Si tiene la fila di punti più lunga che si può percorrere davvero:
// un salto impossibile costa, e un punto falso ne vuole due, uno per andare e uno per tornare.
export function senzaSalti(P) {
  const n = P.length; if (n < 3) return P; const s = new Float64Array(n), da = new Int32Array(n).fill(-1); let fine = 0;
  const costo = (a, b) => { const km = distanzaKm(a.p, b.p); if (km < 1) return 0; const v = (km - 1) / Math.max((b.t - a.t) / ORA, 1 / 720); return v <= 330 ? 0 : v <= 1000 ? 4 : 14; };
  for (let j = 0; j < n; j++) { s[j] = 1; for (let i = j - 1; i >= 0 && i >= j - 60; i--) { const v = s[i] + 1 - costo(P[i], P[j]); if (v > s[j]) { s[j] = v; da[j] = i; } } if (s[j] >= s[fine]) fine = j; }
  const o = []; for (let k = fine; k >= 0; k = da[k]) o.push(P[k]); o.reverse();
  // Con un punto ogni venti minuti la velocità non basta: un punto solo, lontano, in mezzo a una sosta nello stesso posto non è un viaggio finché un secondo punto non lo conferma
  // Le celle possono alternarsi più volte di fila (casa, lontano, casa, lontano): basta che attorno, prima e dopo, ci siano altri punti nello stesso posto
  const fermo = (a, b, km) => distanzaKm(a.p, b.p) < Math.max(0.35, Math.min(1.2, km * 0.2)), attorno = (i, passo, km) => { let n = 0; for (let k = 1; k <= 6; k++) { const z = o[i + passo * k]; if (!z || Math.abs(z.t - o[i].t) > 12 * ORA) break; if (fermo(o[i], z, km)) n++; } return n; };
  return o.filter((q, i) => { const a = o[i - 1], b = o[i + 1]; if (!a || !b || b.t - a.t >= 75 * MIN) return true; const km = distanzaKm(a.p, q.p); return !(km > 1.5 && fermo(a, b, km) && attorno(i - 1, -1, km) && attorno(i + 1, 1, km)); });
}
// ---------- A piedi o su un mezzo ----------
const strada = (P, a, b) => { let k = 0; for (let i = a + 1; i <= b; i++) k += distanzaKm(P[i - 1].p, P[i].p); return k; };
// P: [{ t, p }]. Torna i pezzi [{ m: 'piedi' | 'sosta' | 'mezzo', a, b }] con gli indici dei punti; i pezzi si toccano
export function pezzi(P) {
  const n = P.length; if (n < 4) return [{ m: 'mezzo', a: 0, b: n - 1 }]; const c = [0]; for (let i = 1; i < n; i++) c.push(c[i - 1] + distanzaKm(P[i - 1].p, P[i].p));
  // la velocità di ogni passo si guarda su almeno sei minuti: i punti di Google sono al minuto, uno da solo inganna
  const piano = []; for (let i = 1; i < n; i++) { let a = i - 1, b = i; while (P[b].t - P[a].t < 6 * MIN && (a > 0 || b < n - 1)) { const sx = a > 0 ? P[a].t - P[a - 1].t : Infinity, dx = b < n - 1 ? P[b + 1].t - P[b].t : Infinity; if (sx <= dx) a--; else b++; } piano[i] = (c[b] - c[a]) / Math.max((P[b].t - P[a].t) / ORA, 1 / 60) < 7.2 && (c[i] - c[i - 1]) / Math.max((P[i].t - P[i - 1].t) / ORA, 1 / 60) < 14; }
  let l = []; for (let i = 1; i < n; i++) { const u = l[l.length - 1], m = piano[i] ? 'piedi' : 'mezzo'; if (u && u.m === m) u.b = i; else l.push({ m, a: i - 1, b: i }); }
  const unisci = () => { l = l.reduce((o, q) => { const u = o[o.length - 1]; if (u && u.m === q.m) u.b = q.b; else o.push({ ...q }); return o; }, []); }, dura = (q) => (P[q.b].t - P[q.a].t) / MIN;
  l.forEach((q) => { if (q.m === 'mezzo' && (c[q.b] - c[q.a] < 1.2 || dura(q) < 2)) q.m = 'piedi'; }); unisci(); // due passi svelti non sono un'auto
  l.forEach((q, i) => {
    if (q.m !== 'piedi') return; const km = c[q.b] - c[q.a], min = dura(q), dentro = i > 0 && i < l.length - 1; let largo = 0; for (let k = q.a; k <= q.b; k++) largo = Math.max(largo, distanzaKm(P[q.a].p, P[k].p));
    if (largo < 0.3 || km / (min / 60) < 0.6) { q.m = min >= 15 ? 'sosta' : 'mezzo'; return; }
    const dritto = distanzaKm(P[q.a].p, P[q.b].p) / Math.max(km, 0.01) > 0.75; if (min < 15 || (dentro && min < 45 && dritto)) q.m = 'mezzo'; // una coda sulla strada, non una passeggiata
  }); unisci(); return l;
}
// ---------- Le stazioni ----------
// Un elenco di fermate diviso in caselle di un decimo di grado. Il file si scarica una volta sola, quando serve
function fermate(file) {
  let griglia = null, lista = null;
  const carica = () => { if (!lista) lista = fetch(file).then((r) => (r.ok ? r.json() : Promise.reject(new Error('stazioni')))).then((d) => { const g = new Map(), nomi = d.n.split('\n'); let la = 0, lo = 0; nomi.forEach((n, i) => { la += d.la[i]; lo += d.lo[i]; const s = { n, p: [lo / 1e3, la / 1e3] }, k = `${Math.floor(la / 100)}|${Math.floor(lo / 100)}`; if (!g.has(k)) g.set(k, []); g.get(k).push(s); }); griglia = g; }).catch(() => { lista = null; }); return lista; };
  const cerca = (p, km = 0.5) => { if (!griglia) return null; const la = Math.floor(p[1] * 10), lo = Math.floor(p[0] * 10); let m = km, o = null; for (let a = la - 1; a <= la + 1; a++) for (let b = lo - 1; b <= lo + 1; b++) for (const s of griglia.get(`${a}|${b}`) || []) { const d = distanzaKm(s.p, p); if (d < m) { m = d; o = s; } } return o; };
  return [carica, cerca];
}
export const [caricaStazioni, stazione] = fermate('dati/stazioni.json');
export const [caricaMetro, fermataMetro] = fermate('dati/metro.json'); // le fermate della metropolitana di tutto il mondo, da OpenStreetMap
// Si è entrati in una fermata della metro e usciti da un'altra: poteva essere la metro. { da, a } o null
export function forseMetro(punti, min) {
  const a = fermataMetro(punti[0], 0.28), b = fermataMetro(punti[punti.length - 1], 0.28); if (!a || !b || a.n === b.n) return null; const km = distanzaKm(a.p, b.p), v = km / Math.max(min / 60, 1 / 60); return km >= 0.5 && km <= 45 && v > 7 && v < 75 ? { da: a, a: b } : null;
}
// Era la metro davvero? Sottoterra il GPS sparisce e ricompare alle fermate; in auto i punti ci sono per tutta la strada
export function inMetro(P) {
  const n = P.length, tot = P[n - 1].t - P[0].t; if (n < 2 || !(tot > 0) || !forseMetro(P.map((q) => q.p), tot / MIN)) return false; let buio = 0; for (let i = 1; i < n; i++) if (P[i].t - P[i - 1].t >= 100e3 && distanzaKm(P[i - 1].p, P[i].p) > 0.35) buio += P[i].t - P[i - 1].t;
  if (buio >= tot * 0.5) return true; const viste = P.map((q) => fermataMetro(q.p, 0.16)), nomi = new Set(viste.filter(Boolean).map((s) => s.n)); return nomi.size >= 3 && viste.filter(Boolean).length >= n * 0.8;
}
// Un tratto su un mezzo, visto dal telefono: si taglia dove si è cambiato, cioè nelle soste in stazione, e si capisce se era un treno
export function cambi(P) {
  const n = P.length, tagli = []; for (let i = 0; i < n - 1;) { let j = i; while (j + 1 < n && distanzaKm(P[i].p, P[j + 1].p) < 0.3) j++; const s = P[j].t - P[i].t >= 2.4 * MIN && i > 0 && j < n - 1 && stazione(P[i].p, 0.6); if (s) { tagli.push({ i, j, min: (P[j].t - P[i].t) / MIN }); i = j + 1; } else i++; }
  const l = []; let a = 0; tagli.forEach((t) => { l.push({ a, b: t.i, poi: t }); a = t.j; }); l.push({ a, b: n - 1, poi: null });
  const o = l.map((q) => { const km = strada(P, q.a, q.b), ore = Math.max((P[q.b].t - P[q.a].t) / ORA, 1 / 60); let punta = 0; for (let x = q.a, y = q.a; y <= q.b; y++) { while (P[y].t - P[x].t > 4 * MIN) x++; if (P[y].t - P[x].t >= 2 * MIN) punta = Math.max(punta, distanzaKm(P[x].p, P[y].p) / ((P[y].t - P[x].t) / ORA)); }
    const s0 = stazione(P[q.a].p, 0.6), s1 = stazione(P[q.b].p, 0.6); return { ...q, km, v: km / ore, m: punta > 155 || (s0 && s1 && s0 !== s1 && km >= 4) ? 'treno' : 'auto' }; });
  return o.reduce((r, q) => { const u = r[r.length - 1], veloci = (x) => x.v > 90;
    if (u && u.m === q.m && (q.m === 'auto' || (veloci(u) === veloci(q) && u.poi.min < (veloci(q) ? 12 : 6)))) { u.km += q.km; u.b = q.b; u.poi = q.poi; u.v = u.km / Math.max((P[u.b].t - P[u.a].t) / ORA, 1 / 60); } else r.push({ ...q }); return r; }, []); // il treno che si ferma e riparte è sempre lo stesso
}
// ---------- Una tratta di Google ----------
// Google chiama «auto» anche quattro ore a passeggio, se ci si è arrivati in macchina. pt: [[t, p]] i punti che ha visto in quella tratta
export function dividiTratta(q, pt) {
  if (pt.length < 5) return [q];
  const P = pt.map(([t, p]) => ({ t, p })), x0 = q.m === 'aereo' ? null : andamento(P, q.m), intera = (z) => (x0 ? { ...z, x: x0 } : z); if (!['auto', 'bus', 'treno', 'altro'].includes(q.m) || pt.length < 6) return [intera(q)];
  const s0 = stazione(P[0].p, 0.5), s1 = stazione(P[P.length - 1].p, 0.5); if (q.m !== 'treno' && ((q.km > 25 && sembraTreno(P)) || (q.m === 'altro' && q.km > 8 && s0 && s1 && s0 !== s1))) q = { ...q, era: q.m, m: 'treno' };
  if (q.b - q.a < 25 * MIN) return [intera(q)]; const l = pezzi(P); if (l.length < 2 || !l.some((z) => z.m !== 'mezzo')) return [intera(q)];
  return l.map((z) => { const x = andamento(P.slice(z.a, z.b + 1), z.m === 'mezzo' ? q.m : z.m); return { z, x }; }).map(({ z, x }) => { const u = P.slice(z.a, z.b + 1), km = strada(P, z.a, z.b); return { ...q, m: z.m === 'mezzo' ? q.m : z.m, a: z.a === 0 ? Math.min(q.a, u[0].t) : u[0].t, b: z.b === P.length - 1 ? Math.max(q.b, u[u.length - 1].t) : u[u.length - 1].t, da: u[0].p, al: u[u.length - 1].p, via: u.slice(1, -1).map((x) => x.p), km: Math.round(km * (z.m === 'piedi' ? 1 : 1.03) * 1e3) / 1e3, parte: 1, x }; }).filter((z) => (z.m === 'sosta' || z.km > 0.05) && z.b > z.a);
}

// ---------- Come è andato un pezzo, minuto per minuto ----------
// { v: velocità in km/h a tempi uguali, s: [[quando 0-1000, minuti fermo, dove 0-1000]] }. Pesa poche decine di lettere e resta insieme al percorso.
export function andamento(P, m) {
  const n = P.length, T0 = P[0].t, tot = P[n - 1].t - T0; if (n < 5 || tot < 4 * MIN) return null; const c = [0]; for (let i = 1; i < n; i++) c.push(c[i - 1] + distanzaKm(P[i - 1].p, P[i].p)); const km = c[n - 1]; if (!(km > 0.2)) return null;
  const a = (t) => { let i = 1; while (i < n - 1 && P[i].t < t) i++; const u = (t - P[i - 1].t) / Math.max(1, P[i].t - P[i - 1].t); return c[i - 1] + (c[i] - c[i - 1]) * Math.max(0, Math.min(1, u)); }, k = Math.max(6, Math.min(120, Math.round(tot / MIN / (tot < 60 * MIN ? 1 : 2)), n)), v = []; for (let i = 0; i < k; i++) v.push(Math.round((a(T0 + (tot * (i + 1)) / k) - a(T0 + (tot * i) / k)) / (tot / k / ORA)));
  // fermo, o quasi: almeno cinque minuti sotto i 4 km/h su un mezzo, lontano da partenza e arrivo
  const s = []; if (m !== 'piedi' && m !== 'bici' && m !== 'aereo') for (let i = 0; i < n - 1;) { let j = i; while (j + 1 < n && distanzaKm(P[i].p, P[j + 1].p) < 0.35) j++; const min = (P[j].t - P[i].t) / MIN; if (min >= 5 && c[i] > km * 0.02 && c[j] < km * 0.98) { s.push([Math.round(((P[i].t - T0) / tot) * 1000), Math.round(min), Math.round((c[i] / km) * 1000)]); i = j + 1; } else i++; }
  return { v, ...(s.length ? { s: s.sort((x, y) => y[1] - x[1]).slice(0, 6).sort((x, y) => x[0] - y[0]) } : {}) };
}
// La velocità di punta tenuta per qualche minuto dice se era un treno: in auto non si sta a 170
export function sembraTreno(P) { let x = 0, punta = 0; for (let y = 0; y < P.length; y++) { while (P[y].t - P[x].t > 12 * MIN) x++; if (P[y].t - P[x].t >= 8 * MIN) punta = Math.max(punta, distanzaKm(P[x].p, P[y].p) / ((P[y].t - P[x].t) / ORA)); } return punta > 165; }
