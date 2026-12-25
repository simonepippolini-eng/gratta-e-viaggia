// Dove sei, dove vivi e, nell'app Android, i viaggi segnati da soli e i passi. Ogni permesso si chiede da qui, spiegando a cosa serve.
import { dico, tx } from './lingua.js';
import { leggiLS, scriviLS, avvisa } from './base.js';
import { h, metti, bottone, apriFoglio, chiudiFoglio, avviso, foglioAperto, conferma } from './fogli.js';
import { icona } from './icone.js';
import { info } from './geo.js';
import { dati, visto, cambia } from './dati.js';
import { apriCerca } from './schede.js';
import { apriGrattata } from './grattata.js';
import { app, zonaDa, controllaDiario } from './diario.js';
import { leggiPassi, haPassi, passi, quanti } from './passi.js';

let qui = null; // dove si trova adesso: { n, lat, lon, k }
const chiediPosizione = () => new Promise((ok, ko) => { if (!navigator.geolocation) { ko(new Error('no')); return; } navigator.geolocation.getCurrentPosition((p) => ok([p.coords.longitude, p.coords.latitude]), ko, { maximumAge: 6e5, timeout: 20000 }); });
export function mettiCasa(z) { cambia({ t: 'insieme', ops: [{ t: 'zona', z }, ...(z && z.k ? [{ t: 'casa', k: z.k }] : [])] }); avvisa('zona'); }
export const scegliCasa = (dopo) => apriCerca({ soloPosti: true, titolo: 'In che città vivi?', scelto: async (p) => { const z = await zonaDa(p.lon, p.lat); mettiCasa({ n: (p.nome || (z && z.n) || '').split(',')[0], lat: p.lat, lon: p.lon, k: p.paese || (z && z.k) || '' }); if (dopo) dopo(); } });

const passo = (ico, t, s, stato, ...resto) => h('section.passo' + (stato ? '.fatto' : ''), h('span.segno', icona(stato ? 'fatto' : ico)), h('div', h('h3', t), h('p.piccolo-testo', s), ...resto));
export async function apriPosizione({ primo = false } = {}) {
  const a = app(); let s = a ? await a.permessi().catch(() => null) : null, attesa = false; if (foglioAperto() && foglioAperto().nome === 'posizione') return;
  if (primo) scriviLS('gev.dove', true);
  // di ritorno dalle impostazioni del telefono qualcosa può essere cambiato
  const torna = () => { if (a && document.visibilityState === 'visible') a.permessi().then((n) => { if (JSON.stringify({ ...n, id: 0 }) !== JSON.stringify({ ...s, id: 0 })) { s = n; foglio.ridisegna(); } }).catch(() => {}); };
  document.addEventListener('visibilitychange', torna);
  const foglio = apriFoglio({ nome: 'posizione', titolo: primo ? 'Dove sei adesso?' : 'Posizione, spostamenti e passi', alChiudere: () => document.removeEventListener('visibilitychange', torna), corpo: (c, f) => {
    const bloccato = () => avviso('Android non me lo fa più chiedere: attivalo tu dalle impostazioni', { azione: 'Apri', fai: () => a.impostazioni(), ms: 12000 });
    const chiedi = async (cosa) => { s = await a.chiedi(cosa); if (s.bloccato) bloccato(); f.ridisegna(); return s; };
    const usa = async () => {
      if (attesa) return; attesa = true; f.ridisegna();
      try { if (a && !s.posizione) { await chiedi('posizione'); if (!s.posizione) return; } const p = await chiediPosizione(); qui = await zonaDa(p[0], p[1]); scriviLS('gev.posizione', true); if (!qui) avviso('Qui attorno non conosco nessuna città: scrivi tu dove vivi'); }
      catch (e) { avviso(e && e.code === 1 ? 'Senza il permesso non posso sapere dove sei. Puoi scrivere tu dove vivi.' : 'Non riesco a trovare la posizione: riprova tra poco', { ms: 6000 }); }
      finally { attesa = false; f.ridisegna(); }
    };
    const nuovo = qui && qui.k && !visto(qui.k) && dati.zona && qui.k !== dati.casa;
    metti(c, [
      passo('qui', qui ? tx`Sei a ${qui.n}, ${info(qui.k).n}` : 'Riconosco dove sei', qui ? (dati.zona ? '' : 'È la tua città?') : 'Basta la posizione approssimativa. Ti propongo i posti nuovi e so da dove parti.', !!qui || (s ? s.posizione && !!dati.zona : false),
        qui ? null : h('div.righe-bottoni', bottone('.primario', null, attesa ? 'Cerco…' : 'Usa la posizione', usa)),
        qui && !dati.zona ? h('div.righe-bottoni', h('button.primario', { type: 'button', onclick: () => { mettiCasa(qui); f.ridisegna(); } }, 'Sì, vivo qui'), h('button.secondario', { type: 'button', onclick: () => scegliCasa() }, 'No, sono in giro')) : null,
        nuovo ? h('div.righe-bottoni', h('button.primario', { type: 'button', onclick: () => { chiudiFoglio(f); apriGrattata({ k: qui.k }); } }, tx`Gratta ${info(qui.k).n}`)) : null),
      passo('casa', dati.zona ? tx`Casa: ${dati.zona.n}` : 'Dove vivi', dati.zona ? 'I giri in questa zona non contano come viaggi.' : 'La zona di casa non conta come viaggio.', !!dati.zona, h('button.testuale', { type: 'button', style: 'padding:6px 0', onclick: () => scegliCasa() }, dati.zona ? 'Cambia città' : 'Scrivi la città')),
      s ? passo('percorso', 'Segno i viaggi da solo', s.diario ? 'Acceso. Quando torni da un viaggio te lo propongo già fatto.' : 'L\'app raccoglie la posizione anche quando è chiusa, ogni venti minuti circa, per ricostruire i tuoi viaggi. I punti restano su questo telefono: salvo solo i viaggi che confermi.', s.diario,
        s.diario ? h('div', { style: 'display:flex;gap:18px;flex-wrap:wrap' }, h('button.testuale', { type: 'button', style: 'padding:6px 0', onclick: async () => { s = await a.diario(false); f.ridisegna(); } }, 'Spegni'), h('button.testuale.pericolo', { type: 'button', style: 'padding:6px 0', onclick: async () => { if (await conferma({ titolo: 'Cancellare i punti?', testo: 'Spariscono dal telefono le posizioni raccolte finora. I viaggi già aggiunti restano.', si: 'Cancella', pericolo: true })) { await a.cancellaDiario(); avviso('Punti cancellati'); } } }, 'Cancella i punti'))
          : h('div', h('p.piccolo-testo', { style: 'margin-top:8px' }, s.sempre ? '' : 'Nella schermata che si apre scegli «Consenti sempre».'), h('div.righe-bottoni', bottone('.primario', null, 'Accendi', async () => { if (s.sempre) { s = await a.diario(true); f.ridisegna(); return; } if (!s.posizione) await chiedi('posizione'); if (s.posizione) await chiedi('sempre'); if (s.diario) controllaDiario().catch(() => {}); })))) : null,
      s && s.contapassi ? passo('piedi', 'Conto i tuoi passi', s.passi ? (haPassi() ? tx`Finora ${quanti(passi().tot)} passi. Li trovi in Ricordi.` : 'Acceso. I primi arrivano tra poco.') : 'Quanti ne fai a casa, in ogni paese e in ogni viaggio. Li conta il telefono, senza altre app.', s.passi,
        s.passi ? null : h('div.righe-bottoni', bottone('.primario', null, 'Accendi', async () => { await chiedi('passi'); if (s.passi) { await leggiPassi(a).catch(() => {}); f.ridisegna(); } }))) : null,
      !s && /Android/i.test(navigator.userAgent) ? h('p.piccolo-testo', { style: 'margin-top:16px' }, 'Con l\'app Android la mappa segna da sola i viaggi e conta i passi. La trovi in Altro.') : null,
      primo ? h('div.righe-bottoni', h('button.secondario', { type: 'button', onclick: () => chiudiFoglio(f) }, 'Vai alla mappa')) : null]);
  } });
}
// Chi aveva già l'app: una volta sola gli si fa vedere cosa sa fare adesso
export function proponiPosizione() { if (!leggiLS('gev.dove', false) && !foglioAperto()) apriPosizione({ primo: true }); }
export const casaDetta = () => (dati.zona ? dati.zona.n : dico('Non lo so ancora'));
