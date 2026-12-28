// La zona di tutti i giorni: casa, lavoro e i posti dove si va di continuo. Lì dentro i chilometri contano, ma non è un viaggio.
import { dico, tx, LOC } from './lingua.js';
import { avvisa, plurale } from './base.js';
import { h, bottone, avviso, conferma } from './fogli.js';
import { icona } from './icone.js';
import { distanzaKm } from './geo.js';
import { dati, cambia, cambiaAnnullabile, dateViaggio, postiDelViaggio, viaggioVero } from './dati.js';

const LARGA = 40, ATTORNO = 25; // l'ellisse: si può allungare la strada di 40 km; attorno al lavoro, 25 km
const p2 = (z) => [z.lon, z.lat];
// Un'ellisse con due fuochi, casa e lavoro, più un cerchio attorno al lavoro. I 60 km attorno a casa valgono sempre, e li guarda chi cerca i viaggi.
export const abituale = (p) => dati.abituali.some((a) => { const d = distanzaKm(p2(a), p); if (d <= ATTORNO) return true; const z = dati.zona; if (!z) return false; const tra = distanzaKm(p2(z), p2(a)); return tra < 250 && d + distanzaKm(p2(z), p) <= tra + LARGA; });
// Un tragitto tutto dentro la zona: casa, lavoro, casa
export const diRoutine = (t) => dati.abituali.length > 0 && [t.da, t.a].every((z) => z.h === 1 || abituale(p2(z)));
export const kmRoutine = (anno = '') => { const l = dati.tragitti.filter((t) => !t.x && t.g.startsWith(anno) && diRoutine(t)); return { n: l.length, km: l.reduce((s, t) => s + t.km, 0) }; };
// I viaggi già segnati che erano solo giornate lì: senza foto, note o persone
const giornate = () => dati.viaggi.filter((v) => { const d = dateViaggio(v), pt = postiDelViaggio(v.id); return viaggioVero(v) && d.dal && (Date.parse(d.al || d.dal) - Date.parse(d.dal)) / 864e5 <= 1 && pt.length > 0 && pt.every((p) => abituale(p2(p))) && !(v.foto || []).length && !v.nota && !v.con.length; });
export async function aggiungiAbituale(z, dopo = () => {}) {
  if (!z || !z.n) return; if (!dati.abituali.some((a) => distanzaKm(p2(a), p2(z)) < 5)) cambia({ t: 'abituali', l: [...dati.abituali, z] }); avvisa('zona'); dopo();
  const l = giornate(); if (l.length && await conferma({ titolo: tx`Tolgo ${plurale(l.length, 'viaggio', 'viaggi')}?`, testo: tx`Erano solo giornate a ${z.n}: ${l.slice(0, 5).map((v) => `${v.nome} (${new Date(dateViaggio(v).dal + 'T12:00:00').toLocaleDateString(LOC, { day: 'numeric', month: 'short' })})`).join(', ')}${l.length > 5 ? '…' : ''}. I chilometri e i percorsi restano.`, si: 'Sì, toglili' })) {
    const an = cambiaAnnullabile({ t: 'insieme', ops: l.map((v) => ({ t: 'togli-viaggio', id: v.id, posti: postiDelViaggio(v.id).map((p) => p.id) })) }); avviso('Fatto: non contano più come viaggi', { azione: 'Annulla', fai: () => { an(); avvisa('diario'); }, ms: 9000 });
  } else avviso(tx`Va bene: ${z.n} fa parte dei tuoi posti di tutti i giorni`); avvisa('diario'); dopo();
}
export const togliAbituale = (z) => { cambia({ t: 'abituali', l: dati.abituali.filter((a) => a !== z && !(a.n === z.n && a.lat === z.lat)) }); avvisa('zona'); avvisa('diario'); };
export const listaAbituali = (scegli, dopo) => h('div', dati.abituali.map((z) => h('div.voce-abituale', icona('posto', 18), h('span', z.n), h('button.testuale', { type: 'button', onclick: () => { togliAbituale(z); dopo(); } }, 'Togli'))), bottone('.testuale', 'piu', dati.abituali.length ? 'Aggiungi un altro posto' : 'Scegli dove lavori', scegli));
