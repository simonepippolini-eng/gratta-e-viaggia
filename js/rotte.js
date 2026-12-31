// La strada vera di un volo, senza account: adsb.lol tiene un archivio aperto di quello che gli aerei dicono via radio.
// Ogni mezz'ora c'è una fotografia di tutti gli aerei in cielo. Si cerca chi, da una fotografia all'altra, va dall'aeroporto di partenza a quello di arrivo; poi si legge la giornata di quell'aereo.
// Al servizio si chiede solo la fotografia di un'ora e la giornata di un aereo: né chi sei, né da dove a dove volavi.
import { distanzaKm } from './geo.js';

const MIN = 6e4, ORA = 36e5, MEZZORA = 30 * MIN, NODI = 1.852, PIEDI = 0.3048;
export const PRIMA = '2023-03-01'; // da quando c'è l'archivio
const pezzi = (t) => new Date(t).toISOString().slice(0, 10).replace(/-/g, '/');
// Una fotografia: record da sedici byte. Il nominativo sta in un record a parte, con la latitudine fuori scala
export function leggiFoto(b64) {
  const s = atob(b64), n = s.length >> 4, u = new Uint8Array(n * 16), m = new Map(); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); const d = new DataView(u.buffer), nomi = new Map();
  for (let i = 0; i < n; i++) {
    const o = i * 16, h = d.getInt32(o, true); if (h === 0xe7f7c9d || h & 0x1000000) continue; const id = (h & 0xffffff).toString(16).padStart(6, '0'), la = d.getInt32(o + 4, true);
    if (la >= 1073741824) { let c = ''; for (let k = 8; k < 16; k++) c += String.fromCharCode(u[o + k]); c = c.replace(/[^A-Z\d]/g, ''); if (c) nomi.set(id, c); continue; }
    if (m.has(id)) continue; const q = d.getInt16(o + 12, true), v = d.getInt16(o + 14, true); m.set(id, { p: [d.getInt32(o + 8, true) / 1e6, la / 1e6], terra: q === -123, q: q === -123 ? 0 : q * 25 * PIEDI, v: v === -1 ? null : (v / 10) * NODI });
  }
  nomi.forEach((c, id) => { const x = m.get(id); if (x) x.cs = c; }); return m;
}
const durata = (km) => km / 13 + 18; // minuti in aria: salita e discesa, poi ottocento all'ora
// Chi può essere quel volo. foto: [{ t, m }]; w: { da, a, cs }; f: la finestra in cui può essere volato { a, b, parte, arriva }. Dal più probabile
export function candidati(foto, w, f) {
  const D = distanzaKm(w.da.p, w.a.p), chi = new Map(), T = durata(D);
  foto.forEach(({ t, m }, i) => m.forEach((x, id) => { const a = distanzaKm(w.da.p, x.p), b = distanzaKm(x.p, w.a.p); if (a + b > D * 1.25 + 60 || (x.terra ? Math.min(a, b) > 12 : Math.min(a, b) < 45 && x.q > 7600)) return; // chi passa altissimo sopra l'aeroporto non ci sta atterrando
    const l = chi.get(id) || []; l.push({ i, t, a, b, f: a / (a + b || 1), terra: x.terra, cs: x.cs || '' }); chi.set(id, l); }));
  // Nella fotografia prima della partenza, o in quella dopo l'arrivo, un aereo visto da un'altra parte viene da un altro posto
  const altrove = (i, id, p, dt) => { const g = foto[i], x = g && Math.abs(g.t - dt) < 65 * MIN && g.m.get(id); return !!x && distanzaKm(x.p, p) > (x.terra ? 12 : 90); };
  const o = []; chi.forEach((l, id) => {
    let c = []; const chiudi = () => {
      const aria = c.filter((z) => !z.terra); if (!aria.length) { c = []; return; } const z0 = aria[0], z1 = aria[aria.length - 1], cs = (c.find((z) => z.cs) || {}).cs || '', copre = c[c.length - 1].f - c[0].f, parte = z0.t - (z0.a / 13 + 8) * MIN, arriva = z1.t + (z1.b / 13 + 8) * MIN;
      if (aria.length > 1 || c.length > 1 || T < 75) { const fuori = Math.max(0, f.a - parte, arriva - f.b) / MIN; if (fuori < 45 && !(z0 === c[0] && z0.a > 40 && altrove(z0.i - 1, id, w.da.p, z0.t)) && !(z1 === c[c.length - 1] && z1.b > 40 && altrove(z1.i + 1, id, w.a.p, z1.t))) o.push({ id, cs, copre, t: (z0.t + z1.t) / 2, parte, arriva, male: fuori + (f.parte ? Math.abs(parte - f.parte) / MIN / 3 : 0) + Math.abs((arriva - parte) / MIN - T) / 3 - copre * 30 - (cs && cs === w.cs ? 500 : 0) }); } c = [];
    };
    l.forEach((z) => { const u = c[c.length - 1]; if (u) { const min = (z.t - u.t) / MIN, km = (z.f - u.f) * D, v = km / (min / 60); if (u.terra && u.f < 0.5 && z.terra && z.f < 0.5) c = []; else if (min > Math.max(95, D / 20) || v > 1250 || !(v > 250 || (v > 0 && (u.terra || z.b < 220)) || (v > 120 && min < 40 && u.a < 220))) chiudi(); } // già in aria e così lento: stava ancora arrivando, il volo dopo è un altro
      c.push(z); if (z.terra && z.f > 0.5) { if (c.length > 1) chiudi(); else c = []; } }); if (c.length) chiudi();
  }); return o.sort((x, y) => x.male - y.male);
}
// La giornata di un aereo: { l: [{ t, p, q, v, terra }], r marche, tipo }
export function leggiStrada(testi) {
  let r = '', tipo = ''; const l = []; testi.filter(Boolean).forEach((s) => { const j = JSON.parse(s); r = r || j.r || ''; tipo = tipo || j.desc || j.t || ''; (j.trace || []).forEach((z) => { const cs = z[8] && z[8].flight ? z[8].flight.replace(/[^A-Z\d]/g, '') : ''; l.push({ t: Math.round((j.timestamp + z[0]) * 1000), p: [z[2], z[1]], terra: z[3] === 'ground', q: z[3] === 'ground' || z[3] == null ? null : z[3] * PIEDI, v: z[4] == null ? null : z[4] * NODI, nuova: !!(z[6] & 2), ...(cs ? { cs } : {}) }); }); });
  l.sort((a, b) => a.t - b.t); return { l: l.filter((z, i) => !i || z.t > l[i - 1].t), r, tipo };
}
// Il pezzo di giornata che va da un aeroporto all'altro, con un po' di pista prima e dopo. null se quell'aereo non ha fatto quella strada
export function taglia({ l }, w, t) {
  const voli = []; let v = null; l.forEach((z, i) => { if (z.terra) { v = null; return; } const u = l[i - 1]; if (v && u && (z.t - u.t > 6 * ORA || (z.nuova && z.t - u.t > 10 * MIN && u.q != null && u.q < 3000))) v = null; if (!v) voli.push(v = [i, i]); else v[1] = i; });
  // Un «a terra» detto per sbaglio in mezzo al cielo non spezza il volo
  for (let i = 1; i < voli.length; i++) { const a = voli[i - 1], b = voli[i]; if (l[b[0]].t - l[a[1]].t < 2 * MIN && (l[a[1]].q || 0) > 600) { a[1] = b[1]; voli.splice(i--, 1); } }
  const D = distanzaKm(w.da.p, w.a.p), b = voli.map(([i, j]) => ({ i, j, da: distanzaKm(l[i].p, w.da.p), al: distanzaKm(l[j].p, w.a.p), lontano: Math.max(0, l[i].t - t, t - l[j].t) })).filter((z) => z.j - z.i > 5 && z.da < Math.min(130, D / 3) && z.al < Math.min(130, D / 3) && z.lontano < 2 * ORA).sort((x, y) => x.lontano - y.lontano)[0]; if (!b) return null;
  let i = b.i, j = b.j; while (i > 0 && l[i - 1].terra && l[b.i].t - l[i - 1].t < 3 * MIN) i--; while (j < l.length - 1 && l[j + 1].terra && l[j + 1].t - l[b.j].t < 3 * MIN) j++;
  const giro = l.slice(i, j + 1), nomi = {}; giro.forEach((z) => { if (z.cs) nomi[z.cs] = (nomi[z.cs] || 0) + 1; }); const cs = Object.keys(nomi).sort((x, y) => nomi[y] - nomi[x])[0] || '';
  return { l: giro.map(({ t: q, p, q: z, v: k, terra }) => ({ t: q, p, q: terra ? null : z, v: k, terra })), parte: l[b.i].t, arriva: l[b.j].t, cs, intero: b.da < 40 && b.al < 40 };
}
// Il momento in cui si stacca e quello in cui tocca. L'aereo dice «a terra» fino a cento nodi o poco più, quindi non basta: conta l'ultimo istante in cui la quota è ancora quella della pista.
// La quota che dice è quella di una pressione uguale per tutti: con la pista, che si sa quant'è alta, si rimette a posto vicino a terra
export function rifinisci(z, w) {
  const capo = (M, porto) => {
    const A = M.filter((q) => !q.terra && q.q != null).slice(0, 80), u = A[0]; if (!u) return null; const V = A.filter((q) => Math.abs(q.t - u.t) < 9e4), base = Math.min(...V.map((q) => q.q)), P = V.filter((q) => q.q <= base + 12), x = P[P.length - 1], s = A[A.indexOf(x) + 1];
    const v = s && s.v && Math.abs(s.t - x.t) < 15e3 && s.v > x.v ? (s.v + x.v) / 2 : x.v; return { u, t: x.t, v: v > 150 && v < 420 ? Math.round(v) : null, base, vicino: distanzaKm(u.p, porto.p) < 6, certo: distanzaKm(u.p, porto.p) < 6 && (M.some((q) => q.terra) || Math.abs(x.t - u.t) >= 3000) };
  }, D = capo(z.l, w.da), A = capo(z.l.slice().reverse(), w.a), su = (c, porto) => (c && c.certo && porto.q != null && Math.abs(porto.q - c.base) < 450 ? porto.q - c.base : null); let d = su(D, w.da), a = su(A, w.a);
  // Se di una pista non si è visto niente, la pressione dell'altra dice se lì l'aereo era già in alto
  const prova = (c, porto, altro) => { if (!c || c.certo || !c.vicino || altro == null || porto.q == null) return; const alto = c.u.q + altro - porto.q; if (Math.abs(alto) < 40) c.certo = true; }; prova(D, w.da, a); prova(A, w.a, d); if (d == null) d = su(D, w.da); if (a == null) a = su(A, w.a); if (d == null) d = a; if (a == null) a = d;
  const t0 = z.l[0].t, T = Math.max(1, z.l[z.l.length - 1].t - t0), l = z.l.map((q) => { const u = (q.t - t0) / T; if (q.terra) return { ...q, q: (u < 0.5 ? w.da.q : w.a.q) ?? null }; return q.q == null || d == null ? q : { ...q, q: q.q + (d * (1 - u) + a * u) * Math.max(0, Math.min(1, 1 - q.q / 4000)) }; });
  const dec = D && D.certo ? { t: D.t, v: D.v } : null, att = A && A.certo ? { t: A.t, v: A.v } : null; return { ...z, l, dec: dec && dec.v ? dec : null, att: att && att.v ? att : null, parte: dec ? dec.t : z.parte, arriva: att ? att.t : z.arriva };
}
// «BOEING 737-800» → «Boeing 737-800», «AIRBUS A-321neo» → «Airbus A321neo»
export const bello = (s) => String(s || '').trim().replace(/\bA-(\d)/g, 'A$1').split(' ').map((p) => (/^[A-Z]{4,}$/.test(p) ? p[0] + p.slice(1).toLowerCase() : p)).join(' ').slice(0, 60);
// Cerca. prendi(via) → { codice, testo }. f: { a, b, parte }; una sola fotografia ogni ora se il volo è lungo e non si sa quando è partito
// Torna { l: [voli trovati, dal più probabile], no: '' | 'presto' | 'niente' | 'rete' }
export async function cercaStrada(w, f, prendi, passo = null, gia = new Map()) {
  const D = distanzaKm(w.da.p, w.a.p), ogni = f.libero && durata(D) > 150 ? 2 : 1, ora = Date.now(), slot = []; for (let t = Math.floor(f.a / MEZZORA) * MEZZORA; t <= f.b + MEZZORA; t += MEZZORA * ogni) if (t < ora) slot.push(t);
  const foto = []; let manca = 0, rotta = 0, fatti = 0; const fila = slot.slice(), uno = async () => { while (fila.length) { const t = fila.shift(), n = String(Math.floor((t % (48 * MEZZORA)) / MEZZORA)).padStart(2, '0'); if (gia.has(t)) { foto.push({ t, m: gia.get(t) }); fatti++; continue; } try { const r = await prendi(`/foto/${pezzi(t)}/${n}`); if (r.codice === 200) { const m = leggiFoto(r.testo); m.forEach((x, id) => { const a = distanzaKm(w.da.p, x.p), b = distanzaKm(x.p, w.a.p); if (a + b > D * 1.25 + 60 && Math.min(a, b) > 150) m.delete(id); }); gia.set(t, m); foto.push({ t, m }); } else if (r.codice === 404) manca++; else rotta++; } catch (e) { rotta++; } fatti++; if (passo) passo(fatti / slot.length); } };
  await Promise.all([uno(), uno(), uno()]); if (!foto.length) return { l: [], no: rotta ? 'rete' : ora - f.b < 12 * ORA ? 'presto' : 'niente' }; foto.sort((a, b) => a.t - b.t);
  const c = candidati(foto, w, f), visti = new Set(), l = []; let provati = 0, nega = 0;
  for (const x of c) {
    if (provati >= (f.libero ? 20 : 12) || (l.length && !f.libero && x.male > Math.min(...l.map((z) => z.male)) + 45)) break; const giorni = [...new Set([pezzi(x.parte - 20 * MIN), pezzi(x.arriva + 20 * MIN)])], k = `${x.id}|${Math.round(x.t / (2 * ORA))}`; if (visti.has(k)) continue; visti.add(k); provati++;
    const testi = []; for (const g of giorni) { const r = await prendi(`/strada/${g}/${x.id}`).catch(() => ({ codice: 0 })); if (r.codice === 200) testi.push(r.testo); else if (r.codice !== 404) nega++; } if (!testi.length) continue; let s = null, z = null; try { s = leggiStrada(testi); z = taglia(s, w, x.t); if (z) z = rifinisci(z, w); } catch (e) { continue; } if (!z) continue;
    const fuori = Math.max(0, f.a - z.parte, z.arriva - f.b) / MIN, casa = w.cs && z.cs ? (z.cs.slice(0, 3) === w.cs.slice(0, 3) ? -15 : 15) : 0; if (fuori > 60 || (f.ultimo && z.parte > f.ultimo)) continue; l.push({ ...z, hx: x.id, r: s.r, tipo: bello(s.tipo), male: fuori + (f.parte ? Math.abs(z.parte - f.parte) / MIN / 3 : 0) - (z.intero ? 10 : 0) + casa - (w.cs && z.cs === w.cs ? 500 : 0) });
  }
  l.sort((a, b) => a.male - b.male); return { l, no: l.length ? '' : nega && !provati ? 'rete' : manca && ora - f.b < 12 * ORA ? 'presto' : 'niente' };
}
// Uno è sicuro se il nominativo torna, se è l'unico, o se gli altri stanno molto più lontano dall'ora che si sa
export const sicuro = (l, f) => !!l.length && (l[0].male < -300 || (!f.libero && (l.length === 1 ? l[0].male < 60 : l[1].male - l[0].male > 25)) || !!(f.libero && l.length === 1 && l[0].intero));
