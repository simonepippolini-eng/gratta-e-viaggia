// Che tipo di viaggio è: lavoro, weekend, vacanza, gita, camminata o ritorno a casa. L'app lo capisce dai giorni; se sbaglia lo cambia la persona.
import { h } from './fogli.js';
import { icona } from './icone.js';
import { dati, altreCase, dateViaggio, tappeNeiGiorni, viaggioVero } from './dati.js';
import { distanzaKm } from './geo.js';

export const TIPI = { vacanza: ['Vacanza', 'Vacanze', 'sole'], weekend: ['Weekend', 'Weekend', 'calendario'], gita: ['Gita', 'Gite', 'posto'], camminata: ['Camminata', 'Camminate', 'vetta'], lavoro: ['Lavoro', 'Lavoro', 'valigetta'], casa: ['Ritorno a casa', 'Ritorni a casa', 'casa'] };
const G = 864e5, giorno = (t) => new Date(t).toISOString().slice(0, 10), pasque = new Map();
function pasquetta(a) { // lunedì dopo Pasqua
  if (!pasque.has(a)) { const c = Math.floor(a / 100), n = a % 19, k = Math.floor((c - 17) / 25); let i = (c - Math.floor(c / 4) - Math.floor((c - k) / 3) + 19 * n + 15) % 30; i -= Math.floor(i / 28) * (1 - Math.floor(i / 28) * Math.floor(29 / (i + 1)) * Math.floor((21 - n) / 11)); const j = (a + Math.floor(a / 4) + i + 2 - c + Math.floor(c / 4)) % 7, l = i - j, m = 3 + Math.floor((l + 40) / 44), d = l + 28 - 31 * Math.floor(m / 4); pasque.set(a, giorno(Date.UTC(a, m - 1, d + 1))); }
  return pasque.get(a);
}
const FESTE = /-(01-01|01-06|04-25|05-01|06-02|08-15|11-01|12-08|12-25|12-26)$/, FESTE_FUORI = /-(01-01|12-25)$/;
export const festivo = (g, k = '380') => { const d = new Date(g + 'T12:00:00Z').getUTCDay(); return d === 0 || d === 6 || (k === '380' ? FESTE : FESTE_FUORI).test(g) || g === pasquetta(+g.slice(0, 4)); };
const ferie = (g) => /-(08-(0[89]|1\d|2[0-4])|12-(2[4-9]|3\d)|01-0[1-6])$/.test(g); // quando quasi nessuno lavora
// dal, al: il periodo. base: si torna in una casa di prima. daBase: si parte da lì, quindi si è già in ferie. piedi: km a piedi. piccolo: un paese, non una città.
export function tipoDi({ dal, al, base = false, daBase = false, piedi = 0, piccolo = false, k = '380' }) {
  if (base) return 'casa'; if (!dal) return ''; const notti = Math.max(0, Math.round((Date.parse(al || dal) - Date.parse(dal)) / G)), g = []; for (let i = 0; i <= Math.min(notti, 40); i++) g.push(giorno(Date.parse(dal) + i * G));
  const feriali = !daBase && g.every((x) => !festivo(x, k) && !ferie(x));
  if (!notti) return feriali ? 'lavoro' : piedi >= 4 && piccolo ? 'camminata' : 'gita';
  if (feriali && notti <= 4) return 'lavoro';
  return notti <= 2 && g.some((x) => festivo(x, k)) ? 'weekend' : 'vacanza';
}
// Il tipo di un viaggio della mappa: quello scelto o trovato all'importazione, altrimenti lo dicono le date
export function tipoViaggio(v) {
  if (TIPI[v.tipo]) return v.tipo; if (!viaggioVero(v)) return ''; const d = dateViaggio(v), p = tappeNeiGiorni(v).filter((q) => q.data).sort((a, b) => a.data.localeCompare(b.data))[0];
  if (p && altreCase().some((z) => distanzaKm(z, [p.lon, p.lat]) < 25)) return 'casa'; return tipoDi({ dal: d.dal, al: d.al, k: dati.casa || '380' });
}
export const segnoTipo = (t) => (TIPI[t] ? h('span.tipo', { 'data-tipo': t }, icona(TIPI[t][2], 15), TIPI[t][0]) : null);
// Il tipo si vede come un'etichetta; toccandola compaiono gli altri
export function sceltaTipo(t, fai) {
  const box = h('div.etichette.scelta-tipo', { role: 'group', 'aria-label': 'Tipo di viaggio' }), chiuso = () => box.replaceChildren(h('button.etichetta', { type: 'button', 'aria-expanded': 'false', onclick: aperto }, TIPI[t] ? icona(TIPI[t][2], 18) : null, TIPI[t] ? TIPI[t][0] : 'Che viaggio è?', icona('matita', 15)));
  const aperto = () => { box.replaceChildren(...Object.entries(TIPI).map(([c, q]) => h('button.etichetta', { type: 'button', 'aria-pressed': String(c === t), onclick: () => { if (c !== t) { t = c; fai(c); } chiuso(); } }, icona(q[2], 18), q[0]))); box.firstChild.focus({ preventScroll: true }); };
  chiuso(); return box;
}
// Le etichette per vedere solo un tipo. l: i tipi di tutte le voci; niente se è uno solo
export function filtroTipi(l, ora, fai, altro = null) { // altro: [chiave, nome, icona, quanti], una voce in più in testa
  const n = new Map(); l.forEach((t) => { if (TIPI[t]) n.set(t, (n.get(t) || 0) + 1); }); if (n.size < 2 && !altro) return null; const voce = (t, nome, ico, q) => h('button.etichetta', { type: 'button', 'aria-pressed': String(t === ora), onclick: () => fai(t === ora ? '' : t) }, icona(ico, 18), h('span', nome), h('span.volte', String(q)));
  return h('div.etichette.filtro-tipi', { role: 'group', 'aria-label': 'Tipo di viaggio' }, altro ? voce(...altro) : null, Object.keys(TIPI).filter((t) => n.has(t)).map((t) => voce(t, TIPI[t][1], TIPI[t][2], n.get(t))));
}
