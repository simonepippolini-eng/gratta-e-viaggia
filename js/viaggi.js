// Viaggi, compagni, condivisione e confronto.
import { sezioneAttivita } from './altimetria.js';
import { LOC, dico, tx } from './lingua.js';
import { $, uid, oggi, periodo, dataLunga, dataOk, plurale, semplifica, elenco, leggiLS, scriviLS, nomeFilePulito, scarica } from './base.js';
import { h, metti, bottone, apriFoglio, chiudiFoglio, chiudiTutti, indietro, avviso, conferma, linguette, riga } from './fogli.js';
import { icona } from './icone.js';
import { dati, LS, MAX_FOTO, cambia, cambiaAnnullabile, viaggioDi, personaDi, postiDelViaggio, paesiDelViaggio, dateViaggio, viaggioVero, visto, volteDi, aspettoPaese, finito } from './dati.js';
import { info, chiaviPaesi, corpoPaese, distanzaKm, caricaRegioni } from './geo.js';
import { RAME, VERDERAME, ORO } from './metalli.js';
import { aggiungiFoto, togliFoto, urlFoto, blobFoto, mettiBlob, mandaFoto } from './foto.js';
import { linkViaggio, linkMappa, pacchettoViaggio, controllaViaggio, daDataUrl } from './link.js';
import { apriGrattata, telaSagoma } from './grattata.js';
import { apriPosto, rigaPosto, rigaMeta, apriCerca } from './schede.js';
import { mostraPercorso, chiudiSopra, confronta } from './vista.js';
import { MEZZI, perMezzo, tratteDi, kmMosse, dubbia, decodifica } from './mosse.js';
import { apriTratte } from './tratte.js';
import { passiDelViaggio, salitaDelViaggio, quanti, kmPiediViaggio } from './passi.js';
import { apriGiorno, rigaGiorno, piu } from './giorno.js';
import { completa, sezioneMeteo } from './meteo.js';
import { stimaSalite } from './altezza.js';
import { tipoViaggio, sceltaTipo, filtroTipi, segnoTipo } from './tipi.js';
import { rigaCorso, finito1 } from './corso.js';
import { detto as confini, apriConfini } from './confini.js';
import { inGiornata, rigaGiro, tipoGiro } from './giri.js';
import { treks, sezioneTrek } from './trekking.js';
import { rigaRaccolte, domandaRaccolta, sezioneTag, segnoTag, tagDi, apriRaccolta } from './raccolte.js';

const giorni = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
export const tra = (d) => giorni(oggi(), d);
export const nomeTra = (n) => (n === 0 ? 'oggi' : n === 1 ? 'domani' : tx`tra ${n} giorni`);
export const durataViaggio = (v) => { const d = dateViaggio(v); return d.dal && d.al ? giorni(d.dal, d.al) + 1 : 0; };
export const inOrdine = () => dati.viaggi.map((v) => ({ v, d: dateViaggio(v) })).sort((a, b) => String(b.d.al || b.d.dal || '').localeCompare(String(a.d.al || a.d.dal || '')) || a.v.nome.localeCompare(b.v.nome)); // prima i più recenti, in fondo quelli senza data
export const prossimoViaggio = () => dati.viaggi.map((v) => ({ v, d: dateViaggio(v) })).filter((q) => q.d.dal && q.d.dal > oggi()).sort((a, b) => a.d.dal.localeCompare(b.d.dal))[0] || null;
export const viaggioInCorso = () => dati.viaggi.find((v) => { const d = dateViaggio(v); return viaggioVero(v) && d.dal <= oggi() && d.al >= oggi() && !finito(v); }) || null;
// Tappe in ordine di data; il percorso parte da casa e ci torna, se si sa dov'è
export const tappe = (id) => postiDelViaggio(id).slice().sort((a, b) => String(a.data).localeCompare(String(b.data)));
export function puntiPercorso(id) {
  const t = tappe(id).map((p) => [p.lon, p.lat]), v = viaggioDi(id);
  if (!t.length && v) v.paesi.forEach((k) => { const c = corpoPaese(k); if (c) t.push(c.centro); });
  if (dati.casa && t.length) { const c = puntoCasa(); if (c && t.every((q) => distanzaKm(q, c) > 40)) return [c, ...t, c]; }
  return t;
}
export function puntoCasa() { if (dati.zona) return [dati.zona.lon, dati.zona.lat]; const c = dati.casa && corpoPaese(dati.casa); return c ? c.centro : null; }

// ---------- Persone ----------
const TINTE = [ORO[3][1], RAME, VERDERAME, '#9fb3cf', '#d8c08a', '#c9a0b4', '#8fb7c9'];
const tinta = (q) => TINTE[[...q.id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7) % TINTE.length];
export const faccia = (q) => h('span.faccia', { style: `background:${tinta(q)}`, title: q.nome }, [...q.nome.trim()][0].toUpperCase());
export const facce = (l, max = 4) => (l.length ? h('span.facce', { role: 'img', 'aria-label': dico('Con ') + elenco(l.map((q) => q.nome)) }, l.slice(0, max).map(faccia), l.length > max ? h('span.faccia', { style: 'background:var(--piano-3);color:var(--testo)' }, '+' + (l.length - max)) : null) : null);
const compagni = (v) => v.con.map(personaDi).filter(Boolean);
const personaPerNome = (n) => dati.persone.find((q) => semplifica(q.nome) === semplifica(n));
// Chi c'era: tocchi i nomi, o ne scrivi uno nuovo. Non serve che usi l'app.
export function sceltaPersone(ids = []) {
  const presi = new Set(ids), nuove = [], box = h('div.etichette'), campo = h('input', { type: 'text', maxlength: 40, placeholder: 'Nome', 'aria-label': 'Nome della persona', autocomplete: 'off' });
  const disegna = () => {
    box.replaceChildren(...[...dati.persone, ...nuove].map((q) => h('button.etichetta', { type: 'button', 'aria-pressed': String(presi.has(q.id)), onclick: () => { if (presi.has(q.id)) presi.delete(q.id); else presi.add(q.id); disegna(); } }, q.nome)));
  };
  const aggiungi = () => { const n = campo.value.trim(); if (!n) return; let q = personaPerNome(n) || nuove.find((x) => semplifica(x.nome) === semplifica(n)); if (!q) { q = { id: uid('a'), nome: n }; nuove.push(q); } presi.add(q.id); campo.value = ''; disegna(); };
  campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); aggiungi(); } });
  disegna();
  return { el: h('div', box, h('div', { style: 'display:flex;gap:8px;margin-top:10px' }, campo, h('button.secondario', { type: 'button', onclick: aggiungi }, 'Aggiungi'))),
    leggi: () => { aggiungi(); return { ids: [...presi], ops: nuove.filter((q) => presi.has(q.id)).map((q) => ({ t: 'persona', q })) }; } };
}

// ---------- Scelta del viaggio dentro un altro modulo ----------
export function sceltaViaggio({ scelto = '', suggerito = '', data = () => oggi() } = {}) {
  const l = inOrdine(), d0 = data();
  const adatto = scelto || (l.find((q) => q.d.dal && d0 >= q.d.dal && d0 <= (q.d.al || q.d.dal)) || { v: { id: '' } }).v.id || (() => { const u = leggiLS(LS.viaggio, ''), v = u && viaggioDi(u); return v && v.id && d0 && dateViaggio(v).al && Math.abs(giorni(dateViaggio(v).al, d0)) <= 3 ? u : ''; })();
  const sel = h('select', { 'aria-label': 'Viaggio' }, h('option', { value: '' }, 'Nessuno'), h('option', { value: '+' }, 'Nuovo viaggio…'), l.map((q) => h('option', { value: q.v.id }, q.v.nome)));
  sel.value = adatto;
  const nome = h('input', { type: 'text', maxlength: 60, placeholder: 'Es. Weekend a Lisbona', value: '' }), chi = sceltaPersone();
  const sotto = h('div', { hidden: true }, h('label.campo', h('span', 'Nome del viaggio'), nome), h('div.campo', h('span', 'Con chi c\'eri'), chi.el));
  const cambiaSel = () => { sotto.hidden = sel.value !== '+'; if (sel.value === '+' && !nome.value) nome.value = suggerito + (dataOk(data()) ? ' ' + data().slice(0, 4) : ''); };
  sel.addEventListener('change', cambiaSel);
  return { el: sel, sotto, leggi: () => {
    if (sel.value !== '+') { scriviLS(LS.viaggio, sel.value); return { id: sel.value, ops: [] }; }
    if (!nome.value.trim()) return { errore: 'Dai un nome al viaggio.' };
    const c = chi.leggi(), id = uid('v'), d = data();
    scriviLS(LS.viaggio, id);
    return { id, ops: [...c.ops, { t: 'viaggio', v: { id, nome: nome.value.trim(), con: c.ids, dal: d, al: d } }] };
  } };
}

// ---------- Elenco ----------
export function copertina(v, alta = false) {
  const c = h('span.copertina', alta ? { style: 'height:210px;border-radius:22px' } : null), f = (v.foto || [])[0], ks = paesiDelViaggio(v), k = ks.find((q) => q !== dati.casa) || ks[0];
  if (k) c.append(telaSagoma({ k }, visto(k) ? aspettoPaese(k) : { liv: 0, oss: 0 }, 'copertina-sagoma'));
  if (f) urlFoto(f).then((u) => { if (u) c.replaceChildren(h('img', { src: u, alt: '', loading: 'lazy' })); });
  return c;
}
const rigaDate = (v) => { const d = dateViaggio(v); if (v.circa && d.dal) return v.circa === 'a' ? d.dal.slice(0, 4) : new Date(d.dal + 'T12:00:00').toLocaleDateString(LOC, { month: 'long', year: 'numeric' }); return periodo(d.dal, d.al) || 'Senza date'; };
// I numeri di un viaggio: solo quelli che si sanno
export function numeriViaggio(v, t, n) {
  const p = passiDelViaggio(v.id), s = salitaDelViaggio(v), km = Math.round(kmMosse(v)), l = [
    n > 0 ? ['calendario', String(n), n === 1 ? 'giorno' : 'giorni'] : null, t.length > 1 ? ['posto', String(t.length), 'tappe'] : null, km > 1 ? ['percorso', quanti(km), 'km'] : null,
    p && p.giorni > 1 ? ['scarpa', quanti(p.n / p.giorni), 'passi al giorno'] : null, s && !s.n ? ['salita', '0 m', 'di dislivello, tutto in piano'] : null, // passi e metri saliti stanno sotto, in «Attività del viaggio»
    v.quota && v.quota.m > 0 ? ['vetta', `${quanti(v.quota.m)} m`, t.length > 1 && v.quota.n ? tx`la tappa più alta, ${v.quota.n}` : 'di altitudine'] : null].filter(Boolean);
  return l.length > 1 ? h('dl.numeri-viaggio', l.map(([i, a, b]) => h('div', icona(i, 22), h('dt', b), h('dd', a)))) : null;
}
// L'elenco: in che ordine e quanto grande. La scelta resta su questo dispositivo.
const ORDINI = { recenti: 'Più recenti', vecchi: 'Più vecchi', lunghi: 'Più lunghi', lontani: 'Più km', nome: 'Nome' }, TAGLIE = { grandi: 'Grandi', piccoli: 'Piccoli', righe: 'Lista' };
const vista = () => { const q = leggiLS('gev.elenco', null) || {}; return { ordine: ORDINI[q.ordine] ? q.ordine : 'recenti', taglia: TAGLIE[q.taglia] ? q.taglia : 'piccoli' }; };
function ordina(l, come) {
  const quando = (q) => q.d.dal || q.d.al || '', senza = (a, b) => !quando(a) - !quando(b); // senza data: sempre in fondo
  if (come === 'vecchi') return l.slice().sort((a, b) => senza(a, b) || quando(a).localeCompare(quando(b)) || a.v.nome.localeCompare(b.v.nome));
  if (come === 'lunghi') return l.slice().sort((a, b) => (viaggioVero(b.v) ? durataViaggio(b.v) : 0) - (viaggioVero(a.v) ? durataViaggio(a.v) : 0));
  if (come === 'lontani') { const km = new Map(l.map((q) => [q, kmMosse(q.v) > 1 ? kmMosse(q.v) : puntiPercorso(q.v.id).reduce((s, p, i, t) => (i ? s + distanzaKm(t[i - 1], p) : 0), 0)])); return l.slice().sort((a, b) => km.get(b) - km.get(a)); }
  if (come === 'nome') return l.slice().sort((a, b) => a.v.nome.localeCompare(b.v.nome));
  return l;
}
function rigaViaggio(v) { return h('button.voce.viaggio-riga', { type: 'button', onclick: () => apriViaggio(v.id) }, copertina(v), h('span.testi', h('b', v.nome), h('small', [rigaDate(v), paesiDelViaggio(v).slice(0, 4).map((k) => info(k).f).join(' ')].filter(Boolean).join('  '))), icona('avanti', 18)); }
export function cartaViaggio(v) {
  const ks = paesiDelViaggio(v);
  return h('button.viaggio', { type: 'button', onclick: () => apriViaggio(v.id) }, copertina(v), h('span.righe', h('span.testi', h('h3', v.nome), h('span.piccolo-testo', rigaDate(v)), segnoTipo(tipoViaggio(v))), h('span', { style: 'font-size:1.25rem' }, ks.slice(0, 4).map((k) => info(k).f).join(' ')), facce(compagni(v), 3)));
}
export function contoRovescia(q) {
  const n = tra(q.d.dal);
  return h('button.conto-rovescia', { type: 'button', onclick: () => apriViaggio(q.v.id) }, h('b', n), h('span', tx`${n === 1 ? dico('giorno') : dico('giorni')} a ${q.v.nome}`));
}
// Tre linguette: i viaggi, le giornate fuori, i trekking. Quelli da fare e le persone si aprono da dentro. Ordine, grandezza e tipo stanno dietro un pulsante solo.
export function apriViaggi({ parte = 'fatti' } = {}) {
  let aperto = false;
  const dentro = { fare: 'Da fare', persone: 'Con chi' }, f1 = apriFoglio({ nome: 'viaggi', classe: 'alto', titolo: 'Viaggi', parte, passo: () => { if (!dentro[f1.parte] || dentro[parte]) return false; f1.parte = 'fatti'; f1.ridisegna(); return true; }, corpo: (c, f) => {
    if (f.conIndietro) f.conIndietro(!!dentro[f.parte] && !dentro[parte]); f.titolo(dico(dentro[f.parte] || 'Viaggi'));
    const l = inOrdine(), futuri = l.filter((q) => q.d.dal && q.d.dal > oggi()).reverse(), fatti = l.filter((q) => !futuri.includes(q)), sfusi = dati.posti.filter((p) => !p.viaggio).sort((a, b) => String(b.data).localeCompare(String(a.data))), daFare = futuri.length + dati.mete.length;
    const s = vista(), metti2 = (x) => { scriviLS('gev.elenco', { ...s, ...x }); f.ridisegna(); }, tipi = fatti.map((q) => tipoViaggio(q.v)), brevi = inGiornata(); if (f.tipo && !tipi.includes(f.tipo)) f.tipo = '';
    f.azioni(f.parte === 'fatti' && fatti.length > 3 ? h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Ordina e filtra', 'aria-expanded': String(aperto), 'data-acceso': f.tipo || s.ordine !== 'recenti' ? '' : null, onclick: () => { aperto = !aperto; f.ridisegna(); } }, icona('filtro', 20)) : null, h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Nuovo viaggio', onclick: () => nuovoViaggio() }, icona('piu')));
    const vai = (k) => { f.parte = k; f.ridisegna(); f.corpoEl.scrollTop = 0; };
    if (!dentro[f.parte]) c.append(linguette({ fatti: ['Viaggi', fatti.length], giornata: ['In giornata', brevi.length], trekking: ['Trekking', treks().length] }, f.parte, vai));
    const ricevuto = bottone('.testuale', 'scarica', 'Apri un viaggio ricevuto', apriFileViaggio);
    if (f.parte === 'fare') {
      const [pr] = futuri; if (pr) c.append(contoRovescia(pr)); if (futuri.length > 1) c.append(h('div.lista', futuri.slice(1).map((q) => rigaViaggio(q.v))));
      if (dati.mete.length) c.append(h('section.sezione', h('h3', 'Dove vuoi andare', h('small', String(dati.mete.length))), h('div.lista', dati.mete.map(rigaMeta))));
      if (!daFare) c.append(h('div.invito', icona('calendario', 40), h('h3', 'Il prossimo viaggio'), h('p', 'Segna le date e parte il conto alla rovescia, o tieni da parte le città dove vuoi andare.')));
      c.append(h('div.righe-bottoni', bottone('.primario', 'calendario', 'Un viaggio da fare', () => modificaViaggio(null)), bottone('.secondario', 'bandiera', 'Una città da vedere', () => apriCerca()))); return;
    }
    // andata e ritorno in giornata: non sono viaggi, ma nemmeno la vita di tutti i giorni
    if (f.parte === 'giornata') {
      const tb = brevi.map(tipoGiro), sc = f.breve && tb.includes(f.breve) ? f.breve : '', l1 = brevi.filter((g, i) => !sc || tb[i] === sc), anni = [...new Set(l1.map((g) => g.dal.slice(0, 4)))];
      c.append(h('p.testo', { style: 'margin-top:14px' }, 'Toccata e fuga: andata e ritorno in giornata, a più di 60 km da casa. Il giro casa e lavoro non c\'è.')); const ft = filtroTipi(tb, sc, (t) => { f.breve = t; f.ridisegna(); }); if (ft) c.append(ft);
      if (!brevi.length) c.append(h('p.vuoto', 'Ancora nessuna.')); anni.forEach((a) => { const q = l1.filter((g) => g.dal.startsWith(a)); c.append(h('h3.anno', a, h('small', `${q.length}, ${quanti(q.reduce((s, g) => s + g.km, 0))} km`)), h('ol.giri', q.map((g) => rigaGiro(g, true)))); }); return;
    }
    if (f.parte === 'trekking') { sezioneTrek(c, f); return; }
    if (f.parte === 'persone') {
      if (dati.persone.length) c.append(h('div.lista', { style: 'margin-top:12px' }, dati.persone.map((q) => { const n = dati.viaggi.filter((v) => v.con.includes(q.id)).length; return riga(faccia(q), q.nome, n ? plurale(n, 'viaggio insieme', 'viaggi insieme') : 'Nessun viaggio insieme', () => apriPersona(q.id)); })));
      else c.append(h('div.invito', icona('persone', 40), h('h3', 'Con chi viaggi'), h('p', 'Segna chi c\'era in un viaggio: qui trovi quante volte siete partiti insieme.')));
      c.append(h('section.sezione', h('h3', 'Scambiatevi i viaggi'), h('div.lista', riga('condividi', 'Manda la mia mappa', 'Per confrontarla con quella di un amico', mandaMappa), riga('scarica', 'Apri un viaggio ricevuto', 'Il file che ti ha mandato chi c\'era', apriFileViaggio)))); return;
    }
    c.append(h('div.due-porte', [['calendario', 'Da fare', daFare, 'fare'], ['persone', 'Con chi', dati.persone.length, 'persone']].map(([i, t, n, k]) => h('button', { type: 'button', onclick: () => vai(k) }, icona(i, 20), h('span', t), n ? h('i.quanti', String(n)) : null))));
    const rif = () => { if (!f.chiuso) f.ridisegna(); }, tg = rigaRaccolte(rif), dr = domandaRaccolta(rif); if (tg) c.append(tg); if (dr) c.append(dr);
    const cor = rigaCorso(); if (cor) c.append(h('div', { style: 'margin-top:14px' }, cor));
    if (!fatti.length && !sfusi.length) { metti(c, [h('div.invito', h('img', { src: 'marchio.svg', alt: '', width: 84, height: 84 }), h('h3', 'Il primo viaggio'), h('p', 'Un viaggio tiene insieme le tappe, le foto e chi c\'era.'), bottone('.primario', 'piu', 'Crea un viaggio', () => nuovoViaggio())), ricevuto]); return; }
    const ft = aperto || f.tipo ? filtroTipi(tipi, f.tipo || '', (t) => { f.tipo = t; f.ridisegna(); }) : null;
    if (aperto) c.append(h('div.ordina', h('select', { 'aria-label': 'Ordina i viaggi', onchange: (e) => metti2({ ordine: e.target.value }) }, Object.entries(ORDINI).map(([k, t]) => h('option', { value: k, selected: k === s.ordine }, t))),
      h('div.taglie', { role: 'group', 'aria-label': 'Grandezza' }, Object.entries(TAGLIE).map(([k, t]) => h('button', { type: 'button', 'aria-label': t, 'aria-pressed': String(k === s.taglia), onclick: () => metti2({ taglia: k }) }, icona(k, 20))))));
    if (ft) c.append(ft);
    const perAnno = s.ordine === 'recenti' || s.ordine === 'vecchi', gruppi = []; ordina(fatti.filter((q, i) => !f.tipo || tipi[i] === f.tipo), s.ordine).forEach((q) => { const a = perAnno ? (q.d.dal || q.d.al || '').slice(0, 4) || 'Senza data' : ''; if (!gruppi.length || gruppi[gruppi.length - 1].a !== a) gruppi.push({ a, l: [] }); gruppi[gruppi.length - 1].l.push(q.v); });
    gruppi.forEach((g) => { if (g.a) c.append(h('h3.anno', g.a, h('small', String(g.l.length)))); c.append(h(`div.elenco.${s.taglia}`, g.l.map(s.taglia === 'righe' ? rigaViaggio : cartaViaggio))); });
    if (sfusi.length) c.append(h('details.altro-dentro', h('summary', h('b', 'Posti senza viaggio'), h('small', String(sfusi.length)), icona('giu', 18)), h('div.lista', sfusi.map((p) => rigaPosto(p)))));
  } });
}

// ---------- Un viaggio ----------
// Il viaggio è la cornice, i giorni sono dentro. Quattro schede: cosa è successo ogni giorno, il percorso intero, i posti, i ricordi.
const SCHEDE = { giorni: 'Giorni', percorso: 'Percorso', luoghi: 'Luoghi', ricordi: 'Ricordi' };
export function apriViaggio(id, { scheda = '' } = {}) {
  if (!viaggioDi(id)) return; let tutti = false;
  apriFoglio({ nome: 'viaggio', classe: 'alto', titolo: viaggioDi(id).nome, scheda, corpo: (c, f) => {
    const v = viaggioDi(id);
    if (!v) { setTimeout(() => chiudiFoglio(f)); return; }
    const d = dateViaggio(v), t = tappe(id), ks = paesiDelViaggio(v), n = durataViaggio(v), futuro = d.dal && d.dal > oggi(), vero = !futuro && d.dal && viaggioVero(v), film = !futuro && (tratteDi(v) || t.length > (dati.zona ? 0 : 1));
    f.titolo(v.nome, [rigaDate(v), n > 1 && !v.circa ? plurale(n, 'giorno', 'giorni') : ''].filter(Boolean).join(', '));
    f.azioni(h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Condividi', onclick: () => condividiViaggio(id) }, icona('condividi', 20)), h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Modifica il viaggio', onclick: () => modificaViaggio(id) }, icona('matita', 20)));
    if (futuro) c.append(h('div.conto-rovescia', h('b', tra(d.dal)), h('span', tra(d.dal) === 1 ? 'giorno alla partenza' : 'giorni alla partenza')));
    else c.append(h('div.testa-viaggio', copertina(v, true), film ? h('button.fai-film', { type: 'button', onclick: () => apriIlFilm({ viaggio: id }) }, icona('video', 22), h('span', 'Guarda il film')) : null, !futuro && (v.mosse || []).some((q) => q.p && q.m !== 'aereo' && q.km > 1) ? h('button.fai-film.in-3d', { type: 'button', onclick: () => import('./viaggio3d.js').then((m) => m.apriViaggio3D(viaggioDi(id))).catch(() => avviso('Non riesco a caricare questa parte: controlla la connessione')) }, icona('vetta', 22), h('span', 'In 3D')) : null));
    const quali = Object.keys(SCHEDE).filter((k) => (k === 'giorni' ? vero : k === 'percorso' ? !futuro && (vero || tratteDi(v) || t.length > 1) : true)); if (!quali.includes(f.scheda)) [f.scheda] = quali;
    if (!futuro) { const q = h('div'); c.append(q); import('./abbina.js').then((m) => { if (q.isConnected) q.append(m.domandaVoli(viaggioDi(id), () => { if (!f.chiuso) f.ridisegna(); })); }).catch(() => {}); }
    if (tagDi(v).length) c.append(h('div.etichette.righe-tag', tagDi(v).map((n) => segnoTag(n, () => apriRaccolta(n)))));
    if (vero) c.append(rigaConfini(v));
    c.append(linguette(Object.fromEntries(quali.map((k) => [k, SCHEDE[k]])), f.scheda, (k) => { f.scheda = k; f.ridisegna(); }));
    if (f.scheda === 'giorni') {
      const num = totaliViaggio(v), gs = giorniDi(d), vedi = tutti ? gs : gs.slice(0, 40); if (num) c.append(num);
      c.append(h('div.giorni-lista', vedi.map((g) => rigaGiorno(g, v, () => apriGiorno(g, { v: viaggioDi(id), giorni: gs })))), gs.length > vedi.length ? bottone('.testuale', 'piu', tx`Mostra tutti i ${gs.length} giorni`, () => { tutti = true; f.ridisegna(); }) : '', voliDelViaggio(v, d, f));
      if (v.mosse) { const posto = h('div'); c.append(posto); import('./colma.js').then((m) => m.ritornoMancante(v).then((r) => { if (!r || !posto.isConnected) return; const rispondi = (x) => { m.mettiRitorno(viaggioDi(id), x); f.ridisegna(); };
        posto.append(h('section.corso.chiede', h('h3', icona('aereo', 22), h('span', 'Sei tornato in aereo?')), h('p', tx`Vedo l'andata ma non il ritorno: succede quando il telefono si riaccende tardi.${r.da && r.a ? ' ' + tx`Lo segno da ${r.da[1]} a ${r.a[1]}?` : ''}`), h('div.righe-bottoni', bottone('.primario', null, 'Sì, segnalo', () => rispondi(r)), bottone('.secondario', null, 'No', () => rispondi(null))))); })).catch(() => {}); }
    } else if (f.scheda === 'percorso') {
      if (puntiPercorso(id).length > 1 || tratteDi(v)) c.append(h('div.righe-bottoni', bottone('.secondario', 'mondo', 'Vedilo sulla mappa del mondo', () => { chiudiTutti(); percorsoSuMappa(id); })));
      if (v.mosse) c.append(h('section.sezione', h('h3', 'Come ti sei mosso', h('small', tx`${Math.round(kmMosse(v)).toLocaleString(LOC)} km`)), righeMezzi(v.mosse), v.mosse.some(dubbia) ? h('p.avvertenza', { style: 'margin-top:14px' }, icona('avviso', 18), h('span', 'Qualche mezzo non torna: a quella velocità non era possibile.')) : null,
        h('div.righe-bottoni', bottone('.secondario', 'matita', 'Cambia i mezzi', () => apriTratte(id)))));
      else if (t.length && (dati.zona || t.length > 1)) c.append(h('section.sezione', h('h3', 'Come ti sei mosso'), h('p.testo', 'Aereo, treno, auto, a piedi: scegli il mezzo di ogni tappa e lo vedi nel film.'), bottone('.secondario', 'matita', 'Scegli i mezzi', () => apriTratte(id))));
      const att = sezioneAttivita(v, f); if (att) c.append(att);
      if (v.mosse) c.append(h('div.sezione', bottone('.testuale', 'cestino', 'Togli gli spostamenti', () => { const { mosse, mano, ...senza } = viaggioDi(id), a = cambiaAnnullabile({ t: 'viaggio', v: senza }); avviso('Spostamenti tolti da questo viaggio', { azione: 'Annulla', fai: a }); })));
    } else if (f.scheda === 'luoghi') {
      const daGrattare = futuro ? [] : ks.filter((k) => !visto(k));
      if (daGrattare.length) c.append(h('section.sezione', h('h3', 'Da grattare'), h('div.etichette', daGrattare.map((k) => h('button.etichetta.oro', { type: 'button', onclick: () => apriGrattata({ k }, { viaggio: id, data: d.dal }) }, `${info(k).f} ${info(k).n}`)))));
      c.append(h('section.sezione', h('h3', 'Tappe', h('small', t.length ? String(t.length) : '')), t.length ? h('div.lista', t.map((p) => rigaPosto(p))) : h('p.vuoto', 'Aggiungi i posti dove sei stato: compaiono sulla mappa e formano il percorso.'),
        h('div.righe-bottoni', futuro ? null : bottone('.primario', 'monete', 'Aggiungi regioni e città', () => import('./componi.js').then((m) => m.apriComponi({ id }))), bottone('.secondario', 'piu', 'Una tappa sola', () => apriPosto({ viaggio: id, data: t.length ? t[t.length - 1].data : d.dal, paese: ks.length === 1 ? ks[0] : '' })))));
      const met = sezioneMeteo(v); if (met) c.append(met);
    } else {
      if (d.dal && viaggioVero(v)) c.append(h('section.sezione', h('h3', 'Che viaggio era'), sceltaTipo(tipoViaggio(v), (tipo) => cambia({ t: 'viaggio', v: { ...viaggioDi(id), tipo } }))));
      c.append(sezioneTag(id, f));
      const con = compagni(v); c.append(sezioneFoto(v, f), h('section.sezione', h('h3', 'Con chi c\'eri'), con.length ? h('div.etichette', con.map((q) => h('button.etichetta', { type: 'button', onclick: () => apriPersona(q.id) }, q.nome))) : h('p.vuoto', 'Nessuno segnato. ', h('button.testuale', { type: 'button', style: 'display:inline;padding:0', onclick: () => modificaViaggio(id) }, 'Aggiungi chi c\'era'))));
      if (v.nota) c.append(h('section.sezione', h('h3', 'Note'), h('p.nota-lunga', v.nota)));
      c.append(h('div.sezione', bottone('.testuale.pericolo', 'cestino', 'Elimina il viaggio', async () => {
        if (!await conferma({ titolo: 'Eliminare il viaggio?', testo: t.length ? tx`«${v.nome}» sparisce dai tuoi viaggi. Le ${t.length} tappe restano come posti senza viaggio e i paesi restano grattati.` : tx`«${v.nome}» sparisce dai tuoi viaggi.`, si: 'Elimina', pericolo: true })) return;
        const annulla = cambiaAnnullabile({ t: 'togli-viaggio', id });
        chiudiFoglio(f); avviso('Viaggio eliminato', { azione: 'Annulla', fai: annulla });
      })));
    }
    if (!futuro && !f.completo) { f.completo = true; [completa, stimaSalite].forEach((fai) => fai(v).then((ok) => { if (ok && c.isConnected) f.ridisegna(); }).catch(() => {})); }
  } });
}
// I voli del viaggio, anche di anni fa: si toccano per mettere il numero e vedere la loro schermata
function voliDelViaggio(v, d, f) {
  const l = (v.mosse || []).filter((q) => q.m === 'aereo' && q.p), box = h('div.lista'), el = h('section.sezione', h('h3', l.length === 1 ? 'Il volo' : 'I voli'), l.length ? box : h('p.testo', 'Se sei andato in aereo, metti il numero del volo: so la compagnia, la tratta e, dal 2023 in poi, la strada vera.'), h('div.righe-bottoni', bottone('.secondario', 'aereo', 'Aggiungi un volo', () => import('./voli.js').then((m) => m.apriVolo({ g: d.dal, viaggio: v.id, fatto: (n) => { f.ridisegna(); if (n) import('./tratta.js').then((t) => t.apriTratta(n.g, { o: n.o, m: 'aereo', id: n.id }, { v: viaggioDi(v.id), fatto: () => { if (!f.chiuso) f.ridisegna(); } })); } })))));
  import('./voli.js').then(async (m) => { for (const q of l) { const p = decodifica(q.p), g = q.g || d.dal, [a, b] = await Promise.all([m.portoVicino(p[0], 60), m.portoVicino(p[p.length - 1], 60)]), w = await m.voloDi(g, q), n = w && w.n; box.append(riga('aereo', a && b ? `${a.n} – ${b.n}` : dico('In aereo'), [dataLunga(g), n ? [w.ag, m.scriviNumero(n)].filter(Boolean).join(' ') : dico('tocca per mettere il numero')].join(', '), () => import('./tratta.js').then((t) => t.apriTratta(w ? w.g : g, w ? { o: w.o, m: 'aereo', km: w.km, id: w.id } : { o: q.o, m: 'aereo', km: q.km, mossa: q }, { v: viaggioDi(v.id), fatto: () => f.ridisegna() })))); } }).catch((e) => console.warn('voli', e)); return el;
}
// Quando comincia e quando finisce, sempre in vista: se è ancora aperto si chiude da qui
function rigaConfini(v) {
  if (viaggioInCorso() === v) return h('section.corso.aperto', h('p', h('b', 'Sei ancora in viaggio'), h('small', 'Quando torni a casa lo chiudo io. Se è già finito, dimmelo.')), bottone('.primario', 'casa', 'Il viaggio è finito', () => finito1(v)));
  const q = confini(v); return h('button.confini', { type: 'button', onclick: () => apriConfini(v.id) }, icona('cronologia', 18), h('span', q.a || q.b ? [q.a ? tx`Partito alle ${q.a}` : '', q.b ? tx`tornato alle ${q.b}` : ''].filter(Boolean).join(', ') : dico('Segna l\'ora di partenza e di ritorno')), icona('matita', 16));
}
const giorniDi = (d) => { const o = []; for (let g = d.dal, i = 0; g <= (d.al || d.dal) && g <= oggi() && i < 400; g = piu(g, 1), i++) o.push(g); return o; };
// I totali del viaggio, tutti nello stesso posto: gli stessi numeri che si ritrovano dentro ogni giorno
function totaliViaggio(v) {
  const p = passiDelViaggio(v.id), s = salitaDelViaggio(v), kp = kmPiediViaggio(v), km = (v.mosse || []).filter((q) => q.m !== 'piedi').reduce((a, q) => a + q.km, 0), m1 = (i, b, t) => h('div', icona(i, 20), h('b', b), h('span', t));
  const l = [km >= 1 ? m1('percorso', `${quanti(km)} km`, 'Sui mezzi') : null, p && p.n ? m1('scarpa', quanti(p.n), 'Passi') : null, kp >= 0.5 ? m1('piedi', `${kp < 100 ? kp.toLocaleString(LOC, { maximumFractionDigits: 1 }) : quanti(kp)} km`, 'A piedi') : null, s && s.n ? m1('salita', `${quanti(s.n)} m`, 'Dislivello') : null].filter(Boolean); return l.length ? h('div.misure.ferme', l) : null;
}
const apriIlFilm = (quale) => import('./film.js').then((m) => m.apriFilm(quale)).catch(() => avviso('Non riesco a preparare il film: controlla la connessione'));
export const tempo = (min) => { const o = Math.floor(min / 60), m = Math.round(min % 60); return o >= 24 ? tx`${Math.floor(o / 24)} g ${o % 24} h` : o ? (m ? tx`${o} h ${m} min` : tx`${o} h`) : tx`${Math.max(1, m)} min`; };
// Chilometri e ore per ogni mezzo
export function righeMezzi(mosse) {
  const l = perMezzo(mosse), max = Math.max(1, ...l.map((z) => Math.sqrt(z.km)));
  return h('div.mezzi', l.map((z) => h('div.mezzo', h('span.segno', icona(z.m === 'altro' ? 'altro_mezzo' : z.m)), h('b', MEZZI[z.m]), h('span.quanto', `${z.km < 10 ? z.km.toLocaleString(LOC, { maximumFractionDigits: 1 }) : Math.round(z.km).toLocaleString(LOC)} km${z.min ? ', ' + tempo(z.min) : ''}`), h('div.barretta', h('i', { style: `width:${(Math.sqrt(z.km) / max) * 100}%` })))));
}
function sezioneFoto(v, f) {
  const foto = v.foto || [], campo = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true });
  campo.addEventListener('change', async () => {
    const l = [...campo.files], liberi = MAX_FOTO - (viaggioDi(v.id).foto || []).length; campo.value = '';
    if (!l.length) return;
    avviso(l.length === 1 ? 'Preparo la foto…' : 'Preparo le foto…');
    const r = await aggiungiFoto(v.id, l.slice(0, liberi));
    avviso(r.rotte ? tx`${plurale(r.rotte, 'foto non si apre', 'foto non si aprono')} su questo browser` : l.length > liberi ? tx`Un viaggio tiene al massimo ${MAX_FOTO} foto: ne ho messe ${r.messe}` : plurale(r.messe, 'foto aggiunta', 'foto aggiunte'));
    f.ridisegna();
  });
  return h('section.sezione', h('h3', 'Foto', h('small', tx`${foto.length} di ${MAX_FOTO}`)), campo, h('div.foto-riga', foto.map((q, i) => { const b = h('button', { type: 'button', 'aria-label': tx`Apri la foto ${i + 1}`, onclick: () => guardaFoto(v.id, i) }); urlFoto(q).then((u) => b.replaceChildren(u ? h('img', { src: u, alt: tx`Foto ${i + 1} di ${v.nome}` }) : icona('nuvola'))); return b; }), foto.length < MAX_FOTO ? h('button', { type: 'button', 'aria-label': 'Aggiungi foto', onclick: () => campo.click() }, icona('foto', 28)) : null));
}
function guardaFoto(id, i) {
  apriFoglio({ nome: 'foto', titolo: viaggioDi(id).nome, tutto: true, classe: 'guarda', corpo: (c, f) => {
    const v = viaggioDi(id), foto = (v && v.foto) || [];
    if (!foto.length) { setTimeout(() => chiudiFoglio(f)); return; }
    i = (i + foto.length) % foto.length;
    const q = h('div.fotona'); urlFoto(foto[i]).then((u) => q.replaceChildren(u ? h('img', { src: u, alt: tx`Foto ${i + 1} di ${foto.length}` }) : h('p.vuoto', 'Questa foto è su Drive: collegati per vederla.')));
    let x0 = null; q.addEventListener('pointerdown', (e) => { x0 = e.clientX; }); q.addEventListener('pointerup', (e) => { if (x0 != null && Math.abs(e.clientX - x0) > 50) { i += e.clientX < x0 ? 1 : -1; f.ridisegna(); } x0 = null; });
    metti(c, [q, h('div.righe-bottoni', foto.length > 1 ? h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Foto prima', onclick: () => { i--; f.ridisegna(); } }, icona('indietro')) : null, h('span', { style: 'flex:1;text-align:center;align-self:center' }, tx`${i + 1} di ${foto.length}`),
      h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Elimina la foto', onclick: async () => { if (await conferma({ titolo: 'Eliminare la foto?', testo: 'Sparisce dal viaggio e dalla cartella di Drive.', si: 'Elimina', pericolo: true })) { togliFoto(id, foto[i].id); i = 0; f.ridisegna(); } } }, icona('cestino')),
      foto.length > 1 ? h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Foto dopo', onclick: () => { i++; f.ridisegna(); } }, icona('avanti')) : null)]);
  } });
}
// Il film degli spostamenti si carica solo quando serve
export const invitoFilm = (quale, titolo, sotto) => h('button.grande-invito.cielo', { type: 'button', onclick: () => apriIlFilm(quale) }, titolo, h('small', sotto));
export function percorsoSuMappa(id) {
  const v = viaggioDi(id), vere = tratteDi(v), pt = puntiPercorso(id), km = pt.slice(1).reduce((s, q, i) => s + distanzaKm(pt[i], q), 0), mostra = () => mostraPercorso(pt, vere);
  const detto = vere ? perMezzo(v.mosse).filter((z) => z.km >= 1).slice(0, 3).map((z) => `${Math.round(z.km).toLocaleString(LOC)} km ${dico(MEZZI[z.m]).toLowerCase()}`).join(', ') : tx`${Math.round(km).toLocaleString(LOC)} km in linea d'aria`;
  mostra();
  const b = $('basso');
  b.replaceChildren(h('div.cartellino', h('span.testi', h('h3', v.nome), h('p.piccolo-testo', detto)), h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Rivedi il percorso', onclick: mostra }, icona('cronologia')), h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Togli il percorso', onclick: chiudiSopra }, icona('chiudi'))));
}

export function modificaViaggio(id, pronto = {}) {
  const v = id ? { ...viaggioDi(id), ...dateViaggio(viaggioDi(id)) } : { id: uid('v'), nome: '', dal: '', al: '', nota: '', con: [], paesi: [], ...pronto };
  apriFoglio({ nome: 'modifica-viaggio', titolo: id ? 'Modifica il viaggio' : 'Nuovo viaggio', vivo: false, corpo: (c, f) => {
    const nome = h('input', { type: 'text', maxlength: 60, required: true, value: v.nome, placeholder: 'Es. Weekend a Lisbona', autofocus: !id }), dal = h('input', { type: 'date', value: v.dal }), al = h('input', { type: 'date', value: v.al }), nota = h('textarea', { maxlength: 2000, value: v.nota, placeholder: 'Cosa vuoi ricordare' });
    dal.addEventListener('change', () => { al.min = dal.value; if (!al.value || al.value < dal.value) al.value = dal.value; }); al.min = v.dal || '';
    const chi = sceltaPersone(v.con), paesi = new Set(v.paesi), box = h('div.etichette');
    const piu = h('select', { 'aria-label': 'Aggiungi un paese' }, h('option', { value: '' }, 'Aggiungi un paese…'), chiaviPaesi.map((k) => h('option', { value: k }, info(k).n)));
    const disegna = () => box.replaceChildren(...[...paesi].map((k) => h('button.etichetta', { type: 'button', 'aria-label': tx`Togli ${info(k).n}`, onclick: () => { paesi.delete(k); disegna(); } }, `${info(k).f} ${info(k).n}`, icona('chiudi', 15))));
    piu.addEventListener('change', () => { if (piu.value) paesi.add(piu.value); piu.value = ''; disegna(); }); disegna();
    const err = h('p.errore', { hidden: true, role: 'alert' });
    metti(c, [h('form', { onsubmit: (e) => {
      e.preventDefault();
      if (!nome.value.trim()) { err.textContent = dico('Dai un nome al viaggio.'); err.hidden = false; nome.focus(); return; }
      const q = chi.leggi(), ora = id ? viaggioDi(id) || v : v;
      const { circa, ...senzaCirca } = ora, stesse = dal.value === v.dal && al.value === v.al; cambia({ t: 'insieme', ops: [...q.ops, { t: 'viaggio', v: { ...(stesse ? ora : senzaCirca), nome: nome.value, dal: dal.value, al: al.value || dal.value, nota: nota.value, con: q.ids, paesi: [...paesi] } }] });
      scriviLS(LS.viaggio, v.id);
      chiudiFoglio(f); avviso(id ? 'Viaggio aggiornato' : 'Viaggio creato');
      if (!id) apriViaggio(v.id);
    } }, h('label.campo', h('span', 'Nome'), nome), h('div.due', h('label.campo', h('span', 'Dal'), dal), h('label.campo', h('span', 'Al'), al)), h('div.campo', h('span', 'Con chi c\'eri'), chi.el), h('div.campo', h('span', 'Paesi'), box, h('div', { style: 'margin-top:8px' }, piu)), h('label.campo', h('span', 'Note'), nota), err, h('div.righe-bottoni', h('button.primario', { type: 'submit' }, id ? 'Salva' : 'Crea il viaggio')))]);
  } });
}

// Nuovo viaggio: già fatto o da fare? Sono due cose diverse, e per ognuna si chiede solo quello che serve
export function nuovoViaggio() {
  const scelta = (ico, t, s, fai, cl = '') => h('button.bivio' + cl, { type: 'button', onclick: fai }, icona(ico, 26), h('span.testi', h('b', t), h('small', s)));
  apriFoglio({ nome: 'nuovo-viaggio', titolo: 'Che viaggio aggiungi?', vivo: false, corpo: (c, f) => metti(c, [
    scelta('monete', 'Un viaggio già fatto', 'Paesi, regioni e città tutti insieme, con una data sola', () => { chiudiFoglio(f); import('./componi.js').then((m) => m.apriComponi()); }, '.si'),
    scelta('calendario', 'Un viaggio da fare', 'Le date e il conto alla rovescia', () => { chiudiFoglio(f); modificaViaggio(null); }),
    scelta('scarica', 'Un viaggio ricevuto', 'Il file che ti ha mandato un amico', () => { chiudiFoglio(f); apriFileViaggio(); })]) });
}

// ---------- Condividere ----------
async function manda({ url, testo, titolo }) {
  if (navigator.share) { try { await navigator.share({ title: dico(titolo), text: dico(testo), url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); avviso('Link copiato: incollalo dove vuoi'); }
  catch (e) { apriFoglio({ nome: 'link', titolo: 'Copia il link', corpo: (c) => { const t = h('textarea', { readOnly: true, value: url, rows: 5 }); c.append(t); t.addEventListener('focus', () => t.select()); } }); }
}
export function condividiViaggio(id) {
  let note = false, strada = false;
  apriFoglio({ nome: 'condividi', titolo: 'Condividi il viaggio', corpo: (c) => {
    const v = viaggioDi(id), n = postiDelViaggio(id).length, foto = (v.foto || []).length;
    const interr = h('input', { type: 'checkbox', checked: note, onchange: (e) => { note = e.target.checked; } });
    metti(c, [h('p.testo', tx`Chi apre il link vede «${v.nome}» con ${plurale(n, 'tappa', 'tappe')} e lo aggiunge al suo mappamondo, nel suo Drive. Il viaggio sta tutto dentro il link: chiunque lo riceve può leggerlo.`),
      h('label.interruttore', h('span', 'Metti anche le mie note'), interr),
      v.mosse ? h('label.interruttore', h('span', 'Metti anche il percorso vero', h('small.piccolo-testo', { style: 'display:block' }, 'Strade, orari e alberghi si possono intuire')), h('input', { type: 'checkbox', onchange: (e) => { strada = e.target.checked; } })) : null,
      h('div.righe-bottoni', bottone('.primario', 'condividi', 'Manda il link', async () => { let url = await linkViaggio(id, { note, strada }); if (strada && url.length > 14000) { url = await linkViaggio(id, { note }); avviso('Il percorso è troppo lungo per un link: ho messo solo mezzi e chilometri', { ms: 6000 }); } manda({ url, titolo: v.nome, testo: tx`${v.nome}: aggiungi il nostro viaggio al tuo mappamondo` }); })),
      foto ? h('section.sezione', h('h3', 'Con le foto'), h('p.testo', tx`Le foto non stanno in un link. Puoi mandare un file con dentro il viaggio e ${plurale(foto, 'foto', 'foto')}: chi lo riceve lo apre da Viaggi, «Apri un viaggio ricevuto».`), bottone('.secondario', 'foto', 'Prepara il file', () => mandaFile(id, note, strada))) : null]);
  } });
}
async function mandaFile(id, note, strada) {
  avviso('Preparo il file…');
  const v = viaggioDi(id), o = pacchettoViaggio(id, { note, strada }); o.f = [];
  for (const q of v.foto || []) { const b = await blobFoto(q); if (b) o.f.push(await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); })); }
  const nome = nomeFilePulito(v.nome) + '-gratta-e-viaggia', testo = JSON.stringify(o);
  for (const [est, tipo] of [['json', 'application/json'], ['txt', 'text/plain']]) {
    const f = new File([testo], `${nome}.${est}`, { type: tipo });
    let ok = false; try { ok = !!(navigator.canShare && navigator.canShare({ files: [f] })); } catch (e) { /* tipo non accettato */ }
    if (ok) { try { await navigator.share({ files: [f], title: v.nome }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  }
  scarica(new File([testo], nome + '.json', { type: 'application/json' })); avviso('File scaricato: mandalo a chi era con te');
}
export function apriFileViaggio() {
  const i = h('input', { type: 'file', accept: '.json,.txt,application/json,text/plain' });
  i.addEventListener('change', async () => { const f = i.files[0]; if (!f) return; try { if (f.size > 25e6) throw new Error('grande'); viaggioRicevuto(controllaViaggio(JSON.parse(await f.text()))); } catch (e) { avviso('Questo file non è un viaggio di Gratta & Viaggia'); } });
  i.click();
}
// Un viaggio arrivato da un'altra persona: si guarda, poi si decide
export function viaggioRicevuto(x) {
  const esiste = dati.viaggi.find((v) => v.id === x.id || v.condiviso === x.id), ks = [...new Set([...x.paesi, ...x.posti.map((p) => p.paese).filter(Boolean)])];
  const nuovi = esiste ? x.posti.filter((p) => !dati.posti.some((q) => q.id === p.id)) : x.posti, giaVisti = ks.filter((k) => visto(k) && k !== dati.casa), conta = new Set(esiste ? [] : giaVisti);
  apriFoglio({ nome: 'ricevuto', titolo: x.nome, sotto: periodo(x.dal, x.al), vivo: false, corpo: (c, f) => {
    metti(c, [h('p.testo', esiste ? (nuovi.length ? tx`Hai già questo viaggio. ${x.da || 'Chi te l\'ha mandato'} ha aggiunto ${plurale(nuovi.length, 'tappa', 'tappe')}.` : 'Hai già questo viaggio, con tutte le sue tappe.') : tx`${x.da || 'Qualcuno'} ti ha mandato questo viaggio. Se c'eri anche tu, aggiungilo al tuo mappamondo.`),
      ks.length ? h('div.etichette', ks.map((k) => h('span.etichetta' + (visto(k) ? '' : '.oro'), `${info(k).f} ${info(k).n}`))) : null,
      x.posti.length ? h('section.sezione', h('h3', 'Tappe', h('small', String(x.posti.length))), h('div.lista', x.posti.slice(0, 40).map((p) => h('div.voce', h('span.segno', info(p.paese).f), h('span.testi', h('b', p.nome), h('small', dataLunga(p.data))))))) : null,
      !esiste && giaVisti.length ? h('section.sezione', h('h3', 'Ci eri già stato'), giaVisti.map((k) => h('label.interruttore', h('span', tx`Conta una visita in più in ${info(k).n}`), h('input', { type: 'checkbox', checked: true, onchange: (e) => { if (e.target.checked) conta.add(k); else conta.delete(k); } })))) : null,
      h('div.righe-bottoni', esiste && !nuovi.length ? h('button.primario', { type: 'button', onclick: () => { chiudiFoglio(f); apriViaggio(esiste.id); } }, 'Apri il viaggio') : h('button.primario', { type: 'button', onclick: async (e) => {
        e.currentTarget.disabled = true;
        await Promise.all(ks.map((k) => caricaRegioni(k)));
        const ops = [], con = new Set(esiste ? esiste.con : []);
        const chi = (n) => { if (!n || semplifica(n) === semplifica(dati.nome)) return; let q = personaPerNome(n) || ops.filter((o) => o.t === 'persona').map((o) => o.q).find((p) => semplifica(p.nome) === semplifica(n)); if (!q) { q = { id: uid('a'), nome: n }; ops.push({ t: 'persona', q }); } con.add(q.id); };
        chi(x.da); x.con.forEach(chi);
        const id = esiste ? esiste.id : x.id, foto = [];
        if (!esiste) for (const u of x.foto) { try { foto.push({ id: await mettiBlob(daDataUrl(u)) }); } catch (er) { /* foto rotta: la salto */ } }
        const v = esiste ? { ...esiste, ...(!esiste.mosse && x.mosse.length ? { mosse: x.mosse } : {}), con: [...con], condiviso: x.id, paesi: [...new Set([...esiste.paesi, ...x.paesi])] } : { id, nome: x.nome, dal: x.dal, al: x.al, nota: x.nota, con: [...con], paesi: x.paesi, condiviso: x.id, foto, mosse: x.mosse };
        ops.push({ t: 'viaggio', v }, ...nuovi.map((p) => ({ t: 'posto', p: { ...p, viaggio: id } })));
        conta.forEach((k) => ops.push({ t: 'volte', k, n: volteDi(k) + 1 }));
        const annulla = cambiaAnnullabile({ t: 'insieme', ops });
        mandaFoto();
        chiudiFoglio(f); avviso('Viaggio aggiunto al tuo mappamondo', { azione: 'Annulla', fai: annulla });
        const da = ks.filter((k) => !visto(k)), futuro = x.dal && x.dal > oggi();
        apriViaggio(id);
        if (da.length && !futuro) apriGrattata({ k: da[0] }, { viaggio: id, data: x.dal });
      } }, esiste ? 'Aggiungi le tappe nuove' : 'Aggiungi al mio mappamondo'), h('button.secondario', { type: 'button', onclick: () => chiudiFoglio(f) }, 'Non ora'))]);
  } });
}

// ---------- Una persona, e il confronto ----------
export function apriPersona(id) {
  apriFoglio({ nome: 'persona', titolo: personaDi(id).nome, corpo: (c, f) => {
    const q = personaDi(id); if (!q) { setTimeout(() => chiudiFoglio(f)); return; }
    f.titolo(q.nome);
    f.azioni(h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Cambia nome', onclick: () => cambiaNome(id) }, icona('matita')));
    const vs = inOrdine().filter((z) => z.v.con.includes(id)), insieme = [...new Set(vs.flatMap((z) => paesiDelViaggio(z.v)))];
    metti(c, [h('div.numeri', h('div.numero', h('b', vs.length), h('span', vs.length === 1 ? 'viaggio insieme' : 'viaggi insieme')), h('div.numero', h('b', insieme.length), h('span', insieme.length === 1 ? 'paese insieme' : 'paesi insieme')))]);
    if (q.mappa) c.append(confrontoCon(q, insieme));
    else c.append(h('section.sezione', h('h3', 'Confrontate le mappe'), h('p.testo', tx`Per vedere dove è stato solo uno dei due serve la mappa di ${q.nome}. Mandagli la tua: aprendola può risponderti con la sua.`), bottone('.secondario', 'condividi', 'Manda la mia mappa', mandaMappa)));
    if (vs.length) c.append(h('section.sezione', h('h3', 'Viaggi insieme'), vs.map((z) => cartaViaggio(z.v))));
    c.append(h('div.sezione', bottone('.testuale.pericolo', 'cestino', 'Togli questa persona', async () => { if (await conferma({ titolo: tx`Togliere ${q.nome}?`, testo: 'Sparisce anche dai viaggi dove l\'hai messa. I viaggi restano.', si: 'Togli', pericolo: true })) { const a = cambiaAnnullabile({ t: 'togli-persona', id }); chiudiFoglio(f); avviso(tx`${q.nome} non c'è più`, { azione: 'Annulla', fai: a }); } })));
  } });
}
function cambiaNome(id) {
  const q = personaDi(id), n = h('input', { type: 'text', maxlength: 40, value: q.nome, autofocus: true });
  apriFoglio({ nome: 'nome-persona', titolo: 'Come si chiama?', classe: 'piccolo', corpo: (c, f) => c.append(h('form', { onsubmit: (e) => { e.preventDefault(); if (n.value.trim()) cambia({ t: 'persona', q: { ...personaDi(id), nome: n.value } }); chiudiFoglio(f); } }, n, h('div.righe-bottoni', h('button.primario', { type: 'submit' }, 'Salva')))) });
}
function confrontoCon(q, insieme) {
  const miei = Object.keys(dati.paesi), suoi = Object.keys(q.mappa), tutti = miei.filter((k) => q.mappa[k]), soloIo = miei.filter((k) => !q.mappa[k]), soloLui = suoi.filter((k) => !visto(k));
  const nomi = (l) => l.sort((a, b) => info(a).n.localeCompare(info(b).n, 'it')).map((k) => h('span.etichetta', `${info(k).f} ${info(k).n}`));
  const blocco = (t, l, colore) => h('section.sezione', h('h3', h('span', h('i', { style: `display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:8px;background:${colore}` }), t), h('small', String(l.length))), l.length ? h('div.etichette', nomi(l)) : h('p.vuoto', 'Nessuno.'));
  return h('div', h('div.righe-bottoni', bottone('.primario', 'mappa', 'Vedi sulla mappa', () => { chiudiTutti(); mostraConfronto(q); })), blocco('Ci siete stati tutti e due', tutti, 'var(--testo)'), insieme.length ? h('p.piccolo-testo', { style: 'margin-top:8px' }, tx`Nello stesso viaggio: ${elenco(insieme.map((k) => info(k).n))}.`) : null, blocco('Solo tu', soloIo, 'var(--oro)'), blocco(tx`Solo ${q.nome}`, soloLui, 'var(--verderame)'), h('p.piccolo-testo', { style: 'margin-top:14px' }, tx`La mappa di ${q.nome} è del ${dataLunga(q.mappaDel)}.`));
}
export function mostraConfronto(q) {
  confronta(q.mappa);
  const p = (c, t) => h('span', { style: 'display:inline-flex;align-items:center;gap:6px;margin-right:12px' }, h('i', { style: `width:12px;height:12px;border-radius:50%;background:${c}` }), t);
  $('basso').replaceChildren(h('div.cartellino', h('span.testi', h('h3', tx`Tu e ${q.nome}`), h('p.piccolo-testo', p('var(--testo)', 'tutti e due'), p('var(--oro)', 'tu'), p('var(--verderame)', q.nome))), h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Chiudi il confronto', onclick: chiudiSopra }, icona('chiudi'))));
}
// Tocco su un paese durante il confronto: chi c'è stato
export function toccoConfronto(k, q) {
  const io = visto(k), lui = !!q[k], n = info(k).n;
  avviso(io && lui ? tx`${n}: ci siete stati tutti e due` : io ? tx`${n}: solo tu` : lui ? tx`${n}: tu non ancora` : tx`${n}: nessuno dei due`);
}
export async function mandaMappa() { manda({ url: await linkMappa(), titolo: 'La mia mappa', testo: 'Confronta la tua mappa con la mia' }); }
export function mappaRicevuta(x) {
  let q = x.nome && personaPerNome(x.nome);
  apriFoglio({ nome: 'mappa-ricevuta', titolo: x.nome ? tx`La mappa di ${x.nome}` : 'Una mappa per te', vivo: false, corpo: (c, f) => {
    const nome = h('input', { type: 'text', maxlength: 40, value: x.nome, placeholder: 'Di chi è?' });
    metti(c, [h('p.testo', tx`Contiene ${plurale(Object.keys(x.mappa).length, 'paese', 'paesi')}. Salvala per vedere dove siete stati tutti e due e dove solo uno.`), h('label.campo', h('span', 'Nome'), nome), h('div.righe-bottoni', h('button.primario', { type: 'button', onclick: () => {
      const n = nome.value.trim(); if (!n) { nome.focus(); return; }
      q = personaPerNome(n) || { id: uid('a'), nome: n };
      cambia({ t: 'persona', q: { ...q, mappa: x.mappa, mappaDel: oggi() } }); chiudiFoglio(f); apriPersona(q.id);
    } }, 'Salva e confronta'), h('button.secondario', { type: 'button', onclick: () => chiudiFoglio(f) }, 'Non ora'))]);
  } });
}
