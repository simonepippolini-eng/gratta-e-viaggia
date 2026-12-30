// Cronologia di Google Maps e posizione attuale: trova paesi, regioni e città dove sei già stato e chiede conferma.
import { LOC, dico, tx } from './lingua.js';
import { oggi, dataLunga, periodo, plurale, pausa, uid, semplifica, isoDi, leggiLS, scriviLS, avvisa } from './base.js';
import { h, metti, bottone, apriFoglio, chiudiFoglio, avviso, chiudiTutti, conferma } from './fogli.js';
import { info, distanzaKm, paeseDi, caricaRegioni, regioneDi } from './geo.js';
import { dati, visto, vistaR, cambiaAnnullabile, segnoPosto, dateViaggio, cambia } from './dati.js';
import { nomeRegione } from './nomi.js';
import { icona } from './icone.js';
import { cittaTutte, cittaVicina, apriPosto } from './schede.js';
import { apriGrattata } from './grattata.js';
import { MEZZI, perMezzo } from './mosse.js';
import { apriControllo } from './tratte.js';
import { lettore, completaVoli, trovaViaggi, confrontaViaggi, applicaViaggi, tragittiDa, confrontaTragitti, motoDi, usciteDi, percorsiDi, segniTratte, passaggiDi } from './spostamenti.js';
import { mettiPercorsi, tratteDelGiorno } from './percorsi.js';
import { caricaStazioni } from './ritmo.js';
import { raddrizzaViaggi, colmaViaggi, guardaGiorni } from './colma.js';
import { puntiDi } from './attivita.js';
import { profilo } from './quote.js';
import { preparaDomande, apriDomande, scegliPassaggi } from './domande.js';
import { leggiAPezzi } from './leggi.js';
import { siPuo, raccogli, leggiArchivio, svuotaArchivio } from './archivio.js';
import { TIPI } from './tipi.js';

export const punto = (v) => { // «48.85°, 2.29°», «geo:48.85,2.29», { latitudeE7, longitudeE7 }
  if (!v) return null;
  if (typeof v === 'string') { const m = /(-?\d+(?:\.\d+)?)\s*°?\s*,\s*(-?\d+(?:\.\d+)?)/.exec(v); return m ? [+m[2], +m[1]] : null; }
  if (v.latLng) return punto(v.latLng);
  const la = v.latitudeE7 ?? v.latE7, lo = v.longitudeE7 ?? v.lngE7; if (la != null && lo != null) return [(lo > 1.8e9 ? lo - 4294967296 : lo) / 1e7, (la > 9e8 ? la - 4294967296 : la) / 1e7];
  if (v.latitude != null && v.longitude != null) return [+v.longitude, +v.latitude];
  return null;
};
export const ms = (t) => { if (t == null) return NaN; if (typeof t === 'number' || /^\d{12,}$/.test(t)) return +t; return Date.parse(t); };
const giorno = (t) => isoDi(new Date(t));
// Dalle soste alle proposte: solo ciò che nella mappa non c'è ancora
export async function proponi(soste, avanti = () => {}, tratte = []) {
  const memo = new Map(), paesi = new Map(), voli = tratte.filter((q) => q.m === 'aereo'), H = 36e5;
  const imbarco = (s) => s.b - s.a < 9 * H && voli.some((q) => (Math.abs(q.a - s.b) < 3 * H && distanzaKm(q.da, s.p) < 3.5) || (Math.abs(s.a - q.b) < 2 * H && distanzaKm(q.al, s.p) < 3.5));
  for (let i = 0; i < soste.length; i++) {
    const s = soste[i], g = `${Math.round(s.p[0] * 25)}|${Math.round(s.p[1] * 25)}`; // celle di 4 km circa
    if (!memo.has(g)) memo.set(g, paeseDi(s.p[0], s.p[1], 15)); const k = memo.get(g); if (!k) continue;
    if (!paesi.has(k)) paesi.set(k, { k, ore: 0, da: s.a, a: s.b, celle: new Map() }); const q = paesi.get(k); q.ore += (s.b - s.a) / 36e5; q.da = Math.min(q.da, s.a); q.a = Math.max(q.a, s.b);
    if (imbarco(s)) continue; // chi aspetta un volo non è stato in quel paese vicino all'aeroporto
    const c = q.celle.get(g) || { p: s.p, ore: 0, da: s.a, a: s.b }; c.ore += (s.b - s.a) / 36e5; c.a = s.b; q.celle.set(g, c);
    if (i % 800 === 0) { avanti(i / soste.length); await pausa(0); }
  }
  const lc = await cittaTutte(), o = [], fuori = new Set(dati.scartati); // quello lasciato fuori o tolto un'altra volta non torna acceso
  for (const q of [...paesi.values()].sort((a, b) => b.a - a.a)) {
    await caricaRegioni(q.k); const reg = new Map(), cit = new Map();
    q.celle.forEach((c) => { const r = regioneDi(c.p[0], c.p[1], q.k); if (r) { const z = reg.get(r) || { r, ore: 0, da: c.da, a: c.a }; z.ore += c.ore; z.da = Math.min(z.da, c.da); z.a = Math.max(z.a, c.a); reg.set(r, z); } const v = c.ore >= 1 ? cittaVicina(lc, c.p[0], c.p[1], 15, q.k) : null; if (v) { const ch = v.n + v.lat, z = cit.get(ch) || { c: v, ore: 0, da: c.da, r }; z.ore += c.ore; z.da = Math.min(z.da, c.da); cit.set(ch, z); } });
    const posti = [...cit.values()].filter((z) => z.ore >= 3 && !dati.posti.some((p) => p.paese === q.k && Math.abs(p.lat - z.c.lat) < 0.12 && Math.abs(p.lon - z.c.lon) < 0.15)).sort((a, b) => b.ore - a.ore).slice(0, q.k === dati.casa ? 0 : 6).filter((z) => !fuori.has(segnoPosto(z.c)));
    const regs = [...reg.values()].filter((z) => !vistaR(z.r) && z.ore >= 1 && !fuori.has(`r|${z.r}`)), nuovo = !visto(q.k), ultima = giorno(q.a), piuTardi = visto(q.k) && q.k !== dati.casa && ultima > ([dati.paesi[q.k].ultima, dati.paesi[q.k].data].filter(Boolean).sort().pop() || '');
    if (nuovo || regs.length || posti.length || piuTardi) o.push({ k: q.k, nuovo, lasciato: nuovo && fuori.has(`k|${q.k}`), passaggio: q.ore < 5, da: giorno(q.da), a: ultima, ore: q.ore, regioni: regs, posti, piuTardi });
  }
  return o;
}
// lo stesso file caricato da due dispositivi dà lo stesso id: unendo i dati non nasce un doppione
const idPosto = (k, c) => { const id = `gp-${k}-${semplifica(c.n).replace(/[^a-z0-9]+/g, '-')}`; return dati.posti.some((p) => p.id === id) ? uid() : id; };
export function applicaProposte(l, si) {
  const ops = [];
  l.forEach((q) => {
    const p = si.has(q.k); if (q.nuovo && !p) return;
    if (q.nuovo) { ops.push({ t: 'gratta', k: q.k, data: q.da }); if (q.a !== q.da) ops.push({ t: 'visita', k: q.k, ultima: q.a }); } else if (p && q.piuTardi) ops.push({ t: 'visita', k: q.k, ultima: q.a });
    if (!p) return;
    q.regioni.forEach((r) => { ops.push({ t: 'gratta-r', r: r.r, p: q.k, n: nomeRegione(r.r), data: giorno(r.da) }); if (giorno(r.a) !== giorno(r.da)) ops.push({ t: 'visita', r: r.r, ultima: giorno(r.a) }); });
    q.posti.forEach((z) => ops.push({ t: 'posto', p: { id: idPosto(q.k, z.c), nome: z.c.n, lat: z.c.lat, lon: z.c.lon, paese: q.k, regione: z.r || '', data: giorno(z.da), viaggio: '', nota: '' } }));
  });
  // si ricorda cosa è rimasto fuori, e lo dimentica se stavolta è stato preso
  const no = l.filter((q) => !si.has(q.k)).flatMap((q) => [...(q.nuovo ? [`k|${q.k}`] : []), ...q.regioni.map((r) => `r|${r.r}`), ...q.posti.map((z) => segnoPosto(z.c))]), via = l.filter((q) => si.has(q.k) && q.lasciato).map((q) => `k|${q.k}`);
  if (no.length || via.length) ops.push({ t: 'scartati', l: no, via });
  return ops;
}
// Quanto si sale lo dice il terreno: serve a capire se era un trekking o una passeggiata in città. Senza rete si fa dopo, da Attività.
async function stimaSalite(us, pc, detto) {
  const l = us.filter((u) => u.via && u.t !== 'bici' && u.km >= 3.5 && u.km < 60 && pc[u.g]).reverse(); let errori = 0; if (!navigator.onLine) return;
  for (let i = 0; i < l.length && errori < 3; i++) { const u = l[i], pt = puntiDi(u, tratteDelGiorno(pc[u.g])); if (i % 4 === 0) detto(tx`Calcolo il dislivello delle uscite: ${i + 1} di ${l.length}`); if (pt.length < 3) continue; try { const p = await profilo(pt); u.su = p.su; u.cima = p.max; if (p.su >= 300 && u.t === 'camminata') u.t = 'trekking'; errori = 0; } catch (e) { errori++; } }
}
// Dal file alle proposte. Si legge a pezzi: su un telefono un file da 130 MB aperto tutto insieme non ci sta.
async function daFile(file, detto) {
  await caricaStazioni(); const L = lettore(), copia = siPuo() && !leggiLS('gev.copia-no', false) ? raccogli() : null, esito = await leggiAPezzi(file, (s, d) => { L.voce(s, d); if (copia) copia.voce(s, d); }, (v) => detto(tx`Leggo il file: ${Math.round(v * 100)}%`)), x = L.fine();
  if (!x.visite.length) { if (!x.voci) throw new Error('formato'); detto(dico('Nel file non c\'è nessuna sosta. Controlla che Spostamenti sia attivo su Google Maps.')); return; }
  const st = await elabora(x, detto); if (copia) { detto(dico('Tengo una copia del file…')); await copia.tieni().catch((e) => { console.warn('copia', e); avviso(tx`Ho letto il file ma non sono riuscito a tenerne una copia (${(e && e.message) || e})`, { ms: 9000 }); }); }
  detto(esito.intero ? '' : dico('Il file si interrompe a metà: forse l\'esportazione non era finita. Ho letto quello che c\'è.')); proponiTutto(st);
}
// Quando la lettura migliora si alza questo numero: l'app rilegge da sola la copia del file, una volta, e dice solo cosa ha trovato di nuovo
const LETTURA = 'lettura-32'; let trovate = null, rilegge = false;
export const novitaDalFile = () => trovate;
export async function rileggi(detto = () => {}, chiesto = false) {
  if (rilegge || !dati.archivio) return false; rilegge = true;
  try {
    await caricaStazioni(); const L = lettore(); if (!await leggiArchivio(L.voce, (v) => detto(tx`Rileggo il file: ${Math.round(v * 100)}%`))) return false; const x = L.fine(); if (!x.visite.length) return false; const st = await elabora(x, detto); detto('');
    if (chiesto) { segnaLetta(); proponiTutto(st); return true; } percorsiEViaggi(st.pc); if (st.niente) segnaLetta(); // niente da dire
    else { trovate = st; avvisa('diario'); } return true;
  } finally { rilegge = false; }
}
const segnaLetta = () => { trovate = null; if (!dati.fatti.includes(LETTURA)) cambia({ t: 'fatto', cosa: LETTURA }); };
export const apriNovitaDalFile = () => { const st = trovate; if (st) { segnaLetta(); avvisa('diario'); proponiTutto(st); } };
// All'avvio, con calma: solo se la copia c'è e questa versione non l'ha ancora letta
export const rileggiSeServe = () => { if (dati.archivio && !dati.fatti.includes(LETTURA) && !trovate) return rileggi().catch((e) => { console.warn('rilettura', e); return false; }); return Promise.resolve(false); };
async function elabora(x, detto) {
  detto(dico('Cerco i voli e gli scali…')); await pausa(20); x = await completaVoli(x);
  const l = await proponi(x.visite, (v) => detto(tx`Cerco i paesi: ${Math.round(v * 100)}%`), x.tratte), t = await tragittiDa(x), vg = confrontaViaggi(await trovaViaggi(x, (v) => detto(tx`Rimetto in fila i viaggi: ${Math.round(v * 100)}%`)), { dalFile: t.dal });
  const mo = {}; Object.entries(motoDi(x)).forEach(([g, q]) => { const u = dati.moto[g] || [0, 0]; if (q[0] > u[0] || q[1] > u[1]) mo[g] = q; });
  detto(dico('Guardo le uscite a piedi e in bici…')); await pausa(20); const note = new Set(dati.uscite.map((u) => u.id)), us = (await usciteDi(x)).filter((u) => !note.has(u.id)), pc = percorsiDi(x);
  await stimaSalite(us, pc, detto); const pas = await passaggiDi(x, vg.flatMap((q) => q.tappe));
  return prepara(l, vg, x.visite.length, confrontaTragitti(t.l, t.coperti), mo, us, pc, pas);
}
export function apriCronologia() {
  apriFoglio({ nome: 'cronologia', titolo: 'Dagli Spostamenti di Google Maps', vivo: false, corpo: (c, f) => {
    const st = h('p.vuoto', { role: 'status' }), campo = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async (e) => {
      const file = e.target.files[0]; e.target.value = ''; if (!file) return; const b = c.querySelector('button.primario'); b.disabled = true; st.textContent = dico('Leggo il file…'); await pausa(50);
      try { await daFile(file, (t) => { st.textContent = t; }); } catch (er) { console.warn(er); st.textContent = er.message === 'formato' || er instanceof SyntaxError ? dico('Questo file non viene dagli Spostamenti di Google Maps.') : tx`Non sono riuscito a leggere il file (${er.message || er}). Riprova: se succede ancora, esportalo di nuovo.`; }
      b.disabled = false;
    } }), passi = (t, l) => h('section.sezione', h('h3', t), h('ol', { style: 'list-style:decimal;padding-left:1.3em;display:grid;gap:6px' }, l.map((x) => h('li', x))));
    metti(c, [daRicaricare() ? h('p.testo.riconosciuti', icona('aggiorna', 18), h('span', 'La versione vecchia dell\'app leggeva il file e lo buttava. Ridammelo un\'ultima volta: aggiungo le giornate, i treni, i viaggi che mancano, i passi e i percorsi, e stavolta lo tengo io. Quello che c\'è già resta com\'è.')) : null, h('p.testo', 'Google tiene gli Spostamenti solo sul telefono, quindi serve un file. L\'app lo legge qui sul dispositivo e ti propone paesi, viaggi e come ti sei mosso.'), campo, bottone('.primario', 'scarica', dati.archivio ? 'Scegli un file più recente' : 'Scegli il file', () => campo.click()), st, copiaDelFile(st, f),
      passi('Su Android', ['Apri Impostazioni, Posizione, Servizi di geolocalizzazione, Spostamenti (su alcuni telefoni si chiama Cronologia o Timeline).', 'Tocca la voce per esportare i dati e salva il file.', 'Torna qui e scegli quel file.']), passi('Su iPhone', ['Apri Google Maps e tocca la tua foto, poi Impostazioni.', 'In «Posizione e privacy» tocca la voce per esportare i dati di Spostamenti e salva su File.', 'Torna qui e scegli quel file.']), h('p.piccolo-testo', { style: 'margin-top:18px' }, 'Puoi rifarlo quando vuoi, anche con lo stesso file: l\'app riconosce quello che c\'è già, non fa doppioni e non tocca quello che hai corretto.')]);
  } });
}
// La copia del file: si tiene se la persona vuole, si rilegge quando vuole, si cancella quando vuole
function copiaDelFile(st, f) {
  if (!siPuo()) return null; const q = dati.archivio;
  const tieni = h('label.interruttore', { style: 'margin-top:14px' }, h('span', 'Tieni una copia del file', h('small.piccolo-testo', { style: 'display:block' }, 'Compressa, su questo dispositivo e nel tuo Drive. Quando la lettura migliora me la rileggo da sola e non te lo chiedo più. C\'è tutto quello che c\'è nel file, anche casa tua.')), h('input', { type: 'checkbox', checked: !leggiLS('gev.copia-no', false), onchange: (e) => scriviLS('gev.copia-no', e.target.checked ? null : true) }));
  if (!q) return tieni;
  return h('div.copia-file', h('p.testo.riconosciuti', icona('fatto', 18), h('span', tx`Il file ce l'ho: dal ${dataLunga(q.dal)} al ${dataLunga(q.al)}.`)), h('div.righe-bottoni', bottone('.secondario', 'aggiorna', 'Rileggilo', async (e) => { const b = e.currentTarget; b.disabled = true; let ok = false; try { ok = await rileggi((t) => { st.textContent = t; }, true); } catch (er) { console.warn(er); } b.disabled = false; if (!ok) { st.textContent = dico('Su questo dispositivo la copia non c\'è e adesso non riesco a prenderla dal Drive.'); } })),
    bottone('.testuale.pericolo', 'cestino', 'Cancella la copia', async () => { if (await conferma({ titolo: 'Cancellare la copia del file?', testo: 'Sparisce da questo dispositivo e dal tuo Drive. Viaggi, spostamenti e percorsi restano; per rileggerlo dovrai ridarmelo tu.', si: 'Cancella', pericolo: true })) { await svuotaArchivio(true); avviso('Copia cancellata'); f.ridisegna(); } }), tieni);
}
// Tutto quello che si è trovato, e le scelte della persona. Prima le domande, una per volta; poi si salva. L'elenco completo resta a un tocco.
function prepara(l, vg, n, tr, mo, us, pc, pas) {
  vg.forEach((q) => { if (!q.v && q.tipo === 'casa' && !q.scartato && dati.scartati.includes(`b|${q.nome}`)) q.scartato = [`b|${q.nome}`]; }); // «sì, è casa»: non lo richiede
  const km = Object.values(mo).reduce((s, q) => [s[0] + q[0], s[1] + q[1]], [0, 0]), casa = (q) => !q.v && q.tipo === 'casa', st = { l, vg, n, tr, mo, us, pc, pas, siP: new Set(), km, conKm: km[0] + km[1] >= 1, gia: vg.gia || 0, giorniP: Object.keys(pc).length, conT: !!tr, conM: true, conU: true, casa,
    si: new Set(l.filter((q) => !(q.nuovo && q.passaggio) && !q.lasciato).map((q) => q.k)), siV: new Set(vg.filter((q) => !casa(q) && !q.scartato)) }; // i ritorni a casa partono spenti: sono tanti e non sono viaggi
  st.niente = l.every((q) => q.lasciato) && vg.every((q) => q.scartato) && !tr && !st.conKm && !us.length && !pas.length; return st;
}
// I percorsi si salvano, e i giorni che mancavano nei viaggi si riempiono
const percorsiEViaggi = (pc) => mettiPercorsi(pc).then(raddrizzaViaggi).then(guardaGiorni).then(colmaViaggi).then(() => avvisa('diario')).catch((e) => console.warn('percorsi', e));
function proponiTutto(st) {
  const visti = st.l.length + st.vg.length > 0; if (st.niente) { const pc = st.pc; segnaLetta(); percorsiEViaggi(pc); avviso(st.gia ? tx`Niente di nuovo: ${plurale(st.gia, 'viaggio di questo file c\'è già', 'viaggi di questo file ci sono già')}, non aggiungo doppioni` : 'Niente di nuovo: la tua mappa è già aggiornata', { ms: visti ? 12000 : 7000, ...(visti ? { azione: 'Cosa avevo lasciato fuori', fai: () => mostraProposte(st) } : {}) }); return; }
  st.domande = preparaDomande(st); const salva = () => salvaTutto(st), elenco = () => mostraProposte(st);
  if (st.domande.length) apriDomande(st, { salva, elenco }); else elenco();
}
// Chi aveva caricato il file prima della 2.8 non ha ancora giornate, passi e percorsi: basta ricaricarlo una volta
export function daRicaricare() {
  if (dati.archivio || Object.keys(dati.moto).length || dati.tragitti.some((t) => t.f === 'g')) return false; const d = dati.tragitti.map((t) => t.g).sort()[0] || oggi();
  return dati.viaggi.some((v) => (v.mosse || []).length && dateViaggio(v).al < d);
}
export const rigaFile = () => (daRicaricare() ? h('button.corso.voce', { type: 'button', onclick: apriCronologia }, h('span.segno', icona('cronologia')), h('span.testi', h('b', 'Ricarica il file di Google, l\'ultima volta'), h('small', 'Prima lo leggevo e lo buttavo: adesso lo tengo')), icona('avanti', 18)) : null);
function salvaTutto(st) {
  segnaLetta(); // chi chiude senza salvare se le ritrova alla prossima apertura, senza ricaricare niente
  const { l, vg, tr, mo, us, si } = st, vs = [...st.siV], ps = [...st.siP], ops = applicaViaggi(vs, applicaProposte(l, si)), no = vg.filter((q) => !q.scartato && !st.siV.has(q)).flatMap((q) => (q.aggiunge ? segniTratte(q.aggiunge) : q.v ? [] : st.casa(q) ? [`b|${q.nome}`] : [`v|${q.dal}|${q.al}`])).concat(st.pas.filter((z) => !st.siP.has(z)).map(segnoPosto)), t = tr && st.conT, m = st.conKm && st.conM, u = us.length > 0 && st.conU;
  if (t) ops.push(tr.op); if (m) ops.push({ t: 'moto', g: mo }); if (u) ops.push({ t: 'uscite', l: us }); if (no.length) ops.push({ t: 'scartati', l: no }); ps.forEach((z) => { const r = regioneDi(z.lon, z.lat, z.k) || ''; if (!visto(z.k) && !si.has(z.k)) ops.push({ t: 'gratta', k: z.k, data: z.giorni[0] }); if (r && !vistaR(r)) ops.push({ t: 'gratta-r', r, p: z.k, n: nomeRegione(r), data: z.giorni[0] }); ops.push({ t: 'posto', p: { id: idPosto(z.k, { n: z.n }), nome: z.n, lat: z.lat, lon: z.lon, paese: z.k, regione: r, data: z.giorni[0], viaggio: '', nota: '' } }); });
  if (!si.size && !vs.length && !t && !m && !u && !ps.length) { if (!no.length) { avviso('Non hai scelto niente'); return false; } const an = cambiaAnnullabile({ t: 'scartati', l: no }); chiudiTutti(); avviso('Va bene, non te lo chiedo più', { azione: 'Annulla', fai: an, ms: 7000 }); return true; }
  if (!dati.viaggi.some((v) => v.mosse)) ops.push({ t: 'fatto', cosa: 'mezzi' }); // i mezzi si sono appena potuti controllare qui
  const an = cambiaAnnullabile({ t: 'insieme', ops }); percorsiEViaggi(st.pc); chiudiTutti();
  avviso([si.size ? plurale(si.size, 'paese aggiornato', 'paesi aggiornati') : '', vs.length ? plurale(vs.length, 'viaggio aggiornato', 'viaggi aggiornati') : '', ps.length ? plurale(ps.length, 'città segnata', 'città segnate') : '', t ? plurale(tr.cambiati, 'spostamento fra città', 'spostamenti fra città') : ''].filter(Boolean).join(', ') || 'Attività aggiornate', { azione: 'Annulla', fai: an, ms: 9000 }); return true;
}
function mostraProposte(st) {
  const { l, vg, n, tr, km, conKm, gia, si, siV, casa, us } = st;
  apriFoglio({ nome: 'proposte', titolo: 'Ci sei stato davvero?', sotto: tx`Trovate ${plurale(l.length + vg.length + (tr ? tr.nuovi : 0), 'novità', 'novità')} in ${n.toLocaleString(LOC)} soste`, vivo: false, corpo: (c, f) => {
    const sez = (t, r) => (r.length ? h('section.sezione', h('h3', t), r.map((q) => h('label.interruttore', { style: 'padding:8px 0' }, h('span', h('b', { style: 'font-weight:500;display:block' }, `${info(q.k).f} ${info(q.k).n}`), h('small.piccolo-testo', [q.passaggio ? tx`solo ${Math.max(1, Math.round(q.ore))} ore, forse uno scalo` : q.da === q.a ? dataLunga(q.da) : tx`dal ${dataLunga(q.da)} al ${dataLunga(q.a)}`, q.regioni.length ? plurale(q.regioni.length, 'regione', 'regioni') : '', q.posti.length ? q.posti.map((z) => z.c.n).join(', ') : ''].filter(Boolean).join('; '))), h('input', { type: 'checkbox', checked: si.has(q.k), onchange: (e) => { if (e.target.checked) si.add(q.k); else si.delete(q.k); } })))) : null);
    const mezzi = (q) => perMezzo(q.mosse).filter((z) => z.km >= 1).slice(0, 3).map((z) => `${dico(MEZZI[z.m]).toLowerCase()} ${Math.round(z.km).toLocaleString(LOC)} km`).join(', ');
    const sotto = (q) => (q.aggiunge ? tx`Aggiungo il volo di ${Math.round(q.aggiunge.reduce((s, m) => s + m.km, 0)).toLocaleString(LOC)} km che mancava. Le tue correzioni restano.` : [q.v ? '' : dico(TIPI[q.tipo] ? TIPI[q.tipo][0] : ''), periodo(q.dal, q.al), mezzi(q)].filter(Boolean).join('; '));
    const sezV = (t, r, tutti, spiega) => { if (!r.length) return null; const pieno = () => r.every((q) => siV.has(q)), box = r.map((q) => h('div.proposta', h('label.interruttore', { style: 'padding:8px 0 0' }, h('span', h('b', { style: 'font-weight:500;display:block' }, `${[...new Set(q.paesi)].slice(0, 4).map((k) => info(k).f).join(' ')} ${q.v ? q.v.nome : q.nome}`), h('small.piccolo-testo', sotto(q))), h('input', { type: 'checkbox', checked: siV.has(q), onchange: (e) => { if (e.target.checked) siV.add(q); else siV.delete(q); } })), bottone('.testuale', 'matita', 'Controlla e correggi', () => apriControllo(q, (toccato) => { if (toccato) siV.add(q); f.ridisegna(); }))));
      return h('section.sezione', h('h3', t, h('small', String(r.length))), spiega ? h('p.piccolo-testo', spiega) : null, tutti ? h('button.testuale', { type: 'button', style: 'padding:4px 0', onclick: (e) => { const on = !pieno(); r.forEach((q) => (on ? siV.add(q) : siV.delete(q))); box.forEach((b) => { b.querySelector('input').checked = on; }); e.currentTarget.textContent = dico(on ? 'Spegni tutti' : 'Accendi tutti'); } }, pieno() ? 'Spegni tutti' : 'Accendi tutti') : null, box); };
    const interr = (t, s, v, fai) => h('label.interruttore', { style: 'padding:8px 0' }, h('span', h('b', { style: 'font-weight:500;display:block' }, t), h('small.piccolo-testo', s)), h('input', { type: 'checkbox', checked: v, onchange: (e) => fai(e.target.checked) }));
    const nuovi = vg.filter((q) => !q.v && !q.scartato), rit = nuovi.filter(casa), dove = [...new Set(rit.map((q) => q.nome))];
    metti(c, [h('p.testo', 'Lascia acceso quello che vuoi aggiungere. Google a volte sbaglia mezzo: con «Controlla e correggi» sistemi nome, tipo, tappe e spostamenti.'), gia ? h('p.piccolo-testo.riconosciuti', icona('fatto', 18), h('span', plurale(gia, 'viaggio c\'è già e non lo aggiungo di nuovo', 'viaggi ci sono già e non li aggiungo di nuovo'))) : null,
      tr || conKm || us.length ? h('section.sezione', h('h3', 'Ogni giorno'), tr ? interr(tr.nuovi ? plurale(tr.nuovi, 'spostamento nuovo', 'spostamenti nuovi') : plurale(tr.cambiati, 'spostamento da aggiornare', 'spostamenti da aggiornare'), 'Da una città all\'altra, anche in giornata. Li trovi nei ricordi di ogni anno.', st.conT, (v) => { st.conT = v; }) : null,
        conKm ? interr([km[0] >= 1 ? tx`${Math.round(km[0]).toLocaleString(LOC)} km a piedi` : '', km[1] >= 1 ? tx`${Math.round(km[1]).toLocaleString(LOC)} km in bici` : ''].filter(Boolean).join(', '), 'Giorno per giorno, per la schermata Attività.', st.conM, (v) => { st.conM = v; }) : null,
        us.length ? interr(plurale(us.length, 'uscita', 'uscite'), 'Trekking, camminate e giri in bici.', st.conU, (v) => { st.conU = v; }) : null) : null,
      sezV('Viaggi che hai già: manca un volo', vg.filter((q) => q.aggiunge)), sezV('Viaggi trovati', nuovi.filter((q) => !casa(q)), true), sezV('Viaggi che nel frattempo sono continuati', vg.filter((q) => q.continua)), sezV('Viaggi che hai già: aggiungo come ti sei mosso', vg.filter((q) => q.v && !q.continua && !q.aggiorna && !q.aggiunge)), sezV('Viaggi che hai già: spostamenti più precisi', vg.filter((q) => q.aggiorna)),
      sez('Paesi nuovi', l.filter((q) => q.nuovo && !q.lasciato)), sez('Già grattati, con qualcosa in più', l.filter((q) => !q.nuovo)), sezV(dove.length === 1 ? tx`Quando torni a ${dove[0]}` : 'Quando torni a casa', rit, true, 'Ci hai abitato o ci dormi spesso: per me non sono viaggi, ma se vuoi li aggiungo.'), sezV('Lasciati fuori l\'altra volta', vg.filter((q) => q.scartato)), sez('Paesi lasciati fuori l\'altra volta', l.filter((q) => q.lasciato)),
      st.pas.length ? h('section.sezione', h('h3', 'Città dove sei solo passato', h('small', String(st.pas.length))), scegliPassaggi(st)) : null,
      h('div.righe-bottoni', h('button.primario', { type: 'button', onclick: () => salvaTutto(st) }, 'Aggiungi alla mappa'), h('button.secondario', { type: 'button', onclick: () => chiudiFoglio(f) }, 'Annulla'))]);
  } });
}
// All'apertura: se sei in un paese o in una regione nuova, te lo propone (una volta al giorno per posto)
export async function controllaPosizione(subito = false) {
  if (!navigator.geolocation) return;
  if (!subito && navigator.permissions) { try { if ((await navigator.permissions.query({ name: 'geolocation' })).state !== 'granted') return; } catch (e) { return; } }
  navigator.geolocation.getCurrentPosition(async (pos) => {
    const lon = pos.coords.longitude, lat = pos.coords.latitude, k = paeseDi(lon, lat, 15); if (!k) return; await caricaRegioni(k); const r = regioneDi(lon, lat, k), ch = `${k}|${r}|${oggi()}`; if (leggiLS('gev.proposto', '') === ch) return; const v = cittaVicina(await cittaTutte(), lon, lat, 25);
    if (!visto(k)) avviso(tx`Sei in ${info(k).n}: vuoi grattarlo?`, { azione: 'Gratta', fai: () => apriGrattata({ k }), ms: 12000 }); else if (r && !vistaR(r)) avviso(tx`${nomeRegione(r)} è ancora da grattare`, { azione: 'Gratta', fai: () => apriGrattata({ k, r }), ms: 12000 }); else if (v && k !== dati.casa && !dati.posti.some((p) => Math.abs(p.lat - v.lat) < 0.15 && Math.abs(p.lon - v.lon) < 0.2)) avviso(tx`Sei a ${v.n}: vuoi segnarla?`, { azione: 'Segna', fai: () => apriPosto({ scelta: { lat: v.lat, lon: v.lon, nome: v.n, paese: k } }), ms: 12000 }); else return; scriviLS('gev.proposto', ch);
  }, () => { if (subito) avviso('Per proporti i posti nuovi serve il permesso di usare la posizione.', { ms: 5000 }); }, { maximumAge: 6e5, timeout: 15000 });
}
