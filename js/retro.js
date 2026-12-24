// Il retro della carta antica: legenda, luoghi storici, rotte dei grandi viaggi, mostri. E le schede di ciascuno.
import { LOC, tx } from './lingua.js';
import { $, movimentoRidotto } from './base.js';
import { h, metti, bottone, apriFoglio, chiudiFoglio, chiudiTutti } from './fogli.js';
import { icona } from './icone.js';
import { LUOGHI, MOSTRI, ROTTE, GRUPPI } from './leggende.js';
import { SIMBOLI, INCHIOSTRI, trovato } from './antica.js';
import { dati, visto } from './dati.js';
import { info, paeseDi, distanzaKm } from './geo.js';
import { apriPosto, schedaPosto } from './schede.js';
import { vaiPunto, mostraPercorso, chiudiSopra } from './vista.js';

const simbolo = (n, lato = 52) => { const i = Math.max(0, SIMBOLI.indexOf(n)); return h('span.simbolo', { 'aria-hidden': 'true', style: `width:${lato}px;height:${lato}px;background-size:${lato * 5}px ${lato * 3}px;background-position:${-(i % 5) * lato}px ${-Math.floor(i / 5) * lato}px` }); };
const figura = (q, cls = 'figura') => h('img.' + cls, { src: `arte/inc/${q.fig}.webp`, alt: '', loading: 'lazy', style: q.specchio ? 'transform:scaleX(-1)' : '' });
const mio = (l) => dati.posti.find((p) => distanzaKm([p.lon, p.lat], [l.lon, l.lat]) < 30);

// la mappa si gira come un foglio
async function gira(si) {
  const e = $('app'); if (movimentoRidotto() || !e.animate) return;
  const f = si ? [{ transform: 'perspective(1600px) rotateY(0)' }, { transform: 'perspective(1600px) rotateY(90deg)', filter: 'brightness(.5)' }] : [{ transform: 'perspective(1600px) rotateY(90deg)', filter: 'brightness(.5)' }, { transform: 'perspective(1600px) rotateY(0)' }];
  await e.animate(f, { duration: 260, easing: si ? 'ease-in' : 'ease-out' }).finished.catch(() => {});
}
export async function apriRetro() {
  await gira(true);
  const f = apriFoglio({ nome: 'retro', etichetta: 'Il retro della mappa', tutto: true, libero: true, classe: 'retro', alChiudere: () => gira(false), corpo: (c, fg) => {
    const trovati = LUOGHI.filter(trovato).length;
    const vai = (l) => { chiudiFoglio(fg); vaiPunto(l.lon, l.lat, 9, { alto: true }).then(() => apriLeggenda({ luogo: l })); };
    const riga = (segno, b, s, t, fai, fine) => h('button.riga-antica', { type: 'button', onclick: fai }, segno, h('span', h('b', b), s ? h('em', s) : null, h('span.t', t)), fine || null);
    metti(c, [h('div.pagina-antica', h('button.tondo.gira', { type: 'button', 'aria-label': 'Torna alla mappa', onclick: () => chiudiFoglio(fg) }, icona('gira')),
      h('h2', { tabindex: '-1' }, 'Dichiarazione dei segni'), h('p.sotto', 'Quello che c\'è scritto dietro la mappa'),
      h('section', h('h3', 'I pigmenti'), h('p', 'Le terre scoperte prendono colore. Più volte ci torni, più il pigmento è prezioso; se non ci torni, sbiadisce.'), h('div.pigmenti', INCHIOSTRI.map(([n, col], i) => h('span', h('i', { style: `background:${col}` }), h('b', n), i === 4 ? '5 visite o più' : i ? tx`${i + 1} visite` : '1 visita')))),
      h('section', h('h3', 'I segni'), h('p.segni', h('span.croce', '✕'), 'Un tuo posto, o un luogo della mappa che hai già raggiunto.'), h('p.segni', h('span.tratteggio'), 'Una terra dove vuoi andare.'), h('p.segni', h('span.band', info('380').f), 'Le bandiere della cornice si accendono quando gratti il paese.')),
      h('section', h('h3', 'I luoghi', h('small', tx`${trovati} raggiunti su ${LUOGHI.length}`)), h('p', 'Per segnarne uno, aggiungilo ai tuoi posti: sulla mappa compare una croce rossa.')),
      Object.entries(GRUPPI).map(([g, n]) => h('section', h('h4', n), h('div.griglia', LUOGHI.filter((l) => l.g === g).map((l) => riga(simbolo(l.segno), l.nome, '', l.testo, () => vai(l), trovato(l) ? h('span.croce', { role: 'img', 'aria-label': 'Raggiunto' }, '✕') : null))))),
      h('section', h('h3', 'Le rotte dei grandi viaggi'), h('div.griglia', ROTTE.map((r) => riga(null, r.nome, r.anni, r.testo, () => { chiudiFoglio(fg); rotta(r); }, icona('percorso'))))),
      h('section', h('h3', 'Mostri e velieri'), h('div.griglia', MOSTRI.map((q) => riga(figura(q), q.nome, '', q.testo, () => { chiudiFoglio(fg); vaiPunto(q.lon, q.lat, 5, { alto: true }).then(() => apriLeggenda({ mostro: q })); })))))]);
  } });
  if (!movimentoRidotto() && f.el.animate) f.el.animate([{ transform: 'perspective(1600px) rotateY(-90deg)', filter: 'brightness(.5)' }, { transform: 'perspective(1600px) rotateY(0)' }], { duration: 300, easing: 'ease-out' });
}
function rotta(r) {
  const km = r.punti.slice(1).reduce((s, q, i) => s + distanzaKm(r.punti[i], q), 0);
  mostraPercorso(r.punti);
  $('basso').replaceChildren(h('div.cartellino', h('span.testi', h('h3', r.nome), h('p.piccolo-testo', tx`${r.anni}. ${r.testo} Circa ${(Math.round(km / 100) * 100).toLocaleString(LOC)} km.`)), h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Rivedi la rotta', onclick: () => mostraPercorso(r.punti) }, icona('cronologia')), h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Togli la rotta', onclick: chiudiSopra }, icona('chiudi'))));
}
// scheda di un luogo o di una figura toccata sulla mappa
export function apriLeggenda({ luogo: l, mostro: q }) {
  const n = l || q;
  apriFoglio({ nome: 'leggenda', titolo: n.nome, sotto: l ? GRUPPI[l.g] : '', classe: 'piccolo', corpo: (c, f) => {
    const p = l && mio(l), k = l && paeseDi(l.lon, l.lat, 30);
    metti(c, [h('div.vetrina', l ? simbolo(l.segno, 132) : figura(q, 'grande')), h('p.testo', n.testo),
      l ? h('div.righe-bottoni', p ? bottone('.primario', 'fatto', 'Ci sei stato', () => schedaPosto(p.id)) : l.g === 'l' && !k ? null : bottone('.primario', 'posto', 'Ci sono stato', () => { chiudiFoglio(f); apriPosto({ scelta: { lat: l.lat, lon: l.lon, nome: l.nome, desc: info(k).n, paese: k } }); }), bottone('.secondario', 'gira', 'Tutti i luoghi', () => { chiudiTutti(); apriRetro(); })) : null,
      l && !p && k && !visto(k) ? h('p.piccolo-testo', { style: 'margin-top:12px' }, tx`Si trova in ${info(k).n}, ancora da grattare.`) : null]);
  } });
}
