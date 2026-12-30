// Dove comincia e dove finisce un viaggio, al minuto: da quando si esce di casa a quando ci si rientra.
// L'app registra sempre, ma quello che viene prima e dopo è un'attività di tutti i giorni: nel viaggio non entra, nemmeno se è lo stesso giorno.
import { dico, tx } from './lingua.js';
import { oggi, leggiLS, scriviLS, dataLunga, avvisa } from './base.js';
import { h, metti, bottone, apriFoglio, chiudiFoglio, avviso } from './fogli.js';
import { icona } from './icone.js';
import { dati, cambia, cambiaAnnullabile, viaggioDi, dateViaggio, viaggioVero, nelViaggio, giornoIntero } from './dati.js';
import { distanzaKm, paeseDi } from './geo.js';
import { percorsoDi, tratteDelGiorno, giorniConPercorso } from './percorsi.js';
import { caricaLuoghi, luogo } from './luoghi.js';
import { decodifica } from './mosse.js';
import { passiDi } from './passi.js';
import { casaAl } from './giri.js';
import { app } from './diario.js';

const A_CASA = 15, PORTA = 1.5, SOSTA = 15, LUNGA = 90; // km della zona di casa e della casa vera, minuti di una sosta a casa e di una nel resto della zona (il lavoro sì, la stazione no)
const LS = 'gev.confini', adesso = () => { const t = new Date(); return t.getHours() * 60 + t.getMinutes(); };
export const ore = (m) => `${Math.floor(m / 60) % 24}:${String(Math.round(m) % 60).padStart(2, '0')}`;
const casaDi = (g) => { const z = casaAl(g); return z ? [z.lon, z.lat] : null; };
// La città di casa è un punto a grandi linee: le porte vere sono i posti della zona dove si dorme, e le dicono i percorsi dei due mesi attorno. Chi ha traslocato a metà anno ne ha due
const notti = new Map(), porte = new Map();
async function dormite(a) {
  if (!notti.has(a)) notti.set(a, (async () => { const o = []; for (const d of await giorniConPercorso(a)) { const p = await percorsoDi(d).catch(() => null); (p ? p.f : []).forEach(([lat, lon, da, al]) => { if (da <= 150 && al >= 210) o.push([Date.parse(d + 'T12:00:00Z'), [lon, lat]]); }); } return o; })()); return notti.get(a);
}
async function porteDi(g, casa) {
  if (porte.has(g)) return porte.get(g); const t = Date.parse(g + 'T12:00:00Z'), gr = []; for (const a of new Set([-60, 60].map((n) => new Date(t + n * 864e5).toISOString().slice(0, 4)))) (await dormite(a)).forEach(([q, x]) => { if (Math.abs(q - t) > 60 * 864e5 || distanzaKm(casa, x) > A_CASA) return; const z = gr.find((k) => distanzaKm(k.p, x) < 0.7); if (z) z.n++; else gr.push({ p: x, n: 1 }); });
  const r = gr.filter((z) => z.n >= 3).map((z) => z.p); porte.set(g, r); return r;
}
// Un giorno di confine: quando si era più lontani, a che ora si rientra e a che ora si esce. La porta di casa vale più della stazione dove si è aspettato il treno;
// se a casa non ci si è passati (si parte dal lavoro, si va a cena) vale la prima o l'ultima sosta nella zona, purché ci si resti un'ora e mezza
async function giornata(p, casa, g) {
  const vere = await porteDi(g, casa), soste = p.f.map(([lat, lon, da, al]) => ({ da, al, d: distanzaKm(casa, [lon, lat]), porta: !vere.length || vere.some((x) => distanzaKm(x, [lon, lat]) < PORTA) })).sort((a, b) => a.da - b.da), visti = []; let lontano = 0, quando = 720;
  soste.forEach((q) => visti.push([q.da, q.d], [q.al, q.d])); tratteDelGiorno(p).forEach((t) => t.punti.forEach((x, i) => visti.push([t.o + (t.min * i) / Math.max(1, t.punti.length - 1), distanzaKm(casa, x)]))); visti.forEach(([t, d]) => { if (d > lontano) { lontano = d; quando = t; } });
  const zona = soste.filter((q) => q.d < A_CASA), porta = zona.filter((q) => q.porta && q.al - q.da >= SOSTA), fuori = visti.filter((x) => x[1] >= A_CASA).map((x) => x[0]);
  return { soste, lontano,
    rientro(dopo) { const a = porta.find((q) => q.da >= dopo), z = zona.find((q) => q.da >= dopo && Math.min(1440, ...fuori.filter((t) => t > q.da)) - q.da >= LUNGA); return a && (!z || a.da <= z.da + 180) ? a : z || a; },
    uscita(prima) { const a = porta.filter((q) => q.al <= prima).pop(), z = zona.filter((q) => q.al <= prima && q.al - Math.max(0, ...fuori.filter((t) => t < q.al)) >= LUNGA).pop(); return a && (!z || a.al >= z.al - 180) ? a : z || a; }, quando };
}
// Quanta parte dei passi di quel giorno è del viaggio: lo dice il contapassi ora per ora, se il telefono lo sa; altrimenti le camminate viste, o quante ore si era via
async function quota(g, da, al, p) {
  const tot = passiDi(g), a = app(), limita = (x) => Math.max(0, Math.min(1, x)); if (tot > 0 && a && a.passiFra) try { const T = new Date(g + 'T00:00:00').getTime(), n = await a.passiFra(T + da * 6e4, T + al * 6e4); if (n >= 0) return { f: limita(n / tot), e: 1 }; } catch (e) { /* un'app di prima, o senza permesso */ }
  const piedi = p ? tratteDelGiorno(p).filter((t) => t.m === 'piedi') : [], km = piedi.reduce((s, t) => s + t.km, 0); if (km >= 1) return { f: limita(piedi.filter((t) => { const m = t.o + t.min / 2; return m >= da && m <= al; }).reduce((s, t) => s + t.km, 0) / km) };
  const sveglio = (x) => Math.max(0, Math.min(16 * 60, x - 7 * 60)); return { f: limita((sveglio(al) - sveglio(da)) / (16 * 60)) };
}
// L'ora di partenza e di ritorno di un viaggio, dai percorsi di quei due giorni. Quelle dette dalla persona non si toccano. Niente se non si vede un rientro a casa.
export async function trovaConfini(v) {
  const d = dateViaggio(v); if (!d.dal || !viaggioVero(v)) return null; const al = d.al || d.dal, uno = d.dal === al, c1 = casaDi(d.dal), c2 = casaDi(al); if (!c1) return null;
  const p1 = await percorsoDi(d.dal).catch(() => null), p2 = uno ? p1 : await percorsoDi(al).catch(() => null), detta = (k, g) => (v[k] && v[k].c && v[k].g === g ? v[k] : null); let parte = detta('parte', d.dal), torna = detta('torna', al);
  if (!parte && p1) { const g = await giornata(p1, c1, d.dal), q = g.uscita(uno ? g.quando : 1434); if (q && g.lontano > A_CASA) parte = { g: d.dal, o: q.al }; }
  if (!torna && p2) { const g = await giornata(p2, c2, al), q = uno ? g.rientro(g.quando) : g.soste[0] && g.soste[0].da <= 5 && g.soste[0].d < A_CASA ? null : g.rientro(6); if (q && g.lontano > A_CASA) torna = { g: al, o: q.da }; }
  if (parte && torna && uno && torna.o <= parte.o) return null; if (!parte && !torna) return null;
  if (parte) parte = { ...parte, ...(await quota(d.dal, parte.o, uno && torna ? torna.o : 1440, p1)) }; if (torna) torna = { ...torna, ...(await quota(al, uno && parte ? parte.o : 0, torna.o, p2)) }; return { parte, torna };
}
// A che ora era una tratta salvata nel viaggio: scritta lì, o ritrovata nel percorso di quel giorno
function minutiDi(q, l, usate) { if (q.o != null) return [q.o, q.min]; const pt = q.p ? decodifica(q.p) : null, cerca = (ok) => l.findIndex((t, k) => !usate.has(k) && ok(t) && (!pt || t.punti.some((x) => distanzaKm(x, pt[0]) < 2))); let i = cerca((t) => (t.m === q.m || q.m === 'altro' || t.m === 'altro') && Math.abs(t.km - q.km) <= Math.max(0.25, q.km * 0.03)); if (i < 0) i = cerca((t) => Math.abs(t.km - q.km) < 0.15); if (i < 0) return null; // il mezzo può averlo corretto la persona: allora bastano i chilometri
   usate.add(i); return [l[i].o, l[i].min]; }
// Via dal viaggio le tratte fatte prima di partire e dopo il ritorno. Restano nei percorsi del giorno, e quindi in Attività.
export async function ritaglia(v) {
  const d = dateViaggio(v), giorni = [...new Set([d.dal, d.al || d.dal])].filter((g) => !giornoIntero(v, g)), via = new Set(), mosse = v.mosse || [];
  for (const g of giorni) { const p = await percorsoDi(g).catch(() => null), l = p ? tratteDelGiorno(p) : [], usate = new Set(); mosse.forEach((q) => { if (q.g !== g) return; const m = minutiDi(q, l, usate); if (m && !nelViaggio(v, g, ...m)) via.add(q); }); }
  mosse.forEach((q) => { if (q.m === 'altro' && q.km > 1 && q.p) { const x = decodifica(q.p); if (x.length <= 2 && distanzaKm(x[0], x[x.length - 1]) < Math.min(0.6, q.km * 0.2)) via.add(q); } }); // chilometri senza strada: il telefono era fermo
  mosse.forEach((q) => { if (q.g && d.al && (q.g > d.al || q.g < d.dal)) via.add(q); }); return { mosse: via.size ? mosse.filter((q) => !via.has(q)) : mosse, tolte: [...via] };
}
const inCorso = (v) => { const c = leggiLS('gev.corso', null); return !!(c && c.r === 'si' && c.id === v.id); };
// Una volta per viaggio, anche per quelli già chiusi: si trovano le due ore e si toglie quello che non c'entra. Restituisce i viaggi a cui è stato tolto qualcosa.
export async function sistemaConfini() {
  notti.clear(); porte.clear(); if (!dati.zona) return []; const visti = new Set(leggiLS(LS, null) || []), vivi = new Set(), a = app(), ops = [], tagliati = [], n0 = visti.size, conPassi = !!(a && a.passiFra);
  for (const v of dati.viaggi) {
    const d = dateViaggio(v); if (!d.dal || !viaggioVero(v) || (d.al || d.dal) > oggi() || inCorso(v)) continue; const chiave = `${v.id}|${d.dal}|${d.al}`; vivi.add(chiave); if (visti.has(chiave) && !(conPassi && v.torna && v.torna.g === d.al && !v.torna.e && passiDi(d.al))) continue;
    const q = await trovaConfini(v); if (!q || !q.torna) { if (d.al < oggi()) visti.add(chiave); if (!q) continue; } else visti.add(chiave);
    const { parte, torna, ...senza } = v, tieni = (k, x, dove) => (q[k] ? { [k]: q[k] } : x && x.g === dove ? { [k]: x } : {}), nuovo = { ...senza, ...tieni('parte', parte, d.dal), ...tieni('torna', torna, d.al) }, r = await ritaglia(nuovo); if (r.tolte.length) { nuovo.mosse = r.mosse; tagliati.push({ v: nuovo, n: r.tolte.length }); }
    if (JSON.stringify([v.parte, v.torna]) !== JSON.stringify([nuovo.parte, nuovo.torna]) || r.tolte.length) ops.push({ t: 'viaggio', v: nuovo });
  }
  if (ops.length) cambia(ops.length === 1 ? ops[0] : { t: 'insieme', ops }); const resta = [...visti].filter((k) => vivi.has(k)); if (resta.length !== n0 || ops.length) scriviLS(LS, resta); return tagliati;
}
// Il viaggio finisce qui: alle o del giorno g. detto: l'ha deciso la persona
export async function chiudiViaggio(id, g, o, detto = true) {
  const v = viaggioDi(id); if (!v) return () => {}; const { gd, gn, torna, ...senza } = v, d = dateViaggio(v), p = await percorsoDi(g).catch(() => null), parte = v.parte && v.parte.g === g ? v.parte.o : 0;
  const nuovo = { ...senza, dal: d.dal || g, al: g, torna: { g, o, ...(await quota(g, parte, o, p)), ...(detto ? { c: 1 } : {}) } }; const r = await ritaglia(nuovo); nuovo.mosse = r.mosse; if (!nuovo.mosse.length) delete nuovo.mosse; return cambiaAnnullabile({ t: 'viaggio', v: nuovo });
}

// ---------- Cambiare quando comincia e quando finisce ----------
export function detto(v) {
  const d = dateViaggio(v), ha = (k, g) => v[k] && v[k].g === g, a = ha('parte', d.dal) ? ore(v.parte.o) : '', b = d.al && ha('torna', d.al) ? ore(v.torna.o) : ''; return { a, b };
}
// I momenti di quel giorno in cui si è arrivati da qualche parte, o si è partiti: di solito uno di questi è quello giusto
async function momenti(g, partenza) {
  const p = await percorsoDi(g).catch(() => null); if (!p) return []; await caricaLuoghi(); const casa = casaDi(g), vere = casa ? await porteDi(g, casa) : [], o = [];
  p.f.forEach(([lat, lon, da, al]) => { const x = [lon, lat], z = casa && (vere.length ? vere.some((q) => distanzaKm(q, x) < PORTA) : distanzaKm(casa, x) < A_CASA) ? { n: dico('casa') } : luogo(x, paeseDi(lon, lat, 15)); if (!z) return; const m = partenza ? al : da; if (m <= 5 || m >= 1435) return; o.push({ m, n: z.n, t: partenza ? tx`Partito da ${z.n}` : tx`Arrivato a ${z.n}` }); }); return o;
}
export function apriConfini(id, { solo = '', fatto = null } = {}) {
  const v0 = viaggioDi(id); if (!v0) return; const d0 = dateViaggio(v0), qui = (g, o) => ({ g, o }), stato = { parte: v0.parte && v0.parte.g === d0.dal ? qui(d0.dal, v0.parte.o) : qui(d0.dal, 0), torna: v0.torna && v0.torna.g === d0.al ? qui(d0.al, v0.torna.o) : solo === 'fine' ? qui(oggi(), adesso()) : qui(d0.al || d0.dal, 1439) }, era = JSON.stringify(stato), noti = new Map();
  const chiave = (k) => `${k}${stato[k].g}`, guarda = (k, f) => { const c = chiave(k); if (noti.has(c)) return noti.get(c); noti.set(c, []); momenti(stato[k].g, k === 'parte').then((l) => { noti.set(c, l); if (l.length && !f.chiuso) f.ridisegna(); }).catch(() => {}); return []; };
  return apriFoglio({ nome: 'confini', titolo: solo === 'fine' ? 'Quando è finito?' : 'Quando comincia e finisce', sotto: v0.nome, vivo: false, corpo: (c, f) => {
    const pezzo = (k, t) => { const q = stato[k], l = guarda(k, f); return h('section.sezione.confine', h('h3', icona(k === 'parte' ? 'via' : 'casa', 20), h('span', t)), l.length ? h('div.etichette', { role: 'group', 'aria-label': dico(t) }, l.map((z) => h('button.etichetta', { type: 'button', 'aria-pressed': String(Math.abs(z.m - q.o) < 2), onclick: () => { q.o = z.m; f.ridisegna(); } }, h('b', ore(z.m)), h('span', z.t)))) : null,
      h('div.due-campi', h('label.campo', h('span', 'Giorno'), h('input', { type: 'date', value: q.g, max: k === 'torna' ? null : stato.torna.g, min: k === 'torna' ? stato.parte.g : null, onchange: (e) => { if (e.target.value) { q.g = e.target.value; f.ridisegna(); } } })), h('label.campo', h('span', 'Ora'), h('input', { type: 'time', value: `${String(Math.floor(q.o / 60)).padStart(2, '0')}:${String(Math.round(q.o) % 60).padStart(2, '0')}`, onchange: (e) => { const m = /^(\d+):(\d+)/.exec(e.target.value); if (m) { q.o = +m[1] * 60 + +m[2]; f.ridisegna(); } } })))); };
    const male = stato.torna.g < stato.parte.g || (stato.torna.g === stato.parte.g && stato.torna.o <= stato.parte.o);
    metti(c, [h('p.testo', 'Quello che fai prima e dopo non va perso: resta in Attività, fuori dal viaggio.'), solo === 'fine' ? null : pezzo('parte', 'Partenza'), pezzo('torna', solo === 'fine' ? 'Fine del viaggio' : 'Ritorno'), male ? h('p.errore', { role: 'alert' }, 'Il viaggio finisce prima di cominciare: controlla date e ore.') : null,
      h('div.righe-bottoni', bottone('.primario', null, solo === 'fine' ? 'Chiudi il viaggio' : 'Salva', async () => { chiudiFoglio(f); if (JSON.stringify(stato) === era && solo !== 'fine') return; const annulla = await salva(id, stato, solo); if (fatto) fatto(stato.torna); avvisa('diario'); avviso(solo === 'fine' ? tx`Viaggio finito ${stato.torna.g === oggi() ? tx`alle ${ore(stato.torna.o)}` : `${dataLunga(stato.torna.g)}, ${ore(stato.torna.o)}`}` : 'Partenza e ritorno cambiati', { azione: 'Annulla', fai: annulla, ms: 9000 }); }, { disabled: male }), bottone('.secondario', null, 'Annulla', () => chiudiFoglio(f)))]);
  } });
}
// Cambiando le ore, i due giorni di confine si rileggono dai percorsi: può entrare qualcosa che prima era fuori
async function salva(id, s, solo) {
  const { riscritte, segnaMesse } = await import('./colma.js'), v = viaggioDi(id), { gd, gn, ...senza } = v, d = dateViaggio(v), nuovo = { ...senza, dal: s.parte.g, al: s.torna.g }; const uno = s.parte.g === s.torna.g;
  if (solo === 'fine') { if (d.dal) nuovo.dal = d.dal; } else nuovo.parte = { ...s.parte, ...(await quota(s.parte.g, s.parte.o, uno ? s.torna.o : 1440, await percorsoDi(s.parte.g).catch(() => null))), c: 1 };
  nuovo.torna = { ...s.torna, ...(await quota(s.torna.g, uno ? s.parte.o : 0, s.torna.o, await percorsoDi(s.torna.g).catch(() => null))), c: 1 };
  let mosse = (v.mosse || []).filter((q) => !q.g || (q.g >= nuovo.dal && q.g <= nuovo.al)); for (const g of new Set([nuovo.dal, nuovo.al, d.dal, d.al])) { if (!g || g < nuovo.dal || g > nuovo.al) continue; const p = await percorsoDi(g).catch(() => null), l = p && riscritte(nuovo, g, p); if (l && (l.length || mosse.some((q) => q.g === g && q.o != null))) mosse = [...mosse.filter((q) => q.g !== g), ...conMezziSuoi(mosse.filter((q) => q.g === g), l)]; if (l) segnaMesse(id, g, p, nuovo); }
  nuovo.mosse = mosse.sort((a, b) => String(a.g).localeCompare(String(b.g)) || (a.o ?? 720) - (b.o ?? 720)); if (!nuovo.mosse.length) delete nuovo.mosse; return cambiaAnnullabile({ t: 'viaggio', v: nuovo });
}
// I mezzi che la persona aveva già corretto restano quelli
const conMezziSuoi = (sue, l) => l.map((q) => { const u = sue.find((z) => z.c && Math.abs(z.km - q.km) <= Math.max(0.3, q.km * 0.03)); return u ? { ...q, m: u.m, c: 1 } : q; });

