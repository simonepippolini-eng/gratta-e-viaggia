// I conti di un anno, o di sempre. Si fanno solo qui: Ricordi, il racconto dell'anno, gli spostamenti e il film mostrano tutti gli stessi numeri.
import { dati } from './dati.js';
import { giriDi, mosseDi } from './giri.js';
import { perMezzo } from './mosse.js';
import { kmPiediDi, kmPiediViaggio } from './passi.js';
import { percorsoDi, tratteDelGiorno, giorniConPercorso } from './percorsi.js';

export const chiaveGiro = (g) => (g.v ? `v:${g.v.id}` : g.t ? `t:${g.t[0].id}` : `p:${g.dal}`);
const aPiedi = (g) => (g.v ? Math.max(kmPiediViaggio(g.v), mosseDi(g).filter((q) => q.m === 'piedi').reduce((s, q) => s + q.km, 0)) : (g.t || []).reduce((s, t) => s + (t.w || 0), 0));
// sui: km sui mezzi, dai giri fuori casa. piedi: tutto quello che si è camminato, ogni giorno dell'anno, col numero più alto fra i passi e le strade viste. via: i giri che la persona ha lasciato fuori
export function conto(anno = '', { via = null, aer = [] } = {}) {
  const tutti = giriDi(anno, aer), giri = via && via.size ? tutti.filter((g) => !via.has(chiaveGiro(g))) : tutti, fuori = tutti.filter((g) => !giri.includes(g)), mosse = [];
  giri.forEach((g) => { const l = mosseDi(g); if (l.length) mosse.push(...l.filter((q) => q.m !== 'piedi')); else if (g.km > 0) mosse.push({ m: 'altro', g: g.dal, km: g.km, min: 0 }); });
  const piedi = Math.max(0, Math.max(kmPiediDi(anno), tutti.reduce((s, g) => s + aPiedi(g), 0)) - fuori.reduce((s, g) => s + aPiedi(g), 0)), sui = mosse.reduce((s, q) => s + q.km, 0), tutte = piedi >= 0.5 ? [...mosse, { m: 'piedi', km: piedi, min: 0 }] : mosse;
  return { tutti, giri, mosse: tutte, mezzi: perMezzo(tutte), sui, piedi, km: sui + piedi };
}
// I chilometri di tutti i giorni: casa, lavoro, la spesa. Quello che i percorsi hanno visto e che non sta in nessun giro. { km, giorni }
const fatti = new Map();
export async function quotidiani(anno) {
  const giorni = [...await giorniConPercorso(anno)].filter((g) => g.startsWith(anno)), ch = `${anno}|${giorni.length}|${dati.tragitti.length}|${dati.viaggi.length}`; if (fatti.has(ch)) return fatti.get(ch); let tot = 0;
  for (const g of giorni) { const p = await percorsoDi(g).catch(() => null); if (p) tratteDelGiorno(p).forEach((t) => { if (t.m !== 'piedi' && t.m !== 'bici' && t.m !== 'aereo' && t.m !== 'nave') tot += t.km; }); }
  const via = conto(anno).mosse.filter((q) => q.m !== 'piedi' && q.m !== 'bici' && q.m !== 'aereo' && q.m !== 'nave').reduce((s, q) => s + q.km, 0), r = { km: Math.max(0, tot - via), giorni: giorni.length }; fatti.set(ch, r); return r;
}
