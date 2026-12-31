// Un viaggio in 3D: le sue strade più belle una dopo l'altra, in auto, a piedi, in treno, con in fondo i totali. Anche una tratta lunga sola diventa più scene: la partenza, il pezzo più bello, l'arrivo.
// Si tengono in memoria due scene al massimo: quella che si guarda e la prossima, che si prepara intanto.
import { LOC, dico, tx } from './lingua.js';
import { limita, dataLunga, oggi } from './base.js';
import { avviso } from './fogli.js';
import { dateViaggio } from './dati.js';
import { distanzaKm } from './geo.js';
import { caricaLuoghi } from './luoghi.js';
import { quanti, passiDelViaggio } from './passi.js';
import { MEZZI, perMezzo, kmMosse } from './mosse.js';
import { cammino, puntaDi, nomeCitta, insieme } from './tratta.js';
import { racconta, piu } from './giorno.js';
import { eTrek } from './trekking.js';
import { scena3d, tempiDi, apriSorvolo } from './sorvolo.js';
import { SANS } from './tela.js';

const W = 1080, H = 1920, SFUMA = 0.8, FETTA = 16; // una fetta di strada lunga: tanti chilometri
const giorno = (g) => new Date(g + 'T12:00:00').toLocaleDateString(LOC, { day: 'numeric', month: 'long', ...(g.slice(0, 4) === oggi().slice(0, 4) ? {} : { year: 'numeric' }) });

// ---------- Più scene in fila, che si comportano come una sola ----------
export function catena(parti) {
  const n = parti.length, credito = new Set(), D = parti.map((p, i) => ({ ...p, catena: true, ultima: i === n - 1, crediti: (l) => { l.forEach((c) => credito.add(c)); return [...credito]; } })), T = D.map(tempiDi), da = [0]; for (let i = 1; i < n; i++) da.push(da[i - 1] + T[i - 1].durata - SFUMA);
  const giusto = 2 * Math.ceil((da[n - 1] + T[n - 1].stop) / 2) - da[n - 1] - T[n - 1].stop; D[n - 1].corsa += giusto; T[n - 1] = tempiDi(D[n - 1]); // il finale cade a inizio battuta
  const durata = Math.round((da[n - 1] + T[n - 1].durata) * 10) / 10, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d'), sc = new Map(), mano = { giro: 0, alza: 0, zoom: 1 }; let ora = 0, livello = 0, chiusa = false, fermo = null;
  const quale = (t) => { let i = 0; while (i < n - 1 && t >= da[i + 1]) i++; return i; }, carica = (i) => {
    if (i < 0 || i >= n || chiusa) return null; if (sc.has(i)) return sc.get(i); const q = { s: null, ok: false, rotta: false, tolta: false, p: 0 }; sc.set(i, q); try { q.s = scena3d(D[i]); } catch (e) { q.rotta = q.ok = true; q.e = e; q.fatto = Promise.resolve(); return q; }
    q.fatto = q.s.prepara((p) => { q.p = p; }, () => q.tolta).then(() => { if (q.tolta) return; q.s.ril.crediti.forEach((c) => credito.add(c)); if (livello) q.s.ril.qualita(livello); q.ok = true; q.rotta = !q.s.pronto(); }).catch((e) => { console.warn('tappa', e); q.e = e; q.ok = q.rotta = true; }); return q;
  }, togli = (i) => { const q = sc.get(i); if (!q) return; q.tolta = true; sc.delete(i); if (q.s) q.s.chiudi(); };
  const cura = (t) => { ora = t; const i = quale(t), q = carica(i); if (q && q.ok) carica(i + 1); [...sc.keys()].forEach((k) => { if (k < i - 1 || k > i + 1 || (k === i - 1 && t > da[i] + SFUMA)) togli(k); }); return i; }, qui = () => sc.get(quale(ora)) || [...sc.values()][0];
  // una tappa che non si è riuscita a scaricare: resta il titolo
  const cartello = (x, i) => { x.fillStyle = '#0c1018'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = `600 60px ${SANS}`; x.fillText(D[i].titolo || '', W / 2, H / 2, W - 120); x.font = `400 40px ${SANS}`; x.fillText(D[i].sotto || '', W / 2, H / 2 + 70, W - 120); x.textAlign = 'left'; };
  const una = (x, i, t) => { const q = sc.get(i); if (!q || !q.ok) return false; if (q.rotta) { cartello(x, i); return true; } Object.assign(q.s.mano, mano); q.s.su(x, limita(t - da[i], 0, T[i].durata)); return true; };
  function disegna(x, t) {
    const i = cura(t), q = sc.get(i); if (!q || !q.ok) { // la prossima non è pronta: si resta sull'ultima immagine e lo si dice
      if (!fermo) { fermo = document.createElement('canvas'); fermo.width = W; fermo.height = H; fermo.getContext('2d').drawImage(x.canvas, 0, 0); } x.drawImage(fermo, 0, 0); x.fillStyle = 'rgba(6,9,14,.55)'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = `600 50px ${SANS}`; x.fillText(dico('Preparo la prossima tappa'), W / 2, H / 2 - 10); x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(W / 2 - 220, H / 2 + 34, 440, 8); x.fillStyle = '#e2bd6c'; x.fillRect(W / 2 - 220, H / 2 + 34, 440 * (q ? q.p : 0), 8); x.textAlign = 'left'; return;
    } fermo = null; const k = i ? limita((t - da[i]) / SFUMA, 0, 1) : 1; if (k >= 1 || !una(x, i - 1, t)) { una(x, i, t); return; }
    if (q.rotta) { x.save(); x.globalAlpha = k; cartello(x, i); x.restore(); return; } Object.assign(q.s.mano, mano); q.s.disegna(limita(t - da[i], 0, T[i].durata)); x.save(); x.globalAlpha = k; x.drawImage(q.s.canvas, 0, 0, W, H); x.restore();
  }
  return { canvas: cv, durata, mano, INIZIO: T[0].INI, stop: da[n - 1] + T[n - 1].stop, disegna: (t) => disegna(cx, t), su: disegna, get D() { return D[quale(ora)]; }, attendi: async (t) => { const i = cura(t), q = carica(i); if (q && !q.ok) await q.fatto; }, manca: (t) => { const q = sc.get(quale(t)); return !q || !q.ok; },
    prepara: async (passo, via) => { const q = carica(0), giro = setInterval(() => { passo(q.p); if (via()) togli(0); }, 200); await q.fatto; clearInterval(giro); if (q.rotta && !via()) throw q.e || new Error('tappa'); }, pronto: () => { const q = qui(); return !!q; }, chiudi: () => { chiusa = true; [...sc.keys()].forEach(togli); },
    ril: { get canvas() { const q = qui(); return q && q.s ? q.s.ril.canvas : cv; }, get livello() { return livello; }, qualita: (l) => { livello = l; sc.forEach((q) => { if (q.s) q.s.ril.qualita(l); }); } }, daStriscia: (X, Y) => { const q = qui(); return q && q.ok && !q.rotta ? q.s.daStriscia(X, Y) : -1; }, quandoA: (u) => { const i = quale(ora), q = sc.get(i); return q && q.s ? da[i] + q.s.quandoA(u) : ora; }, get grafici() { const q = qui(); return q && q.s ? q.s.grafici : []; }, set grafici(l) { const q = qui(); if (q && q.s) q.s.grafici = l; }, tempi: da };
}

// ---------- Quali pezzi ----------
const NOMI = { auto: 'In auto', bus: 'In bus', treno: 'In treno', tram: 'In tram', piedi: 'A piedi', bici: 'In bici', altro: 'In viaggio' }, aPiedi = (m) => m === 'piedi' || m === 'bici';
// Una fetta di strada, da a a b (frazioni), col suo tempo e la sua velocità
function fetta(t, a, b) {
  const c = cammino(t), u0 = c.tempo(a), u1 = Math.max(u0 + 1e-6, c.tempo(b)), S = c.s.map((x) => x / c.tot), punti = [c.punto(a), ...t.punti.filter((_, i) => S[i] > a + 1e-6 && S[i] < b - 1e-6), c.punto(b)], x = t.x || {}, parte = (l) => { if (!l || l.length < 4) return null; const n = l.length, o = l.slice(Math.floor(u0 * n), Math.max(Math.floor(u0 * n) + 1, Math.ceil(u1 * n))); while (o.length < 5) o.push(o[o.length - 1]); return o; };
  return { punti, km: t.km * (b - a), daKm: Math.round(t.km * a * 10) / 10, min: t.min * (u1 - u0), o: t.o + t.min * u0, tempo: t.circa ? undefined : (d) => (c.tempo(a + d * (b - a)) - u0) / (u1 - u0), v: parte(x.v), b: parte(x.b) };
}
// Il pezzo più bello di una strada lunga: dove il terreno si muove di più, lontano dai capi
async function piuBello(t, lungo) {
  const k = lungo / t.km, p = await Promise.race([import('./quote.js').then((m) => m.profilo(t.punti, 9, 0.8)), new Promise((ok) => { setTimeout(() => ok(null), 7000); })]).catch(() => null); if (!p || !p.q.length) return 0.5 - k / 2; const tot = p.km[p.km.length - 1] || 1; let meglio = 0.5 - k / 2, voto = -1;
  for (let a = 0.14; a + k < 0.88; a += 0.02) { const q = p.q.filter((_, i) => p.km[i] / tot >= a && p.km[i] / tot <= a + k); if (q.length < 3) continue; let su = 0; for (let i = 1; i < q.length; i++) su += Math.abs(q[i] - q[i - 1]); const v = Math.max(...q) - Math.min(...q) + su * 0.4 + Math.max(...q) * 0.25; if (v > voto) { voto = v; meglio = a; } } return meglio;
}
const base = (g, t) => ({ g, m: t.m, vm: puntaDi(t), salita: 0, passi: 0, trek: eTrek(g, t) }), corsaDi = (km, m) => (m === 'piedi' ? limita(8 + km * 0.7, 9, 14) : limita(8 + km * 0.22, 9, 12.5));
const arrivo = (t) => nomeCitta(t.punti[t.punti.length - 1]), partenza = (t) => nomeCitta(t.punti[0]), meta = (p) => nomeCitta(p[Math.floor(p.length / 2)]);
// Una tratta in auto o in treno di centinaia di chilometri
export async function apriLunga(g, t) {
  await caricaLuoghi(); const k = FETTA / t.km, m = await piuBello(t, FETTA + 2), dove = [[0, k, 0], [m, m + (FETTA + 2) / t.km, 1], [1 - k, 1, 2]], verso = arrivo(t), parti = dove.map(([a, b, i]) => { const f = fetta(t, a, b), qui = meta(f.punti); return { ...base(g, t), ...f, titolo: i ? qui || dico('Per strada') : verso ? tx`${dico(NOMI[t.m] || NOMI.altro)}, verso ${verso}` : dico(NOMI[t.m] || NOMI.altro), sotto: i ? tx`dopo ${quanti(f.daKm)} km` : dataLunga(g), corsa: corsaDi(f.km, t.m) + 2 }; });
  const ult = parti[2], ore = `${Math.floor(Math.round(t.min) / 60)}:${String(Math.round(t.min) % 60).padStart(2, '0')}`, p = puntaDi(t); Object.assign(ult, { kmTutti: t.km, totali: [t.circa ? null : [tx`${ore} ore`, 'in tutto'], [`${Math.round(t.km / Math.max(t.min / 60, 0.1))} km/h`, 'di media'], p ? [`${p} km/h`, 'di punta'] : null, partenza(t) && verso ? [partenza(t), 'la partenza'] : null, verso ? [verso, 'l\'arrivo'] : null].filter(Boolean) }); return apriSorvolo({ parti });
}
// Un viaggio intero
export async function tappeDi(v, quante = 6) {
  await caricaLuoghi(); const d = dateViaggio(v), G = []; for (let g = d.dal, i = 0; g && g <= (d.al || d.dal) && g <= oggi() && i < 40; g = piu(g, 1), i++) G.push(g); const cand = []; let volo = null, primo = true;
  for (const g of G) {
    const r = await racconta(g, v).catch(() => null); if (!r) continue; const l = []; r.l.filter((t) => t.punti.length > 1).forEach((t) => { const u = l[l.length - 1]; if (u && u[0].m === t.m && t.m !== 'aereo' && t.o - u[u.length - 1].o - u[u.length - 1].min < 40 && distanzaKm(u[u.length - 1].punti[u[u.length - 1].punti.length - 1], t.punti[0]) < 3) u.push(t); else l.push([t]); });
    for (const q of l) {
      const t = q.length > 1 ? insieme(q) : q[0]; t.circa = q.some((z) => z.circa); if (t.m === 'aereo') { volo = [partenza(t), arrivo(t)].filter(Boolean).join(' – '); continue; } if (['nave', 'metro'].includes(t.m) || t.punti.length < 4 || t.km < (aPiedi(t.m) ? 1 : 6)) continue; const trek = eTrek(g, t), dopo = volo; volo = null;
      const metti = (a, b, w, titolo, s2 = '', che = '') => { const f = a <= 0 && b >= 1 ? { ...fetta(t, 0, 1), daKm: 0 } : fetta(t, Math.max(0, a), Math.min(1, b)); cand.push({ w, che, t0: Date.parse(g + 'T00:00:00Z') / 6e4 + f.o, c: f.punti[Math.floor(f.punti.length / 2)], D: { ...base(g, t), ...f, trek, titolo, sotto: [giorno(g), s2 || (dopo ? tx`dopo il volo ${dopo}` : '')].filter(Boolean).join(', '), corsa: corsaDi(f.km, t.m) } }); };
      if (aPiedi(t.m)) { const n = dico(trek ? 'Trekking' : NOMI[t.m]), qui = meta(t.punti); metti(0, 1, trek ? 7 : t.m === 'bici' ? 4.5 : 3 + Math.min(2, t.km / 5), qui ? `${n}, ${qui}` : n); }
      else if (t.km <= 26) metti(0, 1, 2 + t.km / 26, arrivo(t) ? tx`${dico(NOMI[t.m] || NOMI.altro)}, verso ${arrivo(t)}` : dico(NOMI[t.m] || NOMI.altro));
      else { const k = FETTA / t.km, verso = arrivo(t), n = dico(NOMI[t.m] || NOMI.altro); metti(1 - k, 1, 4.2 + Math.min(1.2, t.km / 250), verso ? tx`L'arrivo a ${verso}` : dico('L\'arrivo'), tx`dopo ${quanti(t.km - FETTA)} km`, 'arrivo'); if (t.km > 60) { const m = await piuBello(t, FETTA + 2); metti(m, m + (FETTA + 2) / t.km, 4.2, '', tx`dopo ${quanti(t.km * m)} km`); const z = cand[cand.length - 1]; z.D.titolo = meta(z.D.punti) || n; } metti(0, k, (primo ? 6 : 2.6) + Math.min(1.4, t.km / 300), verso ? tx`${n}, verso ${verso}` : n); primo = false; }
    }
  }
  const presi = []; while (presi.length < quante && cand.length) { cand.sort((a, b) => b.w - a.w); const q = cand.shift(); if (q.w < 1.2) break; presi.push(q); cand.forEach((z) => { if (z.D.m === q.D.m && distanzaKm(z.c, q.c) < 6) z.w *= 0.35; if (z.D.g === q.D.g) z.w *= 0.9; if (z.che && z.che === q.che) z.w *= 0.86; if (z.D.m === q.D.m) z.w *= 0.9; }); } // la stessa strada al ritorno conta meno
  return presi.sort((a, b) => a.t0 - b.t0).map((q) => q.D);
}
export async function apriViaggio3D(v) {
  avviso('Scelgo i pezzi più belli…'); const parti = await tappeDi(v); if (!parti.length) { avviso('Di questo viaggio non ho le strade: qui il 3D non si può fare', { ms: 6000 }); return null; }
  const d = dateViaggio(v), n = d.dal && d.al ? Math.round((Date.parse(d.al) - Date.parse(d.dal)) / 864e5) + 1 : 0, p = passiDelViaggio(v.id), ult = parti[parti.length - 1], prima = parti[0]; prima.sotto = [prima.titolo, prima.sotto].filter(Boolean).join(', '); prima.titolo = v.nome;
  Object.assign(ult, { kmTutti: kmMosse(v), totali: [n > 1 ? [String(n), 'giorni'] : null, ...perMezzo(v.mosse || []).filter((z) => z.km >= 1).slice(0, 4).map((z) => [`${quanti(z.km)} km`, dico(MEZZI[z.m]).toLowerCase()]), p && p.n ? [quanti(p.n), 'passi'] : null].filter(Boolean) }); return apriSorvolo({ parti });
}
