// Le etichette: raccolgono più viaggi sotto un nome solo («Giro intorno al Danubio», «Tutti pazzi per…»). Un viaggio può averne più d'una, e resta al suo posto fra i viaggi.
import { dico, tx, LOC } from './lingua.js';
import { plurale, semplifica, leggiLS, scriviLS } from './base.js';
import { h, metti, bottone, apriFoglio, chiudiFoglio, avviso, conferma } from './fogli.js';
import { icona } from './icone.js';
import { dati, cambia, cambiaAnnullabile, viaggioDi, postiDelViaggio, paesiDelViaggio, dateViaggio } from './dati.js';
import { info, distanzaKm } from './geo.js';
import { kmMosse } from './mosse.js';
import { quanti } from './passi.js';

const lungo = (n) => String(n || '').replace(/\s+/g, ' ').trim().slice(0, 40);
export const tagDi = (v) => (v && v.tag) || [];
// [{ n nome, l viaggi }], prima quelle usate di più
export function raccolte() { const m = new Map(); dati.viaggi.forEach((v) => tagDi(v).forEach((n) => { if (!m.has(n)) m.set(n, []); m.get(n).push(v); })); return [...m].map(([n, l]) => ({ n, l })).sort((a, b) => b.l.length - a.l.length || a.n.localeCompare(b.n)); }
const conTag = (v, n, si) => { const t = tagDi(v).filter((x) => x !== n), { tag, ...r } = v, l = si ? [...t, n] : t; return l.length ? { ...r, tag: l } : r; };
const uguale = (n) => (raccolte().find((r) => semplifica(r.n) === semplifica(n)) || { n }).n; // «danubio» e «Danubio» sono la stessa
// Un viaggio senza niente di suo: niente date, spostamenti o foto. Se in più è vuoto, o i suoi posti cadono nei giorni di altri viaggi, è un nome messo per raccoglierli
const spoglio = (v) => !(v.mosse || []).length && !(v.foto || []).length && !v.dal && !v.al && !v.nota;
const deiGiorni = (v) => { const l = dati.viaggi.filter((x) => x.id !== v.id && !spoglio(x)).map((x) => ({ id: x.id, d: dateViaggio(x) })).filter((q) => q.d.dal && q.d.al); return postiDelViaggio(v.id).map((p) => ({ p, id: (p.data && (l.find((q) => q.d.dal <= p.data && q.d.al >= p.data) || {}).id) || '' })); };
const raccoglie = (v) => { if (!spoglio(v)) return null; const l = deiGiorni(v); return !l.length || l.some((q) => q.id) ? l : null; };

export const segnoTag = (n, fai, altro = null) => h('button.etichetta.tag', { type: 'button', onclick: fai }, icona('etichetta', 16), h('span', n), altro);
export function rigaRaccolte(fatto) { const l = raccolte(); return dati.viaggi.length > 1 ? h('div.etichette.righe-tag', { role: 'group', 'aria-label': 'Le tue etichette' }, l.map((r) => segnoTag(r.n, () => apriRaccolta(r.n), h('span.volte', String(r.l.length)))), h('button.etichetta', { type: 'button', onclick: () => scegliViaggi('', { fatto }) }, icona('piu', 16), l.length ? 'Nuova' : 'Nuova etichetta')) : null; }
// «Around the world» è vuoto: forse raccoglie altri viaggi
export function domandaRaccolta(fatto) {
  const no = leggiLS('gev.non-raccolte', []) || [], v = dati.viaggi.length > 2 && dati.viaggi.find((x) => !no.includes(x.id) && raccoglie(x)); if (!v) return null; const suoi = raccoglie(v), gia = [...new Set(suoi.map((q) => q.id).filter(Boolean))];
  return h('section.corso.chiede', { style: 'margin-top:14px' }, h('h3', icona('etichetta', 22), h('span', tx`«${v.nome}» raccoglie altri viaggi?`)), h('p', suoi.length ? 'I suoi posti sono di giorni in cui eri in altri viaggi. Ne faccio un\'etichetta: scegli i viaggi che ne fanno parte, e restano anche al loro posto.' : 'Dentro non ha niente di suo. Ne faccio un\'etichetta: scegli i viaggi che ne fanno parte, e restano anche al loro posto.'), h('div.righe-bottoni', bottone('.primario', null, 'Sì, è un\'etichetta', () => scegliViaggi(v.nome, { al: v.id, gia, fatto })), bottone('.secondario', null, 'No, è un viaggio', () => { scriviLS('gev.non-raccolte', [...no, v.id]); fatto(); })));
}
// La pagina di un'etichetta: i suoi viaggi e i numeri di tutti insieme
export function apriRaccolta(n0) {
  let n = n0; apriFoglio({ nome: 'raccolta', classe: 'alto', titolo: n, corpo: (c, f) => {
    const r = raccolte().find((x) => x.n === n); if (!r) { setTimeout(() => chiudiFoglio(f)); return; } const ks = [...new Set(r.l.flatMap(paesiDelViaggio))], km = r.l.reduce((s, v) => s + kmMosse(v), 0), giorni = r.l.reduce((s, v) => { const d = dateViaggio(v); return s + (d.dal && d.al && !v.circa ? Math.round((Date.parse(d.al) - Date.parse(d.dal)) / 864e5) + 1 : 0); }, 0), box = h('div.elenco.piccoli');
    f.titolo(n, plurale(r.l.length, 'viaggio', 'viaggi')); f.azioni(h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Cambia nome', onclick: () => rinomina(n, (x) => { n = x; f.ridisegna(); }) }, icona('matita', 20)));
    metti(c, [h('div.misure.ferme', h('div', icona('viaggi', 20), h('b', String(r.l.length)), h('span', r.l.length === 1 ? 'viaggio' : 'viaggi')), giorni ? h('div', icona('calendario', 20), h('b', quanti(giorni)), h('span', giorni === 1 ? 'giorno' : 'giorni')) : null, km >= 1 ? h('div', icona('percorso', 20), h('b', `${quanti(km)} km`), h('span', 'In tutto')) : null, ks.length ? h('div', icona('mondo', 20), h('b', String(ks.length)), h('span', ks.length === 1 ? 'paese' : 'paesi')) : null),
      ks.length ? h('p.bandiere', ks.map((k) => info(k).f).join(' ')) : null, h('div.righe-bottoni', bottone('.secondario', 'matita', 'Scegli i viaggi', () => scegliViaggi(n, { fatto: () => { if (!f.chiuso) f.ridisegna(); } }))), box,
      h('div.sezione', bottone('.testuale.pericolo', 'cestino', 'Togli l\'etichetta', async () => { if (!(await conferma({ titolo: tx`Togliere «${n}»?`, testo: 'Sparisce solo l\'etichetta: i viaggi restano.', si: 'Togli', pericolo: true }))) return; const a = cambiaAnnullabile({ t: 'insieme', ops: r.l.map((v) => ({ t: 'viaggio', v: conTag(v, n, false) })) }); chiudiFoglio(f); avviso('Etichetta tolta', { azione: 'Annulla', fai: a }); }))]);
    import('./viaggi.js').then((m) => { if (box.isConnected) box.append(...m.inOrdine().filter((q) => tagDi(q.v).includes(n)).map((q) => m.cartaViaggio(q.v))); });
  } });
}
function rinomina(n, fatto) {
  const campo = h('input', { type: 'text', maxlength: 40, value: n, autofocus: true, 'aria-label': 'Nome dell\'etichetta' });
  apriFoglio({ nome: 'nome-raccolta', titolo: 'Come si chiama?', classe: 'piccolo', corpo: (c, f) => c.append(h('form', { onsubmit: (e) => { e.preventDefault(); const x = lungo(campo.value); if (x && x !== n) { const l = dati.viaggi.filter((v) => tagDi(v).includes(n)); cambia({ t: 'insieme', ops: l.map((v) => ({ t: 'viaggio', v: conTag(conTag(v, n, false), x, true) })) }); chiudiFoglio(f); fatto(x); } else chiudiFoglio(f); } }, campo, h('div.righe-bottoni', h('button.primario', { type: 'submit' }, 'Salva')))) });
}
// Il viaggio che diventa etichetta sparisce dai viaggi. I suoi posti vanno al viaggio di quel giorno; quelli che là ci sono già non si ripetono
function sciogli(v) {
  const ops = []; deiGiorni(v).forEach(({ p, id }) => { if (!id) return; const doppio = !p.nota && postiDelViaggio(id).some((q) => semplifica(q.nome) === semplifica(p.nome) && distanzaKm([q.lon, q.lat], [p.lon, p.lat]) < 3); ops.push(doppio ? { t: 'togli', id: p.id, doppio: 1 } : { t: 'posto', p: { ...p, viaggio: id } }); }); return [...ops, { t: 'togli-viaggio', id: v.id }];
}
// Quali viaggi hanno quest'etichetta. al: il viaggio che diventa etichetta. gia: quelli già scelti
export function scegliViaggi(n0, { al = '', fatto = null, gia = [] } = {}) {
  const nuova = !n0; import('./viaggi.js').then((m) => { const l = m.inOrdine().filter((q) => q.v.id !== al && !raccoglie(q.v)), presi = new Set([...l.filter((q) => tagDi(q.v).includes(n0)).map((q) => q.v.id), ...gia]), nome = h('input', { type: 'text', maxlength: 40, value: n0 || '', placeholder: 'Es. Giro intorno al Danubio', 'aria-label': 'Nome dell\'etichetta', autofocus: nuova });
    apriFoglio({ nome: 'scegli-viaggi', classe: 'alto', titolo: nuova ? 'Nuova etichetta' : n0, vivo: false, corpo: (c, f) => {
      const err = h('p.errore', { hidden: true, role: 'alert' }), tasto = h('button.primario', { type: 'button', onclick: () => {
        const x = nuova ? uguale(lungo(nome.value)) : n0; if (!x) { err.textContent = dico('Dai un nome all\'etichetta.'); err.hidden = false; nome.focus(); return; } if (!presi.size && (nuova || al)) { err.textContent = dico('Scegli almeno un viaggio.'); err.hidden = false; return; }
        const ops = l.filter((q) => tagDi(q.v).includes(x) !== presi.has(q.v.id)).map((q) => ({ t: 'viaggio', v: conTag(viaggioDi(q.v.id), x, presi.has(q.v.id)) })); if (al && viaggioDi(al)) ops.push(...sciogli(viaggioDi(al))); if (ops.length) { const a = cambiaAnnullabile({ t: 'insieme', ops }); avviso(tx`«${x}»: ${plurale(presi.size, 'viaggio', 'viaggi')}`, { azione: 'Annulla', fai: () => { a(); if (fatto) fatto(); } }); } chiudiFoglio(f); if (fatto) fatto(x);
      } }), conta = () => { tasto.textContent = presi.size ? tx`Salva, ${plurale(presi.size, 'viaggio', 'viaggi')}` : dico('Salva'); tutti.setAttribute('aria-pressed', String(presi.size === l.length)); }, tutti = h('button.etichetta', { type: 'button', onclick: () => { const si = presi.size !== l.length; l.forEach((q) => (si ? presi.add(q.v.id) : presi.delete(q.v.id))); c.querySelectorAll('.scelta-film input').forEach((e) => { e.checked = si; }); conta(); } }, 'Tutti');
      metti(c, [nuova ? h('label.campo', h('span', 'Nome'), nome) : null, h('p.testo', 'Scegli i viaggi che ne fanno parte.'), h('div.etichette', tutti), h('div.lista', l.map(({ v, d }) => h('label.voce.scelta-film', h('span.segno', paesiDelViaggio(v).slice(0, 1).map((k) => info(k).f)[0] || icona('viaggi')), h('span.testi', h('b', v.nome), h('small', d.dal ? new Date(d.dal + 'T12:00:00').toLocaleDateString(LOC, { month: 'long', year: 'numeric' }) : dico('Senza date'))), h('input', { type: 'checkbox', checked: presi.has(v.id), onchange: (e) => { if (e.target.checked) presi.add(v.id); else presi.delete(v.id); conta(); } })))), err, h('div.salva-sotto', tasto)]); conta();
    } }); });
}
// Le etichette di un viaggio: si accendono e si spengono con un tocco
export function sezioneTag(id, f) {
  const v = viaggioDi(id), miei = tagDi(v), l = raccolte(); return h('section.sezione', h('h3', 'Etichette'), h('p.piccolo-testo', 'Raccolgono più viaggi sotto un nome solo.'), h('div.etichette', l.map((r) => h('button.etichetta', { type: 'button', 'aria-pressed': String(miei.includes(r.n)), onclick: () => { cambia({ t: 'viaggio', v: conTag(viaggioDi(id), r.n, !miei.includes(r.n)) }); f.ridisegna(); } }, icona('etichetta', 16), r.n)), h('button.etichetta', { type: 'button', onclick: () => scegliViaggi('', { gia: [id], fatto: () => { if (!f.chiuso) f.ridisegna(); } }) }, icona('piu', 16), 'Nuova')));
}
