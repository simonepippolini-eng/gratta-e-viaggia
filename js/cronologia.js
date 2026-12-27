// Cronologia di Google Maps e posizione attuale: trova paesi, regioni e città dove sei già stato e chiede conferma.
import { LOC, dico, tx } from './lingua.js';
import { oggi, dataLunga, periodo, plurale, pausa, uid, semplifica, isoDi, leggiLS, scriviLS } from './base.js';
import { h, metti, bottone, apriFoglio, chiudiFoglio, avviso, chiudiTutti } from './fogli.js';
import { info, paeseDi, caricaRegioni, regioneDi } from './geo.js';
import { dati, visto, vistaR, cambiaAnnullabile, segnoPosto } from './dati.js';
import { nomeRegione } from './nomi.js';
import { icona } from './icone.js';
import { cittaTutte, cittaVicina, apriPosto } from './schede.js';
import { apriGrattata } from './grattata.js';
import { MEZZI, perMezzo } from './mosse.js';
import { apriControllo } from './tratte.js';
import { leggiFile, trovaViaggi, confrontaViaggi, applicaViaggi, tragittiDa, confrontaTragitti } from './spostamenti.js';

export const punto = (v) => { // «48.85°, 2.29°», «geo:48.85,2.29», { latitudeE7, longitudeE7 }
  if (!v) return null;
  if (typeof v === 'string') { const m = /(-?\d+(?:\.\d+)?)\s*°?\s*,\s*(-?\d+(?:\.\d+)?)/.exec(v); return m ? [+m[2], +m[1]] : null; }
  if (v.latLng) return punto(v.latLng);
  const la = v.latitudeE7 ?? v.latE7, lo = v.longitudeE7 ?? v.lngE7; if (la != null && lo != null) return [(lo > 1.8e9 ? lo - 4294967296 : lo) / 1e7, (la > 9e8 ? la - 4294967296 : la) / 1e7];
  if (v.latitude != null && v.longitude != null) return [+v.longitude, +v.latitude];
  return null;
};
export const ms = (t) => { if (t == null) return NaN; if (typeof t === 'number' || /^\d{12,}$/.test(t)) return +t; return Date.parse(t); };
// Legge tutti i formati conosciuti: telefono Android, iPhone, vecchio Takeout. Ritorna soste { p, a, b } (a, b in ms)
export function leggiSoste(j) {
  const o = [], sosta = (p, a, b) => { if (p && isFinite(a) && Math.abs(p[1]) <= 90 && Math.abs(p[0]) <= 180 && (p[0] || p[1])) o.push({ p, a, b: isFinite(b) && b >= a ? b : a }); };
  const seg = Array.isArray(j) ? j : j.semanticSegments || j.timelineObjects || null;
  if (seg) seg.forEach((s) => {
    if (s.placeVisit) { const d = s.placeVisit.duration || {}; sosta(punto(s.placeVisit.location) || punto({ latitudeE7: s.placeVisit.centerLatE7, longitudeE7: s.placeVisit.centerLngE7 }), ms(d.startTimestamp || d.startTimestampMs), ms(d.endTimestamp || d.endTimestampMs)); return; }
    if (s.visit) { const c = s.visit.topCandidate || {}; sosta(punto(c.placeLocation), ms(s.startTime), ms(s.endTime)); }
  });
  else if (Array.isArray(j.locations)) { // Records.json: punti sparsi, uniti in soste
    let c = null; j.locations.forEach((l) => { const p = punto(l), t = ms(l.timestamp || l.timestampMs); if (!p || !isFinite(t)) return; if (c && Math.abs(c.p[0] - p[0]) < 0.02 && Math.abs(c.p[1] - p[1]) < 0.02 && t - c.b < 6 * 36e5) c.b = t; else { if (c && c.b - c.a > 30 * 6e4) o.push(c); c = { p, a: t, b: t }; } }); if (c && c.b - c.a > 30 * 6e4) o.push(c);
  } else throw new Error('formato');
  return o.sort((x, y) => x.a - y.a);
}
const giorno = (t) => isoDi(new Date(t));
// Dalle soste alle proposte: solo ciò che nella mappa non c'è ancora
export async function proponi(soste, avanti = () => {}) {
  const memo = new Map(), paesi = new Map();
  for (let i = 0; i < soste.length; i++) {
    const s = soste[i], g = `${Math.round(s.p[0] * 25)}|${Math.round(s.p[1] * 25)}`; // celle di 4 km circa
    if (!memo.has(g)) memo.set(g, paeseDi(s.p[0], s.p[1], 15)); const k = memo.get(g); if (!k) continue;
    if (!paesi.has(k)) paesi.set(k, { k, ore: 0, da: s.a, a: s.b, celle: new Map() }); const q = paesi.get(k); q.ore += (s.b - s.a) / 36e5; q.da = Math.min(q.da, s.a); q.a = Math.max(q.a, s.b);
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
export function apriCronologia() {
  apriFoglio({ nome: 'cronologia', titolo: 'Dagli Spostamenti di Google Maps', vivo: false, corpo: (c, f) => {
    const st = h('p.vuoto', { role: 'status' }), campo = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async (e) => {
      const file = e.target.files[0]; e.target.value = ''; if (!file) return; st.textContent = dico('Leggo il file…'); await pausa(50);
      try { const j = JSON.parse(await file.text()), s = leggiSoste(j); if (!s.length) { st.textContent = dico('Nel file non c\'è nessuna sosta. Controlla che Spostamenti sia attivo su Google Maps.'); return; } const l = await proponi(s, (v) => { st.textContent = tx`Cerco i paesi: ${Math.round(v * 100)}%`; }); const x = leggiFile(j), t = await tragittiDa(x), vg = confrontaViaggi(await trovaViaggi(x, (v) => { st.textContent = tx`Rimetto in fila i viaggi: ${Math.round(v * 100)}%`; }), { dalFile: t.dal }); st.textContent = ''; mostraProposte(l, vg, s.length, confrontaTragitti(t.l, t.coperti)); }
      catch (er) { st.textContent = dico('Questo file non viene dagli Spostamenti di Google Maps.'); }
    } }), passi = (t, l) => h('section.sezione', h('h3', t), h('ol', { style: 'list-style:decimal;padding-left:1.3em;display:grid;gap:6px' }, l.map((x) => h('li', x))));
    metti(c, [h('p.testo', 'Google tiene gli Spostamenti solo sul telefono, quindi serve un file. L\'app lo legge qui sul dispositivo, non lo manda a nessuno e ti propone paesi, viaggi e come ti sei mosso.'), campo, bottone('.primario', 'scarica', 'Scegli il file', () => campo.click()), st,
      passi('Su Android', ['Apri Impostazioni, Posizione, Servizi di geolocalizzazione, Spostamenti (su alcuni telefoni si chiama Cronologia o Timeline).', 'Tocca la voce per esportare i dati e salva il file.', 'Torna qui e scegli quel file.']), passi('Su iPhone', ['Apri Google Maps e tocca la tua foto, poi Impostazioni.', 'In «Posizione e privacy» tocca la voce per esportare i dati di Spostamenti e salva su File.', 'Torna qui e scegli quel file.']), h('p.piccolo-testo', { style: 'margin-top:18px' }, 'Puoi rifarlo quando vuoi, anche con lo stesso file: l\'app riconosce quello che c\'è già, non fa doppioni e non tocca quello che hai corretto.')]);
  } });
}
function mostraProposte(l, vg, n, tr) {
  const gia = vg.gia || 0; if (!l.length && !vg.length && !tr) { avviso(gia ? tx`Niente di nuovo: ${plurale(gia, 'viaggio di questo file c\'è già', 'viaggi di questo file ci sono già')}, non aggiungo doppioni` : 'Niente di nuovo: la tua mappa è già aggiornata', { ms: 7000 }); return; }
  let conT = !!tr;
  const si = new Set(l.filter((q) => !(q.nuovo && q.passaggio) && !q.lasciato).map((q) => q.k)), siV = new Set(vg.filter((q) => (q.estero || q.v) && !q.scartato)); // i viaggi vicini a casa partono spenti: possono essere tanti
  apriFoglio({ nome: 'proposte', titolo: 'Ci sei stato davvero?', sotto: tx`Trovate ${plurale(l.length + vg.length + (tr ? tr.nuovi : 0), 'novità', 'novità')} in ${n.toLocaleString(LOC)} soste`, vivo: false, corpo: (c, f) => {
    const sez = (t, r) => (r.length ? h('section.sezione', h('h3', t), r.map((q) => h('label.interruttore', { style: 'padding:8px 0' }, h('span', h('b', { style: 'font-weight:500;display:block' }, `${info(q.k).f} ${info(q.k).n}`), h('small.piccolo-testo', [q.passaggio ? tx`solo ${Math.max(1, Math.round(q.ore))} ore, forse uno scalo` : q.da === q.a ? dataLunga(q.da) : tx`dal ${dataLunga(q.da)} al ${dataLunga(q.a)}`, q.regioni.length ? plurale(q.regioni.length, 'regione', 'regioni') : '', q.posti.length ? q.posti.map((z) => z.c.n).join(', ') : ''].filter(Boolean).join('; '))), h('input', { type: 'checkbox', checked: si.has(q.k), onchange: (e) => { if (e.target.checked) si.add(q.k); else si.delete(q.k); } })))) : null);
    const mezzi = (q) => perMezzo(q.mosse).filter((z) => z.km >= 1).slice(0, 3).map((z) => `${dico(MEZZI[z.m]).toLowerCase()} ${Math.round(z.km).toLocaleString(LOC)} km`).join(', ');
    const sezV = (t, r, tutti) => { if (!r.length) return null; const box = r.map((q) => h('div.proposta', h('label.interruttore', { style: 'padding:8px 0 0' }, h('span', h('b', { style: 'font-weight:500;display:block' }, `${[...new Set(q.paesi)].slice(0, 4).map((k) => info(k).f).join(' ')} ${q.v ? q.v.nome : q.nome}`), h('small.piccolo-testo', [periodo(q.dal, q.al), mezzi(q)].filter(Boolean).join('; '))), h('input', { type: 'checkbox', checked: siV.has(q), onchange: (e) => { if (e.target.checked) siV.add(q); else siV.delete(q); } })), bottone('.testuale', 'matita', 'Controlla e correggi', () => apriControllo(q, (toccato) => { if (toccato) siV.add(q); f.ridisegna(); }))));
      return h('section.sezione', h('h3', t, h('small', String(r.length))), tutti ? h('button.testuale', { type: 'button', style: 'padding:4px 0', onclick: (e) => { const on = !r.every((q) => siV.has(q)); r.forEach((q) => (on ? siV.add(q) : siV.delete(q))); box.forEach((b) => { b.querySelector('input').checked = on; }); e.currentTarget.textContent = dico(on ? 'Spegni tutti' : 'Accendi tutti'); } }, 'Accendi tutti') : null, box); };
    metti(c, [h('p.testo', 'Lascia acceso quello che vuoi aggiungere. Google a volte sbaglia mezzo: con «Controlla e correggi» sistemi nome, tappe e spostamenti.'), gia ? h('p.piccolo-testo.riconosciuti', icona('fatto', 18), h('span', plurale(gia, 'viaggio c\'è già e non lo aggiungo di nuovo', 'viaggi ci sono già e non li aggiungo di nuovo'))) : null,
      tr ? h('section.sezione', h('h3', 'Gli spostamenti fra città'), h('label.interruttore', { style: 'padding:8px 0' }, h('span', h('b', { style: 'font-weight:500;display:block' }, tr.nuovi ? plurale(tr.nuovi, 'spostamento nuovo', 'spostamenti nuovi') : plurale(tr.cambiati, 'spostamento da aggiornare', 'spostamenti da aggiornare')), h('small.piccolo-testo', 'Anche le giornate e i giri brevi. Li trovi nei ricordi di ogni anno.')), h('input', { type: 'checkbox', checked: conT, onchange: (e) => { conT = e.target.checked; } }))) : null,
      sezV('Viaggi trovati', vg.filter((q) => !q.v && q.estero && !q.scartato)), sezV('Viaggi che nel frattempo sono continuati', vg.filter((q) => q.continua)), sezV('Viaggi che hai già: aggiungo come ti sei mosso', vg.filter((q) => q.v && !q.continua && !q.aggiorna)), sezV('Viaggi che hai già: spostamenti più precisi', vg.filter((q) => q.aggiorna)), sezV('Viaggi nel tuo paese', vg.filter((q) => !q.v && !q.estero && !q.scartato), true), sez('Paesi nuovi', l.filter((q) => q.nuovo && !q.lasciato)), sez('Già grattati, con qualcosa in più', l.filter((q) => !q.nuovo)), sezV('Lasciati fuori l\'altra volta', vg.filter((q) => q.scartato)), sez('Paesi lasciati fuori l\'altra volta', l.filter((q) => q.lasciato)), h('div.righe-bottoni', h('button.primario', { type: 'button', onclick: () => { const vs = [...siV], prime = applicaProposte(l, si), ops = applicaViaggi(vs, prime), no = vg.filter((q) => !q.v && !siV.has(q)).map((q) => `v|${q.dal}|${q.al}`); if (tr && conT) ops.push(tr.op); if (no.length) ops.push({ t: 'scartati', l: no }); if (!si.size && !vs.length && !(tr && conT)) { avviso('Non hai scelto niente'); return; } if (!dati.viaggi.some((v) => v.mosse)) ops.push({ t: 'fatto', cosa: 'mezzi' }); /* i mezzi si sono appena potuti controllare qui */ const an = cambiaAnnullabile({ t: 'insieme', ops }); chiudiTutti(); avviso([si.size ? plurale(si.size, 'paese aggiornato', 'paesi aggiornati') : '', vs.length ? plurale(vs.length, 'viaggio aggiornato', 'viaggi aggiornati') : '', tr && conT ? plurale(tr.cambiati, 'spostamento fra città', 'spostamenti fra città') : ''].filter(Boolean).join(', '), { azione: 'Annulla', fai: an, ms: 9000 }); } }, 'Aggiungi alla mappa'), h('button.secondario', { type: 'button', onclick: () => chiudiFoglio(f) }, 'Annulla'))]);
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
