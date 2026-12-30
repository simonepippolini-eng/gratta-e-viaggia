// Schede di paesi, regioni e posti; ricerca; legenda.
import { LINGUA, dico, tx } from './lingua.js';
import { semplifica, oggi, dataLunga, dataBreve, periodo, plurale, bandieraDa, uid } from './base.js';
import { cercaFunzioni, apriGuida } from './funzioni.js';
import { h, metti, bottone, apriFoglio, chiudiFoglio, chiudiTutti, avviso, conferma } from './fogli.js';
import { icona } from './icone.js';
import { dati, cambia, cambiaAnnullabile, visto, vistaR, volteDi, volteR, postiDi, viaggioDi, regioneDiPosto, ultimaPaese, ultimaRegione, aspettoPaese, aspettoRegione, regioniGrattate, compagniIn, paesiDelViaggio, dateViaggio, visiteInPiu, metaVicina } from './dati.js';
import { info, CONTINENTI, caricaRegioni, regioniDi, infoRegione, regioneDi, paeseDi, daAlpha2, cercaPaesi, chiaviPaesi } from './geo.js';
import { nomeRegione } from './nomi.js';
import { css, descrivi, METALLI, ETICHETTE_VOLTE, RAME, tinte } from './metalli.js';
import { DET, caricaDettagli } from './dettagli.js';
import { apriGrattata, telaSagoma, vibra } from './grattata.js';
import { sceltaViaggio, apriViaggio, apriPersona, modificaViaggio } from './viaggi.js';
import { vaiPosto, vaiPaese, vaiRegione, entraPaese, lampoPaese, lampoRegione } from './vista.js';

const nVisite = (n) => (n === 1 ? '1 visita' : tx`${n} visite`);
function contatore(n, a, casa, meno, piu) {
  return h('div.visite', h('button.tondo', { type: 'button', 'aria-label': 'Una visita in meno', disabled: n <= 1, onclick: meno }, icona('meno')), h('div.conta', { style: 'text-align:center' }, h('b', nVisite(n)), h('span.piccolo-testo', descrivi(a, casa))), h('button.tondo', { type: 'button', 'aria-label': 'Una visita in più', onclick: piu }, icona('piu')));
}
const date = (x, ultima, casa, op) => h('div.due', h('label.campo', h('span', 'Prima visita'), h('input', { type: 'date', max: oggi(), value: x.data, onchange: (e) => op({ data: e.target.value }) })), casa ? null : h('label.campo', h('span', 'Ultima visita'), h('input', { type: 'date', max: oggi(), value: ultima, onchange: (e) => op({ ultima: e.target.value }) })));

export function apriPaese(k) {
  if (!visto(k)) { apriGrattata({ k }, { dopo: dopoPaese }); return; }
  caricaRegioni(k).then(() => { if (f && !f.chiuso) f.ridisegna(); });
  const m = info(k);
  const f = apriFoglio({ nome: 'paese', titolo: `${m.f} ${m.n}`, sotto: CONTINENTI[m.c], corpo: (c, fg) => {
    const x = dati.paesi[k]; if (!x) { setTimeout(() => chiudiFoglio(fg)); return; }
    const casa = k === dati.casa, a = aspettoPaese(k), n = volteDi(k), rs = regioniDi(k), posti = postiDi(k).slice().sort((p, q) => String(q.data).localeCompare(String(p.data))), vs = dati.viaggi.filter((v) => paesiDelViaggio(v).includes(k)), con = compagniIn(k);
    metti(c, [telaSagoma({ k }, a), contatore(n, a, casa, () => cambia({ t: 'volte', k, n: n - 1 }), () => { cambia({ t: 'volte', k, n: n + 1 }); vibra(12); }),
      date(x, ultimaPaese(k), casa, (v) => cambia({ t: 'visita', k, ...v })),
      h('div.righe-bottoni', bottone('.primario', 'posto', 'Aggiungi un posto', () => apriPosto({ paese: k })), bottone('.secondario', 'video', 'Video', () => apriVideo({ k })))]);
    if (rs) {
      const fatte = rs.filter((r) => vistaR(r.key)).length;
      c.append(h('section.sezione', h('h3', 'Regioni', h('small', tx`${fatte} su ${rs.length}`)), h('div.barretta', h('i', { style: `width:${(fatte / rs.length) * 100}%` })), fatte < rs.length ? h('div.righe-bottoni', bottone('.secondario', 'monete', 'Grattane più di una', () => import('./componi.js').then((m) => m.apriComponi({ k })))) : null, h('div.etichette', { style: 'margin-top:14px' }, rs.map((r) => h('button.etichetta' + (vistaR(r.key) ? '.metallo' : '.oro'), { type: 'button', style: vistaR(r.key) ? `background:${css(aspettoRegione(r.key))};color:${scritta(aspettoRegione(r.key))}` : '', onclick: () => apriRegione(r.key) }, r.nome)))));
    }
    if (con.length) c.append(h('section.sezione', h('h3', 'Con chi'), h('div.etichette', con.map((q) => h('button.etichetta', { type: 'button', onclick: () => apriPersona(q.id) }, q.nome)))));
    if (vs.length) c.append(h('section.sezione', h('h3', 'Viaggi'), h('div.lista', vs.map((v) => h('button.voce', { type: 'button', onclick: () => apriViaggio(v.id) }, h('span.segno', icona('viaggi')), h('span.testi', h('b', v.nome), h('small', dataBreve(v.dal)))))))); 
    { const me = dati.mete.filter((p) => p.paese === k); if (me.length) c.append(h('section.sezione', h('h3', 'Dove vuoi andare'), h('div.lista', me.map(rigaMeta)))); }
    c.append(h('section.sezione', h('h3', 'Posti', h('small', posti.length ? String(posti.length) : '')), posti.length ? h('div.lista', posti.map((p) => rigaPosto(p))) : h('p.vuoto', 'Nessun posto segnato qui.')));
    c.append(h('div.sezione', bottone('.testuale.pericolo', null, 'Ricopri d\'oro', async () => {
      const nr = regioniGrattate(k).length;
      if (!await conferma({ titolo: tx`Ricoprire ${m.n}?`, testo: tx`Torna da grattare${nr ? tx`, insieme a ${plurale(nr, 'regione', 'regioni')}` : ''}. Posti e viaggi restano.`, si: 'Ricopri', pericolo: true })) return;
      const an = cambiaAnnullabile({ t: 'ricopri', k }); chiudiTutti(); avviso(tx`${m.n} è di nuovo d'oro`, { azione: 'Annulla', fai: an });
    })));
  } });
}
const scritta = (a) => { const c = tinte(a)[0], l = [1, 3, 5].reduce((s, i, j) => s + parseInt(c.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][j], 0); return l > 128 ? '#10151d' : '#f6f7f9'; };
export async function apriRegione(r) {
  let f0 = infoRegione(r);
  if (!f0 && dati.regioni[r]) { await caricaRegioni(dati.regioni[r].p); f0 = infoRegione(r); }
  if (!f0) return;
  const k = f0.ck, m = info(k);
  if (!vistaR(r)) { apriGrattata({ k, r }, { dopo: dopoRegione }); return; }
  apriFoglio({ nome: 'regione', titolo: f0.nome, sotto: `${m.f} ${m.n}`, corpo: (c, f) => {
    const x = dati.regioni[r]; if (!x) { setTimeout(() => chiudiFoglio(f)); return; }
    const a = aspettoRegione(r), n = volteR(r), posti = postiDi(k).filter((p) => regioneDiPosto(p) === r);
    metti(c, [telaSagoma({ k, r }, a), contatore(n, a, k === dati.casa, () => cambia({ t: 'volte-r', r, n: n - 1 }), () => { cambia({ t: 'volte-r', r, n: n + 1 }); vibra(12); }),
      date(x, ultimaRegione(r), k === dati.casa, (v) => cambia({ t: 'visita', r, ...v })),
      h('div.righe-bottoni', bottone('.primario', 'posto', 'Aggiungi un posto', () => apriPosto({ paese: k, regione: r })), bottone('.secondario', 'video', 'Video', () => apriVideo({ k, r }))),
      h('section.sezione', h('h3', 'Posti'), posti.length ? h('div.lista', posti.map((p) => rigaPosto(p))) : h('p.vuoto', 'Nessun posto segnato qui.')),
      h('div.sezione', bottone('.testuale.pericolo', null, 'Ricopri d\'oro', () => { const an = cambiaAnnullabile({ t: 'ricopri-r', r }); chiudiTutti(); avviso(tx`${f0.nome} è di nuovo d'oro`, { azione: 'Annulla', fai: an }); }))]);
  } });
}
export const apriVideo = (chi) => import('./video.js').then((m) => m.apriVideoGrattata(chi)).catch(() => avviso('Non riesco a caricare i video: controlla la connessione'));

// ---------- Dopo una grattata ----------
export async function dopoPaese({ k, data, viaggio, video }) {
  const m = info(k), prima = Object.keys(dati.paesi).length === 1;
  chiudiTutti();
  if (video) { apriVideo({ k }); return; }
  if (await entraPaese(k)) invitoPosto(k, data, viaggio);
  else { await vaiPaese(k); lampoPaese(k); }
  if (prima) avviso(tx`${m.n} è il tuo primo paese. Tocca le sue regioni per grattarle.`, { ms: 5000 });
}
export async function dopoRegione({ k, r, video }) { chiudiTutti(); if (video) { apriVideo({ k, r }); return; } await vaiRegione(r); lampoRegione(r); }
function invitoPosto(k, data, viaggio) {
  const b = document.getElementById('basso'), l = b.querySelector('.lontane');
  const via = () => c.remove();
  const c = h('div.cartellino', h('span.testi', h('h3', 'Dove sei stato?'), h('p.piccolo-testo', 'Scegli in una volta sola le regioni e le città che hai visto, oppure tocca una regione per grattarla.')), h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Chiudi', onclick: via }, icona('chiudi')), h('button.primario.largo', { type: 'button', onclick: () => { via(); import('./componi.js').then((m) => m.apriComponi({ id: viaggio || '', k })); } }, 'Scegli regioni e città'));
  b.replaceChildren(...(l ? [l] : []), c);
}

// ---------- Posti ----------
export function rigaPosto(p) {
  return h('button.voce', { type: 'button', onclick: () => schedaPosto(p.id) }, h('span.segno', info(p.paese).f), h('span.testi', h('b', p.nome), h('small', [dataLunga(p.data), p.nota].filter(Boolean).join(', '))), icona('avanti', 18));
}
export function schedaPosto(id) {
  const q = () => dati.posti.find((p) => p.id === id);
  if (!q()) return;
  apriFoglio({ nome: 'posto', titolo: q().nome, corpo: (c, f) => {
    const p = q(); if (!p) { setTimeout(() => chiudiFoglio(f)); return; }
    const v = viaggioDi(p.viaggio), r = regioneDiPosto(p);
    f.titolo(p.nome, [r && nomeRegione(r), info(p.paese).n].filter((x, i, l) => x && l.indexOf(x) === i).join(', '));
    metti(c, [p.data ? h('p.testo', dataLunga(p.data)) : null, p.nota ? h('p.nota-lunga', p.nota) : null,
      v ? h('div.lista', h('button.voce', { type: 'button', onclick: () => apriViaggio(v.id) }, h('span.segno', icona('viaggi')), h('span.testi', h('b', v.nome), h('small', 'Fa parte di questo viaggio')), icona('avanti', 18))) : null,
      h('div.righe-bottoni', bottone('.primario', 'mappa', 'Vedi sulla mappa', () => { chiudiTutti(); vaiPosto(p); }), bottone('.secondario', 'matita', 'Modifica', () => apriPosto({ posto: p }))),
      h('div.sezione', bottone('.testuale.pericolo', 'cestino', 'Elimina il posto', () => { const an = cambiaAnnullabile({ t: 'togli', id }); chiudiFoglio(f); avviso(tx`${p.nome} eliminato`, { azione: 'Annulla', fai: an }); }))]);
  } });
}
// ---------- Città dove si vuole andare ----------
export const rigaMeta = (p) => h('button.voce', { type: 'button', onclick: () => apriMeta(p.id) }, h('span.segno.meta', icona('bandiera')), h('span.testi', h('b', p.nome), h('small', [info(p.paese).n, p.nota].filter(Boolean).join(', '))), icona('avanti', 18));
// Trovata una città: ci sei stato, oppure ci vuoi andare?
export function apriCitta(q) {
  const gia = metaVicina(q); if (gia) { apriMeta(gia.id); return; }
  apriFoglio({ nome: 'citta', titolo: q.nome, sotto: q.desc || info(q.paese).n || '', vivo: false, corpo: (c, f) => {
    const scelta = (ico, t, s, fai, classe = '') => h('button.bivio' + classe, { type: 'button', onclick: fai }, icona(ico, 26), h('span.testi', h('b', t), h('small', s)));
    const gs = dati.posti.filter((p) => Math.abs(p.lat - q.lat) < 0.1 && Math.abs(p.lon - q.lon) < 0.14).slice(0, 3);
    metti(c, [scelta('fatto', 'Ci sono stato', 'Scegli quando e in che viaggio', () => { chiudiFoglio(f); apriPosto({ scelta: q }); }, '.si'), scelta('bandiera', 'Ci voglio andare', 'La segno sulla mappa come prossima meta', () => {
      const id = uid('m'), an = cambiaAnnullabile({ t: 'insieme', ops: [{ t: 'meta', p: { id, nome: q.nome, lat: +q.lat, lon: +q.lon, paese: q.paese || '', nota: '' } }, ...(q.paese && !visto(q.paese) && !dati.desideri.includes(q.paese) ? [{ t: 'desiderio', k: q.paese, si: true }] : [])] });
      chiudiTutti(); vaiPosto(q); avviso(tx`${q.nome} è fra i posti dove vuoi andare`, { azione: 'Annulla', fai: an, ms: 8000 });
    }), gs.length ? h('section.sezione', h('h3', 'L\'hai già segnata'), h('div.lista', gs.map((p) => rigaPosto(p)))) : null]);
  } });
}
export function apriMeta(id) {
  const q = () => dati.mete.find((p) => p.id === id); if (!q()) return;
  apriFoglio({ nome: 'meta', titolo: q().nome, sotto: info(q().paese).n || '', corpo: (c, f) => {
    const p = q(); if (!p) { setTimeout(() => chiudiFoglio(f)); return; }
    metti(c, [h('p.testo', 'Vuoi andarci. Quando ci sarai stato, segnala e diventa un posto della tua mappa.'),
      h('div.righe-bottoni', bottone('.primario', 'fatto', 'Ci sono stato', () => { chiudiFoglio(f); apriPosto({ scelta: { ...p, desc: info(p.paese).n } }); }), bottone('.secondario', 'mappa', 'Vedi sulla mappa', () => { chiudiTutti(); vaiPosto(p); })),
      h('label.campo', h('span', 'Nota'), h('textarea', { maxlength: 500, value: p.nota, placeholder: 'Cosa vuoi vedere, chi te ne ha parlato…', onchange: (e) => cambia({ t: 'meta', p: { ...q(), nota: e.target.value.trim() } }) })),
      h('div.sezione', bottone('.testuale.pericolo', 'cestino', 'Non ci voglio più andare', () => { const an = cambiaAnnullabile({ t: 'togli-meta', id }); chiudiFoglio(f); avviso(tx`${p.nome} tolta dalle prossime mete`, { azione: 'Annulla', fai: an }); }))]);
  } });
}
// scelta: { lat, lon, nome, desc, paese } già trovata, oppure niente: prima si cerca
export function apriPosto({ posto = null, scelta = null, paese = '', regione = '', viaggio = '', data = '' } = {}) {
  if (!posto && !scelta) { apriCerca({ soloPosti: true, paese, titolo: regione ? dico('Un posto in ') + nomeRegione(regione) : paese ? dico('Un posto in ') + info(paese).n : 'Aggiungi un posto', scelto: (s) => apriPosto({ scelta: s, viaggio, data }) }); return; }
  const s = posto || scelta;
  apriFoglio({ nome: 'scheda-posto', titolo: posto ? 'Modifica il posto' : s.nome, sotto: posto ? '' : s.desc || info(s.paese).n, vivo: false, corpo: (c, f) => {
    const nome = h('input', { type: 'text', maxlength: 80, required: true, value: s.nome }), d = h('input', { type: 'date', value: posto ? posto.data : data || oggi() }), nota = h('textarea', { maxlength: 500, value: posto ? posto.nota : '', placeholder: 'Cosa ti è piaciuto, una foto da rifare…' });
    const sv = sceltaViaggio({ scelto: posto ? posto.viaggio : viaggio, suggerito: info(s.paese).n || s.nome, data: () => d.value });
    if (posto && !posto.viaggio) sv.el.value = '';
    const salva = h('button.primario', { type: 'submit' }, posto ? 'Salva' : 'Salva il posto');
    c.append(h('form', { onsubmit: async (e) => {
      e.preventDefault();
      const v = sv.leggi(); if (v.errore) { avviso(v.errore); return; }
      salva.disabled = true;
      if (s.paese) await caricaRegioni(s.paese);
      const p = { id: posto ? posto.id : uid(), nome: nome.value.trim() || s.nome, lat: +s.lat, lon: +s.lon, paese: s.paese || '', regione: s.paese ? regioneDi(+s.lon, +s.lat, s.paese) : '', data: d.value, viaggio: v.id, nota: nota.value.trim() };
      const piu = posto || (p.data && p.data > oggi()) ? [] : visiteInPiu(p);
      const an = cambiaAnnullabile({ t: 'insieme', ops: [...v.ops, { t: 'posto', p }, ...piu], che: 'posto', nome: p.nome });
      if (posto) { chiudiFoglio(f); avviso('Posto aggiornato', { azione: 'Annulla', fai: an }); return; }
      chiudiFoglio(f); avviso(piu.length ? tx`${p.nome} salvato: una visita in più in ${info(p.paese).n}` : tx`${p.nome} salvato`, { azione: 'Annulla', fai: an });
      dopoPosto(p);
    } }, h('label.campo', h('span', 'Nome'), nome), h('div.due', h('label.campo', h('span', 'Quando'), d), h('div.campo', h('span', 'Viaggio'), sv.el)), sv.sotto, h('label.campo', h('span', 'Nota'), nota), h('div.righe-bottoni', salva)));
  } });
}
// Il posto è in un paese o in una regione ancora d'oro? Si gratta subito.
async function dopoPosto(p) {
  const futuro = p.data && p.data > oggi();
  if (!futuro && p.paese && !visto(p.paese)) { chiudiTutti(); await vaiPaese(p.paese); apriGrattata({ k: p.paese }, { data: p.data, viaggio: p.viaggio, dopo: async (x) => { chiudiTutti(); if (x.video) apriVideo({ k: p.paese }); else grattaRegione(p); } }); return; }
  if (!futuro) { await grattaRegione(p); return; }
  if (document.querySelectorAll('.foglio:not(.via)').length) return; // aggiunto da un viaggio: si resta lì
  vaiPosto(p);
}
async function grattaRegione(p) {
  const r = regioneDiPosto(p);
  if (r && !vistaR(r) && infoRegione(r)) { chiudiTutti(); await vaiPosto(p); apriGrattata({ k: p.paese, r }, { data: p.data, dopo: async (x) => { chiudiTutti(); if (x.video) apriVideo({ k: p.paese, r }); else { await vaiPosto(p); lampoRegione(r); } } }); return; }
  if (document.querySelectorAll('.foglio:not(.via)').length) return;
  vaiPosto(p);
}

// ---------- Ricerca unica: paesi, città, i tuoi viaggi, i tuoi posti, persone ----------
let indiceCitta = null, indiceTutte = null, leggeTutte = null;
const abitanti = (c) => 1000 * 2 ** ((c.charCodeAt(0) - 97) / 1.6); // in dati/citta.json la grandezza è una lettera
async function citta() {
  if (indiceCitta) return indiceCitta;
  await caricaDettagli();
  if (!DET.m) return [];
  indiceCitta = DET.m.citta.map(([lon, lat, n, lv, cap]) => ({ lon, lat, n, s: semplifica(n), cap: cap === 2, ab: cap === 2 ? 5e5 : 3e5 / (1 + (lv || 0)) }));
  return indiceCitta;
}
// L'elenco lungo (anche le città che sulla mappa non ci stanno): si scarica alla prima ricerca. Senza rete resta quello corto.
export function cittaTutte() {
  if (!leggeTutte) leggeTutte = (async () => {
    const base = await citta(); if (!base.length) { leggeTutte = null; return base; }
    try {
      const r = await fetch('dati/citta.json'); if (!r.ok) throw new Error('rete'); const j = await r.json(), nomi = j.n.split('|'), o = base.slice(); let x = 0, y = 0;
      if (j.mappa.length === base.length) base.forEach((q, i) => { q.ab = abitanti(j.mappa[i]); });
      for (let i = 0; i < nomi.length; i++) { x += j.x[i]; y += j.y[i]; o.push({ lon: x / 100, lat: y / 100, n: nomi[i], s: semplifica(nomi[i]), cap: false, ab: abitanti(j.p[i]) }); }
      indiceTutte = o; return o;
    } catch (e) { leggeTutte = null; return base; }
  })();
  return leggeTutte;
}
const NOM = 'https://nominatim.openstreetmap.org/';
async function cercaOnline(q, paese) {
  const par = new URLSearchParams({ format: 'jsonv2', q, limit: '8', addressdetails: '1', 'accept-language': LINGUA });
  const cc = info(paese).a; if (cc) par.set('countrycodes', cc.toLowerCase());
  const r = await fetch(NOM + 'search?' + par, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error('rete');
  return (await r.json()).map((x) => ({ lat: +x.lat, lon: +x.lon, nome: x.name || String(x.display_name).split(',')[0], desc: x.display_name, cc: (x.address && x.address.country_code) || '' }));
}
const conPaese = (s) => ({ ...s, paese: s.paese || paeseDi(s.lon, s.lat) || daAlpha2(s.cc) || paeseDi(s.lon, s.lat, 30) });
export async function doveSono() {
  const pos = await new Promise((ok, ko) => { if (!navigator.geolocation) { ko(new Error('Il dispositivo non condivide la posizione.')); return; } navigator.geolocation.getCurrentPosition(ok, (e) => ko(new Error(e.code === 1 ? 'Per usare la posizione dai il permesso al sito nelle impostazioni del browser.' : 'Posizione non disponibile: riprova all\'aperto.')), { enableHighAccuracy: false, timeout: 12000, maximumAge: 120000 }); });
  const lat = pos.coords.latitude, lon = pos.coords.longitude;
  let nome = '', desc = '';
  try { const j = await (await fetch(`${NOM}reverse?format=jsonv2&zoom=13&accept-language=${LINGUA}&lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}`)).json(), a = j.address || {}; nome = a.city || a.town || a.village || a.municipality || a.suburb || j.name || ''; desc = j.display_name || ''; } catch (e) { /* senza rete: uso la città più vicina */ }
  if (!nome) { const v = cittaVicina(await cittaTutte(), lon, lat, 40); nome = v ? v.n : 'Qui'; }
  return conPaese({ lat, lon, nome, desc });
}
// La città di un punto: conta la distanza dal suo bordo, così un albergo in periferia resta nella città grande.
// Con k si resta nello stesso paese, anche vicino al confine.
export function cittaVicina(l, lon, lat, km, k = '') {
  const c = Math.cos((lat * Math.PI) / 180), dy = km / 111.2, r2 = dy * dy, v = [];
  for (const q of l) { const y = q.lat - lat; if (y > dy || y < -dy) continue; const x = (q.lon - lon) * c, e = x * x + y * y; if (e < r2) v.push([Math.sqrt(e) * 111.2 - Math.min(25, 0.014 * Math.sqrt(q.ab)), q]); }
  v.sort((a, b) => a[0] - b[0]);
  return ((k && v.slice(0, 40).find((z) => paeseDi(z[1].lon, z[1].lat, 15) === k)) || v[0] || [0, null])[1];
}
// tutto: la ricerca in alto sulla mappa, che trova anche le funzioni dell'app; il pulsante dorato serve invece ad aggiungere
export function apriCerca({ soloPosti = false, paese = '', titolo = '', scelto = null, tutto = false } = {}) {
  let turno = 0, online = null;
  apriFoglio({ nome: 'cerca', classe: 'alto', titolo: titolo || (tutto ? 'Cerca' : 'Cosa aggiungi?'), vivo: false, corpo: (c, f) => {
    const campo = h('input', { type: 'search', enterkeyhint: 'search', placeholder: soloPosti ? 'Città, monumento, indirizzo' : tutto ? 'Un posto, un viaggio, o cosa vuoi fare' : 'Un paese o una città', 'aria-label': 'Cerca', autocomplete: 'off', spellcheck: 'false', autofocus: true }), lista = h('div', { 'aria-live': 'polite' });
    const prendi = (s, qui = false) => { const q = conPaese(s); if (scelto) { chiudiFoglio(f); scelto(q); } else if (qui || soloPosti) apriPosto({ scelta: q }); else apriCitta(q); };
    const voce = (segno, b, s, fai, fine) => h('button.voce', { type: 'button', onclick: fai }, h('span.segno', segno), h('span.testi', h('b', b), s ? h('small', s) : null), fine || null);
    const vocePaese = (k) => voce(info(k).f, info(k).n, CONTINENTI[info(k).c], () => { if (visto(k)) apriPaese(k); else { chiudiTutti(); vaiPaese(k); apriGrattata({ k }, { dopo: dopoPaese }); } }, h('span.fine' + (visto(k) ? '' : '.oro'), visto(k) ? nVisite(volteDi(k)) : 'Da grattare'));
    const sez = (t, l) => (l.length ? h('section.sezione', { style: 'margin-top:16px' }, t ? h('h3', t) : null, h('div.lista', l)) : null);
    const inizio = () => {
      const qui = voce(icona('qui'), 'Sono qui adesso', 'Usa la posizione del dispositivo', async (e) => { const b = e.currentTarget; b.disabled = true; avviso('Cerco dove sei…'); try { prendi(await doveSono(), true); } catch (er) { avviso(er.message, { ms: 5000 }); } b.disabled = false; });
      if (soloPosti) { lista.replaceChildren(sez('', [qui])); return; }
      if (tutto) { const v = dati.viaggi.map((x) => ({ x, d: dateViaggio(x) })).filter((q) => q.d.dal && q.d.dal <= oggi()).sort((a, b) => b.d.dal.localeCompare(a.d.dal)).slice(0, 3); lista.replaceChildren(...[sez('Gli ultimi viaggi', v.map(({ x, d }) => voce(icona('viaggi'), x.nome, periodo(d.dal, d.al), () => apriViaggio(x.id)))), sez('Vai a', [...['film', 'garmin', 'oggi', 'widget'].flatMap((q) => cercaFunzioni(q, 1)), voce(icona('cerca'), 'Dove trovo cosa', 'Tutto quello che l\'app sa fare', apriGuida, icona('avanti', 18))])].filter(Boolean)); return; }
      const des = dati.desideri.filter((k) => !visto(k)), daV = [...new Set(dati.viaggi.filter((v) => !v.dal || v.dal <= oggi()).flatMap(paesiDelViaggio))].filter((k) => !visto(k));
      lista.replaceChildren(...[sez('', [qui, voce(icona('monete'), 'Un viaggio già fatto', 'Paesi, regioni e città tutti insieme', () => import('./componi.js').then((m) => m.apriComponi())), voce(icona('calendario'), 'Un viaggio da fare', 'Le date e il conto alla rovescia', () => modificaViaggio(null)), voce(icona('aereo'), 'Un volo che hai preso', 'Basta il numero', () => import('./voli.js').then((m) => m.apriVolo({})))]), sez('Da grattare, dai tuoi viaggi', daV.map(vocePaese)), sez('Dove vuoi andare', [...dati.mete.map(rigaMeta), ...des.filter((k) => !dati.mete.some((p) => p.paese === k)).map(vocePaese)]), sez('Tutti i paesi', chiaviPaesi.map(vocePaese))].filter(Boolean));
    };
    const aggiorna = async () => {
      const q = campo.value, s = semplifica(q), mio = ++turno;
      if (!s) { online = null; inizio(); return; }
      const cs = indiceTutte || await citta(); if (mio !== turno) return;
      if (!indiceTutte) cittaTutte().then(() => { if (indiceTutte && mio === turno) aggiorna(); });
      const dentro = (t) => t === s ? -1 : t.startsWith(s) ? 0 : t.split(/[\s'-]+/).some((w) => w.startsWith(s)) ? 1 : 9;
      const cc = cs.map((x) => [dentro(x.s), x]).filter((x) => x[0] < 9).sort((a, b) => a[0] - b[0] || b[1].cap - a[1].cap || b[1].ab - a[1].ab || a[1].n.length - b[1].n.length).map((x) => x[1]);
      const cit = []; for (const x of cc) { const k = paeseDi(x.lon, x.lat, 20); if (paese && k !== paese) continue; cit.push({ ...x, k }); if (cit.length >= (soloPosti ? 9 : 6)) break; }
      const parti = [];
      if (!soloPosti) {
        parti.push(sez('Paesi', cercaPaesi(q, 6).map(vocePaese)));
        parti.push(sez('I tuoi viaggi', dati.viaggi.filter((v) => dentro(semplifica(v.nome)) < 9).slice(0, 5).map((v) => voce(icona('viaggi'), v.nome, dataBreve(v.dal), () => apriViaggio(v.id)))));
        parti.push(sez('I tuoi posti', dati.posti.filter((p) => dentro(semplifica(p.nome)) < 9 || (s.length > 3 && semplifica(p.nota).includes(s))).slice(0, 6).map((p) => rigaPosto(p))));
        const fz = cercaFunzioni(q); if (fz.length) parti.push(sez('Nell\'app', fz));
        parti.push(sez('Persone', dati.persone.filter((p) => dentro(semplifica(p.nome)) < 9).map((p) => voce(icona('persona'), p.nome, '', () => apriPersona(p.id)))));
      }
      parti.push(sez(soloPosti ? '' : 'Città', cit.map((x) => voce(info(x.k).f, x.n, info(x.k).n, () => prendi({ lat: x.lat, lon: x.lon, nome: x.n, desc: info(x.k).n, paese: x.k })))));
      if (online && online.q === s) parti.push(online.err ? h('p.vuoto', online.err) : online.l ? (online.l.length ? sez('Da OpenStreetMap', online.l.map((x) => voce(bandieraDa(x.cc), x.nome, x.desc, () => prendi(x)))) : h('p.vuoto', 'Nessun altro risultato. Prova con un nome diverso.')) : h('p.vuoto', 'Cerco…'));
      else if (s.length > 1) parti.push(sez('', [voce(icona('cerca'), tx`Cerca «${q.trim()}» su OpenStreetMap`, 'Monumenti, paesini, indirizzi', cercaFuori)]));
      lista.replaceChildren(...parti.filter(Boolean));
    };
    const cercaFuori = async () => {
      const q = campo.value.trim(), s = semplifica(q); if (s.length < 2) return;
      online = { q: s }; aggiorna();
      try { const l = await cercaOnline(q, paese); if (online && online.q === s) online = { q: s, l }; } catch (e) { online = { q: s, err: 'Ricerca non disponibile: controlla la connessione.' }; }
      aggiorna();
    };
    let t = 0;
    campo.addEventListener('input', () => { clearTimeout(t); c.scrollTop = 0; t = setTimeout(aggiorna, 90); });
    campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(t); cercaFuori(); } });
    metti(c, [h('div', { style: 'position:sticky;top:-4px;background:var(--piano);padding:4px 0 8px;z-index:1' }, campo), lista]);
    inizio(); cittaTutte();
  } });
}

// ---------- Legenda ----------
export function apriLegenda() {
  apriFoglio({ nome: 'legenda', titolo: 'I metalli', corpo: (c) => {
    const conta = METALLI.map(() => 0); Object.keys(dati.paesi).forEach((k) => { conta[aspettoPaese(k).liv]++; });
    metti(c, [h('p.testo', 'Più volte torni in un paese, più il suo metallo diventa prezioso. Alla quinta visita è platino e non si ossida più.'),
      h('div.lista', METALLI.map((m, i) => h('div.voce', h('span.segno', { style: `background:${css({ liv: i, oss: 0 })}` }), h('span.testi', h('b', m.nome), h('small', i === METALLI.length - 1 ? '5 visite o più' : nVisite(+ETICHETTE_VOLTE[i]))), h('span.fine', plurale(conta[i], 'paese', 'paesi'))))),
      h('section.sezione', h('h3', 'Se non ci torni'), h('p.testo', 'Ogni anno senza visite il metallo vira verso il rame. Dopo cinque anni è coperto di verderame, come un tetto antico. Un viaggio nuovo lo fa tornare lucido.'),
        h('div', { style: 'display:flex;border-radius:16px;overflow:hidden;height:52px' }, [0, 1, 2, 3, 4, 5].map((o) => h('i', { style: `flex:1;background:${css({ liv: 2, oss: o })}` }))), h('div', { style: 'display:flex;justify-content:space-between;margin-top:6px' }, h('span.piccolo-testo', 'Appena visitato'), h('span.piccolo-testo', '5 anni dopo'))),
      h('section.sezione', h('h3', 'Sulla mappa'), h('div.lista', h('div.voce', h('span.segno', { style: 'background:var(--lamina)' }), h('span.testi', h('b', 'Oro'), h('small', 'Da grattare'))), h('div.voce', h('span.segno', { style: `box-shadow:inset 0 0 0 3px ${RAME}` }), h('span.testi', h('b', 'Contorno di rame'), h('small', 'Dove vuoi andare'))), h('div.voce', h('span.segno', { style: 'background:#ffd76f;box-shadow:inset 0 0 0 9px var(--piano-2)' }), h('span.testi', h('b', 'Punto giallo'), h('small', 'Un posto che hai segnato')))))]);
  } });
}
