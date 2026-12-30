// I passi e i metri saliti: li conta il telefono, qui si dividono fra casa, paesi e viaggi.
import { LOC, tx } from './lingua.js';
import { oggi, dataLunga, plurale, leggiLS, scriviLS, ascolta } from './base.js';
import { h } from './fogli.js';
import { info } from './geo.js';
import { icona } from './icone.js';
import { dati, cambia, dateViaggio, tappeNeiGiorni, viaggioVero, quotaDi } from './dati.js';

export const haPassi = () => Object.keys(dati.passi).length > 0;
export const quanti = (n) => Math.round(n).toLocaleString(LOC, { useGrouping: 'always' }); // 6.904, come sul widget
// Dal telefono ai dati. Il giorno di oggi cambia di continuo: si salva solo se è cresciuto davvero.
export async function leggiPassi(app) {
  const s = await app.permessi(); if (!s.passi) return; const g = await app.passi(), nuovi = {}; let conta = false;
  for (const [k, n] of Object.entries(g || {})) { const ora = dati.passi[k] || 0; if (n > ora) { nuovi[k] = n; if (k !== oggi() || n - ora >= 500) conta = true; } }
  if (g && g[oggi()]) vivi = { g: oggi(), n: g[oggi()] };
  if (conta) cambia({ t: 'passi', g: nuovi });
  if (!app.salite) return; const q = await app.salite().catch(() => null), su = {}; let scrivi = false; // il dislivello, se un'app della salute lo registra
  for (const [k, n] of Object.entries(q || {})) { const ora = dati.salite[k] || 0; if (n > ora) { su[k] = n; if (k !== oggi() || n - ora >= 20) scrivi = true; } }
  if (q && q[oggi()]) sale = { g: oggi(), n: q[oggi()] };
  if (scrivi) cambia({ t: 'salite', g: su });
}
let sale = null;
// Il dislivello stimato dal percorso delle uscite a piedi, giorno per giorno. Vale quando il telefono non l'ha misurato, o ne sa meno.
let stime = null, delle = null;
// Nei giorni di viaggio si guardano tutte le tratte a piedi, non solo le uscite: { giorno: [quanti punti, metri] }. Sta su questo dispositivo, come i percorsi.
let terre = null; const terra = () => terre || (terre = Object.fromEntries(Object.entries(leggiLS('gev.quote', null) || {}).filter(([, q]) => Array.isArray(q) && q.length === 2 && q.every(Number.isFinite))));
export const stimaDi = (g) => terra()[g] || null;
export function segnaStima(g, peso, su) { const era = stimaDi(g); terra()[g] = [peso, Math.round(su)]; scriviLS('gev.quote', terre); delle = null; return !era || era[1] !== Math.round(su); }
ascolta('percorsi', () => { if (leggiLS('gev.quote', null)) return; terre = null; delle = null; }); // cancellati i percorsi, via anche le stime
function stimate() { if (delle !== dati.uscite) { delle = dati.uscite; stime = {}; dati.uscite.forEach((u) => { if (!u.x && u.t !== 'bici' && u.su) stime[u.g] = (stime[u.g] || 0) + u.su; }); for (const [g, [, su]] of Object.entries(terra())) if (su > (stime[g] || 0)) stime[g] = su; } return stime; }
export const salitaDi = (g) => Math.max(dati.salite[g] || 0, sale && sale.g === g ? sale.n : 0, stimate()[g] || 0);
export const salitaStimata = (g) => (stimate()[g] || 0) > Math.max(dati.salite[g] || 0, sale && sale.g === g ? sale.n : 0);
function saliteTutte() { const o = { ...dati.salite }; for (const [g, n] of Object.entries(stimate())) if (n > (o[g] || 0)) o[g] = n; return o; }
export const haSalite = () => Object.keys(dati.salite).length > 0 || !!sale || Object.keys(stimate()).length > 0;
let vivi = null; // l'ultimo numero letto dal telefono, anche se non ancora salvato
export const passiDi = (g) => Math.max(dati.passi[g] || 0, vivi && vivi.g === g ? vivi.n : 0);
// I km a piedi. Il file di Google segna solo le camminate che riconosce, i passi li conta il telefono: vale il numero più grande. Un passo è circa 70 centimetri.
const PASSO = 0.0007, diGoogle = (g) => (dati.moto[g] || [0])[0], daiPassi = (g) => Math.round(passiDi(g) * PASSO * 10) / 10;
export const kmPiedi = (g) => Math.max(diGoogle(g), daiPassi(g));
export const kmStimati = (g) => daiPassi(g) > diGoogle(g);
export const kmPiediDi = (anno) => [...new Set([...Object.keys(dati.moto), ...Object.keys(dati.passi)])].filter((g) => g.startsWith(anno)).reduce((a, g) => a + kmPiedi(g), 0);
// I km a piedi di un viaggio intero
export function kmPiediViaggio(v) { const d = dateViaggio(v); let s = 0; if (d.dal) for (let t = Date.parse(d.dal + 'T12:00:00Z'), k = 0; k < 400; t += 864e5, k++) { const g = new Date(t).toISOString().slice(0, 10); if (g > (d.al || d.dal) || g > oggi()) break; s += kmPiedi(g) * quotaDi(v, g); } return s; }
// Il paese in cui eri quel giorno: l'ultima tappa raggiunta
function paeseNelGiorno(v, g) { const l = tappeNeiGiorni(v).filter((p) => p.paese && p.data).sort((a, b) => a.data.localeCompare(b.data)), p = l.filter((q) => q.data <= g).pop() || l[0]; return p ? p.paese : v.paesi[0] || ''; }
const casaK = () => dati.casa || (dati.zona && dati.zona.k) || '';
export const passi = (anno = '') => dividi(dati.passi, anno), salite = (anno = '') => dividi(saliteTutte(), anno);
function dividi(tutti, anno) {
  const giorni = Object.entries(tutti).filter(([g]) => g.startsWith(anno)), dove = new Map(), paesi = new Map(), viaggi = new Map(); let tot = 0, fuori = 0, record = null;
  dati.viaggi.map((v) => ({ v, d: dateViaggio(v) })).filter((q) => q.d.dal && q.d.dal <= oggi() && viaggioVero(q.v)).sort((a, b) => Date.parse(b.d.al) - Date.parse(b.d.dal) - (Date.parse(a.d.al) - Date.parse(a.d.dal))) // il più corto per ultimo: vale lui
    .forEach(({ v, d }) => { const t = new Date(d.dal + 'T12:00:00Z'); for (let i = 0; i < 400; i++) { const g = t.toISOString().slice(0, 10); if (g > d.al) break; dove.set(g, v); t.setUTCDate(t.getUTCDate() + 1); } });
  giorni.forEach(([g, n]) => {
    tot += n; if (!record || n > record.n) record = { g, n }; const v = dove.get(g), suoi = v ? Math.round(n * quotaDi(v, g)) : 0, k = v ? paeseNelGiorno(v, g) || casaK() : ''; // il giorno del ritorno, dopo che si è a casa, i passi non sono più del viaggio
    if (k && suoi) paesi.set(k, (paesi.get(k) || 0) + suoi); if (casaK() && n > suoi) paesi.set(casaK(), (paesi.get(casaK()) || 0) + n - suoi); if (v) { fuori += suoi; const z = viaggi.get(v.id) || { v, n: 0, giorni: 0 }; z.n += suoi; z.giorni++; viaggi.set(v.id, z); }
  });
  const ordina = (m) => [...m].sort((a, b) => b.n - a.n);
  return { tot, fuori, giorni: giorni.length, record, paesi: ordina([...paesi].map(([k, n]) => ({ k, n }))), viaggi: ordina(viaggi.values()) };
}
export const passiDelViaggio = (id) => (haPassi() ? passi().viaggi.find((q) => q.v.id === id) || null : null);
// Il dislivello di tutto il viaggio: metri, se è in parte stimato dal percorso, e zero solo quando i giorni sono stati guardati davvero
export function salitaDelViaggio(v) {
  const d = dateViaggio(v), q = haSalite() ? salite().viaggi.find((x) => x.v.id === v.id) : null; if (!d.dal) return null; let stima = false, visto = !!q;
  for (const g of new Set([...Object.keys(terra()), ...Object.keys(stimate())])) if (g >= d.dal && g <= d.al) { if (stimaDi(g)) visto = true; if (salitaStimata(g)) stima = true; } return visto ? { n: q ? q.n : 0, stima } : null;
}

const barra = (t, n, max, fai) => h(fai ? 'button.mezzo.tocca' : 'div.mezzo', fai ? { type: 'button', onclick: fai } : {}, h('b', { style: 'grid-column:1/3' }, t), h('span.quanto', quanti(n)), h('div.barretta', { style: 'grid-column:1/4' }, h('i', { style: `width:${Math.max(1.5, (n / max) * 100)}%` })));
export function sezionePassi(apriViaggio, anno = '') {
  if (!Object.keys(dati.passi).some((g) => g.startsWith(anno))) return null; const p = passi(anno), v = p.viaggi.slice(0, 5), sal = salite(anno);
  return h('section.sezione', h('h3', 'I tuoi passi', h('small', anno || null)), h('p.testo', tx`${quanti(p.tot)} passi`, p.fuori ? tx`, ${quanti(p.fuori)} in viaggio.` : '.'), p.paesi.length ? h('div.mezzi', p.paesi.slice(0, 8).map((q) => barra(`${info(q.k).f} ${info(q.k).n}`, q.n, p.paesi[0].n))) : null,
    sal.tot ? h('p.testo.con-icona', { style: 'margin-top:14px' }, icona('salita', 20), h('span', tx`${quanti(sal.tot)} metri di dislivello`, sal.record ? tx`. Il giorno in cui sei salito di più: ${dataLunga(sal.record.g)}, ${quanti(sal.record.n)} m.` : '.')) : null,
    v.length ? h('div', h('h4', 'Viaggio per viaggio'), h('div.mezzi', v.map((q) => barra(q.v.nome, q.n, v[0].n, () => apriViaggio(q.v.id))))) : null,
    p.record ? h('p.piccolo-testo', { style: 'margin-top:14px' }, tx`Il giorno in cui hai camminato di più: ${dataLunga(p.record.g)}, ${quanti(p.record.n)} passi.`) : null);
}
