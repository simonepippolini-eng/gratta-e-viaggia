// Il percorso preciso: col GPS, un punto ogni mezzo minuto. Consuma, quindi si accende solo quando serve: in viaggio o per una camminata. Si spegne da solo.
import { tx, dico, LOC } from './lingua.js';
import { ascolta } from './base.js';
import { h, avviso } from './fogli.js';
import { icona } from './icone.js';
import { app } from './diario.js';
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
// Spento da un'altra schermata, dalla notifica o da solo: si aggiornano tutti, anche quelli sotto
ascolta('permessi', () => { document.querySelectorAll('label.preciso, .passo.preciso').forEach((l) => l.vedi && l.vedi()); });
// Nella schermata della posizione: cosa fa, quando avvisa, quanto spazio prende
export function passoPreciso(s) {
  if (!siPuo()) return null; const kb = Math.round((s.peso || 0) / 1024);
  const avvisa = h('input', { type: 'checkbox', checked: s.precisoAvvisa !== false && !!s.notifiche, onchange: async (e) => { const si = e.target.checked, a = app(); let n = s; if (si && !s.notifiche) n = await a.chiedi('notifiche'); if (si && !n.notifiche) { e.target.checked = false; avviso('Senza le notifiche non posso avvisarti: attivale dalle impostazioni', { azione: 'Apri', fai: () => a.impostazioni(), ms: 12000 }); return; } await a.precisoAvvisa(si); guardaPermessi(); } });
  const p = passo('percorso', 'Percorso preciso', 'Disegna le strade vere: col GPS, un punto ogni mezzo minuto mentre ti muovi. Consuma più batteria, quindi non sta sempre acceso: lo accendi tu in viaggio o per una camminata, e si spegne da solo quando torni a casa o quando la batteria scende al 15%.', va(s),
    interruttorePreciso(), h('label.interruttore', h('span', 'Avvisami quando sono in viaggio', h('small.piccolo-testo', { style: 'display:block' }, 'Se noto che sei lontano da casa, e non al lavoro, ti mando una notifica per accenderlo.')), avvisa),
    h('p.piccolo-testo', { style: 'margin-top:8px' }, tx`I punti sul telefono occupano ${kb.toLocaleString(LOC)} KB e non passano mai 1 MB: i più vecchi si cancellano, i percorsi restano.`));
  p.classList.add('preciso'); p.vedi = () => { const si = va(statoPermessi()); if (si === p.classList.contains('fatto')) return; p.classList.toggle('fatto', si); p.querySelector('.segno').replaceChildren(icona(si ? 'fatto' : 'percorso')); }; return p;
}
