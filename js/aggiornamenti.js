// Versioni: a ogni apertura l'app guarda se ce n'è una nuova, la prepara di nascosto e la propone dicendo cosa cambia.
// Le novità stanno in novita.json: la copia in uso dice che versione hai, quella appena scaricata dice cosa arriva.
import { LINGUA, tx } from './lingua.js';
import { avvisa, dataLunga, leggiLS, scriviLS } from './base.js';
import { h, metti, apriFoglio, avviso, foglioAperto } from './fogli.js';
import { haDati } from './dati.js';

let reg = null, mia = null, pronta = null, chiesto = false, daSolo = false, controllata = 0, proposta = 0;
const sw = () => navigator.serviceWorker;
export const versionePronta = () => pronta;   // { v, lista } oppure null
export const versioneMia = () => (mia && mia[0]) || null;

const leggi = async (r) => { const l = r && r.ok ? await r.json() : null; return Array.isArray(l) && l.length ? l : null; };
async function novitaScaricate() {
  const n = (await caches.keys()).filter((k) => /^gev-v\d+$/.test(k)).sort((a, b) => b.slice(5) - a.slice(5))[0];
  return n ? leggi(await (await caches.open(n)).match('novita.json')) : null;
}
async function trovata() {
  if (!reg.waiting || !sw().controller) return;
  if (daSolo) { aggiorna(); return; }
  const l = await novitaScaricate().catch(() => null), i = l && mia ? l.findIndex((x) => x.v === mia[0].v) : -1;
  pronta = { v: l ? l[0].v : '', lista: l ? l.slice(0, i < 0 ? 1 : Math.max(1, i)) : [] };
  avvisa('versione', pronta); proponi();
}
function proponi() {
  if (!pronta || foglioAperto()) return; // con un pannello aperto non disturbo: resta la pillola sulla mappa
  proposta = Date.now();
  avviso(pronta.v ? tx`È pronta la versione ${pronta.v}` : 'C\'è una versione nuova', { azione: 'Aggiorna', fai: aggiorna, ms: 15000 });
}
export function aggiorna() {
  chiesto = true;
  if (reg && reg.waiting) reg.waiting.postMessage('aggiorna');
  setTimeout(() => location.reload(), 5000); // di solito riparte prima, appena la versione nuova prende il posto della vecchia
}
// Risponde 'pronta', 'ultima' o 'rete' (non è riuscita a controllare o a scaricare)
export async function cercaAggiornamenti() {
  if (!reg) return 'rete';
  controllata = Date.now();
  try { await reg.update(); } catch (e) { return 'rete'; }
  const n = reg.installing;
  if (n && sw().controller) {
    const fine = await new Promise((ok) => { const vedi = () => { if (n.state !== 'installing') ok(n.state); }; n.addEventListener('statechange', vedi); vedi(); });
    if (fine === 'redundant') return 'rete';
  }
  if (reg.waiting && sw().controller) { if (!pronta) await trovata(); return 'pronta'; }
  return 'ultima';
}
export function apriNovita() {
  apriFoglio({ nome: 'novita', titolo: pronta ? 'Aggiornamento pronto' : 'Novità', corpo: (c) => {
    const l = pronta ? pronta.lista : mia || [];
    metti(c, [pronta ? h('div', h('p.testo', 'Ci vogliono pochi secondi e i tuoi viaggi restano come sono.'), h('div.righe-bottoni', h('button.primario', { type: 'button', onclick: (e) => { e.currentTarget.disabled = true; aggiorna(); } }, 'Aggiorna adesso'))) : null,
      l.map((x) => h('section.sezione', h('h3', tx`Versione ${x.v}`), h('p.piccolo-testo', dataLunga(x.data)), h('ul.novita', (x[LINGUA] || x.it).map((t) => h('li', t))))),
      l.length ? null : h('p.testo', 'Non riesco a leggere le novità: controlla la connessione')]);
  } });
}
export async function avviaAggiornamenti({ cornice = false } = {}) {
  daSolo = cornice; // nella cornice non c'è nessuno a toccare «Aggiorna»
  mia = await fetch('novita.json').then(leggi).catch(() => null);
  avvisa('versione', pronta);
  const v = versioneMia(), vista = leggiLS('gev.versione', '');
  if (v && v.v !== vista) {
    scriviLS('gev.versione', v.v);
    if (!cornice && (vista || haDati()) && !foglioAperto()) avviso(tx`Ora hai la versione ${v.v}`, { azione: 'Novità', fai: apriNovita, ms: 9000 });
  }
  if (!('serviceWorker' in navigator) || location.protocol !== 'https:') return;
  sw().addEventListener('controllerchange', () => { if (chiesto) location.reload(); });
  try { reg = await sw().register('sw.js'); } catch (e) { return; }
  const segui = () => { const n = reg.installing; if (n) n.addEventListener('statechange', () => { if (n.state === 'installed') trovata(); }); };
  reg.addEventListener('updatefound', segui);
  segui(); // il browser può aver cominciato a scaricarla prima che arrivassimo qui
  trovata();
  cercaAggiornamenti();
  // sul telefono l'app resta in memoria: riaprirla non la fa ripartire, quindi si controlla anche quando torna davanti
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (pronta) { if (Date.now() - proposta > 5 * 60 * 1000) proponi(); } else if (Date.now() - controllata > 60 * 1000) cercaAggiornamenti();
  });
  window.addEventListener('online', () => { if (!pronta) cercaAggiornamenti(); });
}
