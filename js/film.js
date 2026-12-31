// Il film degli spostamenti: la camera scende dal globo e segue ogni tratta, di un viaggio o di un anno intero.
import { LOC, dico, tx } from './lingua.js';
import { limita, scarica, movimentoRidotto, plurale } from './base.js';
import { h, metti, bottone, apriFoglio, indietro, avviso, foglioAperto } from './fogli.js';
import { icona } from './icone.js';
import { info, mondo, paeseDi, distanzaKm } from './geo.js';
import { dati, viaggioDi, dateViaggio, tappeNeiGiorni, viaggioVero, nelViaggio } from './dati.js';
import { kmPiediViaggio, passiDelViaggio } from './passi.js';
import { conto, chiaveGiro, quotidiani } from './conti.js';
import { sceltaDi, firmaScelta, apriMontaggio } from './montaggio.js';
import { MEZZI, decodifica, snellisci, perMezzo, suRotaia } from './mosse.js';
import { aeroporti, vicinoA, giriDi, catena, titolo } from './giri.js';
import { caricaLuoghi, luogo } from './luoghi.js';
import { TIT, SANS, caratteriPronti, scriviIn, aCapo } from './tela.js';
import { percorsoDi, tratteDelGiorno } from './percorsi.js';
import { Terra, Camera, vett, altezzaPer } from './terra3d.js';
import { Mezzi, TAGLIA, LATO_MEZZI } from './mezzi3d.js';
import * as musica from './musica.js';

const W = 1080, H = 1920, e3 = (v) => 1 - (1 - limita(v, 0, 1)) ** 3, liscio = (v) => { v = limita(v, 0, 1); return v * v * (3 - 2 * v); };
const intero = (v) => Math.round(v).toLocaleString(LOC, { useGrouping: 'always' });
const INIZIO = 3, MAX = 60; // secondi prima della prima tratta, tratte al massimo

// ---------- Che cosa si racconta ----------
const p2 = (z) => [z.lon, z.lat];
function nominatore(aer) {
  const memo = new Map();
  return (p, volo) => { const ch = p.map((v) => v.toFixed(2)).join() + (volo || ''); if (!memo.has(ch)) { const k = paeseDi(p[0], p[1], 15), a = volo && vicinoA(aer, p, volo), z = dati.zona, c = z && distanzaKm(p2(z), p) < 12 ? z : luogo(p, k); memo.set(ch, { n: a ? a[1] : c ? c.n : '', k: k || (c && c.k) || '' }); } return memo.get(ch); };
}
// le tratte di un giro, una dopo l'altra: { m, g, km, punti, da: { n, k }, a: { n, k } }
function tratteGiro(g, nomi) {
  const vola = g.v && (g.v.mosse || []).some((q) => q.m === 'aereo'); // il trasferimento finisce in aeroporto, non «a Budapest»
  if (g.v && (g.v.mosse || []).some((q) => q.p)) return g.v.mosse.map((q) => { if (!q.p) return { m: q.m, g: q.g, km: q.km }; const p = decodifica(q.p), volo = q.m === 'aereo', punti = volo && !q.vera ? [p[0], p[p.length - 1]] : p, r = volo ? 6 : vola ? 3 : 0; return { m: q.m, g: q.g, km: q.km, punti, ...(volo && q.vera ? { rotta: true } : {}), da: nomi(punti[0], r), a: nomi(punti[punti.length - 1], r) }; });
  if (g.t) return g.t.flatMap((t) => {
    const c = [{ n: t.da.n, k: t.da.k, p: p2(t.da), h: t.da.h }, ...(t.s || []).map((z) => ({ n: z.n, k: paeseDi(z.lon, z.lat, 15), p: p2(z), scalo: true })), { n: t.a.n, k: t.a.k, p: p2(t.a), h: t.a.h }], aria = c.slice(1).map((q, i) => distanzaKm(c[i].p, q.p)), tot = aria.reduce((s, v) => s + v, 0) || 1;
    return c.slice(1).map((q, i) => { const volo = t.m === 'aereo' && !((c[i].h && q.scalo) || (c[i].scalo && q.h)); return { m: volo ? 'aereo' : t.m === 'aereo' ? 'auto' : t.m, g: t.g, km: (t.km * aria[i]) / tot, punti: [c[i].p, q.p], da: c[i], a: q }; }); // da casa all'aeroporto non si vola
  });
  return g.c.slice(1).map((q, i) => { const da = g.c[i], km = distanzaKm(da.p, q.p); return { m: km > 400 ? 'aereo' : 'altro', g: g.dal, km, punti: [da.p, q.p], da: { n: da.nome, k: da.k || paeseDi(...da.p, 15) }, a: { n: q.nome, k: q.k || paeseDi(...q.p, 15) } }; });
}
// Un tragitto fra città ha solo i due capi: la strada vera sta nei percorsi di quel giorno. Si usa se passa da tutti e due senza buchi.
async function stradaVera(q) {
  if (q.m === 'aereo' || q.punti.length > 2 || !q.g) return q.punti; const [da, a] = q.punti;
  try {
    const v = await percorsoDi(q.g); if (!v) return q.punti; const p = tratteDelGiorno(v).filter((s) => s.m !== 'aereo').sort((x, y) => x.o - y.o).flatMap((s) => s.punti); if (p.length < 6) return q.punti;
    const max = Math.max(6, Math.min(16, q.km * 0.2)); let m = null; const dA = p.map((c) => distanzaKm(c, da)), dB = p.map((c) => distanzaKm(c, a));
    // l'ultimo punto vicino alla partenza prima di arrivare: così andata e ritorno dello stesso giorno restano separate
    for (let j = 1, i = -1; j < p.length; j++) { if (dA[j - 1] <= max && (i < 0 || dA[j - 1] <= dA[i] + 1 || dB[j - 1] < max)) i = j - 1; if (i >= 0 && dB[j] <= max && (!m || dA[i] + dB[j] < m.d)) m = { i, j, d: dA[i] + dB[j] }; }
    if (!m || m.j - m.i < 4) return q.punti; let l = p.slice(m.i, m.j + 1), km = 0; for (let i = 1; i < l.length; i++) { const d = distanzaKm(l[i - 1], l[i]); if (d > Math.max(12, q.km * 0.25)) return q.punti; km += d; } if (km > q.km * 1.8 + 10 || km < distanzaKm(da, a) * 0.8) return q.punti;
    if (q.da.h) { const c = l[0]; l = l.filter((x) => distanzaKm(x, c) > 1.5); } if (q.a.h && l.length) { const c = l[l.length - 1]; l = l.filter((x) => distanzaKm(x, c) > 1.5); } // vicino a casa la linea si ferma prima
    return l.length > 3 ? l : q.punti;
  } catch (e) { return q.punti; }
}
// Nei viaggi le camminate sotto i 5 km sono solo un numero: la strada fatta in città sta nei percorsi di quel giorno. Si uniscono i pezzi attaccati e si mettono dopo l'arrivo in quella città
const CAMMINATE = 14;
async function conCamminate(l, g, nomi) {
  const d = g.v ? dateViaggio(g.v) : { dal: g.dal, al: g.al }; if (!d.dal) return l; const casa = dati.zona && p2(dati.zona), pezzi = [];
  for (let t = Date.parse(d.dal + 'T12:00:00Z'), n = 0; n < 45; t += 864e5, n++) {
    const gg = new Date(t).toISOString().slice(0, 10); if (gg > (d.al || d.dal)) break; const v = await percorsoDi(gg).catch(() => null); if (!v) continue; const del = []; let u = null;
    tratteDelGiorno(v).forEach((q) => { if (q.m !== 'piedi' || q.punti.length < 2 || q.km > 45 || (g.v && !nelViaggio(g.v, gg, q.o, q.min)) || (casa && distanzaKm(casa, q.punti[0]) < 15)) return; if (u && distanzaKm(u.punti[u.punti.length - 1], q.punti[0]) < 0.8) { u.punti = [...u.punti, ...q.punti]; u.km += q.km; } else { u = { m: 'piedi', g: gg, km: q.km, punti: q.punti.slice(), vera: true }; del.push(u); } });
    pezzi.push(...del.filter((q) => q.km >= 0.8).sort((a, b) => b.km - a.km).slice(0, 2).sort((a, b) => del.indexOf(a) - del.indexOf(b)));
  }
  if (!pezzi.length) return l; const min = pezzi.map((q) => q.km).sort((a, b) => b - a)[CAMMINATE - 1] || 0, buone = pezzi.filter((q) => q.km >= min).slice(0, CAMMINATE), giorni = new Set(buone.map((q) => q.g)); let via = buone.reduce((s, q) => s + q.km, 0);
  const o = l.filter((q) => !(q.m === 'piedi' && q.punti && giorni.has(q.g) && (via -= q.km, true))).map((q) => { if (q.m !== 'piedi' || q.punti || !(via > 0)) return q; const k = Math.min(q.km, via); via -= k; return { ...q, km: q.km - k }; }); // i km restano gli stessi
  for (const q of buone) { q.da = nomi(q.punti[0]); q.a = nomi(q.punti[q.punti.length - 1]); let i = -1; o.forEach((x, k) => { if (!x.punti) return; if (x.g && x.g < q.g) i = Math.max(i, k); if (x.g === q.g && (x.vera || (x.punti && distanzaKm(x.punti[x.punti.length - 1], q.punti[0]) < 12))) i = k; }); o.splice(i + 1, 0, q); }
  return o;
}
// quale: { viaggio: id } | { anno: '2026' } | { giro }. Tutte le tratte, ognuna con la sua chiave: ch è quella che la persona accende e spegne in «Cosa mettere nel film»
export async function raccogli(quale) {
  const aer = await aeroporti(); await caricaLuoghi(); const nomi = nominatore(aer); let giri, nome, sotto = '';
  if (quale.viaggio) { const v = viaggioDi(quale.viaggio), d = dateViaggio(v); let t = v.mosse ? null : giriDi('', aer).find((q) => q.v && q.v.id === v.id); if (!t) t = { v, dal: d.dal, c: catena(v, aer) }; if (t.c.length < 2 && !v.mosse) { const p = tappeNeiGiorni(v); t = { ...t, c: p.map((q) => ({ nome: q.nome, p: p2(q), k: q.paese })) }; } giri = [t]; nome = v.nome; }
  else if (quale.giro) { giri = [quale.giro]; nome = titolo(quale.giro); } else { giri = giriDi(quale.anno, aer); nome = tx`Il mio ${quale.anno}`; sotto = 'sulla mappa'; }
  if (quale.anno) return { giri, nome, sotto, aer, tutte: giri.flatMap((g) => tratteGiro(g, nomi).map((q) => ({ ...q, ch: chiaveGiro(g), ...(g.v ? {} : { giornata: true }) }))) };
  const visti = new Map(), l = await conCamminate(tratteGiro(giri[0], nomi), giri[0], nomi); return { giri, nome, sotto, aer, tutte: l.map((q) => { const k = `${q.g || ''}|${q.m}|${Math.round(q.km * 10) / 10}`, n = visti.get(k) || 0; visti.set(k, n + 1); return { ...q, ch: n ? `${k}#${n}` : k }; }) };
}
export async function racconto(quale) {
  const { giri, nome, sotto, aer, tutte: ogni } = await raccogli(quale), S = sceltaDi(quale), { piedi, km: soglia } = S, tutte = ogni.filter((q) => !S.via.has(q.ch)), quanteVoci = new Set(ogni.map((q) => q.ch)).size, spente = quale.anno ? giri.filter((g) => S.via.has(chiaveGiro(g))).length : ogni.length - tutte.length;
  const viste = tutte.filter((q) => q.punti), mezzi1 = viste.filter((q) => q.m !== 'piedi').map((q) => q.km).sort((x, y) => y - x), corta = Math.max(0.3, Math.min(soglia, mezzi1[0] || 0));
  const senza = !!quale.anno && !S.giornate && tutte.some((q) => !q.giornata && q.punti); // nel film dell'anno si vedono i viaggi; le giornate fuori contano nei chilometri, e si vedono se la persona lo chiede
  let l = tutte.map((q) => ({ ...q, si: !!q.punti && !(senza && q.giornata) && q.km >= (q.m === 'piedi' ? 0.8 : corta) && (q.m !== 'piedi' || !(quale.anno || !piedi)) && (q.vera || distanzaKm(q.punti[0], q.punti[q.punti.length - 1]) > (quale.anno ? Math.min(6, corta) : 0.2)) }));
  const giorni = new Map(); l.forEach((q) => { // a piedi: la camminata più lunga di ogni giorno, lontano da casa
    if (!q.si || q.m !== 'piedi' || q.vera) return; const z = dati.zona, u = giorni.get(q.g); if (q.km < 0.8 || (z && distanzaKm(p2(z), q.punti[0]) < 15) || (u && u.km >= q.km)) { q.si = false; return; } if (u) u.si = false; giorni.set(q.g, q); });
  const n = l.filter((q) => q.si).length; if (n > MAX) { const s = l.filter((q) => q.si).map((q) => q.km).sort((a, b) => b - a)[MAX - 1]; let r = MAX; l = l.map((q) => (q.si && (q.km < s || r-- <= 0) ? { ...q, si: false } : q)); }
  // i chilometri delle tratte che non si vedono entrano in quella dopo
  const passi = []; let resto = 0; l.forEach((q) => { if (!q.si) { resto += q.km; return; } passi.push({ ...q, conta: q.km + resto }); resto = 0; }); for (const q of passi) q.punti = await stradaVera(q); if (passi.length) passi[passi.length - 1].conta += resto;
  // il totale: per un anno è quello di Ricordi, per un viaggio le sue tratte più quello che i passi dicono di aver camminato in più
  let orme = 0, mezzi, km; if (quale.anno) { const q = conto(quale.anno, { via: S.via, aer }), c = S.casa ? await quotidiani(quale.anno).catch(() => null) : null; km = q.km + (c ? c.km : 0); mezzi = c && c.km >= 1 ? [...q.mezzi, { m: 'casa', km: c.km, min: 0 }].sort((a, b) => b.km - a.km) : q.mezzi; orme = Object.entries(dati.passi).reduce((s, [g, x]) => s + (g.startsWith(quale.anno) ? x : 0), 0); if (orme * 0.0007 < q.piedi * 0.7) orme = 0; /* contati solo in pochi giorni: accanto ai km confonderebbero */ }
  else { let extra = 0; const v = quale.viaggio && viaggioDi(quale.viaggio); if (v && viaggioVero(v)) { orme = (passiDelViaggio(v.id) || { n: 0 }).n; extra = Math.max(0, kmPiediViaggio(v) - ogni.filter((q) => q.m === 'piedi').reduce((s, q) => s + q.km, 0)); } km = l.reduce((s, q) => s + q.km, 0) + extra; mezzi = perMezzo([...tutte.map((q) => ({ m: q.m, km: q.km, min: 0 })), ...(extra ? [{ m: 'piedi', km: extra, min: 0 }] : [])]); }
  const somma = passi.reduce((s, q) => s + q.conta, 0); if (somma > 0) passi.forEach((q) => { q.conta *= km / somma; }); // il contatore sale regolare e arriva giusto a quel totale
  const quattro = mezzi.slice(0, 5); if (mezzi.some((q) => q.m === 'piedi') && !quattro.some((q) => q.m === 'piedi')) quattro[4] = mezzi.find((q) => q.m === 'piedi');
  return { voci: quanteVoci, spente, nome, sotto, passi, n, km, paesi: [...new Set(passi.flatMap((q) => [q.da.k, q.a.k]).filter((k) => k && info(k).n))], orme, mezzi: quattro };
}
export const siPuo = (id) => { const v = viaggioDi(id); return !!v && ((v.mosse || []).some((q) => q.p) || tappeNeiGiorni(v).length > (dati.zona ? 0 : 1)); };

// ---------- La scena ----------
const versore = (v) => { const m = Math.hypot(...v) || 1; return v.map((q) => q / m); };
const angolo = (a, b) => Math.acos(limita(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1));
function linea(q) { // { v: vettori, alto, l: lunghezze, tot }
  const volo = q.m === 'aereo'; let v, alto = null;
  if (volo && q.punti.length > 4) { // la rotta che ha detto l'aereo: punti a distanza uguale, con le virate arrotondate; sale nel primo pezzo e scende nell'ultimo
    const p = q.punti.map((c) => vett(...c)), s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + angolo(p[i - 1], p[i])); const tutto = s[s.length - 1] || 1e-6, n = Math.max(40, Math.min(110, Math.round(tutto * 200))); v = []; for (let i = 0, k = 1; i <= n; i++) { const d = (tutto * i) / n; while (k < s.length - 1 && s[k] < d) k++; const u = limita((d - s[k - 1]) / Math.max(1e-9, s[k] - s[k - 1]), 0, 1); v.push(versore(p[k - 1].map((c, j) => c + (p[k][j] - c) * u))); }
    for (let g = 0; g < 3; g++) v = v.map((c, i) => (i && i < v.length - 1 ? versore(c.map((x, j) => x * 0.5 + (v[i - 1][j] + v[i + 1][j]) * 0.25)) : c)); alto = v.map((_, i) => Math.min(0.16, tutto * 0.24) * liscio((i / n) / 0.32) * liscio((1 - i / n) / 0.36));
  } else if (volo) { const a = vett(...q.punti[0]), b = vett(...q.punti[q.punti.length - 1]), w = Math.max(1e-5, angolo(a, b)), n = Math.max(24, Math.min(90, Math.round(w * 90))), s = Math.sin(w); v = []; alto = []; for (let i = 0; i <= n; i++) { const t = i / n, x = Math.sin((1 - t) * w) / s, y = Math.sin(t * w) / s; v.push(versore(a.map((c, k) => c * x + b[k] * y))); alto.push(4 * t * (1 - t) * Math.min(0.16, w * 0.24)); /* la parabola: decolla, sale, scende */ } } else {
    const fine = q.km < 15 ? 0.00012 : 0.002; let p = snellisci(q.punti, fine); if (p.length > 260) p = snellisci(q.punti, fine * 3); if (p.length === 2) p = Array.from({ length: 13 }, (_, i) => { let d = p[1][0] - p[0][0]; if (d > 180) d -= 360; if (d < -180) d += 360; return [p[0][0] + (d * i) / 12, p[0][1] + ((p[1][1] - p[0][1]) * i) / 12]; }); v = p.map((c) => vett(...c)); }
  const l = [0]; for (let i = 1; i < v.length; i++) l.push(l[i - 1] + angolo(v[i - 1], v[i])); return { v, alto, l, tot: l[l.length - 1] || 1e-6 };
}
function lungo(r, t) { const d = r.tot * limita(t, 0, 1); let i = 1; while (i < r.l.length - 1 && r.l[i] < d) i++; const u = limita((d - r.l[i - 1]) / Math.max(1e-9, r.l[i] - r.l[i - 1]), 0, 1), a = r.v[i - 1], b = r.v[i]; return { p: versore(a.map((c, k) => c + (b[k] - c) * u)), alto: r.alto ? r.alto[i - 1] + (r.alto[i] - r.alto[i - 1]) * u : 0, i }; }

// breve: secondi in tutto, senza finale (per il racconto dell'anno)
export function scena(R, { breve = 0 } = {}) {
  const terra = new Terra(W, H), mezzi = new Mezzi(), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d'), cam = new Camera(W, H), S = R.passi, linee = S.map(linea), alt = (km) => altezzaPer(km, W, H);
  // i tempi: tratte lunghe più lente, il tutto entro un minuto
  const inizio = breve ? 1.6 : INIZIO, fine = breve ? 2.2 : musica.FINALE, grezzi = S.map((q) => (q.m === 'piedi' || q.m === 'bici' ? 2.3 : q.m === 'aereo' ? 1.7 + Math.min(1.6, Math.sqrt(q.km) * 0.03) : 1.2 + Math.min(1.7, Math.sqrt(q.km) * 0.055))), PAUSA = 0.4, somma = grezzi.reduce((s, v) => s + v + PAUSA, 0), spazio = breve ? breve - inizio - fine : Math.min(R.passi.length > 25 ? 56 : 48, somma), tot0 = inizio + spazio + fine, durata = breve || 2 * Math.ceil(tot0 / 2), z = (durata - inizio - fine) / somma;
  let t0 = inizio; const tempi = S.map((_, i) => { const a = t0, b = a + grezzi[i] * z; t0 = b + PAUSA * z; return { a, b, c: t0 }; }), stop = durata - fine; let km = 0; const prima = S.map((q) => { const v = km; km += q.conta; return v; });
  // tutto il giro in un colpo d'occhio
  const tutti = linee.flatMap((r) => r.v.filter((_, i) => i % 6 === 0 || i === r.v.length - 1)), centro = versore(tutti.reduce((s, v) => s.map((c, k) => c + v[k]), [0, 0, 0])), raggio = Math.max(0.012, ...tutti.map((v) => angolo(v, centro))), hTutto = limita(alt(raggio * 6371 * 2.5), 0.05, raggio > 0.7 ? 4.3 : 3.3);
  const sud = (p, d) => { const n = [-p[0] * p[2], -p[1] * p[2], 1 - p[2] * p[2]], m = Math.hypot(...n) || 1; return versore(p.map((c, k) => c + (n[k] / m) * d)); }; // sposta il centro verso nord: la mappa scende e lascia posto ai numeri
  // ---------- la camera, calcolata una volta per tutte: insegue la testa della linea con un po' di inerzia
  const HZ = 60, FOTO = Math.ceil(durata * HZ) + 2, P = new Float64Array(FOTO * 3), Q = new Float64Array(FOTO), G = new Float64Array(FOTO), I = new Float64Array(FOTO), MIN = { piedi: 2.6, bici: 5, metro: 5, tram: 5, auto: 6, bus: 6, altro: 8, nave: 20, treno: 24, aereo: 190 }, largo = S.map((q, i) => { const l = linee[i], km = q.m === 'piedi' || q.m === 'bici' ? 2 * 6371 * Math.max(...l.v.map((v) => angolo(v, l.v[0]))) : l.tot * 6371; return limita(km * (q.m === 'aereo' ? 1.15 : 1.5), MIN[q.m] || 80, 9000); }); let testaT = 0;
  const stato = (t) => { if (t < inizio) return { i: 0, u: 0 }; if (t >= stop) return { i: S.length - 1, u: 1, fine: true }; while (testaT < S.length - 1 && t >= tempi[testaT].c) testaT++; while (testaT > 0 && t < tempi[testaT].a) testaT--; const q = tempi[testaT]; return { i: testaT, u: liscio((t - q.a) / (q.b - q.a)) }; };
  // La regia: a terra si guarda da dietro, un po' di traverso; in volo si parte bassi dietro la coda, si gira attorno all'aereo in quota e si cade sulla città d'arrivo.
  // Torna [verso dove si guarda, quanto si è inclinati, altezza]
  const regia = ({ i, u }, hh) => {
    const r = linee[i], volo = S[i].m === 'aereo', d = volo ? 0.2 : 0.12, a = lungo(r, Math.max(0, u - d)).p, b = lungo(r, Math.min(1, u + d)).p, p = lungo(r, u).p, e = versore([-p[1], p[0], 1e-9]), n = [p[1] * e[2] - p[2] * e[1], p[2] * e[0] - p[0] * e[2], p[0] * e[1] - p[1] * e[0]], f = b.map((v, k) => v - a[k]), rotta = Math.atan2(f[0] * e[0] + f[1] * e[1] + f[2] * e[2], f[0] * n[0] + f[1] * n[1] + f[2] * n[2]), lato = i % 2 ? 1 : -1;
    if (movimentoRidotto()) return [0, 0.5, hh]; const cade = liscio((u - 0.8) / 0.2);
    if (volo) return [0.95 * Math.sin(rotta) * (1 - cade * 0.7) + lato * 0.75 * Math.sin(Math.PI * u), 1.02 - 0.5 * Math.sin(Math.PI * limita(u, 0, 1)) - 0.62 * cade, hh * (0.62 + 0.5 * Math.sin(Math.PI * u))];
    return [0.8 * Math.sin(rotta) + lato * 0.22 * Math.sin(Math.PI * u), 0.88 - 0.34 * cade, hh];
  };
  { let p = linee[0].v[0].slice(), vp = [0, 0, 0], lh = Math.log(breve ? 1.2 : 3.3), vh = 0, gi = 0, vg = 0, ic = 0.2, vi = 0; const partenza = sud(p, -0.12); p = partenza.slice(); const dt = 1 / HZ;
    for (let f = 0; f < FOTO; f++) {
      const t = f * dt, s = stato(t + 0.12); let m = lungo(linee[s.i], s.u).p, hh = alt(largo[s.i]), wp = 5.2, wh = 4.2, mg = 0, mi = 0.2;
      if (t < inizio) { const k = liscio((t - (breve ? 0 : 0.9)) / (inizio - (breve ? 0 : 0.9))); m = versore(partenza.map((c, j) => c + (linee[0].v[0][j] - c) * k)); hh = Math.exp(Math.log(breve ? 1.2 : 3.3) * (1 - k) + Math.log(alt(largo[0])) * k); wp = 7; wh = 7; }
      else if (s.fine) { hh = hTutto; m = sud(centro, Math.min(0.35, raggio * (breve ? 0 : 0.42))); wp = 0.5 + 2.3 * liscio((t - stop) / 1.3); wh = 2.6; }
      else { const poi = S[s.i + 1] ? largo[s.i + 1] : largo[s.i], qui = Math.max(Math.min(largo[s.i] * 0.55, poi), Math.min(largo[s.i], MIN[S[s.i].m] || 80)); hh = alt(limita(largo[s.i] + (qui - largo[s.i]) * liscio((s.u - 0.55) / 0.45), 2, 9000)); [mg, mi, hh] = regia(s, hh); }
      // molla smorzata: niente scatti fra una tratta e l'altra
      for (let j = 0; j < 3; j++) { const a = wp * wp * (m[j] - p[j]) - 2 * wp * vp[j]; vp[j] += a * dt; } p = versore(p.map((c, j) => c + vp[j] * dt)); const a = wh * wh * (Math.log(hh) - lh) - 2 * wh * vh; vh += a * dt; lh += vh * dt; P.set(p, f * 3); Q[f] = lh; vg += (6.2 * (mg - gi) - 4.9 * vg) * dt; gi += vg * dt; vi += (9 * (mi - ic) - 6 * vi) * dt; ic += vi * dt; G[f] = gi; I[f] = ic;
    } }
  const metti3 = (t, c = cam) => { const f = limita(t * HZ, 0, FOTO - 1.001), i = Math.floor(f), u = f - i, v = [0, 1, 2].map((j) => P[i * 3 + j] * (1 - u) + P[i * 3 + 3 + j] * u), hq = Math.exp(Q[i] * (1 - u) + Q[i + 1] * u); c.grezzo = 1 + limita(Math.abs(Q[i + 1] - Q[i]) * HZ - 0.5, 0, 1.4); /* mentre si scende o si sale in fretta bastano foto meno fitte */ const giu = liscio(1 - (hq - 0.2) / 1.1) * (1 - liscio((t - stop) / 2)); return c.metti(v, hq, (I[i] * (1 - u) + I[i + 1] * u) * giu, (G[i] * (1 - u) + G[i + 1] * u) * giu); };
  // ---------- coste
  const coste = mondo.coste().map((i) => fatti(mondo.archi[i])), conf = mondo.confini().map((i) => fatti(mondo.archi[i]));
  function fatti(a) { const v = []; for (let i = 0; i < a.length; i += 2) v.push(vett(a[i], a[i + 1])); const c = versore(v.reduce((s, q) => s.map((w, k) => w + q[k]), [0, 0, 0])); return { v, c, r: Math.max(...v.map((q) => angolo(q, c))) }; }
  const traccia = (x, v, da = 0, a = v.length, alto = null, coda = null) => { let su = false; for (let i = da; i < a; i++) { const s = cam.su(v[i], alto ? alto[i] : 0); if (s[2]) { if (su) x.lineTo(s[0], s[1]); else x.moveTo(s[0], s[1]); } su = s[2]; } if (coda && su) x.lineTo(coda[0], coda[1]); };
  const vicino = (c, r) => angolo(c, cam.P) < r + cam.vista;
  linee.forEach((r) => { r.c = versore(r.v.reduce((s, q) => s.map((w, k) => w + q[k]), [0, 0, 0])); r.r = Math.max(...r.v.map((q) => angolo(q, r.c))); });
  // ---------- scritte
  const cifre = (x, t, X, Y, px) => { x.font = `700 ${px}px ${SANS}`; const l = Math.max(...'0123456789'.split('').map((c) => x.measureText(c).width)); [...t].forEach((c) => { const w = /\d/.test(c) ? l : x.measureText(c).width; x.textAlign = 'center'; x.fillText(c, X + w / 2, Y); X += w; }); x.textAlign = 'left'; return X; }; // cifre larghe uguali: il numero non balla mentre sale
  const ombra = (x, si) => { x.shadowColor = si ? 'rgba(0,0,0,.55)' : 'transparent'; x.shadowBlur = si ? 18 : 0; };
  const tondo = (x, X, Y, w, hh, r) => { x.beginPath(); if (x.roundRect) x.roundRect(X, Y, w, hh, r); else x.rect(X, Y, w, hh); };
  const cartello = (x, q, s, al, su) => {
    if (al <= 0.01 || !q.n) return; x.save(); x.globalAlpha = al; const k = info(q.k); let px = 58; x.font = `700 ${px}px ${SANS}`; let n = q.n; while (x.measureText(n).width > 700 && px > 38) { px -= 2; x.font = `700 ${px}px ${SANS}`; } while (x.measureText(n).width > 720 && n.length > 4) n = n.slice(0, -2).trim() + '…';
    const lw = x.measureText(n).width; x.font = `500 34px ${SANS}`; const w = Math.max(lw, k.n ? x.measureText(k.n).width : 0) + (k.n ? 178 : 72), hh = 156, X = limita(s[0] - w / 2, 36, W - 36 - w), Y = s[1] - hh - 74 + (1 - su) * 22;
    x.strokeStyle = 'rgba(255,255,255,.65)'; x.lineWidth = 3; x.beginPath(); x.moveTo(s[0], Y + hh); x.lineTo(s[0], s[1] - 20); x.stroke();
    x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 26; x.shadowOffsetY = 8; tondo(x, X, Y, w, hh, 30); x.fillStyle = 'rgba(12,16,22,.93)'; x.fill(); x.shadowColor = 'transparent'; x.lineWidth = 2; x.strokeStyle = 'rgba(255,255,255,.14)'; x.stroke();
    let tX = X + 36; if (k.n) { x.font = `76px ${SANS}`; x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.fillText(k.f, X + 30, Y + hh / 2 + 4); x.textBaseline = 'alphabetic'; tX = X + 142; }
    x.fillStyle = '#fff'; x.font = `700 ${px}px ${SANS}`; x.fillText(n, tX, Y + (k.n ? 76 : 98)); if (k.n) { x.fillStyle = '#c3cad4'; x.font = `500 34px ${SANS}`; x.fillText(q.sotto || k.n, tX, Y + 122); } x.restore();
  };
  const nodo = (x, s, r, vivo) => { x.beginPath(); x.arc(s[0], s[1], r + 4, 0, 7); x.fillStyle = 'rgba(8,14,26,.75)'; x.fill(); x.beginPath(); x.arc(s[0], s[1], r, 0, 7); x.fillStyle = '#fff'; x.fill(); x.beginPath(); x.arc(s[0], s[1], r * 0.62, 0, 7); x.fillStyle = vivo ? '#1c6cf0' : '#5c9dfa'; x.fill(); };
  const disegni = new Map(), segno = (m) => { if (!disegni.has(m)) { const p = new Path2D(); [...icona(m === 'altro' ? 'percorso' : m).children].forEach((e) => { const a = (n) => +(e.getAttribute(n) || 0); if (e.tagName === 'path') p.addPath(new Path2D(e.getAttribute('d'))); else if (e.tagName === 'circle') { p.moveTo(a('cx') + a('r'), a('cy')); p.arc(a('cx'), a('cy'), a('r'), 0, 7); } else if (e.tagName === 'rect') { if (p.roundRect) p.roundRect(a('x'), a('y'), a('width'), a('height'), a('rx')); else p.rect(a('x'), a('y'), a('width'), a('height')); } }); disegni.set(m, p); } return disegni.get(m); };
  const tondino = (x, m, s, al) => { if (al <= 0.01) return; x.save(); x.globalAlpha = al; x.translate(s[0], s[1]); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 16; x.shadowOffsetY = 6; { x.beginPath(); x.arc(0, 0, 40, 0, 7); x.fillStyle = '#fff'; x.fill(); x.shadowColor = 'transparent'; x.scale(2, 2); x.translate(-12, -12); x.lineWidth = 1.9; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#1457c9'; x.stroke(segno(m)); } x.restore(); };
  // ---------- i mezzi in 3D: un modello posato sulla linea, visto dalla stessa camera, un po' più di lato perché si riconosca
  const VAGONI = 3, sullaVista = (v, U, F) => [v[0] * cam.E[0] + v[1] * cam.E[1] + v[2] * cam.E[2], v[0] * U[0] + v[1] * U[1] + v[2] * U[2], -(v[0] * F[0] + v[1] * F[1] + v[2] * F[2])];
  function mezzo3d(x, q, r, u, t, i) {
    const inc = Math.acos(limita(-(cam.F[0] * cam.P[0] + cam.F[1] * cam.P[1] + cam.F[2] * cam.P[2]), -1, 1)), e = limita(0.95 - inc, 0.12, 0.6), ce = Math.cos(e), se = Math.sin(e), Fv = cam.F.map((v, k) => v * ce + cam.U[k] * se), Uv = cam.U.map((v, k) => v * ce - cam.F[k] * se);
    const volo = !!r.alto, treno = suRotaia(q.m), k0 = TAGLIA[q.m] * (volo ? 0.55 + 0.6 * Math.sin(Math.PI * u) : 1) * liscio(u / 0.05) * liscio((1 - u) / 0.04); if (k0 < 2) return;
    const testa = lungo(r, u), dist = Math.hypot(...testa.p.map((v, k) => v * (1 + testa.alto) - cam.C[k])), ppr = H / 2 / 0.36397 / dist, S0 = cam.su(testa.p, testa.alto); if (!S0[2]) return;
    // strada fatta in pixel, per ruote, gambe e bielle: cresce sempre allo stesso modo, anche mentre la camera si avvicina
    const giri = (t - tempi[i].a) * (q.m === 'piedi' ? 2.6 : q.m === 'bici' ? 3 : 4.2), assi = (uu, finestra) => {
      const du = finestra / ppr / r.tot, a = lungo(r, Math.max(0, uu - du)), b = lungo(r, Math.min(1, uu + du)), p = lungo(r, uu), su = p.p; let f = b.p.map((v, k) => v - a.p[k]); const c = f[0] * su[0] + f[1] * su[1] + f[2] * su[2]; f = versore(f.map((v, k) => v - c * su[k]));
      let alza = 0; if (volo) alza = limita(Math.cos(Math.PI * uu) * 0.5, -0.3, 0.42) * liscio(uu / 0.08) * liscio((1 - uu) / 0.05); // muso su in partenza, giù in arrivo
      const sin = [su[1] * f[2] - su[2] * f[1], su[2] * f[0] - su[0] * f[2], su[0] * f[1] - su[1] * f[0]], C = Math.cos(alza), Z = Math.sin(alza), av = f.map((v, k) => v * C + su[k] * Z), al = su.map((v, k) => v * C - f[k] * Z);
      return [av, sin, al].map((v) => sullaVista(v, Uv, Fv)); };
    const l = [], metti = (nome, uu, k) => { const p = lungo(r, uu), s = cam.su(p.p, p.alto); l.push({ nome, assi: assi(uu, volo ? 40 : treno ? 44 : 60), x: s[0] - S0[0], y: s[1] - S0[1] - (q.m === 'auto' || q.m === 'bus' ? Math.abs(Math.sin(t * 17)) * 1.6 : q.m === 'piedi' ? Math.abs(Math.sin(giri * 3.1)) * 4 : 0), k, giri }); };
    metti(treno ? 'treno' : q.m, u, k0); if (treno) for (let v = 1; v <= VAGONI; v++) { const d = (v * TAGLIA.treno * 2.06) / ppr / r.tot, uu = u - d; if (uu > 0) metti('vagone', uu, TAGLIA.treno * liscio(uu / 0.04) * liscio((1 - u) / 0.04)); } // i vagoni escono dalla stazione uno alla volta
    const M = LATO_MEZZI / 2; if (volo) { const g = cam.su(testa.p, 0), o = l[0]; x.globalAlpha = 0.3; x.drawImage(mezzi.disegna([{ ...o, k: o.k * 0.8 }], t, true), g[0] - M, g[1] - M); } else { x.globalAlpha = 0.34; x.drawImage(mezzi.disegna(l, t, true), S0[0] - M + 5, S0[1] - M + 5); } x.globalAlpha = 1;
    // ciuf ciuf: ogni sbuffo nasce al camino, sale e si allarga. Dipende solo dal tempo, così il video è uguale all'anteprima
    const fumo = (davanti) => { if (!treno && q.m !== 'nave') return; const ogni = treno ? 0.15 : 0.3, vita = treno ? 1.1 : 1.6, A = treno ? [0.62, 1.2] : [-0.4, 1.1]; for (let n = Math.floor(t / ogni); n * ogni > t - vita; n--) { const tn = n * ogni, w = tempi[i]; if (tn < w.a || tn > w.b) continue; const eta = (t - tn) / vita; if (davanti !== eta < 0.45) continue; const un = liscio((tn - w.a) / (w.b - w.a)), p = lungo(r, un), s = cam.su(p.p), z = assi(un, 26), k = TAGLIA[q.m] * liscio(un / 0.05), rn = Math.sin(n * 12.9898) * 0.5; const X = s[0] + (z[0][0] * A[0] + z[2][0] * (A[1] + eta * 1.5)) * k + rn * 26 * eta, Y = s[1] - (z[0][1] * A[0] + z[2][1] * (A[1] + eta * 1.5)) * k; x.globalAlpha = 0.9 * (1 - eta) ** 1.3 * Math.min(1, u > 0.97 ? (1 - u) / 0.03 : 1); x.fillStyle = eta < 0.3 ? '#ffffff' : '#eef1f5'; for (const [a, b, c] of [[0, 0, 1], [-0.7, 0.25, 0.72], [0.72, 0.18, 0.66], [0.1, -0.6, 0.7]]) { const R0 = k * (0.14 + eta * 0.42); x.beginPath(); x.arc(X + a * R0, Y + b * R0, R0 * c, 0, 7); x.fill(); } } x.globalAlpha = 1; };
    fumo(false); x.drawImage(mezzi.disegna(l, t), S0[0] - M, S0[1] - M); fumo(true);
  }
  // ---------- la luce e il fuoco: un sole basso fermo sul mondo, che gira quando gira la camera; lontano e sotto i piedi la foto sfuma, il mezzo resta nitido
  const pc = document.createElement('canvas'), pw = Math.round(W / 9), ph = Math.round(H / 9); pc.width = pw; pc.height = ph; const px = pc.getContext('2d'), partenzaLuce = () => cam.h < 0.9;
  function luce(x, foto) {
    const vicini = liscio((0.9 - cam.h) / 0.6), inc = Math.acos(limita(-(cam.F[0] * cam.P[0] + cam.F[1] * cam.P[1] + cam.F[2] * cam.P[2]), -1, 1)), forza = vicini * liscio((inc - 0.3) / 0.4);
    if (forza > 0.03) { px.globalCompositeOperation = 'copy'; px.drawImage(foto, 0, 0, pw, ph); const g = px.createLinearGradient(0, 0, 0, ph); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.2, 'rgba(0,0,0,.75)'); g.addColorStop(0.36, 'rgba(0,0,0,0)'); g.addColorStop(0.72, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.9)'); px.globalCompositeOperation = 'destination-in'; px.fillStyle = g; px.fillRect(0, 0, pw, ph); x.globalAlpha = forza; x.imageSmoothingQuality = 'high'; x.drawImage(pc, 0, 0, W, H); x.globalAlpha = 1;
      const f = x.createLinearGradient(0, 0, 0, H * 0.42); f.addColorStop(0, `rgba(188,208,236,${0.5 * forza})`); f.addColorStop(1, 'rgba(188,208,236,0)'); x.fillStyle = f; x.fillRect(0, 0, W, H * 0.42); } // l'aria fra noi e l'orizzonte
    const [lon] = [Math.atan2(cam.P[1], cam.P[0])], est = [-Math.sin(lon), Math.cos(lon), 0], nord = [cam.P[1] * est[2] - cam.P[2] * est[1], cam.P[2] * est[0] - cam.P[0] * est[2], cam.P[0] * est[1] - cam.P[1] * est[0]], sole = est.map((v, k) => v * -0.82 + nord[k] * 0.57), sx = sole[0] * cam.E[0] + sole[1] * cam.E[1] + sole[2] * cam.E[2], sy = sole[0] * cam.U[0] + sole[1] * cam.U[1] + sole[2] * cam.U[2];
    x.save(); x.globalCompositeOperation = 'soft-light'; const X = W / 2 + sx * W * 0.75, Y = H / 2 - sy * H * 0.55, g = x.createRadialGradient(X, Y, 0, X, Y, H * 0.95); g.addColorStop(0, `rgba(255,214,150,${0.85 * vicini})`); g.addColorStop(0.45, `rgba(255,190,120,${0.28 * vicini})`); g.addColorStop(1, `rgba(24,40,84,${0.42 * vicini})`); x.fillStyle = g; x.fillRect(0, 0, W, H); x.restore();
  }
  // ---------- le nuvole: ferme sulla rotta a mezza quota, l'aereo ci passa sopra
  const batuffolo = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const b = c.getContext('2d'); [[64, 70, 40], [40, 76, 26], [88, 78, 28], [56, 54, 26], [78, 58, 22]].forEach(([a, d, r]) => { const g = b.createRadialGradient(a, d, 0, a, d, r); g.addColorStop(0, 'rgba(255,255,255,.62)'); g.addColorStop(1, 'rgba(255,255,255,0)'); b.fillStyle = g; b.fillRect(0, 0, 128, 128); }); return c; })();
  const nuvole = linee.map((r, i) => { if (!r.alto) return null; const caso = (n) => { const v = Math.sin((i + 1) * 91.7 + n * 47.3) * 9631.7; return v - Math.floor(v); }; return Array.from({ length: 22 }, (_, k) => { const u = 0.06 + 0.88 * ((k + caso(k)) / 22), q = lungo(r, u), v = lungo(r, Math.min(1, u + 0.02)).p.map((z, j) => z - q.p[j]), s = versore([q.p[1] * v[2] - q.p[2] * v[1], q.p[2] * v[0] - q.p[0] * v[2], q.p[0] * v[1] - q.p[1] * v[0]]), w = (caso(k + 50) - 0.5) * Math.min(0.16, r.tot * 0.42); return { p: versore(q.p.map((z, j) => z + s[j] * w)), alto: q.alto * (0.35 + 0.35 * caso(k + 90)), g: 0.5 + caso(k + 130) }; }); });
  const cielo = (x, i, u) => { const l = nuvole[i]; if (!l) return; const al = liscio(u / 0.12) * liscio((1 - u) / 0.12); if (al < 0.02) return; x.save(); l.forEach((n) => { const s = cam.su(n.p, n.alto); if (!s[2]) return; const dist = Math.hypot(...n.p.map((v, k) => v * (1 + n.alto) - cam.C[k])), k = limita((n.g * linee[i].tot * 0.14 * H) / 0.72 / dist, 40, 620); if (s[0] < -k || s[0] > W + k || s[1] < -k || s[1] > H + k) return; x.globalAlpha = al * 0.8; x.drawImage(batuffolo, s[0] - k / 2, s[1] - k * 0.3, k, k * 0.6); }); x.restore(); };
  const stelle = Array.from({ length: 160 }, (_, i) => { const r = (n) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5; return v - Math.floor(v); }; return [r(1) * W, r(2) * H, 0.6 + r(3) * 1.7, 0.2 + r(4) * 0.6]; });

  function disegna(x, t) {
    t = limita(t, 0, durata - 0.001); metti3(t); const s = stato(t), fin = t >= stop, tf = t - stop; x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.fillStyle = '#04060b'; x.fillRect(0, 0, W, H);
    // cielo e aria attorno al globo
    const d = cam.disco(), aria = limita((cam.h - 0.5) / 0.8, 0, 1); if (d && aria > 0) { x.fillStyle = '#fff'; stelle.forEach(([a, b, r, o]) => { x.globalAlpha = o * aria; x.fillRect(a, b, r, r); }); x.globalAlpha = aria; const g = x.createRadialGradient(d[0], d[1], d[2] * 0.97, d[0], d[1], d[2] * 1.16); g.addColorStop(0, 'rgba(98,160,255,.75)'); g.addColorStop(0.25, 'rgba(60,120,230,.3)'); g.addColorStop(1, 'rgba(30,70,160,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalAlpha = 1; }
    { const foto = terra.disegna(cam); x.drawImage(foto, 0, 0); if (partenzaLuce(t)) luce(x, foto, t); }
    if (d && aria > 0) { x.globalAlpha = aria; const g = x.createRadialGradient(d[0] - d[2] * 0.25, d[1] - d[2] * 0.3, d[2] * 0.3, d[0], d[1], d[2]); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.75, 'rgba(0,4,16,.28)'); g.addColorStop(1, 'rgba(70,130,240,.38)'); x.beginPath(); x.arc(d[0], d[1], d[2], 0, 7); x.fillStyle = g; x.fill(); x.globalAlpha = 1; }
    // coste e confini: da vicino la foto è più precisa della linea, che si spegne
    const largoKm = cam.h * 6371 * 2 * cam.tx, ac = limita((largoKm - 230) / 350, 0, 1) * (1 - aria * 0.65); x.lineJoin = x.lineCap = 'round';
    if (ac > 0.02) { x.beginPath(); coste.forEach((q) => { if (vicino(q.c, q.r)) traccia(x, q.v); }); x.lineWidth = 2.2; x.strokeStyle = `rgba(214,228,244,${0.62 * ac})`; x.stroke(); x.beginPath(); conf.forEach((q) => { if (vicino(q.c, q.r)) traccia(x, q.v); }); x.lineWidth = 1.4; x.strokeStyle = `rgba(230,236,244,${0.26 * ac})`; x.stroke(); }
    // velo sopra e sotto, per leggere le scritte
    let g = x.createLinearGradient(0, 0, 0, 620); g.addColorStop(0, 'rgba(2,5,10,.78)'); g.addColorStop(1, 'rgba(2,5,10,0)'); x.fillStyle = g; x.fillRect(0, 0, W, 620); g = x.createLinearGradient(0, H - 480, 0, H); g.addColorStop(0, 'rgba(2,5,10,0)'); g.addColorStop(1, 'rgba(2,5,10,.8)'); x.fillStyle = g; x.fillRect(0, H - 480, W, 480);
    if (fin && !breve) { x.fillStyle = `rgba(2,5,10,${0.34 * liscio(tf / 1.6)})`; x.fillRect(0, 0, W, H); }
    // le linee: quelle fatte, poi quella in corso
    const partito = t >= inizio, pieno = fin ? 1 : 0.8, via = (r, da, a, coda) => { x.beginPath(); traccia(x, r.v, da, a, r.alto, coda); }, stendi = (volo, al, forte, m) => { if (m === 'piedi') { x.lineWidth = 9; x.setLineDash([1, 19]); x.strokeStyle = `rgba(10,30,80,${0.6 * al})`; x.lineWidth = 15; x.stroke(); x.strokeStyle = `rgba(255,255,255,${al})`; x.lineWidth = 9; x.stroke(); x.setLineDash([]); return; } x.strokeStyle = `rgba(40,110,255,${0.3 * al})`; x.lineWidth = volo ? 13 : 17; x.stroke(); x.strokeStyle = `rgba(${forte ? '142,192,255' : '112,170,250'},${al})`; x.lineWidth = volo ? 4.5 : 7; x.stroke(); if (m === 'treno') { x.setLineDash([3, 15]); x.lineCap = 'butt'; x.strokeStyle = `rgba(255,255,255,${0.85 * al})`; x.lineWidth = 13; x.stroke(); x.setLineDash([]); x.lineCap = 'round'; } };
    let testa = null;
    if (partito) { linee.forEach((r, i) => { if (i > s.i || (i === s.i && !fin && s.u < 1) || !vicino(r.c, r.r + 0.02)) return; via(r, 0, r.v.length); stendi(!!r.alto, pieno * (r.alto ? 0.8 : 1), false, S[i].m); });
      if (!fin) { const r = linee[s.i], q = lungo(r, s.u); testa = cam.su(q.p, q.alto); if (s.u < 1) { via(r, 0, q.i, testa[2] ? testa : null); if (r.alto) { x.strokeStyle = 'rgba(4,10,24,.35)'; x.lineWidth = 6; const v = r.alto; r.alto = null; via(r, 0, q.i, cam.su(q.p)); r.alto = v; x.stroke(); via(r, 0, q.i, testa[2] ? testa : null); } /* l'ombra della rotta a terra */ stendi(!!r.alto, 1, true, S[s.i].m); } } }
    // le città già toccate
    const fatte = new Map(); if (partito) S.forEach((q, i) => { if (i > s.i) return; const r = linee[i]; if (!fatte.has(q.da.n + q.da.k)) fatte.set(q.da.n + q.da.k, r.v[0]); if (i < s.i || s.u >= 0.999 || fin) fatte.set(q.a.n + q.a.k, r.v[r.v.length - 1]); });
    const ultimo = S[s.i], chU = ultimo.a.n + ultimo.a.k; fatte.forEach((v, ch) => { const p = cam.su(v); if (p[2]) nodo(x, p, fin ? 9 : ch === chU ? 17 : 11, ch === chU && !fin); });
    // il mezzo in cammino e il cartello all'arrivo
    if (partito && !fin) cielo(x, s.i, s.u);
    if (testa && testa[2]) { if (TAGLIA[ultimo.m]) mezzo3d(x, ultimo, linee[s.i], s.u, t, s.i); else tondino(x, ultimo.m, testa, limita(s.u / 0.06, 0, 1) * limita((1 - s.u) / 0.05, 0, 1)); }
    S.forEach((q, i) => { if (Math.abs(i - s.i) > 1 || !partito) return; const c = tempi[i], arrivo = c.a + (c.b - c.a) * 0.8, poi = i < S.length - 1 ? c.c + 0.18 : stop + 0.3, al = Math.min((t - arrivo) / 0.22, (poi - t) / 0.2); if (al <= 0) return; const p = cam.su(linee[i].v[linee[i].v.length - 1]); if (p[2]) cartello(x, q.m === 'piedi' ? { ...q.a, sotto: tx`${q.km.toLocaleString(LOC, { maximumFractionDigits: 1 })} km a piedi` } : q.a, p, limita(al, 0, 1), e3((t - arrivo) / 0.35)); });
    { const al = limita(Math.min((t - inizio + 0.7) / 0.25, (tempi[0].a + (tempi[0].b - tempi[0].a) * 0.35 - t) / 0.25), 0, 1), p = cam.su(linee[0].v[0]); if (al > 0 && p[2]) { nodo(x, p, 17 * al, true); cartello(x, S[0].da, p, al, al); } }
    // chilometri
    const fatti2 = !partito ? 0 : fin ? R.km : prima[s.i] + ultimo.conta * s.u, X0 = 76, Y0 = 330; ombra(x, true); x.fillStyle = '#fff'; const X1 = cifre(x, intero(fatti2), X0, Y0, 128); x.fillStyle = '#dfe5ee'; x.font = `500 50px ${SANS}`; x.fillText('km', X1 + 20, Y0);
    if (partito && !fin && ultimo.g) { const c = tempi[s.i]; x.globalAlpha = limita((t - c.a) / 0.15, 0, 1); x.fillStyle = '#c9d6e8'; x.font = `500 40px ${SANS}`; x.fillText([dico(MEZZI[ultimo.m]), new Date(ultimo.g + 'T12:00:00').toLocaleDateString(LOC, { day: 'numeric', month: 'long' })].filter((q, i) => q && (i || ultimo.m !== 'altro')).join(', '), X0 + 4, Y0 + 66); x.globalAlpha = 1; }
    // titolo
    if (!breve && t < inizio) { const al = limita(Math.min(t / 0.35 + 0.35, (inizio - 0.55 - t) / 0.35), 0, 1); if (al > 0) { x.globalAlpha = al; x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = `700 104px ${TIT}`; const r = aCapo(x, R.nome, W - 150).slice(0, 4), y = H * 0.5 - (r.length - 1) * 60; r.forEach((q, i) => { scriviIn(x, q, W / 2, y + i * 122, W - 130, 700, 104, TIT, 'center'); }); if (R.sotto) { x.font = `500 60px ${TIT}`; x.fillText(dico(R.sotto), W / 2, y + r.length * 122 - 22); } x.textAlign = 'left'; x.globalAlpha = 1; } }
    // riepilogo
    if (fin && !breve) {
      const riga = (i) => e3((tf - 0.7 - i * 0.18) / 0.5), giro = R.km / 40075, sX = (al) => X0 + (1 - al) * -30; let y = Y0 + 84;
      const scr = (tt, i, px, peso, col) => { const al = riga(i); x.globalAlpha = al; x.fillStyle = col; scriviIn(x, tt, sX(al), y, W - 150, peso, px, SANS); x.globalAlpha = 1; };
      scr([plurale(R.n, 'tratta', 'tratte'), plurale(R.paesi.length, 'paese', 'paesi')].join(' · '), 0, 54, 700, '#fff'); y += 66;
      if (R.km >= 400) { scr(giro >= 1 ? tx`${giro.toLocaleString(LOC, { maximumFractionDigits: 1 })} volte il giro del mondo` : tx`il ${Math.max(1, Math.round(giro * 100))}% del giro del mondo`, 1, 42, 500, '#8fc0ff'); y += 78; }
      scr(R.paesi.slice(0, 12).map((k) => info(k).f).join(' ') + (R.paesi.length > 12 ? ` +${R.paesi.length - 12}` : ''), 2, 62, 500, '#fff'); y += 88;
      const max = R.mezzi.length ? R.mezzi[0].km : 1; R.mezzi.forEach((q, i) => { const al = riga(3 + i); if (al <= 0) return; x.globalAlpha = al; x.save(); x.shadowBlur = 0; x.translate(X0, y - 38); x.scale(1.9, 1.9); x.lineWidth = 1.8; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#fff'; x.stroke(segno(q.m)); x.restore(); x.fillStyle = '#fff'; x.font = `500 42px ${SANS}`; x.fillText(dico(q.m === 'casa' ? 'Tutti i giorni' : MEZZI[q.m]) + (q.m === 'piedi' && R.orme ? `, ${intero(R.orme * al)} ${dico('passi')}` : ''), X0 + 64, y); x.textAlign = 'right'; x.font = `700 42px ${SANS}`; x.fillText(`${intero(q.km * al)} km`, X0 + 640, y); x.textAlign = 'left'; ombra(x, false); tondo(x, X0, y + 20, 640, 6, 3); x.fillStyle = 'rgba(255,255,255,.2)'; x.fill(); tondo(x, X0, y + 20, Math.max(8, 640 * (q.km / max) * al), 6, 3); x.fillStyle = '#6aa8ff'; x.fill(); ombra(x, true); x.globalAlpha = 1; y += 88; });
    }
    if (!breve) { x.textAlign = 'center'; x.fillStyle = 'rgba(255,255,255,.92)'; x.font = `600 38px ${TIT}`; x.fillText('Gratta & Viaggia', W / 2, H - 316); if (fin) { x.globalAlpha = limita(tf - 1, 0, 1) * 0.8; x.font = `400 24px ${SANS}`; x.fillText('Sentinel-2 cloudless - https://s2maps.eu by EOX IT Services GmbH', W / 2, H - 268); x.fillText('(Contains modified Copernicus Sentinel data 2016 & 2017). NASA Blue Marble', W / 2, H - 236); x.globalAlpha = 1; } x.textAlign = 'left'; }
    else { x.textAlign = 'center'; x.fillStyle = 'rgba(255,255,255,.7)'; x.font = `400 24px ${SANS}`; x.fillText('Sentinel-2 cloudless - https://s2maps.eu by EOX IT Services GmbH', W / 2, H - 250); x.fillText('(Contains modified Copernicus Sentinel data 2016 & 2017). NASA Blue Marble', W / 2, H - 218); x.textAlign = 'left'; }
    ombra(x, false); x.restore();
  }
  // le foto della Terra che serviranno, prima di cominciare
  const prepara = async (passo, via) => { await terra.prepara(); const c = []; for (let t = 0; t < durata; t += 0.34) c.push(metti3(t, new Camera(W, H))); await terra.scarica(c, passo, via); };
  return { canvas: cv, durata, S: R, terra, disegna: (t) => disegna(cx, t), su: disegna, prepara, chiudi: () => { terra.chiudi(); mezzi.chiudi(); } };
}

// ---------- Lo schermo ----------
async function mandaFile(file) { let puo = false; try { puo = navigator.canShare && navigator.canShare({ files: [file] }); } catch (e) { /* no */ } if (puo) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } } scarica(file); avviso('Video scaricato'); }
// Che cosa si apre con la matita: le tratte del viaggio, il giro, o tutto l'anno
async function correggi(q) { const m = await import('./tratte.js'); if (q.viaggio) m.apriTratte(q.viaggio); else if (q.giro && !q.giro.v) import('./giri.js').then((g) => g.apriGiro(q.giro)); else m.apriRevisione(); }
const firma = (q) => JSON.stringify([firmaScelta(q), dati.viaggi.map((v) => (v.mosse || []).map((q) => [q.m, q.km])), dati.tragitti.map((t) => [t.m, t.x])]);
const aggiorna = (q) => (q.giro && q.giro.t ? { giro: { ...q.giro, t: q.giro.t.map((t) => dati.tragitti.find((z) => z.id === t.id)).filter((t) => t && !t.x) } } : q);
export async function apriFilm(quale) {
  const son = musica.suonatore(); let chiuso = false, raf = 0, s = null;
  const visibile = () => { if (son) son.pausa(document.hidden || fermo); }; let fermo = false;
  const attesa = h('p.vuoto', { style: 'padding:45vh 20px 0;text-align:center;max-width:none', role: 'status' }, 'Preparo il film…');
  const f = apriFoglio({ nome: 'film', etichetta: 'Il film degli spostamenti', tutto: true, libero: true, vivo: false, alChiudere: () => { chiuso = true; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', visibile); if (son) son.chiudi(); if (s) s.chiudi(); }, corpo: (c) => { c.style.padding = 0; metti(c, [h('div.storia', attesa, h('div.sopra', h('button.tondo', { type: 'button', 'aria-label': 'Chiudi', onclick: () => indietro() }, icona('chiudi'))))]); } });
  document.addEventListener('visibilitychange', visibile);
  await monta();
  async function monta() {
  let R1 = {};
  try {
    const conMusica = son ? son.prepara().catch(() => false) : null, [R] = await Promise.all([racconto(quale), caratteriPronti()]); if (chiuso) return;
    if (!R.passi.length) { indietro(); if (R.spente) { avviso('Hai spento tutto: scegli almeno uno spostamento'); apriMontaggio(quale, () => apriFilm(quale), true); } else avviso('Qui non c\'è ancora uno spostamento da raccontare'); return; }
    R1 = R; s = scena(R); let via = false; const foto = s.prepara((p) => { if (!via) attesa.textContent = tx`Scarico le foto dal satellite: ${Math.round(p * 100)}%`; }, () => chiuso); f.foto = foto; foto.catch(() => {});
    await Promise.race([foto, new Promise((ok) => setTimeout(ok, 14000))]); via = true; await Promise.race([conMusica, new Promise((ok) => setTimeout(ok, 1200))]); if (chiuso) { s.chiudi(); return; } if (!s.terra.base) throw new Error('foto');
  } catch (e) { console.warn('film', e); if (!chiuso) { indietro(); avviso(/webgl/.test(e.message) ? 'Questo dispositivo non può mostrare il film in 3D' : 'Non riesco a preparare il film: controlla la connessione'); } return; }
  const cv = h('canvas', { width: W, height: H }), x = cv.getContext('2d'), tacca = h('i'); let t = movimentoRidotto() ? s.durata - 0.01 : 0, prima = performance.now(), finale = false; fermo = movimentoRidotto();
  const suona = () => { if (!son || !son.pronto || fermo) return; finale = t >= s.durata - musica.FINALE; son.parti(finale ? 0 : t); if (finale) son.finale(); };
  const bPlay = h('button.tondo', { type: 'button', onclick: () => ferma(!fermo) }), segna = () => { const v = fermo; bPlay.replaceChildren(icona(v ? 'suona' : 'pausa')); bPlay.setAttribute('aria-label', dico(v ? 'Riprendi' : 'Pausa')); };
  function ferma(v) { if (!v && t >= s.durata - 0.05) { t = 0; fermo = false; if (son) son.pausa(false); suona(); segna(); return; } fermo = v; if (son) son.pausa(v); if (!v && son && !son.suona) suona(); segna(); }
  const bMuto = son ? h('button.tondo', { type: 'button', onclick: () => { son.muto(!musica.muto()); segnaMuto(); } }) : null, segnaMuto = () => { if (!bMuto) return; const v = musica.muto(); bMuto.replaceChildren(icona(v ? 'muto' : 'suono')); bMuto.setAttribute('aria-label', dico(v ? 'Accendi la musica' : 'Spegni la musica')); }; segnaMuto(); segna();
  const salta = (d) => { t = limita(t + d, 0, s.durata - 0.06); suona(); };
  f.corpoEl.replaceChildren(h('div.storia.film', cv, h('div.tacche', { 'aria-hidden': 'true' }, tacca), h('div.sopra', h('button.tondo', { type: 'button', 'aria-label': 'Cambia i mezzi', onclick: () => { if (!fermo) ferma(true); correggi(quale); } }, icona('matita')), bMuto, bPlay, h('button.tondo', { type: 'button', 'aria-label': 'Chiudi', onclick: () => indietro() }, icona('chiudi'))),
    R1.voci > 1 ? h('div.quanto-film', h('button.apri-quanto', { type: 'button', onclick: () => { if (!fermo) ferma(true); apriMontaggio(quale); } }, icona('filtro', 18), h('span', 'Scegli cosa mettere'), R1.spente ? h('em', tx`${R1.spente} fuori`) : null)) : null,
    h('div.zone', h('button', { type: 'button', 'aria-label': 'Indietro di cinque secondi', onclick: () => salta(-5) }), h('button', { type: 'button', 'aria-label': 'Pausa o riprendi', onclick: () => ferma(!fermo) })),
    h('div.fondo', bottone('.secondario', 'cronologia', 'Da capo', () => { t = 0; fermo = false; if (son) son.pausa(false); suona(); segna(); }), bottone('.primario', 'video', 'Fai il video', () => { if (!fermo) ferma(true); apriVideo(s, f.foto); })),
    h('a.fonte-mappa', { href: 'https://s2maps.eu', target: '_blank', rel: 'noopener' }, 'Foto: Sentinel-2 cloudless di EOX, NASA')));
  const passo = (ora) => {
    if (chiuso) return; raf = requestAnimationFrame(passo); const dt = Math.max(0, (ora - prima) / 1000); prima = ora; if (foglioAperto() !== f) { sopra = true; return; } if (sopra) { sopra = false; if (firma(quale) !== prima0) { rifai(); return; } } if (!fermo && dt < 0.6) t += dt;
    if (!fermo && !finale && son && son.suona && t >= s.durata - musica.FINALE) { finale = true; son.finale(); }
    if (t >= s.durata - 0.05 && !fermo) { t = s.durata - 0.05; fermo = true; segna(); }
    s.su(x, t); tacca.style.setProperty('--v', (t / s.durata) * 100 + '%');
  };
  const prima0 = firma(quale); let sopra = false;
  f.prova = { s, get t() { return t; }, set t(v) { t = v; }, ferma }; prima = performance.now(); raf = requestAnimationFrame(passo); suona();
  // cambiato un mezzo: il film riparte con quello giusto
  function rifai() { cancelAnimationFrame(raf); s.chiudi(); s = null; if (son) son.zitto(); quale = aggiorna(quale); attesa.textContent = dico('Preparo il film…'); f.corpoEl.replaceChildren(h('div.storia', attesa, h('div.sopra', h('button.tondo', { type: 'button', 'aria-label': 'Chiudi', onclick: () => indietro() }, icona('chiudi'))))); if (son) son.pausa(false); monta(); }
  }
}
export function apriVideo(s, foto, { titolo: tit = 'Il video del film', nota = 'Si vede la città dove abiti, non la via. Nelle camminate in viaggio la mappa si avvicina: si può intuire dove dormivi.', nome = 'gratta-e-viaggia-film' } = {}) {
  const T = s.durata; let via = false;
  apriFoglio({ nome: 'video-film', titolo: tit, vivo: false, alChiudere: () => { via = true; }, corpo: (c, f) => {
    const box = h('div.anteprima.verticale', { hidden: true }), barra = h('i', { style: 'width:0' }), st = h('p.piccolo-testo', { role: 'status', style: 'margin-top:8px' }, 'Preparo il video…'), az = h('div.righe-bottoni');
    metti(c, [h('p.testo', tx`${T} secondi in verticale, con la nostra colonna sonora: pronto per storie e reel.`), h('p.piccolo-testo', nota), box, h('div.barretta', { style: 'margin-top:14px' }, barra), st, az]);
    (async () => {
      try {
        await Promise.race([foto, new Promise((ok) => setTimeout(ok, 60000))]).catch(() => {}); if (via) return; const v = await import('./video.js'), file = await v.codifica({ canvas: s.canvas, disegna: s.disegna, attendi: s.attendi }, T, (p) => { if (!via) { barra.style.width = p * 100 + '%'; st.textContent = tx`Creo il video: ${Math.round(p * 100)}%`; } }, nome, () => via, { musica, qualita: T > 60 ? 0.11 : 0.16 }); if (via) return;
        f.file = file; box.replaceChildren(h('video', { src: URL.createObjectURL(file), playsInline: true, controls: true })); box.hidden = false; st.textContent = tx`Pronto: ${T} secondi, ${(file.size / 1048576).toLocaleString(LOC, { maximumFractionDigits: 1 })} MB.`;
        metti(az, [bottone('.primario', 'condividi', 'Condividi il video', () => mandaFile(file)), bottone('.secondario', 'scarica', 'Scarica', () => { scarica(file); avviso('Video scaricato'); })]);
      } catch (e) { if (!via) st.textContent = dico('Il video non è riuscito: ') + (e.message || e); }
    })();
  } });
}
