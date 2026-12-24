// «Come la vuoi vedere»: stile della mappa, piatta o globo. Carica solo quello che serve.
import { $, leggiLS, scriviLS, avvisa } from './base.js';
import { h, metti, apriFoglio, avviso } from './fogli.js';
import { icona } from './icone.js';
import { mettiVeduta, tocco, passaggio, margini, tuttoIlMondo } from './vista.js';

export const CATALOGO = [
  ['lamina', 'Lamina', 'L\'oro da grattare'],
  ['terra', 'Terra', 'Foto dal satellite: i paesi grattati prendono colore'],
  ['antica', 'Carta antica', 'Pergamena, velieri, mostri marini e luoghi storici'],
  ['atlante', 'Atlante', 'La carta politica, come quella appesa in classe'],
  ['notte', 'Notte', 'Le città accese: dorate dove sei stato'],
];
const DEF = { lamina: 'piatta', terra: 'globo', antica: 'piatta', atlante: 'piatta', notte: 'globo' };
let ora = { stile: 'lamina', forme: {}, supporto: true, ...leggiLS('gev.vista', {}) };
if (!DEF[ora.stile]) ora.stile = 'lamina';
export const scelta = () => ora;
const formaDi = (s) => (ora.forme && ora.forme[s]) || DEF[s];
let globo = null, puo = null, turno = 0;
async function prendiGlobo() {
  const m = await import('./globo.js');
  if (puo === null) puo = m.webgl();
  if (!puo) return null;
  if (!globo) { $('globo').hidden = false; globo = new m.Globo($('globo'), { suTocco: tocco, suPassaggio: passaggio, suVista: () => avvisa('vista-globo') }); globo.supporto = ora.supporto; }
  return globo;
}
// mette in scena la scelta. Ritorna false se non ci riesce
export async function applica() {
  const mio = ++turno, s = ora.stile, forma = formaDi(s);
  try {
    const st = s === 'lamina' ? null : await import('./stili.js').then((m) => m.pronto(s));
    if (s !== 'lamina' && !st) throw new Error('stile');
    let g = forma === 'globo' ? await prendiGlobo() : null;
    if (mio !== turno) return true;
    if (forma === 'globo' && !g) { avviso('Questo dispositivo non può mostrare il globo: uso la mappa piatta', { ms: 4500 }); g = null; }
    mettiVeduta(st, g); return true;
  } catch (e) { if (mio === turno) avviso('Non riesco a caricare questa vista: controlla la connessione'); return false; }
}
export async function scegli(stile, forma) {
  const prima = ora; ora = { ...ora, stile, forme: { ...ora.forme, ...(forma ? { [stile]: forma } : {}) } };
  if (await applica()) scriviLS('gev.vista', ora); else ora = prima;
  avvisa('veduta');
}
export function mettiSupporto(si) { ora = { ...ora, supporto: si }; scriviLS('gev.vista', ora); if (globo) globo.mettiSupporto(si); if (si) interoSulGlobo(); }
// il globo appena scelto (o il suo supporto) si vede tutto
function interoSulGlobo() { if (globo && globo.attivo) tuttoIlMondo(); }
export const avviaVedute = () => (ora.stile === 'lamina' && formaDi('lamina') === 'piatta' ? Promise.resolve(true) : applica());

// la mappa resta in vista e cambia mentre scegli
export function apriVedute() {
  apriFoglio({ nome: 'vedute', titolo: 'Come la vuoi vedere', senzaVelo: true, classe: 'basso', corpo: (c, f) => {
    const forma = formaDi(ora.stile), seg = (v, t, i) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(forma === v), onclick: async () => { await scegli(ora.stile, v); f.ridisegna(); interoSulGlobo(); } }, icona(i, 20), t);
    metti(c, [h('div.segmenti', { role: 'radiogroup', 'aria-label': 'Forma' }, seg('piatta', 'Piatta', 'mappa'), seg('globo', 'Globo', 'mondo')),
      ora.stile === 'antica' && forma === 'globo' ? h('label.interruttore', h('span', 'Supporto in legno'), h('input', { type: 'checkbox', checked: ora.supporto, onchange: (e) => mettiSupporto(e.target.checked) })) : null,
      h('div.vedute', { role: 'radiogroup', 'aria-label': 'Stile' }, CATALOGO.map(([id, n, s]) => h('button.veduta', { type: 'button', role: 'radio', 'aria-checked': String(ora.stile === id), onclick: async () => { await scegli(id); f.ridisegna(); } }, h('img', { src: `arte/v-${id}.webp`, alt: '', width: 320, height: 200, loading: 'lazy' }), h('span.testi', h('b', n), h('small', s))))),
      ora.stile === 'terra' ? h('p.piccolo-testo', { style: 'margin-top:14px' }, 'Immagini: NASA Blue Marble e NASA GIBS. Ingrandendo serve la rete.') : null]);
    const l = c.querySelector('.vedute'), q = l.querySelector('[aria-checked="true"]'); if (q) l.scrollLeft = q.offsetLeft - (l.clientWidth - q.offsetWidth) / 2;
    margini();
  } });
}
