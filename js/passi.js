// I passi: li conta il telefono, qui si dividono fra casa, paesi e viaggi.
import { LOC, tx } from './lingua.js';
import { oggi, dataLunga, plurale } from './base.js';
import { h } from './fogli.js';
import { info } from './geo.js';
import { dati, cambia, dateViaggio, postiDelViaggio, viaggioVero } from './dati.js';

export const haPassi = () => Object.keys(dati.passi).length > 0;
export const quanti = (n) => Math.round(n).toLocaleString(LOC, { useGrouping: 'always' }); // 6.904, come sul widget
// Dal telefono ai dati. Il giorno di oggi cambia di continuo: si salva solo se è cresciuto davvero.
export async function leggiPassi(app) {
  const s = await app.permessi(); if (!s.passi) return; const g = await app.passi(), nuovi = {}; let conta = false;
  for (const [k, n] of Object.entries(g || {})) { const ora = dati.passi[k] || 0; if (n > ora) { nuovi[k] = n; if (k !== oggi() || n - ora >= 500) conta = true; } }
  if (g && g[oggi()]) vivi = { g: oggi(), n: g[oggi()] };
  if (conta) cambia({ t: 'passi', g: nuovi });
}
let vivi = null; // l'ultimo numero letto dal telefono, anche se non ancora salvato
export const passiDi = (g) => Math.max(dati.passi[g] || 0, vivi && vivi.g === g ? vivi.n : 0);
// Il paese in cui eri quel giorno: l'ultima tappa raggiunta
function paeseNelGiorno(v, g) { const l = postiDelViaggio(v.id).filter((p) => p.paese && p.data).sort((a, b) => a.data.localeCompare(b.data)), p = l.filter((q) => q.data <= g).pop() || l[0]; return p ? p.paese : v.paesi[0] || ''; }
const casaK = () => dati.casa || (dati.zona && dati.zona.k) || '';
export function passi(anno = '') {
  const giorni = Object.entries(dati.passi).filter(([g]) => g.startsWith(anno)), dove = new Map(), paesi = new Map(), viaggi = new Map(); let tot = 0, fuori = 0, record = null;
  dati.viaggi.map((v) => ({ v, d: dateViaggio(v) })).filter((q) => q.d.dal && q.d.dal <= oggi() && viaggioVero(q.v)).sort((a, b) => Date.parse(b.d.al) - Date.parse(b.d.dal) - (Date.parse(a.d.al) - Date.parse(a.d.dal))) // il più corto per ultimo: vale lui
    .forEach(({ v, d }) => { const t = new Date(d.dal + 'T12:00:00Z'); for (let i = 0; i < 400; i++) { const g = t.toISOString().slice(0, 10); if (g > d.al) break; dove.set(g, v); t.setUTCDate(t.getUTCDate() + 1); } });
  giorni.forEach(([g, n]) => {
    tot += n; if (!record || n > record.n) record = { g, n }; const v = dove.get(g), k = v ? paeseNelGiorno(v, g) || casaK() : casaK();
    if (k) paesi.set(k, (paesi.get(k) || 0) + n); if (v) { fuori += n; const z = viaggi.get(v.id) || { v, n: 0, giorni: 0 }; z.n += n; z.giorni++; viaggi.set(v.id, z); }
  });
  const ordina = (m) => [...m].sort((a, b) => b.n - a.n);
  return { tot, fuori, giorni: giorni.length, record, paesi: ordina([...paesi].map(([k, n]) => ({ k, n }))), viaggi: ordina(viaggi.values()) };
}
export const passiDelViaggio = (id) => (haPassi() ? passi().viaggi.find((q) => q.v.id === id) || null : null);

const barra = (t, n, max, fai) => h(fai ? 'button.mezzo.tocca' : 'div.mezzo', fai ? { type: 'button', onclick: fai } : {}, h('b', { style: 'grid-column:1/3' }, t), h('span.quanto', quanti(n)), h('div.barretta', { style: 'grid-column:1/4' }, h('i', { style: `width:${Math.max(1.5, (n / max) * 100)}%` })));
export function sezionePassi(apriViaggio) {
  if (!haPassi()) return null; const a = oggi().slice(0, 4), anno = Object.keys(dati.passi).some((g) => g.startsWith(a)) ? a : Object.keys(dati.passi).sort().pop().slice(0, 4), p = passi(anno), v = p.viaggi.slice(0, 5);
  return h('section.sezione', h('h3', 'I tuoi passi', h('small', anno)), h('p.testo', tx`Hai fatto ${quanti(p.tot)} passi`, p.fuori ? tx`, ${quanti(p.fuori)} in viaggio.` : '.'), p.paesi.length ? h('div.mezzi', p.paesi.slice(0, 8).map((q) => barra(`${info(q.k).f} ${info(q.k).n}`, q.n, p.paesi[0].n))) : null,
    v.length ? h('div', h('h4', 'Viaggio per viaggio'), h('div.mezzi', v.map((q) => barra(q.v.nome, q.n, v[0].n, () => apriViaggio(q.v.id))))) : null,
    p.record ? h('p.piccolo-testo', { style: 'margin-top:14px' }, tx`Il giorno in cui hai camminato di più: ${dataLunga(p.record.g)}, ${quanti(p.record.n)} passi.`) : null);
}
export const rigaPassi = (id) => { const q = passiDelViaggio(id); return q ? h('section.sezione', h('h3', 'Passi', h('small', quanti(q.n))), h('p.testo', q.giorni > 1 ? tx`In ${plurale(q.giorni, 'giorno', 'giorni')} hai fatto ${quanti(q.n)} passi, circa ${quanti(q.n / q.giorni)} al giorno.` : tx`Hai fatto ${quanti(q.n)} passi in un giorno.`)) : null; };
