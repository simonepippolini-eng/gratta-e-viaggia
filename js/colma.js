// Quello che il telefono e Google sanno di ogni giorno finisce nel viaggio di quel giorno, da solo. Si aggiunge e basta: le tratte corrette a mano restano, quelle tolte non tornano.
import { leggiLS, scriviLS, oggi } from './base.js';
import { dati, cambia, dateViaggio, viaggioVero } from './dati.js';
import { percorsoDi, tratteDelGiorno } from './percorsi.js';
import { codifica, decodifica, raddrizza, snellisci, MAX_TRATTE } from './mosse.js';
import { distanzaKm } from './geo.js';

const G = 864e5, LS = 'gev.aggiunte', GIORNI = 60, VICINO = 15; // gev.aggiunte: { viaggio: { giorno: { f: chi lo racconta, t: [[minuto di partenza, km] di ogni tratta già messa] } } }
const piu = (g, n) => new Date(Date.parse(g + 'T12:00:00Z') + n * G).toISOString().slice(0, 10), casa = () => dati.zona && [dati.zona.lon, dati.zona.lat];
let noti = new Map(); // giorno → 'g' raccontato da Google, 'd' dal telefono
export const giornoNoto = (g) => noti.get(g) || '';
export async function guardaGiorni() { const m = new Map(); for (let i = 0, g = oggi(); i < GIORNI; i++, g = piu(g, -1)) { const p = await percorsoDi(g).catch(() => null); if (p && p.s.length) m.set(g, p.d ? 'd' : 'g'); } noti = m; }
function tratta(q, g, mezzo) {
  const c = casa(), a = q.punti[0], b = q.punti[q.punti.length - 1]; if (q.km < 0.8 || (c && distanzaKm(c, a) < VICINO && distanzaKm(c, b) < VICINO)) return null;
  const pt = q.m === 'aereo' ? [a, b] : snellisci(q.punti.filter((p) => !c || distanzaKm(c, p) > 1.5), 0.0004); return { m: q.m === 'altro' && mezzo ? mezzo : q.m, g, km: Math.round(q.km * 10) / 10, min: Math.round(q.min), ...(pt.length > 1 ? { p: codifica(pt) } : {}) };
}
// Le tratte salvate prima della 2.15 con la partenza o l'arrivo nella città sbagliata
export function raddrizzaViaggi() {
  const ops = []; dati.viaggi.forEach((v) => {
    const con = (v.mosse || []).filter((q) => q.p); if (!con.length) return; const l = raddrizza(con.map((q) => ({ q, m: q.m, km: q.km, punti: decodifica(q.p) }))), m = new Map(l.filter((z) => z.storta).map((z) => [z.q, { ...z.q, km: z.km, p: codifica(z.punti) }]));
    if (m.size) ops.push({ t: 'viaggio', v: { ...v, mosse: v.mosse.map((q) => m.get(q) || q) } }); });
  if (ops.length) cambia({ t: 'insieme', ops }); return ops.length;
}
export async function colmaViaggi() {
  const tutte = leggiLS(LS, {}) || {}, corso = leggiLS('gev.corso', null), dalGiorno = piu(oggi(), -GIORNI), ora = new Date().getHours() * 60 + new Date().getMinutes(), ops = []; let daSalvare = false;
  for (const v of dati.viaggi) {
    const d = dateViaggio(v); if (!d.dal || !viaggioVero(v) || !((v.mosse || []).length || v.gd) || (d.al || d.dal) < dalGiorno) continue;
    const segni = tutte[v.id] || (tutte[v.id] = {}), mezzo = corso && corso.id === v.id ? corso.mezzo : ''; let mosse = (v.mosse || []).slice(), cambiato = false, segnato = false;
    for (let g = d.dal < dalGiorno ? dalGiorno : d.dal; g <= (d.al || d.dal) && g <= oggi(); g = piu(g, 1)) {
      const p = await percorsoDi(g).catch(() => null); if (!p || !p.s.length) continue; const fonte = p.d ? 'd' : `g${p.t ?? ''}`, era = segni[g], sue = mosse.filter((q) => q.g === g), resto = sue.slice();
      if (!era && sue.length && (g !== oggi() || sue.some((q) => q.c))) continue; // quel giorno lo racconta già qualcun altro
      const tolte = []; if (era) era.t.forEach(([o, km]) => { const i = resto.findIndex((q) => !q.c && Math.abs(q.km - km) < 0.05); if (i < 0) tolte.push(o); else resto.splice(i, 1); }); // delle nostre, quelle che la persona ha tolto o corretto
      const cambia1 = !era || era.f !== fonte, tutte1 = tratteDelGiorno(p).filter((q) => q.punti.length > 1);
      if (era && cambia1 && resto.some((q) => !q.c)) { segni[g] = { f: fonte, t: tutte1.map((q) => [Math.round(q.o), -1]) }; segnato = true; continue; } // il giorno è stato riscritto dal file: va bene così
      const messe = cambia1 ? [] : era.t.slice(), nuove = [];
      for (const q of tutte1) { if (messe.some(([o]) => Math.abs(o - q.o) <= 12) || (cambia1 && tolte.some((o) => Math.abs(o - q.o) <= 40)) || (g === oggi() && p.d && ora - (q.o + q.min) < 20)) continue; const z = tratta(q, g, mezzo); if (z) { nuove.push(z); messe.push([Math.round(q.o), z.km]); } } // quella ancora in corso si mette quando è finita
      if (!nuove.length) continue; if (cambia1) { const via = new Set(sue.filter((q) => !q.c)); mosse = mosse.filter((q) => !via.has(q)); } segni[g] = { f: fonte, t: messe }; cambiato = true;
      if (mosse.length + nuove.length > MAX_TRATTE - 6) { const per = new Map(); nuove.forEach((q) => { const z = per.get(q.m); if (z) { z.km = Math.round((z.km + q.km) * 10) / 10; z.min += q.min; } else per.set(q.m, { m: q.m, g, km: q.km, min: q.min }); }); mosse.push(...per.values()); } else mosse.push(...nuove);
    }
    if (cambiato || segnato) daSalvare = true; if (cambiato) ops.push({ t: 'viaggio', v: { ...v, mosse: mosse.sort((x, y) => String(x.g).localeCompare(String(y.g))) } });
  }
  if (ops.length) cambia(ops.length === 1 ? ops[0] : { t: 'insieme', ops });
  if (daSalvare) scriviLS(LS, Object.fromEntries(Object.entries(tutte).filter(([id, q]) => Object.keys(q).length && dati.viaggi.some((v) => v.id === id)))); return ops.length;
}
