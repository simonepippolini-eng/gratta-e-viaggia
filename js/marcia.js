// La velocità e la quota che il telefono misura mentre ci si muove: da qui escono la punta vera di un tragitto, il decollo e l'atterraggio.
import { distanzaKm } from './geo.js';
import { snellisci } from './mosse.js';

const MIN = 6e4, ORA = 36e5;
// Quello che manda l'app: tempo, decimi di metro al secondo (-1 se non si sa), metri di quota (-9999 se non si sa), uno dietro l'altro
export function leggiMarcia(l) { const o = []; for (let i = 0; i + 2 < l.length; i += 3) o.push({ t: l[i], v: l[i + 1] < 0 ? null : l[i + 1] * 0.36, q: l[i + 2] <= -9999 ? null : l[i + 2] }); return o.sort((a, b) => a.t - b.t); }
const fra = (l, a, b) => { let i = 0, j = l.length; while (i < j) { const m = (i + j) >> 1; if (l[m].t < a) i = m + 1; else j = m; } const o = []; for (; i < l.length && l[i].t <= b; i++) o.push(l[i]); return o; };
// La punta: vale solo se due misure vicine la confermano, e si tiene la più bassa delle due. Un errore del GPS dura un istante
export function punta(l) { let m = 0; for (let i = 1; i < l.length; i++) if (l[i].v != null && l[i - 1].v != null && l[i].t - l[i - 1].t <= 2 * MIN) m = Math.max(m, Math.min(l[i].v, l[i - 1].v)); return Math.round(m); }
// Una serie a tempi uguali, riempiendo i vuoti in linea retta
export function serie(l, cosa, a, b, n) {
  const P = l.filter((q) => q[cosa] != null); if (P.length < 4) return null; const o = []; let i = 0; for (let k = 0; k < n; k++) { const t = a + ((b - a) * (k + 0.5)) / n; while (i < P.length - 2 && P[i + 1].t < t) i++; const x = P[i], y = P[i + 1], u = Math.max(0, Math.min(1, (t - x.t) / Math.max(1, y.t - x.t))); o.push(Math.round(x[cosa] + (y[cosa] - x[cosa]) * u)); } return o;
}
// ---------- Un volo ----------
// l: [{ t, p, q quota in metri, v km/h, terra }]. Torna quando si stacca e quando tocca, a che velocità, la quota più alta e le due serie
export function profiloVolo(l) {
  const P = l.slice().sort((a, b) => a.t - b.t); if (P.length < 4) return null;
  P.forEach((q, i) => { if (q.v == null && i) { const a = P[i - 1], s = (q.t - a.t) / ORA; if (s > 4 / 3600 && a.p && q.p) { const v = distanzaKm(a.p, q.p) / s; q.v = v < 1250 ? v : null; } } });
  const conQ = P.filter((q) => q.q != null), qm = conQ.length ? Math.max(...conQ.map((q) => q.q)) : null, vm = Math.round(Math.max(0, ...P.filter((q) => q.v != null).map((q) => q.v).sort((a, b) => b - a).slice(1, 2))); let dec = null, att = null;
  // Il decollo è l'ultimo momento a terra prima di salire: chi non dice se è a terra lo dice la quota, sessanta metri sopra la partenza
  const cerca = (L) => { const base = L.find((q) => q.q != null); if (!base) return null; const i = L.findIndex((q) => (q.terra != null ? !q.terra : q.q != null && q.q > base.q + 60) && (q.v == null || q.v > 150)); if (i < 1) return null; const a = L[i - 1], b = L[i], z = L[i - 2], c = Math.abs(b.t - a.t) <= 3 * MIN ? [b.v, a.v, z && Math.abs(z.t - a.t) <= MIN ? z.v : null].filter((v) => v != null && v > 150 && v < 420) : []; return c.length ? { t: Math.min(a.t, b.t), v: Math.round(Math.min(...c)) } : null; };
  if (qm != null && conQ[0].q < qm - 1500) dec = cerca(P); if (qm != null && conQ[conQ.length - 1].q < qm - 1500) att = cerca(P.slice().reverse());
  const a = P[0].t, b = P[P.length - 1].t, n = Math.max(12, Math.min(120, Math.round((b - a) / MIN))); return { a, b, dec, att, qm: qm == null ? null : Math.round(qm), vm: vm || null, v: serie(P, 'v', a, b, n), q: serie(P, 'q', a, b, n) };
}
// Il telefono, in modalità aereo e vicino al finestrino, il GPS lo sente ancora: fra i punti scartati perché «impossibili» ci può essere il volo vero.
// l: i punti grezzi (tempo, longitudine, latitudine, minuti). Si crede solo a una fila di punti che va avanti alla velocità di un aereo per un bel pezzo di strada
export function voloVisto(l, a, b, da, al) {
  const P = []; for (let i = 0; i + 3 < l.length; i += 4) if (l[i] >= a - 5 * MIN && l[i] <= b + 5 * MIN) P.push({ t: l[i], p: [l[i + 1] / 1e5, l[i + 2] / 1e5] }); P.sort((x, y) => x.t - y.t); if (P.length < 6) return null;
  const tutto = distanzaKm(da, al), o = [{ t: a, p: da }]; for (const q of P) { const u = o[o.length - 1], s = (q.t - u.t) / ORA; if (s <= 0) continue; const v = distanzaKm(u.p, q.p) / s; if (v < 1150 && (v > 90 || distanzaKm(da, q.p) < 15 || distanzaKm(al, q.p) < 15) && distanzaKm(da, q.p) + distanzaKm(q.p, al) < tutto * 1.6 + 60) o.push(q); }
  const via = o.filter((q) => distanzaKm(da, q.p) > 15 && distanzaKm(al, q.p) > 15); if (via.length < 5) return null; let km = 0; for (let i = 1; i < via.length; i++) km += distanzaKm(via[i - 1].p, via[i].p); if (km < tutto * 0.3) return null; o.push({ t: b, p: al }); return o;
}
// Mette su ogni tratta quello che ha misurato il telefono. tratte: quelle di daVicino, con a e b in millisecondi
export function conMarcia(tratte, m, punti) {
  tratte.forEach((t) => {
    const s = fra(m, t.a, t.b);
    if (t.m === 'aereo') {
      const visto = voloVisto(punti, t.a, t.b, t.da, t.al); if (!visto && s.length < 8) return;
      const l = visto ? visto.map((q) => { const z = s.find((x) => Math.abs(x.t - q.t) < 2000); return { ...q, v: z ? z.v : null, q: z ? z.q : null }; }) : s.map((q) => ({ ...q })), pr = profiloVolo(l); if (!pr) return;
      if (visto) { t.vera = 1; t.via = snellisci(visto.map((q) => q.p), 0.004).slice(1, -1); let km = 0, u = t.da; [...t.via, t.al].forEach((p) => { km += distanzaKm(u, p); u = p; }); t.km = km; }
      if (pr.v) t.x = { v: pr.v, ...(pr.q ? { q: pr.q } : {}), ...(pr.vm ? { vm: pr.vm } : {}), ...(pr.dec ? { dec: [Math.round((pr.dec.t - t.a) / MIN), pr.dec.v] } : {}), ...(pr.att ? { att: [Math.round((pr.att.t - t.a) / MIN), pr.att.v] } : {}) };
      return;
    }
    if (!t.x || s.length < 5) return; const vm = punta(s); if (vm > 0) t.x = { ...t.x, vm };
  }); return tratte;
}
