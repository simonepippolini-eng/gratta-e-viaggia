// Che tempo faceva e qual era la tappa più alta, viaggio per viaggio. I dati vengono da Open-Meteo: si chiede una volta sola, poi restano nel viaggio.
// Al servizio arrivano solo le città delle tappe e i giorni, mai la posizione del telefono.
import { dico, tx, LOC } from './lingua.js';
import { oggi } from './base.js';
import { h } from './fogli.js';
import { icona } from './icone.js';
import { cambia, dateViaggio, postiDelViaggio, viaggioVero } from './dati.js';

const ARCHIVIO = 'https://archive-api.open-meteo.com/v1/archive', RECENTE = 'https://api.open-meteo.com/v1/forecast', QUOTE = 'https://api.open-meteo.com/v1/elevation', G = 864e5, MAX_GIORNI = 62;
const piu = (g, n) => new Date(Date.parse(g + 'T12:00:00Z') + n * G).toISOString().slice(0, 10), due = (x) => Math.round(x * 100) / 100;
// codici del tempo: [icona, nome]. Due gocce in una giornata di sole non fanno una giornata di pioggia.
export function tempoDi(c, mm) {
  if (c >= 95) return ['temporale', 'Temporale']; if ((c >= 71 && c <= 77) || c === 85 || c === 86) return ['neve', 'Neve'];
  if (c >= 51) return mm < 1 ? ['nuvole', 'Variabile'] : mm < 4 ? ['pioggia', 'Pioggia leggera'] : ['pioggia', 'Pioggia'];
  return c >= 45 ? ['nebbia', 'Nebbia'] : c === 3 ? ['nuvole', 'Nuvoloso'] : c ? ['variabile', 'Poco nuvoloso'] : ['sole', 'Sereno'];
}
// Dov'era ogni giorno: l'ultima tappa raggiunta. [{ g, p }]
function giorniDi(v) {
  const d = dateViaggio(v), l = postiDelViaggio(v.id).filter((p) => p.data).sort((a, b) => a.data.localeCompare(b.data)), tutte = l.length ? l : postiDelViaggio(v.id), o = [];
  if (!d.dal || !viaggioVero(v) || !tutte.length) return o; const fine = (d.al || d.dal) < oggi() ? d.al || d.dal : oggi();
  for (let g = d.dal, i = 0; g <= fine && i < MAX_GIORNI; g = piu(g, 1), i++) { const p = l.filter((q) => q.data <= g).pop() || tutte[0]; o.push({ g, p }); }
  return o;
}
const chiedi = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined }); if (!r.ok) throw new Error('meteo'); return r.json(); };
const lista = (j) => (Array.isArray(j) ? j : [j]), provati = new Set();
async function scaricaMeteo(v, mancano) {
  const ps = [...new Map(mancano.map((q) => [q.p.id, q.p])).values()].slice(0, 20), dal = mancano[0].g, al = mancano[mancano.length - 1].g;
  const j = lista(await chiedi(`${dal >= piu(oggi(), -80) ? RECENTE : ARCHIVIO}?latitude=${ps.map((p) => due(p.lat)).join()}&longitude=${ps.map((p) => due(p.lon)).join()}&start_date=${dal}&end_date=${al}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto`));
  const o = []; mancano.forEach(({ g, p }) => { const d = (j[ps.indexOf(p)] || {}).daily, i = d ? d.time.indexOf(g) : -1; if (i < 0 || d.temperature_2m_max[i] == null || d.weather_code[i] == null) return; o.push([g, d.weather_code[i], Math.round(d.temperature_2m_max[i]), Math.round(d.temperature_2m_min[i]), Math.round((d.precipitation_sum[i] || 0) * 10) / 10, p.nome]); });
  return o;
}
// La tappa più alta. Si chiede solo la quota delle città: le strade percorse non escono dal dispositivo.
async function scaricaQuota(v) {
  const l = postiDelViaggio(v.id).slice(0, 50); if (!l.length) return null;
  const e = (await chiedi(`${QUOTE}?latitude=${l.map((p) => due(p.lat)).join()}&longitude=${l.map((p) => due(p.lon)).join()}`)).elevation || []; let k = -1; e.forEach((x, i) => { if (typeof x === 'number' && (k < 0 || x > e[k])) k = i; });
  return k < 0 ? null : { m: Math.round(e[k]), n: l[k].nome };
}
// Quando si apre un viaggio: scarica solo quello che manca e lo salva. Senza rete non succede niente, si riprova la volta dopo.
export async function completa(v) {
  if (!navigator.onLine || provati.has(v.id)) return; const ho = new Map((v.meteo || []).map((q) => [q[0], q])), l = giorniDi(v), mancano = l.filter((q) => { const x = ho.get(q.g); return !x || x[5] !== q.p.nome; }), quota = !v.quota && l.length && dateViaggio(v).al < oggi();
  if (!mancano.length && !quota) return; provati.add(v.id); const [m, q] = await Promise.all([mancano.length ? scaricaMeteo(v, mancano).catch(() => null) : null, quota ? scaricaQuota(v).catch(() => null) : null]);
  if (m) m.filter((x) => x[0] === oggi()).forEach((x) => { diOggi.set(v.id, x); }); const fissi = (m || []).filter((x) => x[0] < oggi()); // oggi non è finito: si mostra e non si salva
  if (fissi.length || q) cambia({ t: 'meteo', id: v.id, l: fissi, ...(q ? { quota: q } : {}) }); return !!(m && m.length) || !!q;
}
const diOggi = new Map();
export const meteoDi = (v) => { const l = (v.meteo || []).slice(), x = diOggi.get(v.id); if (x && !l.some((q) => q[0] === x[0])) l.push(x); return l; };
// «da 3° a 11°» su tutto il viaggio
export const gradi = (l) => (l.length ? tx`da ${Math.min(...l.map((q) => q[3]))}° a ${Math.max(...l.map((q) => q[2]))}°` : '');
export function sezioneMeteo(v) {
  const l = meteoDi(v); if (!l.length) return null; let citta = '';
  const carta = (q) => { const [ico, nome] = tempoDi(q[1], q[4]), d = new Date(q[0] + 'T12:00:00'), cambio = q[5] !== citta; citta = q[5]; return h('li', { title: `${dico(nome)}, ${q[5]}` }, h('span.citta', cambio ? q[5] : ''), h('b', d.toLocaleDateString(LOC, { weekday: 'short', day: 'numeric' })), icona(ico, 28), h('span.solo-voce', dico(nome)), h('span.max', `${q[2]}°`), h('span.min', `${q[3]}°`), q[4] >= 1 ? h('small', `${Math.round(q[4])} mm`) : null); };
  return h('section.sezione', h('h3', 'Che tempo faceva', h('small', gradi(l))), h('ol.meteo', { tabindex: 0, 'aria-label': 'Il meteo giorno per giorno' }, l.map(carta)), h('p.piccolo-testo.fonte', dico('Dati: '), h('a', { href: 'https://open-meteo.com/', target: '_blank', rel: 'noopener' }, 'Open-Meteo')));
}
