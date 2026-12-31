// Quello che il telefono e Google sanno di ogni giorno finisce nel viaggio di quel giorno, da solo. Si aggiunge e basta: le tratte corrette a mano restano, quelle tolte non tornano.
import { leggiLS, scriviLS, oggi } from './base.js';
import { dati, cambia, dateViaggio, viaggioVero, nelViaggio } from './dati.js';
import { percorsoDi, tratteDelGiorno, tuttiVoli } from './percorsi.js';
import { codifica, decodifica, lunghezza, raddrizza, snellisci, MAX_TRATTE } from './mosse.js';
import { distanzaKm } from './geo.js';
import { aeroporti, vicinoA } from './spostamenti.js';

const G = 864e5, LS = 'gev.aggiunte', GIORNI = 60, VICINO = 15; // gev.aggiunte: { viaggio: { giorno: { f: chi lo racconta, t: [[minuto di partenza, km] di ogni tratta già messa] } } }
const piu = (g, n) => new Date(Date.parse(g + 'T12:00:00Z') + n * G).toISOString().slice(0, 10), casa = () => dati.zona && [dati.zona.lon, dati.zona.lat];
const lontana = (q) => { const c = casa(); return !c || [q.punti[0], q.punti[q.punti.length - 1]].some((p) => distanzaKm(c, p) >= VICINO); }, attaccate = (l) => new Set(l.filter((q, i) => !lontana(q) && [l[i - 1], l[i + 1]].some((z) => z && lontana(z) && Math.max(z.o - q.o - q.min, q.o - z.o - z.min) < 60)));
let noti = new Map(); // giorno → 'g' raccontato da Google, 'd' dal telefono
export const giornoNoto = (g) => noti.get(g) || '';
export async function guardaGiorni() { const m = new Map(); for (let i = 0, g = oggi(); i < GIORNI; i++, g = piu(g, -1)) { const p = await percorsoDi(g).catch(() => null); if (p && (p.s.length || (p.w || []).length)) m.set(g, p.d ? 'd' : 'g'); } noti = m; }
function tratta(q, g, mezzo, attaccata = false) { // attaccata: il primo o l'ultimo pezzo, fra casa e la stazione, fa parte del viaggio
  const c = casa(), a = q.punti[0], b = q.punti[q.punti.length - 1]; if (q.km < 0.8 || (!attaccata && c && distanzaKm(c, a) < VICINO && distanzaKm(c, b) < VICINO)) return null;
  const vera = q.m === 'aereo' && q.punti.length > 4 && !!(q.w && q.w.vera), pt = vera ? snellisci(q.punti, 0.02) : q.m === 'aereo' ? [a, b] : snellisci(q.punti.filter((p) => !c || distanzaKm(c, p) > 1.5), 0.0004); return { m: q.m === 'altro' && mezzo ? mezzo : q.m, g, o: Math.round(q.o), km: Math.round(q.km * 10) / 10, min: Math.round(q.min), ...(pt.length > 1 ? { p: codifica(pt) } : {}), ...(vera ? { vera: 1 } : {}) };
}
// Le tratte salvate prima della 2.15 con la partenza o l'arrivo nella città sbagliata
export async function raddrizzaViaggi() {
  const aer = await aeroporti();
  // le sue stazioni: dove i treni finiscono almeno tre volte e da dove poi prende l'auto almeno due
  const capi = { treno: [], auto: [] }; dati.viaggi.forEach((v) => (v.mosse || []).forEach((q) => { if (!q.p || !capi[q.m] || (q.m === 'treno' && q.km < 40)) return; const p = decodifica(q.p); capi[q.m].push(p[0], p[p.length - 1]); }));
  const vicini = (l, p, km) => l.filter((x) => distanzaKm(x, p) < km).length, stazioni = []; capi.treno.forEach((p) => { if (!stazioni.some((x) => distanzaKm(x, p) < 3) && vicini(capi.treno, p, 2.5) >= 3 && vicini(capi.auto, p, 3) >= 2) stazioni.push(p); });
  const scendi = (p) => { const fine = p[p.length - 1]; if (p.length < 5) return -1; const qui = vicini(capi.treno, fine, 3); for (const z of stazioni) { if (vicini(capi.treno, z, 2.5) < qui * 3) continue; const d = distanzaKm(z, fine); if (d < 8 || d > 60 || distanzaKm(z, p[0]) < 40) continue; let i = -1, m = 2; p.forEach((x, k) => { const y = distanzaKm(x, z); if (y < m) { m = y; i = k; } }); if (i > 0 && i < p.length - 2) return i; } return -1; };
  const ops = []; dati.viaggi.forEach((v) => {
    const con = (v.mosse || []).filter((q) => q.p); if (!con.length) return; const l = raddrizza(con.map((q) => ({ q, m: q.m, km: q.km, punti: decodifica(q.p) }))), m = new Map(l.filter((z) => z.storta).map((z) => [z.q, { ...z.q, km: z.km, p: codifica(z.punti) }]));
    // un volo che «atterra» in città o a casa: si porta all'aeroporto usato dall'altro volo del viaggio
    const voli = con.filter((q) => q.m === 'aereo').map((q) => ({ q, p: decodifica(q.p) })), porti = voli.flatMap(({ q, p }) => [[q, p[0]], [q, p[p.length - 1]]]), terra = new Map(), pezzi = new Map();
    voli.forEach(({ q, p }) => { let km = 0; const sposta = (c) => { if (vicinoA(aer, c, 3.2)) return c; const z = porti.find(([w, x]) => w !== q && vicinoA(aer, x, 3.2) && distanzaKm(x, c) < 100); if (!z) return c; km += distanzaKm(z[1], c) * 1.25; return z[1]; }, a = sposta(p[0]), b = sposta(p[p.length - 1]); if (!km || distanzaKm(a, b) < 150) return; m.set(q, { ...q, km: Math.round(distanzaKm(a, b) * 10) / 10, p: codifica([a, b]) }); terra.set(q, { m: 'altro', g: q.g, km: Math.round(km * 10) / 10, min: Math.round((km / 55) * 60) }); });
    // il treno che «arriva» fino a casa: Google ci attacca anche il pezzo in auto dalla stazione
    con.forEach((q) => { if (q.m !== 'treno' || q.c) return; const x = m.get(q) || q, p = decodifica(x.p); for (const giu of [true, false]) { const l = giu ? p : p.slice().reverse(), i = scendi(l); if (i < 0) continue; const a = giu ? l.slice(0, i + 1) : l.slice(0, i + 1).reverse(), b = giu ? l.slice(i) : l.slice(i).reverse(), kb = Math.round(lunghezza(b) * 10) / 10, kt = Math.max(1, Math.round((x.km - kb) * 10) / 10), mb = Math.min(Math.round((kb / 50) * 60), Math.round(x.min / 2)), T = { ...x, km: kt, min: x.min - mb, p: codifica(a) }, A = { m: 'auto', g: x.g, km: kb, min: mb, p: codifica(b) }; pezzi.set(q, giu ? [T, A] : [A, T]); m.set(q, T); break; } });
    if (m.size) ops.push({ t: 'viaggio', v: { ...v, mosse: v.mosse.flatMap((q) => (pezzi.has(q) ? pezzi.get(q) : terra.has(q) ? [m.get(q), terra.get(q)] : [m.get(q) || q])) } }); });
  if (ops.length) cambia({ t: 'insieme', ops }); return ops.length;
}
// Andato in aereo e il ritorno non si vede: { p tracciato, km, g } del volo che manca, da far confermare
export async function ritornoMancante(v) {
  const d = dateViaggio(v), z = casa(), l = v.mosse || [], voli = l.filter((q) => q.m === 'aereo' && q.p).map((q) => { const p = decodifica(q.p); return { q, a: p[0], b: p[p.length - 1] }; }); if (!voli.length || !z || v.gd || !d.al || d.al >= oggi() || dati.fatti.includes(`rit|${v.id}`.slice(0, 30))) return null;
  const casaQui = (p) => distanzaKm(z, p) < 150, va = voli.filter((x) => casaQui(x.a) && !casaQui(x.b)), torna = voli.filter((x) => !casaQui(x.a) && casaQui(x.b)); if (!va.length || torna.length) return null;
  const con = l.filter((q) => q.p).map((q) => decodifica(q.p)), fine = con[con.length - 1], qui = fine[fine.length - 1]; if (distanzaKm(z, qui) < 200) return null; // è tornato per terra e la strada c'è
  const aer = await aeroporti(), u = va[0], lontano = voli[voli.length - 1].b, da = distanzaKm(lontano, qui) < 120 ? lontano : (() => { const w = vicinoA(aer, qui, 90); return w ? [w[2], w[3]] : lontano; })(); return { p: codifica([da, u.a]), km: Math.round(distanzaKm(da, u.a) * 10) / 10, g: d.al, da: vicinoA(aer, da, 5), a: vicinoA(aer, u.a, 5) };
}
export function mettiRitorno(v, r) { const ops = [{ t: 'fatto', cosa: `rit|${v.id}`.slice(0, 30) }]; if (r) ops.push({ t: 'viaggio', v: { ...v, mosse: [...v.mosse, { m: 'aereo', g: r.g, km: r.km, min: Math.round((r.km / 750) * 60 + 20), p: r.p, c: 1 }] } }); cambia({ t: 'insieme', ops }); }
const fonteDi = (p) => (p.u ? `u${p.u}` : (p.d ? 'd' : `g${p.t ?? ''}`) + (p.r ? `.${p.r}` : '') + (p.w ? `w${p.w.length}` : ''));
// La persona ha corretto la giornata: il viaggio la prende così com'è
const sueDel = (v, g, p) => tratteDelGiorno(p).filter((q) => q.punti.length > 1 && nelViaggio(v, g, q.o, q.min)); // quello che si fa prima di partire o dopo il ritorno non è del viaggio
export function riscritte(v, g, p) { const l = sueDel(v, g, p), vicine = attaccate(l); return l.map((q) => tratta(q, g, '', vicine.has(q))).filter(Boolean); }
// Segna che quel giorno è già dentro il viaggio, così non si aggiunge una seconda volta
export function segnaMesse(id, g, p, v) { const tutte = leggiLS(LS, {}) || {}; (tutte[id] = tutte[id] || {})[g] = { f: fonteDi(p), t: sueDel(v, g, p).map((q) => [Math.round(q.o), Math.round(q.km * 10) / 10]) }; scriviLS(LS, tutte); }
export function riscriviGiorno(v, g, p) {
  const nuove = riscritte(v, g, p).map((q) => ({ ...q, c: 1 })), altre = (v.mosse || []).filter((q) => q.g !== g); segnaMesse(v.id, g, p, v);
  cambia({ t: 'viaggio', v: { ...v, mosse: [...altre, ...nuove].sort((x, y) => String(x.g).localeCompare(String(y.g))).slice(0, MAX_TRATTE), mano: true } });
}
// Un volo va fra chi arriva all'aeroporto e chi ne riparte. Molte tratte di un viaggio non hanno l'ora: il posto giusto lo dice la strada, cioè dove finisce quella prima e dove comincia quella dopo
const capiDi = (q) => { if (!q || !q.p) return null; const p = decodifica(q.p); return p.length ? [p[0], p[p.length - 1]] : null; };
function quantoStona(l, i, z) { // l senza il volo z, messo prima della tratta i: chilometri che non tornano
  const c = capiDi(z); if (!c) return 0; let a = i - 1, b = i; while (a >= 0 && !l[a].p) a--; while (b < l.length && !l[b].p) b++; const u = capiDi(l[a]), d = capiDi(l[b]);
  const ore = l.reduce((s, q, k) => (q.g === z.g && q.o != null && z.o != null && (k < i ? q.o > z.o + 5 : q.o < z.o - 5) ? s + 400 : s), 0); return (u ? distanzaKm(u[1], c[0]) : 60) + (d ? distanzaKm(c[1], d[0]) : 60) + ore;
}
function alSuoPosto(mosse, z) {
  const l = mosse.slice().sort((x, y) => String(x.g).localeCompare(String(y.g))); let da = l.findIndex((q) => String(q.g) >= z.g), a = l.length; if (da < 0) da = l.length; for (let i = da; i < l.length; i++) if (String(l[i].g) > z.g) { a = i; break; }
  let m = a, meno = Infinity; for (let i = da; i <= a; i++) { const k = quantoStona(l, i, z); if (k < meno - 0.5) { meno = k; m = i; } } l.splice(m, 0, z); return l;
}
// I voli dei viaggi che stanno fuori posto, o che hanno ancora la linea dritta mentre la rotta vera si sa: si sistemano a ogni apertura
export async function rimettiVoli() {
  const voli = await tuttiVoli().catch(() => []), ops = []; for (const v of dati.viaggi) {
    let l = v.mosse || [], cambiato = false; if (!l.some((q) => q.m === 'aereo' && q.p)) continue;
    l = l.map((q) => { if (q.m !== 'aereo' || !q.p || q.vera) return q; const c = capiDi(q), w = voli.find((x) => x.vera && Math.abs(Date.parse(x.g) - Date.parse(q.g)) <= 864e5 && distanzaKm(x.da.p, c[0]) < 90 && distanzaKm(x.a.p, c[1]) < 90), p = w && decodifica(w.p); if (!p || p.length < 5) return q; cambiato = true; return { ...q, g: w.g, o: Math.round(w.o), km: Math.round(w.km * 10) / 10, min: Math.round(w.min), p: codifica(snellisci(p, 0.02)), vera: 1 }; });
    for (const z of l.filter((q) => q.m === 'aereo' && q.p)) { const i = l.indexOf(z), senza = l.filter((q) => q !== z), n = alSuoPosto(senza, z); if (n.indexOf(z) !== i && quantoStona(senza, i, z) > quantoStona(senza, n.indexOf(z), z) + 60) { l = n; cambiato = true; } }
    if (cambiato) ops.push({ t: 'viaggio', v: { ...v, mosse: l } });
  } if (ops.length) cambia(ops.length === 1 ? ops[0] : { t: 'insieme', ops }); return ops.length;
}
// Cambia una tratta sola di un giorno (un volo messo o corretto): via dal viaggio quelle che non ci sono più, dentro quelle nuove. Il resto, anche messo a mano, non si tocca
export function aggiornaGiorno(v, g, prima, dopo) {
  const stessa = (a, b) => a.m === b.m && Math.abs(a.o - b.o) <= 1 && Math.abs(a.km - b.km) < 0.06, via = prima.filter((a) => !dopo.some((b) => stessa(a, b))), nuove = dopo.filter((b) => !prima.some((a) => stessa(a, b)) && b.punti.length > 1 && nelViaggio(v, g, b.o, b.min)); if (!via.length && !nuove.length) return false;
  let mosse = (v.mosse || []).slice(); via.forEach((a) => { const i = mosse.findIndex((q) => q.g === g && Math.abs(q.km - a.km) <= Math.max(0.3, a.km * 0.02)); if (i >= 0) mosse.splice(i, 1); });
  nuove.forEach((b) => { if (b.m === 'aereo') mosse = mosse.filter((q) => { if (q.m !== 'aereo' || !q.p || Math.abs(Date.parse(q.g || g) - Date.parse(g)) > 864e5) return true; const p = decodifica(q.p); return distanzaKm(p[0], b.punti[0]) > 90 || distanzaKm(p[p.length - 1], b.punti[b.punti.length - 1]) > 90; }); const z = tratta(b, g, ''); if (z) mosse = alSuoPosto(mosse, { ...z, c: 1 }); }); // lo stesso volo c'era già, visto da Google o messo a mano
  percorsoDi(g).then((p) => { if (p) segnaMesse(v.id, g, p, v); }).catch(() => {}); cambia({ t: 'viaggio', v: { ...v, mosse: mosse.sort((x, y) => String(x.g).localeCompare(String(y.g))).slice(0, MAX_TRATTE) } }); return true;
}
// Un volo in un viaggio che quel giorno non copre: entra lo stesso, perché l'ha detto la persona. Se il viaggio ha date sue si allungano, fino a dieci giorni
export function mettiVolo(v, w) {
  const z = tratta({ m: 'aereo', o: w.o, km: w.km, min: w.min, punti: decodifica(w.p), w }, w.g, ''); if (!z) return; const c = capiDi(z), senza = (v.mosse || []).filter((q) => { if (q.m !== 'aereo' || !q.p || Math.abs(Date.parse(q.g || w.g) - Date.parse(w.g)) > G) return true; const p = capiDi(q); return distanzaKm(p[0], c[0]) > 90 || distanzaKm(p[1], c[1]) > 90; }), n = { ...v, mosse: alSuoPosto(senza, { ...z, c: 1 }).slice(0, MAX_TRATTE) };
  if (v.dal && w.g < v.dal && Date.parse(v.dal) - Date.parse(w.g) <= 10 * G) n.dal = w.g; const fine = v.al || v.dal; if (fine && w.g > fine && Date.parse(w.g) - Date.parse(fine) <= 10 * G) n.al = w.g; cambia({ t: 'viaggio', v: n });
}
export async function colmaViaggi() {
  const tutte = leggiLS(LS, {}) || {}, corso = leggiLS('gev.corso', null), dalGiorno = piu(oggi(), -GIORNI), ora = new Date().getHours() * 60 + new Date().getMinutes(), ops = []; let daSalvare = false;
  for (const v of dati.viaggi) {
    const d = dateViaggio(v); if (!d.dal || !viaggioVero(v) || !((v.mosse || []).length || v.gd) || (d.al || d.dal) < dalGiorno) continue;
    const segni = tutte[v.id] || (tutte[v.id] = {}), mezzo = corso && corso.id === v.id ? corso.mezzo : ''; let mosse = (v.mosse || []).slice(), cambiato = false, segnato = false;
    for (let g = d.dal < dalGiorno ? dalGiorno : d.dal; g <= (d.al || d.dal) && g <= oggi(); g = piu(g, 1)) {
      const p = await percorsoDi(g).catch(() => null); if (!p || !(p.s.length || (p.w || []).length)) continue; const fonte = fonteDi(p), era = segni[g], sue = mosse.filter((q) => q.g === g), resto = sue.slice();
      if (!era && sue.length && (g !== oggi() || sue.some((q) => q.c))) continue; // quel giorno lo racconta già qualcun altro
      const tolte = []; if (era) era.t.forEach(([o, km]) => { const i = resto.findIndex((q) => !q.c && Math.abs(q.km - km) < 0.05); if (i < 0) tolte.push(o); else resto.splice(i, 1); }); // delle nostre, quelle che la persona ha tolto o corretto
      const cambia1 = !era || era.f !== fonte, tutte1 = sueDel(v, g, p);
      if (era && cambia1 && resto.some((q) => !q.c)) { segni[g] = { f: fonte, t: tutte1.map((q) => [Math.round(q.o), -1]) }; segnato = true; continue; } // il giorno è stato riscritto dal file: va bene così
      const messe = cambia1 ? [] : era.t.slice(), nuove = [], vicine = attaccate(tutte1);
      for (const q of tutte1) { if (messe.some(([o]) => Math.abs(o - q.o) <= 12) || (cambia1 && tolte.some((o) => Math.abs(o - q.o) <= 40)) || (g === oggi() && p.d && ora - (q.o + q.min) < 20)) continue; const z = tratta(q, g, mezzo, vicine.has(q)); if (z) { nuove.push(z); messe.push([Math.round(q.o), z.km]); } } // quella ancora in corso si mette quando è finita
      if (!nuove.length) continue; if (cambia1) { const via = new Set(sue.filter((q) => !q.c)); mosse = mosse.filter((q) => !via.has(q)); } segni[g] = { f: fonte, t: messe }; cambiato = true;
      if (mosse.length + nuove.length > MAX_TRATTE - 6) { const per = new Map(); nuove.forEach((q) => { const z = per.get(q.m); if (z) { z.km = Math.round((z.km + q.km) * 10) / 10; z.min += q.min; } else per.set(q.m, { m: q.m, g, km: q.km, min: q.min }); }); mosse.push(...per.values()); } else mosse.push(...nuove);
    }
    if (cambiato || segnato) daSalvare = true; if (cambiato) ops.push({ t: 'viaggio', v: { ...v, mosse: mosse.sort((x, y) => String(x.g).localeCompare(String(y.g))) } });
  }
  if (ops.length) cambia(ops.length === 1 ? ops[0] : { t: 'insieme', ops });
  if (daSalvare) scriviLS(LS, Object.fromEntries(Object.entries(tutte).filter(([id, q]) => Object.keys(q).length && dati.viaggi.some((v) => v.id === id)))); return ops.length;
}
