// Oggi: i passi, gli ultimi sette giorni e, nell'app Android, dove sei stato.
import { tx, LOC } from './lingua.js';
import { oggi, isoDi, dataLunga, plurale } from './base.js';
import { h, metti, apriFoglio } from './fogli.js';
import { icona } from './icone.js';
import { dati } from './dati.js';
import { app, giornata } from './diario.js';
import { passiDi, salitaDi, haSalite, quanti, haPassi, sezionePassi, leggiPassi } from './passi.js';
import { apriPosizione } from './posizione.js';
import { apriViaggio } from './viaggi.js';
import { apriGiri } from './giri.js';

const giornoPrima = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return isoDi(d); };
const nome = (g, f) => new Date(g + 'T12:00:00').toLocaleDateString(LOC, { weekday: f });
const ora = (t) => new Date(Math.round(t / 6e5) * 6e5).toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit' }); // ai dieci minuti: di più non si sa
const minuto = (t) => new Date(t).toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit' });
export const siVede = () => !!app() || haPassi();
export const passiOggi = () => passiDi(oggi());

export function apriGiornata() {
  let scelto = oggi(), s = null, posti = null; const a = app();
  const foglio = apriFoglio({ nome: 'giornata', titolo: 'Oggi', corpo: (c) => {
    const sett = [6, 5, 4, 3, 2, 1, 0].map(giornoPrima), max = Math.max(1, ...sett.map(passiDi)), n = passiDi(scelto), conta = haPassi() || (s && s.passi);
    const quando = (g) => (g === oggi() ? 'oggi' : g === giornoPrima(1) ? 'ieri' : nome(g, 'long'));
    metti(c, [
      conta ? h('section', h('p.cifra', { 'aria-live': 'polite' }, h('b', quanti(n)), h('span', tx`passi ${quando(scelto)}`)),
        haSalite() ? h('p.testo.con-icona', { style: 'margin-top:8px' }, icona('salita', 20), h('span', salitaDi(scelto) ? tx`${quanti(salitaDi(scelto))} metri di dislivello` : 'Nessun dislivello registrato')) : null,
        h('div.settimana', { role: 'group', 'aria-label': 'Passi degli ultimi sette giorni' }, sett.map((g) => h('button', { type: 'button', 'aria-pressed': String(g === scelto), 'aria-label': `${dataLunga(g)}: ${quanti(passiDi(g))}`, onclick: () => { scelto = g; foglio.ridisegna(); } }, h('i', { style: `height:${passiDi(g) ? Math.max(4, (passiDi(g) / max) * 96) : 0}px` }), h('span', nome(g, 'short')))))) : null,
      !conta && s && s.contapassi ? h('section.sezione', h('h3', 'Passi'), h('p.testo', 'Non li sto ancora contando.'), h('div.righe-bottoni', h('button.primario', { type: 'button', onclick: () => apriPosizione() }, 'Conta i miei passi'))) : null,
      a ? h('section.sezione', h('h3', 'Dove sei stato'), !s ? h('p.testo', 'Guardo…') : !s.diario ? h('div', h('p.testo', 'Non sto segnando gli spostamenti: il registro automatico è spento.'), h('div.righe-bottoni', h('button.primario', { type: 'button', onclick: () => apriPosizione() }, 'Accendi')))
        : !posti ? h('p.testo', 'Guardo…') : !posti.luoghi.length ? h('p.testo', 'Oggi non ho ancora segnato niente.')
          : h('div', h('ol.tappe-oggi', posti.luoghi.map((q, i) => h('li', h('b', q.n), h('span', q.a <= posti.dal && i === posti.luoghi.length - 1 ? 'tutto il giorno' : q.a <= posti.dal ? tx`fino alle ${ora(q.b)}` : i === posti.luoghi.length - 1 ? tx`dalle ${ora(q.a)}` : tx`dalle ${ora(q.a)} alle ${ora(q.b)}`)))),
            posti.fuori ? h('p.testo', { style: 'margin-top:14px' }, posti.fuori > 1 ? tx`Sei fuori casa da ${plurale(posti.fuori, 'giorno', 'giorni')}. Quando torni ti propongo il viaggio già fatto.` : 'Sei fuori casa. Quando torni ti propongo il viaggio già fatto.') : null),
        s && s.diario && posti && posti.ultimo ? h('p.piccolo-testo', { style: 'margin-top:12px' }, isoDi(new Date(posti.ultimo)) === oggi() ? tx`Ultima posizione segnata alle ${minuto(posti.ultimo)}` : tx`Ultima posizione segnata il ${dataLunga(isoDi(new Date(posti.ultimo)))} alle ${minuto(posti.ultimo)}`) : null) : null,
      dati.viaggi.length || dati.tragitti.length ? h('div.lista', { style: 'margin-top:18px' }, h('button.voce', { type: 'button', onclick: () => apriGiri() }, h('span.segno', icona('percorso')), h('span.testi', h('b', 'I tuoi spostamenti'), h('small', 'Tutti i giri di ogni anno, da una città all\'altra')), icona('avanti', 18))) : null,
      sezionePassi(apriViaggio)]);
  } });
  // nell'app: numeri freschi dal telefono, all'apertura e quando si torna sull'app
  const leggi = async () => { if (foglio.chiuso) return; s = await a.permessi(); if (s.passi) await leggiPassi(a).catch(() => {}); if (s.diario) posti = await giornata(await a.punti(Date.now() - 60 * 864e5), oggi()).catch(() => ({ luoghi: [], ultimo: 0 })); if (!foglio.chiuso) foglio.ridisegna(); };
  if (a) { leggi().catch(() => {}); const torna = () => { if (foglio.chiuso) document.removeEventListener('visibilitychange', torna); else if (document.visibilityState === 'visible') leggi().catch(() => {}); }; document.addEventListener('visibilitychange', torna); }
}
