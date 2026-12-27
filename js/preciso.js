// Il percorso preciso: col GPS, un punto ogni mezzo minuto. Consuma, quindi si accende solo quando serve: in viaggio o per una camminata. Si spegne da solo.
import { tx, dico, LOC } from './lingua.js';
import { ascolta } from './base.js';
import { h, avviso } from './fogli.js';
import { icona } from './icone.js';
import { app, controllaDiario } from './diario.js';
import { guardaPermessi, statoPermessi, passo } from './posizione.js';

export const siPuo = () => { const a = app(); return !!(a && a.preciso); }; // le app prima della 2.9 non lo sanno fare
// Acceso vuol dire che il telefono sta davvero usando il GPS, non solo che l'hai chiesto
const va = (s) => !!(s && s.preciso);
const detto = (s) => (!va(s) ? dico('Spento: il GPS non lo uso. Segno un punto ogni venti minuti circa, e non consuma quasi niente.') : s.precisoFino > 0 ? tx`Acceso. Si spegne da solo alle ${new Date(s.precisoFino).toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit' })}.` : dico('Acceso finché non torni a casa. Poi si spegne da solo.'));
async function accendi(si) {
  const a = app(); let s = statoPermessi() || (await guardaPermessi());
  if (si) {
    if (!s.esatta) { s = await a.chiedi('esatta'); if (!s.esatta) { avviso('Serve la posizione esatta: nella finestra di Android scegli «Esatta»', s.bloccato ? { azione: 'Impostazioni', fai: () => a.impostazioni(), ms: 12000 } : { ms: 6000 }); return; } }
    if (!s.notifiche) await a.chiedi('notifiche').catch(() => {}); // senza si accende lo stesso, ma non si vede che è acceso
  }
  await a.preciso(si); s = await guardaPermessi(); avviso(si ? (va(s) ? 'Percorso preciso acceso' : 'Non sono riuscito ad accenderlo: riprova tra poco') : va(s) || (s && s.precisoVivo) ? 'Non sono riuscito a spegnerlo: riprova' : 'Percorso preciso spento: il GPS non lo uso più');
}
// L'interruttore, uguale dappertutto: Impostazioni, viaggio in corso, Attività di oggi
export function interruttorePreciso() {
  const ora = statoPermessi(); if (!siPuo() || (ora && !ora.diario && !va(ora))) return null; // se è acceso si deve sempre poter spegnere
  const nota = h('small.piccolo-testo', { style: 'display:block' }), campo = h('input', { type: 'checkbox', onchange: async () => { campo.disabled = true; try { await accendi(campo.checked); } catch (e) { console.warn(e); } campo.disabled = false; vedi(); } });
  const vedi = () => { const s = statoPermessi(); campo.checked = va(s); nota.textContent = detto(s); }; vedi(); if (!statoPermessi()) guardaPermessi().then(vedi);
  const l = h('label.interruttore.preciso', h('span', 'Percorso preciso', nota), campo); l.vedi = vedi; return l;
}
// Quanto ti seguo: spenta, normale, precisa. È la scelta che sta nelle Impostazioni; l'interruttore qui sopra è la scorciatoia fra le ultime due
export const livello = (s) => (va(s) ? 2 : s && s.diario ? 1 : 0);
const LIVELLI = ['Spenta', 'Normale', 'Precisa'];
const spiega = (s) => [() => dico('Non segno dove vai: niente viaggi, posti e percorsi automatici.'), () => dico('Un punto ogni venti minuti circa, senza accendere il GPS apposta. I viaggi si segnano da soli e la batteria quasi non se ne accorge.'),
  () => dico('GPS, un punto ogni mezzo minuto mentre ti muovi: disegno le strade vere, ma consuma di più.') + ' ' + (s.precisoFino > 0 ? tx`Torna a «Normale» da sola alle ${new Date(s.precisoFino).toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit' })}.` : dico('Torna a «Normale» da sola quando rientri a casa.'))][livello(s)]();
async function metti(l) {
  const a = app(); let s = await guardaPermessi(); if (!s) return; const no = (t) => avviso(t, s.bloccato ? { azione: 'Impostazioni', fai: () => a.impostazioni(), ms: 12000 } : { ms: 6000 });
  if (l === 0) { if (va(s)) await a.preciso(false); await a.diario(false); await guardaPermessi(); avviso('Posizione spenta: non segno più dove vai'); return; }
  if (!s.posizione) { s = await a.chiedi('posizione'); if (!s.posizione) { no('Senza la posizione non posso segnare niente'); return; } }
  if (!s.sempre) { s = await a.chiedi('sempre'); if (!s.sempre && l === 1) { no('Per segnare i viaggi ad app chiusa scegli «Consenti sempre»'); return; } }
  const prima = livello(statoPermessi()); if (s.sempre && !s.diario) s = await a.diario(true); if (!prima && s.diario) controllaDiario().catch(() => {}); // quello che il telefono aveva già segnato arriva subito
  if (l === 2) { await accendi(true); return; }
  if (va(s)) await a.preciso(false); s = await guardaPermessi(); avviso(va(s) || s.precisoVivo ? 'Non sono riuscito a spegnerlo: riprova' : 'Posizione normale: il GPS non lo uso apposta');
}
export function sceltaPosizione() {
  if (!siPuo()) return null; const nota = h('p.piccolo-testo', { 'aria-live': 'polite' }), tasti = LIVELLI.map((t, l) => h('button', { type: 'button', role: 'radio', onclick: async () => { if (livello(statoPermessi()) === l) return; tasti.forEach((b) => { b.disabled = true; }); try { await metti(l); } catch (e) { console.warn(e); } tasti.forEach((b) => { b.disabled = false; }); q.vedi(); } }, t));
  const q = h('div.livelli', h('div.segmenti.tre', { role: 'radiogroup', 'aria-label': 'La posizione' }, tasti), nota); q.vedi = () => { const s = statoPermessi(), l = livello(s); tasti.forEach((b, i) => b.setAttribute('aria-checked', String(i === l))); nota.textContent = s ? spiega(s) : ''; }; q.vedi(); if (!statoPermessi()) guardaPermessi().then(q.vedi); return q;
}
// Spenta da un'altra schermata, dalla notifica o da sola: si aggiornano tutti, anche quelli sotto
ascolta('permessi', () => { document.querySelectorAll('label.preciso, .livelli').forEach((l) => l.vedi && l.vedi()); });
// Nella schermata della posizione: i messaggi, la notifica fissa di Android, quanto spazio prendono i punti
export function passoMessaggi(s) {
  if (!siPuo()) return null; const a = app(), kb = Math.round((s.peso || 0) / 1024), si0 = s.precisoAvvisa !== false && !!s.notifiche;
  const campo = h('input', { type: 'checkbox', checked: si0, onchange: async (e) => { const si = e.target.checked; let n = statoPermessi() || s; if (si && !n.notifiche) n = await a.chiedi('notifiche'); if (si && !n.notifiche) { e.target.checked = false; avviso('Senza le notifiche non posso scriverti: attivale dalle impostazioni', { azione: 'Apri', fai: () => a.impostazioni(), ms: 12000 }); return; } await a.precisoAvvisa(si); await guardaPermessi(); segna(si); } });
  const p = passo('campana', 'Messaggi', '«Ho visto che sei in viaggio, come va?», un paese nuovo da grattare, il bentornato e ogni tanto una battuta. Al massimo due al giorno, mai di notte e mai mentre ti muovi.', si0,
    h('label.interruttore', { style: 'padding:6px 0' }, h('span', 'Mandami i messaggi'), campo),
    s.fissa && a.nascondiFissa ? h('p.piccolo-testo', { style: 'margin-top:12px' }, 'La notifica fissa della posizione precisa la vuole Android: senza, il GPS ad app chiusa si ferma. La togli con un dito e non torna fino alla prossima accensione. Oppure la nascondi per sempre: nella schermata che si apre spegni «Percorso preciso».') : null,
    s.fissa && a.nascondiFissa ? h('button.testuale', { type: 'button', style: 'padding:6px 0', onclick: () => a.nascondiFissa() }, 'Nascondi la notifica fissa') : null,
    h('p.piccolo-testo', { style: 'margin-top:12px' }, tx`I punti sul telefono occupano ${kb.toLocaleString(LOC)} KB e non passano mai 1 MB: i più vecchi si cancellano, i percorsi restano.`));
  const segna = (si) => { p.classList.toggle('fatto', si); p.querySelector('.segno').replaceChildren(icona(si ? 'fatto' : 'campana')); }; return p;
}
