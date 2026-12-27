// A che altezza sei adesso, letta dal vivo dal telefono, e il dislivello dei giorni di viaggio che il telefono non ha misurato.
import { tx, dico, LOC } from './lingua.js';
import { oggi } from './base.js';
import { h, bottone } from './fogli.js';
import { icona } from './icone.js';
import { app } from './diario.js';
import { dateViaggio } from './dati.js';
import { percorsoDi, tratteDelGiorno } from './percorsi.js';
import { profilo } from './quote.js';
import { quanti, stimaDi, segnaStima } from './passi.js';

// ---------- Adesso ----------
let inizio = null; // { m, t } il primo numero letto dal barometro da quando si guarda: fa vedere le scale appena fatte
export function rigaAltezza(apriPermessi) {
  const a = app(); if (!a || !a.quota) return null; // le app prima della 2.11 non lo sanno fare
  const b = h('b', '…'), nota = h('small', 'Cerco dove sei'), spazio = h('div.altezza-tasto'), el = h('div.altezza', { role: 'group', 'aria-label': 'Altezza adesso' }, icona('vetta', 26), h('div', h('span', 'Altezza adesso'), nota), b, spazio); let gia = '';
  const vedi = (q) => {
    const s = !q.esatta ? 'esatta' : q.m == null ? 'cerca' : q.da; if (s !== gia) { gia = s; spazio.replaceChildren(...(s === 'esatta' && apriPermessi ? [bottone('.testuale', null, 'Attivala', apriPermessi)] : [])); }
    b.textContent = q.m == null ? '–' : `${quanti(q.m)} m`; if (q.da !== 'barometro') inizio = null; else if (!inizio || Date.now() - inizio.t > 60000) inizio = { m: q.m, t: Date.now() }; else inizio.t = Date.now();
    const d = inizio ? Math.round(q.m - inizio.m) : 0, hpa = q.hpa ? `${q.hpa.toLocaleString(LOC, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} hPa` : '';
    nota.textContent = s === 'esatta' ? dico('Mi serve la posizione esatta') : s === 'cerca' ? (hpa ? tx`Il barometro va (${hpa}), cerco dove sei` : dico('Cerco dove sei')) : s === 'barometro' ? (d ? tx`barometro, ${(d > 0 ? '+' : '−') + quanti(Math.abs(d))} m da quando guardi` : tx`barometro, ${hpa}: prova a fare le scale`) : q.sensore ? dico('dal terreno, il barometro sta partendo') : dico('dal terreno: questo telefono non ha il barometro');
  };
  const giro = async () => { if (!el.isConnected) { clearInterval(ogni); ogni = 0; return; } if (document.visibilityState !== 'visible') return; try { vedi(await a.quota()); } catch (e) { console.warn('altezza', e); } };
  let ogni = 0; el.parti = () => { if (!ogni) { ogni = setInterval(giro, 2000); setTimeout(giro, 60); } return el; }; return el.parti(); // quando la riga esce dallo schermo si ferma, e con lei il barometro
}

// ---------- Il dislivello di un viaggio ----------
const piu = (g, n) => new Date(Date.parse(g + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10), inCorso = new Set();
// Un giorno: i metri saliti sulle tratte a piedi del percorso, con le quote del terreno
async function stimaGiorno(g) {
  const v = await percorsoDi(g), l = v ? tratteDelGiorno(v).filter((t) => t.m === 'piedi' && t.punti.length > 1 && t.km < 80) : [], peso = l.reduce((s, t) => s + t.punti.length, 0); if (!l.length) return false;
  const c = stimaDi(g); if (c && c[0] === peso) return false; let su = 0; for (const t of l) su += (await profilo(t.punti)).su; return segnaStima(g, peso, su);
}
// Tutti i giorni di un viaggio, uno alla volta. Vero se qualcosa è cambiato.
export async function stimaSalite(v) {
  const d = dateViaggio(v); if (!d.dal || !navigator.onLine || inCorso.has(v.id)) return false; inCorso.add(v.id); let nuovo = false, errori = 0;
  try { for (let g = d.dal, i = 0; g <= d.al && g <= oggi() && i < 120 && errori < 3; g = piu(g, 1), i++) { try { if (await stimaGiorno(g)) nuovo = true; } catch (e) { errori++; } } } finally { inCorso.delete(v.id); } return nuovo;
}
