// Il diario dell'app Android: il telefono segna da solo dove si trova, e qui i punti diventano viaggi da confermare e il percorso di ogni giorno.
// I punti restano sul telefono: nei dati finiscono i viaggi che la persona aggiunge e, se non lo spegne, i passaggi da una città all'altra.
import { dico, tx, LOC } from './lingua.js';
import { leggiLS, scriviLS, periodo, avvisa, oggi, isoDi } from './base.js';
import { h, metti, bottone, apriFoglio, chiudiFoglio, chiudiTutti, avviso } from './fogli.js';
import { icona } from './icone.js';
import { info, distanzaKm, paeseDi } from './geo.js';
import { dati, visto, cambia, cambiaAnnullabile } from './dati.js';
import { cittaTutte, cittaVicina } from './schede.js';
import { mettiPercorsi, percorsoDi } from './percorsi.js';
import { MEZZI, perMezzo, lunghezza, snellisci } from './mosse.js';
import { apriControllo } from './tratte.js';
import { abituale, aggiungiAbituale } from './zona.js';
import { guardaCorso } from './corso.js';
import { leggiMarcia, conMarcia } from './marcia.js';
import { senzaSalti, pezzi, cambi, caricaStazioni, caricaMetro, inMetro, andamento } from './ritmo.js';
import { colmaViaggi, guardaGiorni, giornoNoto } from './colma.js';
import { trovaViaggi, confrontaViaggi, applicaViaggi, unisciVicine, tragittiDa, confrontaTragitti, percorsiDi, usciteDi, aeroporti, vicinoA } from './spostamenti.js';

const ORA = 36e5, G = 864e5, SOSTA = 40 * 6e4;
export const app = () => (window.__gevApp && window.__gevApp.permessi ? window.__gevApp : null); // solo l'app nuova sa farlo
// Il ponte dell'app arriva poco dopo la pagina
export async function aspettaApp(ms = 8000) { if (!/; wv\)/.test(navigator.userAgent) && !window.__gevPonte) return null; for (let t = 0; t < ms && !app(); t += 200) await new Promise((ok) => setTimeout(ok, 200)); return app(); }

// I punti in ordine e senza falsi contatti. L'ultimo elenco si tiene: lo stesso serve più volte di fila
let ultimi = [null, []]; const puliti = (l) => { if (ultimi[0] === l) return ultimi[1]; const P = []; for (let i = 0; i + 3 < l.length; i += 4) P.push({ t: l[i], p: [l[i + 1] / 1e5, l[i + 2] / 1e5], off: l[i + 3] }); P.sort((a, b) => a.t - b.t); ultimi = [l, senzaSalti(P)]; return ultimi[1]; };
// Dai punti (tempo, longitudine, latitudine, minuti) a soste e tratte, nello stesso formato degli Spostamenti di Google
const primoDopo = (P, t) => { let a = 0, b = P.length; while (a < b) { const m = (a + b) >> 1; if (P[m].t < t) a = m + 1; else b = m; } return a; };
export function daPunti(l, aer = []) {
  const P = puliti(l);
  const gr = []; P.forEach((q) => { const c = gr[gr.length - 1]; if (c && distanzaKm(c.p, q.p) < 5 && q.t - c.b <= 4 * G) { c.b = q.t; const w = 1 / Math.min(40, ++c.n); c.p = [c.p[0] + (q.p[0] - c.p[0]) * w, c.p[1] + (q.p[1] - c.p[1]) * w]; } else gr.push({ p: q.p.slice(), a: q.t, b: q.t, off: q.off, n: 1 }); });
  const visite = [], tratte = []; let da = null, via = [];
  const vola = (x, y) => { const km = distanzaKm(x.p, y.p), ore = Math.max(0.05, (y.a - x.b) / ORA); return km >= 200 && km / ore >= 150; };
  const scalo = (p) => { const a = vicinoA(aer, p, 30); return a ? [a[2], a[3]] : p; };
  // col percorso preciso ci sono tutti i punti della strada: si usano quelli, uno ogni mezzo chilometro
  const strada = (x, y, v) => { const o = []; let u = x.p; for (let i = primoDopo(P, x.b); i < P.length && P[i].t <= y.a; i++) if (distanzaKm(u, P[i].p) >= 0.5) { o.push(P[i].p); u = P[i].p; } return o.length > v.length * 2 + 4 ? o : null; };
  const tratta = (m, x, y, v) => { if (y.a > x.b && distanzaKm(x.p, y.p) > 0.5) { const s = m === 'aereo' ? null : strada(x, y, v), via = s || v.map((q) => q.p), l2 = [x.p, ...via, y.p]; let km = 0; for (let i = 1; i < l2.length; i++) km += distanzaKm(l2[i - 1], l2[i]); tratte.push({ m, a: x.b, b: y.a, da: x.p, al: y.p, km: m === 'aereo' ? km : km * (s ? 1.03 : 1.15), off: x.off, via }); } }; // le strade sono più lunghe della linea fra due punti
  gr.forEach((c, i) => {
    const ferma = c.b - c.a >= SOSTA; if (ferma) visite.push({ p: c.p, a: c.a, b: c.b, off: c.off, casa: false });
    const prec = gr[i - 1]; if (prec) { if (vola(prec, c)) { const x = { ...prec, p: scalo(prec.p) }, y = { ...c, p: scalo(c.p) }; if (da && da !== prec) tratta('altro', da, prec, via.slice(0, -1)); tratta('aereo', x, y, []); da = c; via = []; if (ferma) return; } }
    if (ferma) { if (da) tratta('altro', da, c, via.filter((q) => q !== da)); da = c; via = []; } else if (da && da !== c) via.push(c);
  });
  tratte.sort((a, b) => a.a - b.a); return { visite, tratte };
}
// Dove passa più notti: è casa
export function casaProbabile(visite, vicino = null) {
  if (vicino) visite = visite.filter((v) => distanzaKm(vicino, v.p) < 15);
  const g = []; let tot = 0; visite.forEach((v) => { let n = 0; for (let k = Math.ceil((v.a + v.off * 6e4 - 3.5 * ORA) / G); k * G + 3.5 * ORA <= v.b + v.off * 6e4; k++) n++; if (!n) return; tot += n; const z = g.find((q) => distanzaKm(q.p, v.p) < 5); if (z) z.n += n; else g.push({ p: v.p, n }); });
  g.sort((a, b) => b.n - a.n); return g[0] && (vicino || (g[0].n >= 5 && g[0].n > tot / 2)) ? g[0].p : null;
}
export async function zonaDa(lon, lat) { const k = paeseDi(lon, lat, 15), c = cittaVicina(await cittaTutte(), lon, lat, 30, k); return c ? { n: c.n, lat: c.lat, lon: c.lon, k } : null; }

// Tutti i viaggi visti dal telefono, anche quello ancora in corso
export async function tuttiDaiPunti(l) {
  const x = daPunti(l, await aeroporti());
  if (!dati.zona) { const p = casaProbabile(x.visite), z = p && await zonaDa(p[0], p[1]); if (z) cambia({ t: 'insieme', ops: [{ t: 'zona', z }, ...(dati.casa || !z.k ? [] : [{ t: 'casa', k: z.k }])] }); }
  if (!dati.zona) return [];
  const citta = [dati.zona.lon, dati.zona.lat], casa = casaProbabile(x.visite, citta) || citta; // il punto vero serve a non salvarlo: attorno a casa il tracciato si toglie
  const v = await trovaViaggi(x, () => {}, { casa, gite: true });
  return v.map((q) => ({ ...q, tappe: unisciVicine(q.tappe) }));
}
export const viaggiDaiPunti = async (l) => (await tuttiDaiPunti(l)).filter((q) => q.finito);
// La giornata: dove sei stato, da che ora a che ora. Le ore sono indicative, il telefono guarda ogni venti minuti circa.
export async function giornata(l, g) {
  const da = Date.parse(g + 'T00:00:00'), fine = da + G, x = daPunti(l), n = l.length, u = n ? { t: l[n - 4], p: [l[n - 3] / 1e5, l[n - 2] / 1e5] } : null, o = [];
  const v = x.visite.filter((q) => q.b >= da && q.a < fine), z = v[v.length - 1]; if (u && u.t >= da && u.t < fine && (!z || u.t > z.b)) v.push({ p: u.p, a: u.t, b: u.t });
  for (const q of v) { const c = dati.zona && distanzaKm([dati.zona.lon, dati.zona.lat], q.p) < 12, w = c ? dati.zona : await zonaDa(q.p[0], q.p[1]), nome = w ? w.n : ''; if (!nome) continue; const pr = o[o.length - 1]; if (pr && pr.n === nome) pr.b = q.b; else o.push({ n: nome, a: q.a, b: q.b, casa: !!c }); }
  // da quanto manca da casa
  let fuori = 0; if (dati.zona && u) { const casa = [dati.zona.lon, dati.zona.lat]; if (distanzaKm(casa, u.p) > 60) { const inCasa = x.visite.filter((q) => distanzaKm(casa, q.p) < 40).pop(), dal = inCasa ? inCasa.b : l[0]; fuori = Math.max(1, Math.round((da - new Date(new Date(dal).toDateString()).getTime()) / G) + 1); } }
  return { luoghi: o, ultimo: u ? u.t : 0, dal: da, fuori };
}
// Per il percorso di ogni giorno si guarda più da vicino: fermo vuol dire entro mezzo chilometro, o cento metri dove il percorso preciso era acceso, e contano anche i giri attorno a casa
export function daVicino(l) {
  const P = puliti(l).map((q) => ({ ...q })), gr = []; P.forEach((q, i) => { q.fitto = (i > 0 && q.t - P[i - 1].t <= 9e4) || (i + 1 < P.length && P[i + 1].t - q.t <= 9e4); });
  // prima le soste: un quarto d'ora entro duecento metri, anche se dentro casa il GPS salta di qua e di là
  for (let i = 0, k = 0; i < P.length;) { let f = i; for (let j = i + 1; j < P.length; j++) { const d = distanzaKm(P[i].p, P[j].p); if (d < (P[j].fitto || P[i].fitto ? 0.2 : 0.5)) f = j; else if (d > 1 || P[j].t - P[f].t > 6e5) break; } if (P[f].t - P[i].t >= 9e5) { k++; for (; i <= f; i++) P[i].sosta = k; } else i++; }
  P.forEach((q) => { const c = gr[gr.length - 1]; if (c && ((q.sosta && c.sosta === q.sosta) || distanzaKm(c.p, q.p) < (q.fitto ? 0.12 : 0.5))) { c.b = q.t; if (q.sosta) c.sosta = q.sosta; const w = 1 / Math.min(40, ++c.n); c.p = [c.p[0] + (q.p[0] - c.p[0]) * w, c.p[1] + (q.p[1] - c.p[1]) * w]; } else gr.push({ p: q.p.slice(), a: q.t, b: q.t, off: q.off, n: 1, sosta: q.sosta }); });
  const visite = [], tratte = []; let via = [];
  const chiudi = () => { // un pezzo di strada: dove si vola si taglia
    let pz = [via[0]]; const aggiungi = (m, x, y, pt, fitta, veri = null) => { const km = lunghezza(pt); if (y.t > x.t && km >= (fitta ? 0.2 : 0.4)) tratte.push({ x: veri && andamento(veri, m), m, a: x.t, b: y.t, da: pt[0], al: pt[pt.length - 1], via: pt.slice(1, -1), km, off: x.off }); };
    const metti1 = (m, z) => {
      const x = z[0], y = z[z.length - 1]; if (z.length < 2) return; const sp = { t: x.b, p: x.p, off: x.off }, ar = { t: y.a, p: y.p, off: y.off }; if (m === 'aereo') { aggiungi(m, sp, ar, [x.p, y.p], false); return; }
      const largo = Math.max(...z.map((q) => distanzaKm(x.p, q.p))), ore = (ar.t - sp.t) / ORA; if (ore >= 0.6 && largo < 2.2 && lunghezza(z.map((q) => q.p)) / ore < 3) { visite.push({ p: x.p, a: sp.t, b: ar.t, off: x.off, casa: false }); return; } /* piano piano, sempre lì attorno: è la posizione che balla, non una passeggiata */ const vere = P.slice(primoDopo(P, x.b), primoDopo(P, y.a + 1)), Q = [sp, ...vere.filter((q) => q.t > sp.t && q.t < ar.t), ar], fitta = vere.length >= 6 && vere.filter((q) => q.fitto).length > vere.length * 0.7; if (!fitta && (Q.length < 8 || (ar.t - sp.t) / Q.length > 6 * 6e4)) { // con un punto ogni venti minuti un'auto che si ferma sembra una passeggiata: non si tira a indovinare
        const capi1 = vere.length > 1 && vere[0].fitto && vere[vere.length - 1].fitto; if (capi1 && inMetro(Q)) { aggiungi('metro', sp, ar, z.map((q) => q.p), false); return; } // posizione precisa prima e dopo, e in mezzo il buio fra due fermate
        const [c] = cambi(Q); aggiungi(c && c.m === 'treno' && c.a === 0 && c.b === Q.length - 1 ? 'treno' : m, sp, ar, z.map((q) => q.p), false); return; }
      const linea = (a, b, tol) => snellisci(Q.slice(a, b + 1).map((q) => q.p), tol); // prima si divide fra a piedi e sui mezzi, poi i mezzi dove si è cambiato in stazione
      pezzi(Q).forEach((k) => { if (k.m === 'piedi') { if (k.b - k.a > 3) aggiungi('piedi', Q[k.a], Q[k.b], linea(k.a, k.b, 0.00008), true, Q.slice(k.a, k.b + 1)); } else if (k.m === 'sosta') visite.push({ p: Q[k.a].p, a: Q[k.a].t, b: Q[k.b].t, off: x.off, casa: false }); else cambi(Q.slice(k.a, k.b + 1)).forEach((c) => aggiungi(c.km < 45 && inMetro(Q.slice(k.a + c.a, k.a + c.b + 1)) ? 'metro' : c.m, Q[k.a + c.a], Q[k.a + c.b], linea(k.a + c.a, k.a + c.b, 0.00012), true, Q.slice(k.a + c.a, k.a + c.b + 1))); });
    };
    for (let i = 1; i < via.length; i++) { const x = via[i - 1], y = via[i], km = distanzaKm(x.p, y.p); if (km >= 200 && km / Math.max(0.05, (y.a - x.b) / ORA) >= 150) { metti1('altro', pz); metti1('aereo', [x, y]); pz = [y]; } else pz.push(y); } metti1('altro', pz);
  };
  gr.forEach((c, i) => { via.push(c); if (c.b - c.a < 15 * 6e4 && i < gr.length - 1) return; if (c.b - c.a >= 15 * 6e4) visite.push({ p: c.p, a: c.a, b: c.b, off: c.off, casa: false }); if (via.length > 1) chiudi(); via = [c]; });
  visite.sort((x, y) => x.a - y.a); return { visite, tratte };
}
let pronti = [];
export const daConfermare = () => pronti;
const fatti = () => leggiLS('gev.diario', { fino: '' });
// A ogni apertura: è in viaggio, o è tornato da qualche parte?
export async function controllaDiario() {
  const a = app(); if (!a) return; const s = await a.permessi(); if (!s.diario) return;
  const fino = fatti().fino, da = fino ? Date.parse(fino) - 12 * G : 0, l = await a.punti(da); guardaRegistrazione(l); await salvaPercorsi(a).catch((e) => console.warn('percorsi', e)); await guardaGiorni(); pulisciUscite(); const tutti = await tuttiDaiPunti(l), restano = await guardaCorso(tutti, l); pronti = confrontaViaggi(restano.filter((q) => q.al > fino && q.tipo !== 'casa')).filter((q) => !q.scartato && !q.aggiorna).sort((x, y) => x.dal.localeCompare(y.dal)); avvisa('diario'); await segnaTragitti(a).catch(() => {}); // dopo: qui la città di casa si sa già
}
// Se la parte dei viaggi inciampa (senza rete, un dato strano) i percorsi si salvano lo stesso
let gira = null;
export const aggiornaDiario = () => gira || (gira = aggiornaTutto().finally(() => { gira = null; }));
const aggiornaTutto = async () => { const a = app(); try { await controllaDiario(); } catch (e) { console.warn('diario', e); if (a && (await a.permessi()).diario) await segnaTragitti(a).catch((x) => console.warn('percorsi', x)); } await chiudiDaSoli().catch((e) => console.warn('confini', e)); await colmaViaggi().catch((e) => console.warn('viaggi', e)); avvisa('diario'); import('./voli.js').then((m) => m.aggiornaVoli()).then((n) => { if (n) avviso(n === 1 ? 'Ho trovato la strada vera del tuo volo' : tx`Ho trovato la strada vera di ${n} voli`, { azione: 'Vedi', fai: () => import('./voli.js').then((m) => m.apriVoli()), ms: 9000 }); }).catch((e) => console.warn('voli', e)); };
// Prima di aggiungere le strade nuove si guarda dove finisce ogni viaggio: quello che viene dopo il ritorno resta fuori
const chiudiDaSoli = async () => { const l = await (await import('./confini.js')).sistemaConfini(); if (l.length) avviso(l.length === 1 ? tx`«${l[0].v.nome}» finisce quando sei tornato a casa: quello che hai fatto dopo è in Attività` : tx`In ${l.length} viaggi ho tolto quello che hai fatto prima di partire o dopo il ritorno: è in Attività`, { ms: 9000 }); };
// Una «camminata» di dodici ore a mezzo chilometro l'ora è il telefono fermo sul comodino: via
const comodino = (u) => u.t !== 'bici' && u.min >= 300 && u.km / (u.min / 60) < 1.2;
function pulisciUscite() { const l = dati.uscite.filter((u) => !u.c && !u.x && u.min >= 600 && comodino(u)); if (l.length) cambia({ t: 'insieme', ops: l.map((u) => ({ t: 'uscita', id: u.id, u: { x: 1 } })) }); }
// Sta registrando davvero? Anche da fermo il telefono segna l'ora: se l'ultimo punto è vecchio, Android ha fermato l'app
let registra = null; const ZITTO = 4 * ORA;
// buchi: più di due ore senza punti e poi, all'improvviso, da un'altra parte. Fermo nello stesso posto non è un buco.
function guardaRegistrazione(l) {
  const P = []; for (let i = 0; i + 3 < l.length; i += 4) P.push({ t: l[i], p: [l[i + 1] / 1e5, l[i + 2] / 1e5] }); P.sort((a, b) => a.t - b.t); const da = Date.now() - 10 * G, b = [];
  for (let i = 1; i < P.length; i++) { const x = P[i - 1], y = P[i], km = distanzaKm(x.p, y.p); if (y.t > da && y.t - x.t > 2 * ORA && km > 2 && !(km >= 200 && km / ((y.t - x.t) / ORA) >= 150)) b.push({ a: x.t, b: y.t }); } registra = { t: P.length ? P[P.length - 1].t : 0, b };
}
// quelli che un file di Google non ha ancora raccontato
export const buchi = () => (registra ? registra.b.filter((q) => giornoNoto(isoDi(new Date(q.b))) !== 'g') : []);
const quando = (t) => new Date(t).toLocaleString(LOC, { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }), daGoogle = () => import('./cronologia.js').then((m) => m.apriCronologia());
export const detto = (q) => tx`da ${quando(q.a)} a ${quando(q.b)}`;
export const registrazione = () => registra;
export const registrazioneFerma = () => !!(registra && registra.t && Date.now() - registra.t > ZITTO);
export const quandoUltimo = () => (registra && registra.t ? new Date(registra.t).toLocaleString(LOC, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : '');
// La spia: sta registrando adesso? Si aggiorna da sola finché si vede
export function rigaViva() {
  const a = app(); if (!a) return null; const b = h('b'), s = h('small'), el = h('button.viva', { type: 'button', onclick: () => import('./posizione.js').then((m) => m.apriPosizione()) }, h('i'), h('span', b, s));
  const guarda = async () => {
    const p = await a.permessi(), l = p.diario ? await a.punti(Date.now() - 6 * ORA) : []; let t = 0, n = 0; for (let i = 0; i + 3 < l.length; i += 4) { t = Math.max(t, l[i]); if (l[i] > Date.now() - ORA) n++; }
    const min = Math.max(0, Math.round((Date.now() - t) / 6e4)), va = p.diario && t && min <= (p.preciso ? 12 : 45); el.dataset.va = va ? 'si' : p.diario ? 'piano' : 'no'; if (registra && t > registra.t) registra.t = t;
    b.textContent = dico(!p.diario ? 'La posizione è spenta' : va ? (p.preciso ? 'Sto registrando, posizione precisa' : 'Sto registrando, un punto ogni 20 minuti') : 'Non arrivano posizioni'); s.textContent = !p.diario ? dico('Tocca per accenderla') : !t ? dico('Nessun punto nelle ultime sei ore') : tx`Ultimo punto ${min < 1 ? dico('adesso') : tx`${min} min fa`}, ${n} nell'ultima ora`;
  };
  const giro = () => { guarda().catch(() => {}).then(() => setTimeout(() => { if (el.isConnected) { if (document.visibilityState === 'visible') giro(); else document.addEventListener('visibilitychange', giro, { once: true }); } }, 15000)); }; giro(); return el;
}
export function rigaFerma() {
  const a = app(); if (!a || !registra) return null; const b = buchi().filter((q) => q.b > leggiLS('gev.buchi-visti', 0));
  if (registrazioneFerma()) return h('section.corso.chiede', h('h3', icona('percorso', 22), h('span', 'La registrazione si è fermata')), h('p', tx`L'ultima posizione che ho è di ${quandoUltimo()}. Nelle impostazioni dell'app, alla voce Batteria, scegli «Senza limitazioni»: così registro anche ad app chiusa.`), h('div.righe-bottoni', bottone('.primario', null, 'Apri le impostazioni', () => a.impostazioni()), bottone('.secondario', null, 'Recupera dal file di Google', daGoogle)));
  if (!b.length) return null;
  const el = h('section.corso.chiede', h('h3', icona('percorso', 22), h('span', 'Mi manca un pezzo')), h('p', tx`Non ho registrato ${b.map(detto).join(', ')}. Google Maps di solito ce l'ha: dammi un file nuovo degli Spostamenti e riempio il buco.`), h('div.righe-bottoni', bottone('.primario', null, 'Recupera dal file di Google', daGoogle), bottone('.secondario', null, 'Lascia così', () => { scriviLS('gev.buchi-visti', Math.max(...b.map((q) => q.b))); el.remove(); }))); return el;
}
// Le camminate lunghe viste col percorso preciso diventano uscite, a giornata finita
async function segnaUscite(x, dal) {
  if (!x.tratte.some((q) => q.m === 'piedi')) return; const note = new Set(dati.uscite.map((u) => u.g)); let nuove = (await usciteDi(x)).filter((u) => u.t !== 'bici' && u.km >= 5 && u.g >= dal && u.g < oggi() && !note.has(u.g) && !comodino(u)); const diG = new Set(); for (const u of nuove) { const p = await percorsoDi(u.g).catch(() => null); if (p && !p.d) diG.add(u.g); } nuove = nuove.filter((u) => !diG.has(u.g)); /* quel giorno l'ha già raccontato Google: le sue uscite ci sono */ if (nuove.length) cambia({ t: 'uscite', l: nuove });
}
// Il percorso di ogni giorno, dai punti del telefono. La prima volta con una versione che li legge meglio si ripassa l'ultimo mese e mezzo
const RIPASSO = 4;
async function salvaPercorsi(a) {
  const prima = leggiLS('gev.tragitti', 0), ultimo = prima && leggiLS('gev.recupero', 0) !== RIPASSO ? Math.min(prima, Date.now() - 41 * G) : prima, l = await a.punti(ultimo ? ultimo - 20 * G : 0); if (!l.length) return null; await Promise.all([caricaStazioni(), caricaMetro()]);
  const vicino = daVicino(l); try { conMarcia(vicino.tratte, a.marcia ? leggiMarcia(await a.marcia(l[0])) : [], l); } catch (e) { console.warn('marcia', e); } const dal = ultimo ? new Date(ultimo - 4 * G).toISOString().slice(0, 10) : ''; await mettiPercorsi(Object.fromEntries(Object.entries(percorsiDi(vicino)).filter(([g]) => g >= dal)), true).then(() => scriviLS('gev.recupero', RIPASSO)).catch((e) => console.warn('percorsi', e)); return { l, vicino, dal };
}
// Gli spostamenti fra città, anche in giornata: si salvano da soli per i ricordi dell'anno. Si rilegge un po' indietro, così la partenza c'è sempre.
// Da lontano si sa solo che ci si è spostati: come, e per quanti chilometri, lo dicono i pezzi visti da vicino
function mezzoDaVicino(q, l) {
  if (q.m !== 'altro') return; const per = new Map(); let tot = 0; l.forEach((z) => { const t = new Date(z.a + z.off * 6e4), g = t.toISOString().slice(0, 10), o = t.getUTCHours() * 60 + t.getUTCMinutes(); if (g !== q.g || o < q.o - 45 || o + (z.b - z.a) / 6e4 > q.o + q.min + 45) return; per.set(z.m, (per.get(z.m) || 0) + z.km); tot += z.km; });
  const [m, km] = [...per].sort((a, b) => b[1] - a[1])[0] || []; if (m && m !== 'altro' && km > tot * 0.6 && tot > q.km * 0.5) { q.m = m; q.km = Math.round(tot); }
}
let scrivendo = false;
export async function segnaTragitti(a = app()) {
  if (!a || scrivendo) return; scrivendo = true; const soloPercorsi = leggiLS('gev.tragitti-no', false); // chi non vuole gli spostamenti fra città vuole comunque il percorso dei suoi giorni
  try {
    const r = await salvaPercorsi(a); if (!r) return; const { l, vicino, dal } = r;
    if (!dati.zona) return; if (soloPercorsi) { await segnaUscite(vicino, dal); return; } const x = daPunti(l, await aeroporti()), citta = [dati.zona.lon, dati.zona.lat], t = await tragittiDa(x, { casa: casaProbabile(x.visite, citta) || citta }); t.l.forEach((q) => mezzoDaVicino(q, vicino.tratte));
    const c = confrontaTragitti(t.l.filter((q) => q.g >= dal), new Set([...t.coperti].filter((g) => g >= dal)), 'd'); scriviLS('gev.tragitti', Date.now()); await segnaUscite(vicino, dal); if (!c) return; cambia(c.op);
    if (c.nuovi && !leggiLS('gev.tragitti-detto', false)) { scriviLS('gev.tragitti-detto', true); avviso('Segno anche gli spostamenti fra città: li trovi nei ricordi dell\'anno', { azione: 'Non farlo', fai: () => { spegniTragitti(true); cambia({ t: 'tragitti', l: [], via: dati.tragitti.filter((q) => q.f === 'd').map((q) => q.id) }); }, ms: 12000 }); }
  } finally { scrivendo = false; }
}
export const spegniTragitti = (no) => { scriviLS('gev.tragitti-no', no); if (no) scriviLS('gev.tragitti', null); };
const passa = (q) => { const f = fatti(); if (q.al > f.fino) scriviLS('gev.diario', { ...f, fino: q.al }); pronti = pronti.filter((x) => x !== q); avvisa('diario'); };
export function apriConferma() {
  const q = pronti[0]; if (!q) return; let mezzo = 'auto';
  const conScelta = () => q.mosse.map((m) => (m.m === 'altro' && !m.c ? { ...m, m: mezzo } : m));
  apriFoglio({ nome: 'conferma-viaggio', titolo: 'Aggiungo questo viaggio?', sotto: `${q.nome}, ${periodo(q.dal, q.al)}`, vivo: false, corpo: (c, f) => {
    const scelte = ['auto', 'treno', 'bus', 'nave', 'altro'], terra = q.mano ? 0 : q.mosse.filter((m) => m.m !== 'aereo' && m.m !== 'piedi').reduce((s, m) => s + m.km, 0), voli = q.mosse.filter((m) => m.m === 'aereo'), nuovi = q.paesi.filter((k) => !visto(k));
    f.titolo('Aggiungo questo viaggio?', `${q.nome}, ${periodo(q.dal, q.al)}`);
    metti(c, [h('p.catena', [dati.zona.n, ...q.tappe.map((t) => t.nome), dati.zona.n].flatMap((t, i) => (i ? [icona('avanti', 16), h('span', t)] : [h('span', t)]))),
      voli.length ? h('p.piccolo-testo', { style: 'margin-top:10px' }, tx`In aereo ${Math.round(voli.reduce((s, m) => s + m.km, 0)).toLocaleString(LOC)} km`) : null,
      terra >= 10 ? h('section.sezione', h('h3', tx`E gli altri ${Math.round(terra).toLocaleString(LOC)} km?`), h('div.etichette', { role: 'group' }, scelte.map((m) => h('button.etichetta', { type: 'button', 'aria-pressed': String(m === mezzo), onclick: () => { mezzo = m; f.ridisegna(); } }, icona(m === 'altro' ? 'altro_mezzo' : m, 18), MEZZI[m])))) : null,
      q.mano ? h('p.piccolo-testo', { style: 'margin-top:10px' }, riassuntoMezzi(q.mosse).map((z) => `${dico(MEZZI[z.m])} ${Math.round(z.km).toLocaleString(LOC)} km`).join(', ')) : null,
      bottone('.testuale', 'matita', 'Controlla e correggi', () => { const prima = q.mosse; if (!q.mano) q.mosse = conScelta(); apriControllo(q, () => { if (!q.mano) q.mosse = prima; f.ridisegna(); }); }),
      nuovi.length ? h('p.testo', { style: 'margin-top:16px' }, dico('Gratto anche '), nuovi.map((k) => `${info(k).f} ${info(k).n}`).join(', ')) : null,
      h('div.righe-bottoni', h('button.primario', { type: 'button', onclick: () => {
        const v = { ...q, mosse: q.mano ? q.mosse : conScelta() }, an = cambiaAnnullabile({ t: 'insieme', ops: applicaViaggi([v], []) }); passa(q); chiudiTutti(); avviso(tx`${q.nome} è nei tuoi viaggi`, { azione: 'Annulla', fai: an, ms: 9000 }); if (pronti.length) setTimeout(apriConferma, 700);
      } }, q.v ? 'Aggiungi gli spostamenti' : 'Aggiungi il viaggio'), h('button.secondario', { type: 'button', onclick: () => { passa(q); chiudiFoglio(f); if (pronti.length) setTimeout(apriConferma, 500); } }, 'Non è un viaggio')), q.notti > 1 ? null : bottone('.testuale', 'posto', tx`A ${q.tappe[0].nome} ci vado per lavoro, o spesso: non chiederlo più`, async () => { const z = q.tappe[0]; passa(q); chiudiTutti(); await aggiungiAbituale({ n: z.nome, lat: z.lat, lon: z.lon, k: z.k }); pronti = pronti.filter((x) => !x.tappe.every((t) => abituale([t.lon, t.lat]))); avvisa('diario'); })]);
  } });
}
export const riassuntoMezzi = (l) => perMezzo(l).filter((z) => z.km >= 1).slice(0, 3);
