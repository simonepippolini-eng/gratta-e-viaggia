// I voli messi a mano e il viaggio a cui appartengono. Chi mette un volo sa di che viaggio è, ma spesso non il giorno esatto; il telefono sa il giorno, ma non come si chiama il viaggio.
// Qui si mettono insieme le due cose, con una domanda sola.
import { tx, dico, LOC } from './lingua.js';
import { h, bottone, avviso } from './fogli.js';
import { icona } from './icone.js';
import { dati, cambia, cambiaAnnullabile, dateViaggio, viaggioVero, viaggioDi, postiDelViaggio } from './dati.js';
import { distanzaKm } from './geo.js';
import { decodifica } from './mosse.js';
import { percorsoDi, tratteDelGiorno, tuttiVoli, mettiOrologio } from './percorsi.js';
import { mettiVolo } from './colma.js';
import { salvaVolo, togliVolo, componiVolo } from './voli.js';

const G = 864e5, piu = (g, n) => new Date(Date.parse(g + 'T12:00:00Z') + n * G).toISOString().slice(0, 10), giorni = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / G);
const capi = (q) => { const p = q.p ? decodifica(q.p) : q.punti; return p && p.length > 1 ? [p[0], p[p.length - 1]] : null; }, stessa = (c, w) => !!c && distanzaKm(c[0], w.da.p) < 90 && distanzaKm(c[1], w.a.p) < 90;
const haVolo = (v, w, n = 1) => (v.mosse || []).some((q) => q.m === 'aereo' && Math.abs(giorni(q.g || w.g, w.g)) <= n && stessa(capi(q), w));
// Il viaggio che racconta quel giorno, e i giorni di fila che stanno insieme a lui
const chiHa = (g, w, tranne) => dati.viaggi.find((v) => v.id !== tranne && (v.mosse || []).some((q) => q.g === g && q.m === 'aereo' && stessa(capi(q), w)));
function blocco(v, dal, al) { const l = [...new Set((v.mosse || []).map((q) => q.g).filter(Boolean))].sort(); for (let i = l.length - 1; i >= 0; i--) if (l[i] < dal && giorni(l[i], dal) <= 3) dal = l[i]; l.forEach((g) => { if (g > al && giorni(al, g) <= 3) al = g; }); return [dal, al]; }

// Lo stesso volo, già visto dal telefono o da Google un altro giorno: { g, t }. null se non c'è, o se quel giorno c'è già
export async function gemello(w, entro = 10) {
  const guarda = async (g) => { const p = await percorsoDi(g).catch(() => null); return p ? tratteDelGiorno(p).find((t) => t.m === 'aereo' && !(t.w && t.w.mano) && t.punti.length > 1 && stessa([t.punti[0], t.punti[t.punti.length - 1]], w)) : null; };
  for (let i = 0; i <= entro; i++) for (const g of i ? [piu(w.g, -i), piu(w.g, i)] : [w.g]) { const t = await guarda(g); if (t) return { g, t }; } return null;
}
const firma = (l) => { let n = 7; for (const c of l.slice().sort().join('|')) n = (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0; return `ab|${n.toString(36)}`; };
// { voli messi a mano, visti: [{ w, g, t }], da: il viaggio dove stanno quei giorni, dal, al, chiave }. null se è tutto a posto
export async function proposta(v) {
  if (!v || v.circa) return null; const d = dateViaggio(v), z = dati.zona && [dati.zona.lon, dati.zona.lat], mete = postiDelViaggio(v.id).map((p) => [p.lon, p.lat]).filter((p) => !z || distanzaKm(z, p) > 60); if (!d.dal) return null;
  const mano = (await tuttiVoli()).filter((w) => w.mano && w.da && w.a), miei = mano.filter((w) => w.vg === v.id), soli = mano.filter((w) => !w.vg && !dati.viaggi.some((x) => haVolo(x, w))).sort((a, b) => a.g.localeCompare(b.g) || a.o - b.o);
  // i voli di fila sono un viaggio solo: Linate, Francoforte, Norimberga
  const catene = soli.reduce((o, w) => { const u = o[o.length - 1], x = u && u[u.length - 1]; if (x && distanzaKm(x.a.p, w.da.p) < 90 && giorni(x.g, w.g) <= 21) u.push(w); else o.push([w]); return o; }, []);
  const vicine = catene.filter((l) => mete.some((m) => l.some((w) => distanzaKm(w.a.p, m) < 100 || distanzaKm(w.da.p, m) < 100)) && l.some((w) => w.g >= piu(d.dal, -45) && w.g <= piu(d.al || d.dal, 45))).flat(), voli = [...miei, ...vicine];
  const visti = []; for (const w of voli) { const q = await gemello(w); if (q) visti.push({ w, ...q }); } const fuori = voli.filter((w) => !haVolo(v, w)), altrove = visti.filter((q) => q.g !== q.w.g || chiHa(q.g, q.w, v.id));
  if (altrove.length) {
    const g = altrove.map((q) => q.g).sort(), da = altrove.map((q) => chiHa(q.g, q.w, v.id)).find(Boolean) || null, [dal, al] = da ? blocco(da, g[0], g[g.length - 1]) : [g[0], g[g.length - 1]], chiave = firma([v.id, ...altrove.map((q) => q.w.id), dal]); return dati.fatti.includes(chiave) ? null : { voli, visti: altrove, da, dal, al, chiave };
  }
  if (fuori.length) { const chiave = firma([v.id, ...fuori.map((w) => w.id)]); return dati.fatti.includes(chiave) ? null : { voli: fuori, visti: [], da: null, dal: '', al: '', chiave }; }
  // un viaggio segnato a mano, senza date sue e senza spostamenti, che un altro viaggio ha già raccontato
  if (v.dal || (v.mosse || []).length || !mete.length || voli.length) return null; const qui = await percorsoDi(d.dal).catch(() => null); if (qui && tratteDelGiorno(qui).some((t) => mete.some((m) => distanzaKm(m, t.punti[t.punti.length - 1]) < 20))) return null;
  for (const x of dati.viaggi) { if (x.id === v.id) continue; const l = (x.mosse || []).filter((q) => q.g && q.p && mete.some((m) => capi(q) && capi(q).some((p) => distanzaKm(p, m) < 15)) && Math.abs(giorni(q.g, d.dal)) <= 21); if (!l.length) continue; const g = l.map((q) => q.g).sort(), [dal, al] = blocco(x, g[0], g[g.length - 1]), chiave = firma([v.id, x.id, dal]); return dati.fatti.includes(chiave) ? null : { voli: [], visti: [], da: x, dal, al, chiave }; }
  return null;
}

// «Sì, è questo»: i giorni passano di qua, e ai voli che il telefono ha visto va il numero scritto a mano. Restituisce come tornare indietro
export async function accetta(id, r) {
  const prima = r.voli.slice(), nuovi = []; for (const { w, g, t } of r.visti) { await togliVolo(w); if (w.n && !(t.w && t.w.n)) nuovi.push(componiVolo({ g, trovato: { n: w.n, cs: w.cs, ag: w.ag }, da: w.da, a: w.a, t })); }
  const v = viaggioDi(id), da = r.da && viaggioDi(r.da.id), dentro = (g) => !!g && g >= r.dal && g <= r.al, ops = [], sue = da ? (da.mosse || []).filter((q) => dentro(q.g)) : [], capo = (x, k) => (x && x[k] && dentro(x[k].g) ? { [k]: x[k] } : {}), via = new Set(r.visti.map((q) => q.w.id));
  const nuovo = { ...v, mosse: [...(v.mosse || []).filter((q) => !r.visti.some(({ w }) => q.m === 'aereo' && q.g === w.g && stessa(capi(q), w))), ...sue].sort((a, b) => String(a.g).localeCompare(String(b.g))), ...capo(da, 'parte'), ...capo(da, 'torna'), ...(da && da.tipo && !v.tipo ? { tipo: da.tipo } : {}), ...(da && da.mano ? { mano: true } : {}), ...(v.con.length || !da ? {} : { con: da.con }), meteo: [...(da ? da.meteo || [] : []).filter((q) => dentro(q[0]))], ...(da && da.quota && !v.quota ? { quota: da.quota } : {}) };
  if (v.dal) { if (r.dal < v.dal) nuovo.dal = r.dal; if ((v.al || v.dal) < r.al) nuovo.al = r.al; } ops.push({ t: 'viaggio', v: nuovo });
  // i posti segnati senza sapere il giorno prendono quello in cui ci è passato
  const giornoDi = (p) => { const q = sue.find((x) => x.p && capi(x) && distanzaKm(capi(x)[1], [p.lon, p.lat]) < 15); return q ? q.g : r.dal; }; if (!v.dal) postiDelViaggio(id).forEach((p) => { if (!dentro(p.data)) ops.push({ t: 'posto', p: { ...p, data: giornoDi(p) } }); });
  if (da) {
    const { mosse, parte, torna, meteo, mano, ...resto } = da, altre = (mosse || []).filter((q) => !dentro(q.g)), rm = (meteo || []).filter((q) => !dentro(q[0])), suoi = postiDelViaggio(da.id), auto = /^gm-/.test(da.id);
    if (!altre.length && (auto || !suoi.length) && !da.nota && !(da.foto || []).length) { // l'aveva fatto l'app: quello che ha di suo passa di qua, e lui non serve più
      const doppi = suoi.filter((p) => postiDelViaggio(id).some((x) => distanzaKm([x.lon, x.lat], [p.lon, p.lat]) < 5)); suoi.filter((p) => !doppi.includes(p)).forEach((p) => ops.push({ t: 'posto', p: { ...p, viaggio: id } })); ops.push({ t: 'togli-viaggio', id: da.id, posti: doppi.map((p) => p.id) });
    } else ops.push({ t: 'viaggio', v: { ...resto, ...(altre.length ? { mosse: altre, ...(mano ? { mano } : {}) } : {}), ...(parte && !dentro(parte.g) ? { parte } : {}), ...(torna && !dentro(torna.g) ? { torna } : {}), ...(rm.length ? { meteo: rm } : {}) } });
  }
  const indietro = cambiaAnnullabile({ t: 'insieme', ops }); for (const n of nuovi) await salvaVolo({ ...n, vg: id }); for (const w of prima.filter((x) => !via.has(x.id))) await dentroA(id, w);
  return async () => { for (const n of nuovi) await mettiOrologio([{ ...n, vg: id, via: 1, i: Date.now() }]); indietro(); for (const { w } of r.visti) await mettiOrologio([{ ...w, i: Date.now() + 1 }]); };
}
// Un volo dentro un viaggio, qualunque data abbia: l'ha detto la persona
export async function dentroA(id, w) { const v = viaggioDi(id); if (!v) return; await mettiOrologio([{ ...w, vg: id, i: Date.now() }]); if (dati.tragitti.some((t) => t.id === w.id)) cambia({ t: 'tragitti', l: [], via: [w.id] }); if (!haVolo(v, w)) mettiVolo(v, w); }
export async function rifiuta(id, r) { for (const w of r.voli) if (!(r.da && r.visti.some((q) => q.w === w && q.g === w.g))) await dentroA(id, w); cambia({ t: 'fatto', cosa: r.chiave }); }

const quando = (g) => new Date(g + 'T12:00:00').toLocaleDateString(LOC, { day: 'numeric', month: 'long' }), fra = (a, b) => (a === b ? tx`il ${quando(a)}` : tx`dal ${quando(a)} al ${quando(b)}`);
const strada = (l) => l.slice().sort((a, b) => a.g.localeCompare(b.g) || a.o - b.o).reduce((o, w) => { const u = o[o.length - 1]; if (u && u[u.length - 1] === w.da.n) u.push(w.a.n); else o.push([w.da.n, w.a.n]); return o; }, []).map((q) => q.join(' – ')).join(', ');
// La domanda, in cima al viaggio
export function domandaVoli(v, fatto) {
  const posto = h('div'); proposta(v).then((r) => {
    if (!r || !posto.isConnected) return; const g = [...new Set(r.voli.map((w) => w.g))].sort(), altro = r.visti.some((q) => q.g !== q.w.g), suo = r.da ? tx`Quei giorni adesso stanno in «${r.da.nome}».` : '';
    const testo = !r.voli.length ? tx`Il telefono ti ha visto qui ${fra(r.dal, r.al)}. ${suo}` : !r.visti.length ? tx`Hai aggiunto ${strada(r.voli)} (${g.map(quando).join(', ')}), ma non sta in nessun viaggio.` : altro ? tx`Hai scritto ${strada(r.voli)} il ${g.map(quando).join(', ')}. Il telefono però ti ha visto in volo su quella tratta ${fra(r.visti[0].g, r.visti[r.visti.length - 1].g)}. ${suo}` : tx`${strada(r.voli)}: il telefono questo volo l'ha già visto. ${suo}`;
    const premi = async (e, fai) => { [...e.currentTarget.parentNode.children].forEach((b) => { b.disabled = true; }); try { await fai(); } catch (x) { console.warn('abbina', x); avviso('Non sono riuscito a salvare la correzione'); } fatto(); };
    posto.append(h('section.corso.chiede', h('h3', icona('aereo', 22), h('span', !r.voli.length ? 'È questo viaggio?' : !r.visti.length ? 'È di questo viaggio?' : 'È lo stesso volo?')), h('p', testo), h('div.righe-bottoni',
      bottone('.primario', null, !r.visti.length && r.voli.length ? 'Sì, mettilo qui' : r.da ? 'Sì, porta tutto qui' : 'Sì, è quello', (e) => premi(e, async () => { const indietro = await accetta(v.id, r); avviso(tx`Fatto: adesso è tutto in «${v.nome}»`, { azione: 'Annulla', fai: () => indietro().then(fatto), ms: 9000 }); })),
      bottone('.secondario', null, r.visti.length && altro ? tx`No, tieni il ${quando(g[0])}` : 'No', (e) => premi(e, () => (r.voli.length && !r.visti.length ? cambia({ t: 'fatto', cosa: r.chiave }) : rifiuta(v.id, r))))))); 
  }).catch((e) => console.warn('abbina', e)); return posto;
}
